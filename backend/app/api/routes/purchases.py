from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import require_roles
from app.db.session import get_db
from app.models.inventory_item import InventoryItem
from app.models.purchase import Purchase, PurchaseItem, PurchaseStatus
from app.models.purchase_installment import PurchaseInstallment
from app.models.purchase_payment import PurchasePayment
from app.models.stock_movement import StockMovementType
from app.models.supplier import Supplier
from app.models.user import User, UserRole
from app.schemas.purchases import (
    PurchaseCreate,
    PurchaseInstallmentRead,
    PurchaseItemRead,
    PurchasePay,
    PurchasePaymentCreate,
    PurchasePaymentRead,
    PurchaseRead,
    PurchaseReceive,
)
from app.services.operations import (
    apply_stock_movement,
    create_purchase_code,
    create_purchase_installments,
    decimal_money,
    ensure_purchase_has_installments,
    pay_purchase_in_full,
    register_purchase_payment,
    reverse_purchase_payment,
)

router = APIRouter()


def _load_purchase(db: Session, purchase_id: int) -> Purchase | None:
    return db.scalar(
        select(Purchase)
        .where(Purchase.id == purchase_id)
        .options(
            selectinload(Purchase.supplier),
            selectinload(Purchase.items).selectinload(PurchaseItem.item),
            selectinload(Purchase.installments)
            .selectinload(PurchaseInstallment.payments)
            .selectinload(PurchasePayment.created_by_user),
        )
    )


def serialize_payment(payment: PurchasePayment) -> PurchasePaymentRead:
    return PurchasePaymentRead(
        id=payment.id,
        installment_id=payment.installment_id,
        amount=float(payment.amount),
        paid_at=payment.paid_at,
        notes=payment.notes,
        created_by_user_id=payment.created_by_user_id,
        created_by_user_name=payment.created_by_user.name if payment.created_by_user else None,
        reversed_at=payment.reversed_at,
        reversed_by_user_id=payment.reversed_by_user_id,
        created_at=payment.created_at,
    )


def serialize_installment(installment: PurchaseInstallment) -> PurchaseInstallmentRead:
    return PurchaseInstallmentRead(
        id=installment.id,
        purchase_id=installment.purchase_id,
        sequence=installment.sequence,
        amount=float(installment.amount),
        due_date=installment.due_date,
        paid_amount=float(installment.paid_amount),
        remaining_amount=float(decimal_money(installment.amount) - decimal_money(installment.paid_amount)),
        paid_at=installment.paid_at,
        payments=[serialize_payment(payment) for payment in installment.payments],
    )


def serialize_purchase(purchase: Purchase) -> PurchaseRead:
    installments = sorted(purchase.installments, key=lambda installment: installment.sequence)
    paid_total = sum(float(installment.paid_amount) for installment in installments)
    outstanding_total = float(purchase.total_value) - paid_total

    if purchase.paid_at:
        payment_status = "PAGO"
    elif purchase.received_at and any(
        installment.due_date < date.today() and float(installment.paid_amount) < float(installment.amount)
        for installment in installments
    ):
        payment_status = "VENCIDO"
    elif purchase.received_at:
        payment_status = "EM_ABERTO"
    else:
        payment_status = "PENDENTE"

    return PurchaseRead(
        id=purchase.id,
        code=purchase.code,
        supplier_id=purchase.supplier_id,
        supplier_name=purchase.supplier.legal_name,
        status=purchase.status,
        notes=purchase.notes,
        total_value=float(purchase.total_value),
        payment_due_date=purchase.payment_due_date,
        created_at=purchase.created_at,
        received_at=purchase.received_at,
        paid_at=purchase.paid_at,
        payment_status=payment_status,
        paid_total=paid_total,
        outstanding_total=outstanding_total,
        items=[
            PurchaseItemRead(
                id=item.id,
                purchase_id=item.purchase_id,
                item_id=item.item_id,
                quantity=float(item.quantity),
                unit_cost=float(item.unit_cost),
                total_cost=float(item.total_cost),
                item_name=item.item.name,
                item_sku=item.item.sku,
            )
            for item in purchase.items
        ],
        installments=[serialize_installment(installment) for installment in installments],
    )


@router.get("", response_model=list[PurchaseRead])
def list_purchases(
    status_filter: str | None = Query(default=None, alias="status"),
    supplier_id: int | None = Query(default=None),
    payment_status: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.FINANCEIRO)),
) -> list[PurchaseRead]:
    query = (
        select(Purchase)
        .options(
            selectinload(Purchase.supplier),
            selectinload(Purchase.items).selectinload(PurchaseItem.item),
            selectinload(Purchase.installments).selectinload(PurchaseInstallment.payments),
        )
        .order_by(Purchase.created_at.desc())
    )
    if status_filter:
        query = query.where(Purchase.status == status_filter)
    if supplier_id:
        query = query.where(Purchase.supplier_id == supplier_id)
    purchases = [serialize_purchase(purchase) for purchase in db.scalars(query)]
    if payment_status:
        purchases = [purchase for purchase in purchases if purchase.payment_status == payment_status]
    return purchases


@router.get("/{purchase_id}", response_model=PurchaseRead)
def get_purchase(
    purchase_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.FINANCEIRO)),
) -> PurchaseRead:
    purchase = _load_purchase(db, purchase_id)
    if not purchase:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Compra nao encontrada")
    return serialize_purchase(purchase)


@router.post("", response_model=PurchaseRead, status_code=status.HTTP_201_CREATED)
def create_purchase(
    payload: PurchaseCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR)),
) -> PurchaseRead:
    supplier = db.get(Supplier, payload.supplier_id)
    if not supplier:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fornecedor nao encontrado")
    if not payload.items:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="A compra precisa ter pelo menos um item")
    purchase = Purchase(
        code=create_purchase_code(db),
        supplier_id=payload.supplier_id,
        status=payload.status,
        notes=payload.notes,
        total_value=0,
        payment_due_date=payload.payment_due_date,
    )
    total_value = decimal_money(0)
    for item_payload in payload.items:
        inventory_item = db.get(InventoryItem, item_payload.item_id)
        if not inventory_item:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item de estoque nao encontrado")
        line_total = decimal_money(item_payload.quantity) * decimal_money(item_payload.unit_cost)
        purchase.items.append(
            PurchaseItem(
                item_id=item_payload.item_id,
                quantity=decimal_money(item_payload.quantity),
                unit_cost=decimal_money(item_payload.unit_cost),
                total_cost=line_total,
            )
        )
        total_value += line_total
    purchase.total_value = total_value
    db.add(purchase)
    db.commit()
    return serialize_purchase(_load_purchase(db, purchase.id))


@router.post("/{purchase_id}/receive", response_model=PurchaseRead)
def receive_purchase(
    purchase_id: int,
    payload: PurchaseReceive,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR)),
) -> PurchaseRead:
    purchase = _load_purchase(db, purchase_id)
    if not purchase:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Compra nao encontrada")
    if purchase.status == PurchaseStatus.RECEBIDO.value:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Compra ja recebida")

    for purchase_item in purchase.items:
        apply_stock_movement(
            db=db,
            item=purchase_item.item,
            movement_type=StockMovementType.ENTRY.value,
            quantity=float(purchase_item.quantity),
            unit_cost=float(purchase_item.unit_cost),
            notes=payload.notes or f"Recebimento da compra {purchase.code}",
            current_user=current_user,
        )
        purchase_item.item.default_cost = purchase_item.unit_cost
    purchase.status = PurchaseStatus.RECEBIDO.value
    purchase.received_at = datetime.now(timezone.utc)

    try:
        if payload.installments:
            create_purchase_installments(
                db=db,
                purchase=purchase,
                installments_payload=[
                    {"amount": installment.amount, "due_date": installment.due_date}
                    for installment in payload.installments
                ],
            )
        else:
            due_date = payload.due_date or purchase.payment_due_date or date.today()
            create_purchase_installments(
                db=db,
                purchase=purchase,
                installments_payload=[{"amount": float(purchase.total_value), "due_date": due_date}],
            )
    except ValueError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    db.commit()
    return serialize_purchase(_load_purchase(db, purchase.id))


@router.post("/{purchase_id}/pay", response_model=PurchaseRead)
def pay_purchase(
    purchase_id: int,
    payload: PurchasePay,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.FINANCEIRO)),
) -> PurchaseRead:
    purchase = _load_purchase(db, purchase_id)
    if not purchase:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Compra nao encontrada")
    if not purchase.received_at:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Receba a compra antes de quitar")
    if purchase.paid_at:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Compra ja quitada")

    ensure_purchase_has_installments(db, purchase)
    pay_purchase_in_full(db=db, purchase=purchase, current_user=current_user, paid_at=payload.paid_at, notes=payload.notes)
    db.commit()
    return serialize_purchase(_load_purchase(db, purchase.id))


@router.post(
    "/{purchase_id}/installments/{installment_id}/payments",
    response_model=PurchaseRead,
    status_code=status.HTTP_201_CREATED,
)
def create_installment_payment(
    purchase_id: int,
    installment_id: int,
    payload: PurchasePaymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.FINANCEIRO)),
) -> PurchaseRead:
    purchase = _load_purchase(db, purchase_id)
    if not purchase:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Compra nao encontrada")
    if not purchase.received_at:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Receba a compra antes de registrar pagamentos")
    installment = next((item for item in purchase.installments if item.id == installment_id), None)
    if not installment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Parcela nao encontrada")

    try:
        register_purchase_payment(
            db=db,
            purchase=purchase,
            installment=installment,
            amount=payload.amount,
            current_user=current_user,
            paid_at=payload.paid_at,
            notes=payload.notes,
        )
    except ValueError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    db.commit()
    return serialize_purchase(_load_purchase(db, purchase.id))


@router.post("/{purchase_id}/payments/{payment_id}/reverse", response_model=PurchaseRead)
def reverse_installment_payment(
    purchase_id: int,
    payment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.FINANCEIRO)),
) -> PurchaseRead:
    purchase = _load_purchase(db, purchase_id)
    if not purchase:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Compra nao encontrada")
    payment = db.scalar(
        select(PurchasePayment)
        .join(PurchaseInstallment, PurchasePayment.installment_id == PurchaseInstallment.id)
        .where(PurchasePayment.id == payment_id, PurchaseInstallment.purchase_id == purchase_id)
        .options(selectinload(PurchasePayment.installment))
    )
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pagamento nao encontrado")

    try:
        reverse_purchase_payment(db=db, purchase=purchase, payment=payment, current_user=current_user)
    except ValueError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    db.commit()
    return serialize_purchase(_load_purchase(db, purchase.id))
