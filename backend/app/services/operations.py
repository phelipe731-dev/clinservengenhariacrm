from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.demand import Demand
from app.models.inventory_item import InventoryItem
from app.models.purchase import Purchase, PurchaseStatus
from app.models.purchase_installment import PurchaseInstallment
from app.models.purchase_payment import PurchasePayment
from app.models.quote import Quote, QuoteItem
from app.models.stock_movement import StockMovement, StockMovementType
from app.models.user import User
from app.models.work_order_part import WorkOrderPart
from app.models.work_order_reservation import WorkOrderReservation
from app.models.work_order import WorkOrder, WorkOrderPartsStatus


def next_code(db: Session, model: type, prefix: str, width: int = 6) -> str:
    next_id = (db.scalar(select(func.count(model.id))) or 0) + 1
    return f"{prefix}{next_id:0{width}d}"


def normalize_document(value: str) -> str:
    return "".join(char for char in value if char.isdigit())


def decimal_money(value: float | Decimal) -> Decimal:
    return Decimal(str(value)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def quote_totals(items_payload: list[dict], discount_value: float) -> dict[str, Decimal]:
    subtotal = Decimal("0.00")
    total_cost = Decimal("0.00")
    for item in items_payload:
        quantity = decimal_money(item["quantity"])
        unit_cost = decimal_money(item["unit_cost"])
        unit_price = decimal_money(item["unit_price"])
        item_discount = decimal_money(item.get("discount_value", 0))
        subtotal += (quantity * unit_price) - item_discount
        total_cost += quantity * unit_cost

    discount = decimal_money(discount_value)
    total = subtotal - discount
    margin = Decimal("0.00")
    if total > 0:
        margin = ((total - total_cost) / total * Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    return {
        "subtotal": subtotal,
        "discount_value": discount,
        "total_value": total,
        "total_cost": total_cost,
        "margin_percent": margin,
    }


def replace_quote_items(quote: Quote, items_payload: list[dict]) -> None:
    quote.items.clear()
    for item in items_payload:
        quote.items.append(
            QuoteItem(
                item_type=item["item_type"],
                description=item["description"],
                quantity=decimal_money(item["quantity"]),
                unit_cost=decimal_money(item["unit_cost"]),
                unit_price=decimal_money(item["unit_price"]),
                discount_value=decimal_money(item.get("discount_value", 0)),
            )
        )


def sync_work_order_totals(db: Session, work_order_id: int | None) -> None:
    if not work_order_id:
        return
    work_order = db.get(WorkOrder, work_order_id)
    if not work_order:
        return
    total_value = db.scalar(
        select(func.coalesce(func.sum(Quote.total_value), 0)).where(Quote.work_order_id == work_order_id)
    )
    work_order.total_value = total_value or 0


def create_demand_code(db: Session) -> str:
    return next_code(db, Demand, "DEM-")


def create_work_order_code(db: Session) -> str:
    return next_code(db, WorkOrder, "OS-")


def create_quote_code(db: Session) -> str:
    return next_code(db, Quote, "ORC-")


def create_purchase_code(db: Session) -> str:
    return next_code(db, Purchase, "CMP-")


def create_purchase_installments(
    db: Session,
    purchase: Purchase,
    installments_payload: list[dict],
) -> list[PurchaseInstallment]:
    """Define o plano de parcelas de uma compra recebida. So pode ser chamado uma vez
    por compra (o plano nao e editavel depois de criado, so quitado/revertido parcela a parcela)."""
    if purchase.installments:
        raise ValueError("Plano de parcelas ja definido para esta compra")
    if not installments_payload:
        raise ValueError("Informe ao menos uma parcela")
    total = sum(decimal_money(item["amount"]) for item in installments_payload)
    if total != decimal_money(purchase.total_value):
        raise ValueError("Soma das parcelas deve ser igual ao valor total da compra")

    installments: list[PurchaseInstallment] = []
    for sequence, item in enumerate(installments_payload, start=1):
        amount = decimal_money(item["amount"])
        installment = PurchaseInstallment(
            sequence=sequence,
            amount=amount,
            due_date=item["due_date"],
            paid_amount=decimal_money(0),
        )
        if amount <= 0:
            installment.paid_at = datetime.now(timezone.utc)
        # Append via the relationship (not just setting purchase_id) so purchase.installments
        # reflects the new rows immediately in this same session/request, without needing a flush.
        purchase.installments.append(installment)
        db.add(installment)
        installments.append(installment)

    purchase.payment_due_date = min(item["due_date"] for item in installments_payload)
    return installments


def ensure_purchase_has_installments(db: Session, purchase: Purchase) -> None:
    """Compras recebidas antes deste recurso existir nao tem parcelas registradas.
    Gera um plano de parcela unica equivalente ao comportamento anterior antes de
    qualquer operacao financeira nova."""
    if purchase.installments:
        return
    create_purchase_installments(
        db=db,
        purchase=purchase,
        installments_payload=[
            {"amount": float(purchase.total_value), "due_date": purchase.payment_due_date or date.today()}
        ],
    )


def purchase_is_fully_paid(purchase: Purchase) -> bool:
    return bool(purchase.installments) and all(installment.paid_at for installment in purchase.installments)


def sync_purchase_payment_status(purchase: Purchase) -> None:
    if purchase_is_fully_paid(purchase):
        # Set once, to "now" - avoids comparing tz-aware in-memory datetimes against
        # naive ones round-tripped from SQLite (which drops tzinfo) via max().
        if not purchase.paid_at:
            purchase.paid_at = datetime.now(timezone.utc)
        purchase.status = PurchaseStatus.PAGO.value
    else:
        purchase.paid_at = None
        if purchase.status == PurchaseStatus.PAGO.value:
            purchase.status = PurchaseStatus.RECEBIDO.value


def register_purchase_payment(
    db: Session,
    purchase: Purchase,
    installment: PurchaseInstallment,
    amount: float,
    current_user: User,
    paid_at: datetime | None = None,
    notes: str | None = None,
) -> PurchasePayment:
    if installment.purchase is not purchase:
        raise ValueError("Parcela nao pertence a esta compra")
    amount_decimal = decimal_money(amount)
    if amount_decimal <= 0:
        raise ValueError("Valor do pagamento deve ser maior que zero")
    remaining = decimal_money(installment.amount) - decimal_money(installment.paid_amount)
    if amount_decimal > remaining:
        raise ValueError("Valor informado excede o saldo em aberto da parcela")

    payment = PurchasePayment(
        amount=amount_decimal,
        paid_at=paid_at or datetime.now(timezone.utc),
        notes=notes,
        created_by_user_id=current_user.id,
    )
    # Append via the relationship (not just setting installment_id) so it works even
    # when the installment itself hasn't been flushed yet and has no id in memory.
    installment.payments.append(payment)
    db.add(payment)
    installment.paid_amount = decimal_money(installment.paid_amount) + amount_decimal
    if installment.paid_amount >= installment.amount:
        installment.paid_at = payment.paid_at
    sync_purchase_payment_status(purchase)
    return payment


def reverse_purchase_payment(
    db: Session,
    purchase: Purchase,
    payment: PurchasePayment,
    current_user: User,
) -> None:
    if payment.installment.purchase_id != purchase.id:
        raise ValueError("Pagamento nao pertence a esta compra")
    if payment.reversed_at:
        raise ValueError("Pagamento ja foi revertido")

    installment = payment.installment
    installment.paid_amount = max(decimal_money(0), decimal_money(installment.paid_amount) - decimal_money(payment.amount))
    installment.paid_at = None
    payment.reversed_at = datetime.now(timezone.utc)
    payment.reversed_by_user_id = current_user.id
    sync_purchase_payment_status(purchase)


def pay_purchase_in_full(
    db: Session,
    purchase: Purchase,
    current_user: User,
    paid_at: datetime | None = None,
    notes: str | None = None,
) -> list[PurchasePayment]:
    """Baixa rapida: quita o saldo em aberto de todas as parcelas de uma vez."""
    payments: list[PurchasePayment] = []
    for installment in purchase.installments:
        remaining = decimal_money(installment.amount) - decimal_money(installment.paid_amount)
        if remaining <= 0:
            continue
        payments.append(
            register_purchase_payment(
                db=db,
                purchase=purchase,
                installment=installment,
                amount=float(remaining),
                current_user=current_user,
                paid_at=paid_at,
                notes=notes,
            )
        )
    sync_purchase_payment_status(purchase)
    return payments


def movement_direction(movement_type: str) -> int:
    positive = {
        StockMovementType.ENTRY.value,
        StockMovementType.RETURN.value,
        StockMovementType.ADJUSTMENT.value,
    }
    negative = {
        StockMovementType.EXIT.value,
        StockMovementType.WORK_ORDER_USAGE.value,
        StockMovementType.LOSS.value,
    }
    if movement_type in positive:
        return 1
    if movement_type in negative:
        return -1
    raise ValueError("Tipo de movimentacao invalido")


def apply_stock_movement(
    db: Session,
    item: InventoryItem,
    movement_type: str,
    quantity: float,
    current_user: User,
    unit_cost: float | None = None,
    notes: str | None = None,
    work_order_id: int | None = None,
    allow_negative_stock: bool = False,
) -> StockMovement:
    direction = movement_direction(movement_type)
    quantity_decimal = decimal_money(quantity)
    resulting_stock = decimal_money(item.current_stock) + (quantity_decimal * direction)
    if resulting_stock < 0 and not allow_negative_stock:
        raise ValueError("Estoque insuficiente para esta movimentacao")
    movement = StockMovement(
        item_id=item.id,
        movement_type=movement_type,
        quantity=quantity_decimal,
        unit_cost=decimal_money(unit_cost if unit_cost is not None else item.default_cost),
        notes=notes,
        work_order_id=work_order_id,
        created_by_user_id=current_user.id,
    )
    item.current_stock = resulting_stock
    db.add(movement)
    return movement


def reverse_stock_movement(
    db: Session,
    movement: StockMovement,
    current_user: User,
    notes: str | None = None,
) -> StockMovement:
    if movement.reversed_at:
        raise ValueError("Movimentacao ja foi revertida")

    item = movement.item
    direction = movement_direction(movement.movement_type)
    reverse_type = {
        StockMovementType.ENTRY.value: StockMovementType.EXIT.value,
        StockMovementType.EXIT.value: StockMovementType.ENTRY.value,
        StockMovementType.WORK_ORDER_USAGE.value: StockMovementType.ENTRY.value,
        StockMovementType.ADJUSTMENT.value: StockMovementType.ADJUSTMENT.value,
        StockMovementType.LOSS.value: StockMovementType.RETURN.value,
        StockMovementType.RETURN.value: StockMovementType.LOSS.value,
    }.get(movement.movement_type)
    if not reverse_type:
        raise ValueError("Tipo de movimentacao invalido para reversao")

    reverse_direction = -direction
    resulting_stock = decimal_money(item.current_stock) + (decimal_money(movement.quantity) * reverse_direction)
    if resulting_stock < 0:
        raise ValueError("Estoque insuficiente para reverter esta movimentacao")

    reverse_movement = StockMovement(
        item_id=item.id,
        movement_type=reverse_type,
        quantity=decimal_money(movement.quantity),
        unit_cost=decimal_money(movement.unit_cost),
        notes=notes or f"Reversao da movimentacao #{movement.id}",
        work_order_id=movement.work_order_id,
        created_by_user_id=current_user.id,
    )
    item.current_stock = resulting_stock
    movement.reversed_at = datetime.now(timezone.utc)
    movement.reversed_by_user_id = current_user.id
    db.add(reverse_movement)
    return reverse_movement


def available_stock(item: InventoryItem) -> Decimal:
    return decimal_money(item.current_stock) - decimal_money(item.reserved_stock)


def reserve_work_order_item(
    db: Session,
    work_order: WorkOrder,
    item: InventoryItem,
    quantity: float,
    notes: str | None = None,
) -> WorkOrderReservation:
    quantity_decimal = decimal_money(quantity)
    if available_stock(item) < quantity_decimal:
        raise ValueError("Saldo disponivel insuficiente para reservar esta peca")
    item.reserved_stock = decimal_money(item.reserved_stock) + quantity_decimal
    reservation = WorkOrderReservation(
        work_order_id=work_order.id,
        item_id=item.id,
        quantity=quantity_decimal,
        notes=notes,
    )
    db.add(reservation)
    return reservation


def release_work_order_reservation(item: InventoryItem, reservation: WorkOrderReservation) -> None:
    if reservation.consumed_at or reservation.released_at:
        raise ValueError("Reserva ja finalizada")
    item.reserved_stock = decimal_money(item.reserved_stock) - decimal_money(reservation.quantity)
    reservation.released_at = datetime.now(timezone.utc)


def work_order_parts_status(has_active_reservation: bool, has_applied_parts: bool) -> str:
    """Deriva o estagio do ciclo de pecas de uma OS a partir de reservas ativas
    (nao consumidas/liberadas) e da existencia de pecas ja aplicadas.

    - Nenhuma reserva ativa e nenhuma peca aplicada -> sem pecas.
    - So reserva ativa -> peca separada, aguardando ser aplicada.
    - Reserva ativa e alguma peca ja aplicada -> aplicacao parcial, aguardando consumo do restante.
    - Sem reserva ativa e com peca aplicada -> ciclo de pecas fechado para esta OS.
    """
    if has_active_reservation and has_applied_parts:
        return WorkOrderPartsStatus.AGUARDANDO_CONSUMO.value
    if has_active_reservation:
        return WorkOrderPartsStatus.PECA_RESERVADA.value
    if has_applied_parts:
        return WorkOrderPartsStatus.PECA_APLICADA.value
    return WorkOrderPartsStatus.SEM_PECAS.value


def work_orders_parts_status_map(db: Session, work_order_ids: list[int]) -> dict[int, str]:
    if not work_order_ids:
        return {}
    active_reservation_ids = set(
        db.scalars(
            select(WorkOrderReservation.work_order_id)
            .where(
                WorkOrderReservation.work_order_id.in_(work_order_ids),
                WorkOrderReservation.consumed_at.is_(None),
                WorkOrderReservation.released_at.is_(None),
            )
            .distinct()
        )
    )
    applied_parts_ids = set(
        db.scalars(
            select(WorkOrderPart.work_order_id)
            .where(WorkOrderPart.work_order_id.in_(work_order_ids), WorkOrderPart.reversed_at.is_(None))
            .distinct()
        )
    )
    return {
        work_order_id: work_order_parts_status(
            has_active_reservation=work_order_id in active_reservation_ids,
            has_applied_parts=work_order_id in applied_parts_ids,
        )
        for work_order_id in work_order_ids
    }


def add_work_order_part(
    db: Session,
    work_order: WorkOrder,
    item: InventoryItem,
    quantity: float,
    current_user: User,
    unit_price_snapshot: float | None = None,
    notes: str | None = None,
    allow_negative_stock: bool = False,
    reservation: WorkOrderReservation | None = None,
) -> WorkOrderPart:
    if reservation:
        if reservation.work_order_id != work_order.id or reservation.item_id != item.id:
            raise ValueError("Reserva nao corresponde a esta OS/item")
        if reservation.consumed_at or reservation.released_at:
            raise ValueError("Reserva ja finalizada")
        item.reserved_stock = decimal_money(item.reserved_stock) - decimal_money(reservation.quantity)
        reservation.consumed_at = datetime.now(timezone.utc)
        quantity = float(reservation.quantity)
    movement = apply_stock_movement(
        db=db,
        item=item,
        movement_type=StockMovementType.WORK_ORDER_USAGE.value,
        quantity=quantity,
        unit_cost=float(item.default_cost),
        notes=notes,
        work_order_id=work_order.id,
        current_user=current_user,
        allow_negative_stock=allow_negative_stock,
    )
    part = WorkOrderPart(
        work_order_id=work_order.id,
        item_id=item.id,
        quantity=decimal_money(quantity),
        unit_cost_snapshot=decimal_money(item.default_cost),
        unit_price_snapshot=decimal_money(unit_price_snapshot if unit_price_snapshot is not None else item.default_price),
        notes=notes,
    )
    db.add(part)
    return part


def reverse_work_order_part(
    db: Session,
    part: WorkOrderPart,
    current_user: User,
    notes: str | None = None,
) -> StockMovement:
    if part.reversed_at:
        raise ValueError("Peca ja foi revertida")

    movement = apply_stock_movement(
        db=db,
        item=part.item,
        movement_type=StockMovementType.ENTRY.value,
        quantity=float(part.quantity),
        unit_cost=float(part.unit_cost_snapshot),
        notes=notes or f"Reversao da peca #{part.id} na OS #{part.work_order_id}",
        work_order_id=part.work_order_id,
        current_user=current_user,
    )
    part.reversed_at = datetime.now(timezone.utc)
    part.reversed_by_user_id = current_user.id
    return movement
