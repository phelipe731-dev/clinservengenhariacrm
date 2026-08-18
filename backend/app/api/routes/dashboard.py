from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.db.session import get_db
from app.models.demand import Demand, DemandStatus
from app.models.inventory_item import InventoryItem
from app.models.purchase import Purchase
from app.models.quote import Quote, QuoteStatus
from app.models.schedule_entry import ScheduleEntry
from app.models.user import User, UserRole
from app.models.work_order_reservation import WorkOrderReservation
from app.models.work_order_part import WorkOrderPart
from app.models.work_order import WorkOrder, WorkOrderStatus
from app.schemas.dashboard import AttentionItem, DashboardMetric, DashboardResponse

router = APIRouter()


@router.get("", response_model=DashboardResponse)
def dashboard(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> DashboardResponse:
    open_demands = db.scalar(
        select(func.count(Demand.id)).where(Demand.status.not_in([DemandStatus.CONCLUIDA.value, DemandStatus.CANCELADA.value]))
    ) or 0
    today_visits = db.scalar(select(func.count(ScheduleEntry.id))) or 0
    open_work_orders = db.scalar(
        select(func.count(WorkOrder.id)).where(
            WorkOrder.status.not_in([WorkOrderStatus.CONCLUIDA.value, WorkOrderStatus.CANCELADA.value])
        )
    ) or 0
    waiting_quotes = db.scalar(
        select(func.count(Quote.id)).where(Quote.status.in_([QuoteStatus.RASCUNHO.value, QuoteStatus.ENVIADO.value]))
    ) or 0
    quote_pipeline_value = db.scalar(select(func.coalesce(func.sum(Quote.total_value), 0))) or 0
    parts_cost_total = db.scalar(select(func.coalesce(func.sum(WorkOrderPart.quantity * WorkOrderPart.unit_cost_snapshot), 0))) or 0
    parts_revenue_total = db.scalar(select(func.coalesce(func.sum(WorkOrderPart.quantity * WorkOrderPart.unit_price_snapshot), 0))) or 0
    gross_profit = float(parts_revenue_total) - float(parts_cost_total)
    open_payables_total = db.scalar(
        select(func.coalesce(func.sum(Purchase.total_value), 0)).where(Purchase.received_at.is_not(None), Purchase.paid_at.is_(None))
    ) or 0
    overdue_payables = db.scalar(
        select(func.count(Purchase.id)).where(
            Purchase.received_at.is_not(None),
            Purchase.paid_at.is_(None),
            Purchase.payment_due_date.is_not(None),
            Purchase.payment_due_date < date.today(),
        )
    ) or 0
    low_stock_items = list(
        db.scalars(
            select(InventoryItem)
            .where((InventoryItem.current_stock - InventoryItem.reserved_stock) <= InventoryItem.minimum_stock)
            .order_by((InventoryItem.minimum_stock - (InventoryItem.current_stock - InventoryItem.reserved_stock)).desc(), InventoryItem.name)
            .limit(5)
        )
    )
    active_reservations = db.scalar(
        select(func.count(WorkOrderReservation.id)).where(
            WorkOrderReservation.consumed_at.is_(None),
            WorkOrderReservation.released_at.is_(None),
        )
    ) or 0
    reserved_stock_total = db.scalar(select(func.coalesce(func.sum(InventoryItem.reserved_stock), 0))) or 0
    margin_percent = (gross_profit / float(parts_revenue_total) * 100) if float(parts_revenue_total) > 0 else 0

    attention_items = [
        AttentionItem(title="Fila operacional", detail="Acompanhe demandas, agenda, OS e orcamentos em um fluxo unico.", status="info")
    ]
    for item in low_stock_items:
        attention_items.append(
            AttentionItem(
                title=f"Estoque baixo · {item.name}",
                detail=f"Saldo {float(item.current_stock)} / minimo {float(item.minimum_stock)}",
                status="estoque",
            )
        )
    overdue_purchases = list(
        db.scalars(
            select(Purchase)
            .where(
                Purchase.received_at.is_not(None),
                Purchase.paid_at.is_(None),
                Purchase.payment_due_date.is_not(None),
                Purchase.payment_due_date < date.today(),
            )
            .order_by(Purchase.payment_due_date.asc(), Purchase.created_at.asc())
            .limit(3)
        )
    )
    for purchase in overdue_purchases:
        attention_items.append(
            AttentionItem(
                title=f"Compra vencida · {purchase.code}",
                detail=f"Fornecedor pendente desde {purchase.payment_due_date.isoformat()}",
                status="financeiro",
            )
        )
    active_reservation_items = list(
        db.scalars(
            select(WorkOrderReservation)
            .where(WorkOrderReservation.consumed_at.is_(None), WorkOrderReservation.released_at.is_(None))
            .order_by(WorkOrderReservation.created_at.desc())
            .limit(3)
        )
    )
    for reservation in active_reservation_items:
        attention_items.append(
            AttentionItem(
                title=f"Reserva ativa · OS #{reservation.work_order_id}",
                detail=f"{reservation.item.name} · qtd {float(reservation.quantity)}",
                status="estoque",
            )
        )
    return DashboardResponse(
        operational=[
            DashboardMetric(label="Demandas abertas", value=str(open_demands), tone="blue"),
            DashboardMetric(label="Atendimentos hoje", value=str(today_visits), tone="slate"),
            DashboardMetric(label="OS em andamento", value=str(open_work_orders), tone="yellow"),
            DashboardMetric(label="Itens com estoque baixo", value=str(len(low_stock_items)), tone="red" if low_stock_items else "green"),
            DashboardMetric(label="Reservas ativas", value=str(active_reservations), tone="blue" if active_reservations else "green"),
        ],
        commercial=[
            DashboardMetric(label="Orcamentos enviados", value=str(waiting_quotes), tone="blue"),
            DashboardMetric(label="Pendentes", value=str(waiting_quotes), tone="yellow"),
            DashboardMetric(label="Aprovados", value="0", tone="green"),
            DashboardMetric(label="Valor em orçamento", value=f"R$ {quote_pipeline_value}", tone="slate"),
        ],
        financial=[
            DashboardMetric(label="Faturamento do mes", value=f"R$ {quote_pipeline_value}", tone="green"),
            DashboardMetric(label="Compras em aberto", value=f"R$ {float(open_payables_total):.2f}", tone="yellow"),
            DashboardMetric(label="Compras vencidas", value=str(overdue_payables), tone="red"),
            DashboardMetric(label="Margem real OS", value=f"{margin_percent:.2f}%", tone="blue"),
            DashboardMetric(label="Estoque reservado", value=f"{float(reserved_stock_total):.2f}", tone="slate"),
        ],
        attention=attention_items,
    )
