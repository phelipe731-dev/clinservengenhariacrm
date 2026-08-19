from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import require_roles
from app.db.session import get_db
from app.models.customer import Customer
from app.models.customer_unit import CustomerUnit
from app.models.demand import Demand
from app.models.equipment import Equipment
from app.models.inventory_item import InventoryItem
from app.models.user import User, UserRole
from app.models.work_order_part import WorkOrderPart
from app.models.work_order_reservation import WorkOrderReservation
from app.models.work_order import WorkOrder
from app.schemas.inventory import WorkOrderPartCreate, WorkOrderPartRead, WorkOrderReservationCreate, WorkOrderReservationRead
from app.schemas.work_orders import WorkOrderCreate, WorkOrderDetail, WorkOrderRead, WorkOrderUpdate
from app.services.docx import work_order_docx
from app.services.operations import (
    add_work_order_part,
    create_work_order_code,
    release_work_order_reservation,
    reverse_work_order_part,
    reserve_work_order_item,
    work_order_parts_status,
    work_orders_parts_status_map,
)
from app.services.pdf import work_order_pdf

router = APIRouter()


@router.get("", response_model=list[WorkOrderRead])
def list_work_orders(
    q: str | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> list[WorkOrderRead]:
    query = select(WorkOrder).order_by(WorkOrder.opened_at.desc())
    if q:
        like = f"%{q.strip()}%"
        query = query.where(or_(WorkOrder.code.ilike(like), WorkOrder.reported_issue.ilike(like)))
    work_orders = list(db.scalars(query))
    try:
        status_map = work_orders_parts_status_map(db, [work_order.id for work_order in work_orders])
    except Exception:
        status_map = {}
    return [
        WorkOrderRead(
            id=work_order.id,
            code=work_order.code,
            customer_id=work_order.customer_id,
            unit_id=work_order.unit_id,
            equipment_id=work_order.equipment_id,
            demand_id=work_order.demand_id,
            technician_id=work_order.technician_id,
            status=work_order.status,
            reported_issue=work_order.reported_issue,
            inspection_notes=work_order.inspection_notes,
            diagnosis=work_order.diagnosis,
            probable_cause=work_order.probable_cause,
            recommended_service=work_order.recommended_service,
            executed_service=work_order.executed_service,
            technical_notes=work_order.technical_notes,
            future_recommendations=work_order.future_recommendations,
            total_value=float(work_order.total_value or 0),
            opened_at=work_order.opened_at,
            service_date=work_order.service_date,
            concluded_at=work_order.concluded_at,
            parts_status=status_map.get(work_order.id, "SEM_PECAS"),
        )
        for work_order in work_orders
    ]


@router.post("", response_model=WorkOrderRead, status_code=status.HTTP_201_CREATED)
def create_work_order(
    payload: WorkOrderCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO)),
) -> WorkOrder:
    if not db.get(Customer, payload.customer_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente nao encontrado")
    if payload.unit_id and not db.get(CustomerUnit, payload.unit_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unidade nao encontrada")
    if payload.equipment_id and not db.get(Equipment, payload.equipment_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Equipamento nao encontrado")
    if payload.demand_id and not db.get(Demand, payload.demand_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Demanda nao encontrada")

    work_order = WorkOrder(**payload.model_dump(), code=create_work_order_code(db))
    db.add(work_order)
    db.commit()
    db.refresh(work_order)
    return work_order


@router.patch("/{work_order_id}", response_model=WorkOrderRead)
def update_work_order(
    work_order_id: int,
    payload: WorkOrderUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO)),
) -> WorkOrder:
    work_order = db.get(WorkOrder, work_order_id)
    if not work_order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="OS nao encontrada")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(work_order, key, value)
    db.commit()
    db.refresh(work_order)
    return work_order


@router.get("/{work_order_id}", response_model=WorkOrderDetail)
def get_work_order(
    work_order_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> WorkOrderDetail:
    work_order = db.scalar(
        select(WorkOrder)
        .where(WorkOrder.id == work_order_id)
        .options(
            selectinload(WorkOrder.customer),
            selectinload(WorkOrder.unit),
            selectinload(WorkOrder.equipment),
            selectinload(WorkOrder.technician),
            selectinload(WorkOrder.demand),
            selectinload(WorkOrder.parts).selectinload(WorkOrderPart.item),
            selectinload(WorkOrder.reservations).selectinload(WorkOrderReservation.item),
        )
    )
    if not work_order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="OS nao encontrada")
    active_parts = [part for part in work_order.parts if not part.reversed_at]
    parts_cost_total = sum(float(part.quantity) * float(part.unit_cost_snapshot) for part in active_parts)
    parts_revenue_total = sum(float(part.quantity) * float(part.unit_price_snapshot) for part in active_parts)
    reserved_parts_total = sum(float(reservation.quantity) * float(reservation.item.default_cost) for reservation in work_order.reservations if not reservation.consumed_at and not reservation.released_at)
    total_value = float(work_order.total_value or 0)
    gross_profit = total_value - parts_cost_total
    margin_percent_real = (gross_profit / total_value * 100) if total_value > 0 else 0
    has_active_reservation = any(not r.consumed_at and not r.released_at for r in work_order.reservations)
    parts_status = work_order_parts_status(
        has_active_reservation=has_active_reservation,
        has_applied_parts=bool(active_parts),
    )
    return WorkOrderDetail(
        id=work_order.id,
        code=work_order.code,
        customer_id=work_order.customer_id,
        unit_id=work_order.unit_id,
        equipment_id=work_order.equipment_id,
        demand_id=work_order.demand_id,
        technician_id=work_order.technician_id,
        status=work_order.status,
        reported_issue=work_order.reported_issue,
        inspection_notes=work_order.inspection_notes,
        diagnosis=work_order.diagnosis,
        probable_cause=work_order.probable_cause,
        recommended_service=work_order.recommended_service,
        executed_service=work_order.executed_service,
        technical_notes=work_order.technical_notes,
        future_recommendations=work_order.future_recommendations,
        total_value=total_value,
        opened_at=work_order.opened_at,
        service_date=work_order.service_date,
        concluded_at=work_order.concluded_at,
        customer_name=work_order.customer.legal_name,
        unit_name=work_order.unit.name if work_order.unit else None,
        equipment_name=work_order.equipment.name if work_order.equipment else None,
        technician_name=work_order.technician.name if work_order.technician else None,
        demand_code=work_order.demand.code if work_order.demand else None,
        parts_cost_total=parts_cost_total,
        parts_revenue_total=parts_revenue_total,
        gross_profit=gross_profit,
        margin_percent_real=margin_percent_real,
        reserved_parts_total=reserved_parts_total,
        parts_status=parts_status,
    )


@router.get("/{work_order_id}/parts", response_model=list[WorkOrderPartRead])
def list_work_order_parts(
    work_order_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> list[WorkOrderPartRead]:
    work_order = db.scalar(
        select(WorkOrder)
        .where(WorkOrder.id == work_order_id)
        .options(selectinload(WorkOrder.parts).selectinload(WorkOrderPart.item))
    )
    if not work_order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="OS nao encontrada")
    return [
        WorkOrderPartRead(
            id=part.id,
            work_order_id=part.work_order_id,
            item_id=part.item_id,
            quantity=float(part.quantity),
            unit_cost_snapshot=float(part.unit_cost_snapshot),
            unit_price_snapshot=float(part.unit_price_snapshot),
            notes=part.notes,
            reversed_at=part.reversed_at,
            reversed_by_user_id=part.reversed_by_user_id,
            created_at=part.created_at,
            item_name=part.item.name if part.item else f"Item #{part.item_id}",
            item_sku=part.item.sku if part.item else "-",
        )
        for part in work_order.parts
    ]


@router.get("/{work_order_id}/reservations", response_model=list[WorkOrderReservationRead])
def list_work_order_reservations(
    work_order_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> list[WorkOrderReservationRead]:
    work_order = db.scalar(
        select(WorkOrder)
        .where(WorkOrder.id == work_order_id)
        .options(selectinload(WorkOrder.reservations).selectinload(WorkOrderReservation.item))
    )
    if not work_order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="OS nao encontrada")
    return [
        WorkOrderReservationRead(
            id=reservation.id,
            work_order_id=reservation.work_order_id,
            item_id=reservation.item_id,
            quantity=float(reservation.quantity),
            notes=reservation.notes,
            created_at=reservation.created_at,
            consumed_at=reservation.consumed_at,
            released_at=reservation.released_at,
            item_name=reservation.item.name,
            item_sku=reservation.item.sku,
        )
        for reservation in work_order.reservations
    ]


@router.post("/{work_order_id}/reservations", response_model=WorkOrderReservationRead, status_code=status.HTTP_201_CREATED)
def create_work_order_reservation(
    work_order_id: int,
    payload: WorkOrderReservationCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO)),
) -> WorkOrderReservationRead:
    work_order = db.get(WorkOrder, work_order_id)
    if not work_order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="OS nao encontrada")
    item = db.get(InventoryItem, payload.item_id)
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item de estoque nao encontrado")
    try:
        reservation = reserve_work_order_item(db=db, work_order=work_order, item=item, quantity=payload.quantity, notes=payload.notes)
    except ValueError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    db.commit()
    db.refresh(reservation)
    db.refresh(item)
    return WorkOrderReservationRead(
        id=reservation.id,
        work_order_id=reservation.work_order_id,
        item_id=reservation.item_id,
        quantity=float(reservation.quantity),
        notes=reservation.notes,
        created_at=reservation.created_at,
        consumed_at=reservation.consumed_at,
        released_at=reservation.released_at,
        item_name=item.name,
        item_sku=item.sku,
    )


@router.post("/{work_order_id}/parts", response_model=WorkOrderPartRead, status_code=status.HTTP_201_CREATED)
def create_work_order_part(
    work_order_id: int,
    payload: WorkOrderPartCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO)),
) -> WorkOrderPartRead:
    work_order = db.get(WorkOrder, work_order_id)
    if not work_order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="OS nao encontrada")
    item = db.get(InventoryItem, payload.item_id)
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item de estoque nao encontrado")
    reservation = None
    if payload.reservation_id:
        reservation = db.scalar(
            select(WorkOrderReservation)
            .where(WorkOrderReservation.id == payload.reservation_id, WorkOrderReservation.work_order_id == work_order_id)
        )
        if not reservation:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reserva nao encontrada")
    if payload.allow_negative_stock and current_user.role != UserRole.ADMIN:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Apenas ADMIN pode permitir estoque negativo")
    try:
        part = add_work_order_part(
            db=db,
            work_order=work_order,
            item=item,
            quantity=payload.quantity,
            current_user=current_user,
            unit_price_snapshot=payload.unit_price_snapshot,
            notes=payload.notes,
            allow_negative_stock=payload.allow_negative_stock,
            reservation=reservation,
        )
    except ValueError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    db.commit()
    db.refresh(part)
    db.refresh(item)
    return WorkOrderPartRead(
        id=part.id,
        work_order_id=part.work_order_id,
        item_id=part.item_id,
        quantity=float(part.quantity),
        unit_cost_snapshot=float(part.unit_cost_snapshot),
        unit_price_snapshot=float(part.unit_price_snapshot),
        notes=part.notes,
        reversed_at=part.reversed_at,
        reversed_by_user_id=part.reversed_by_user_id,
        created_at=part.created_at,
        item_name=item.name,
        item_sku=item.sku,
    )


@router.post("/{work_order_id}/parts/{part_id}/reverse", response_model=WorkOrderPartRead)
def reverse_work_order_part_route(
    work_order_id: int,
    part_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO)),
) -> WorkOrderPartRead:
    part = db.scalar(
        select(WorkOrderPart)
        .where(WorkOrderPart.id == part_id, WorkOrderPart.work_order_id == work_order_id)
        .options(selectinload(WorkOrderPart.item))
    )
    if not part:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Peca nao encontrada")
    try:
        reverse_work_order_part(db=db, part=part, current_user=current_user)
    except ValueError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    db.commit()
    db.refresh(part)
    return WorkOrderPartRead(
        id=part.id,
        work_order_id=part.work_order_id,
        item_id=part.item_id,
        quantity=float(part.quantity),
        unit_cost_snapshot=float(part.unit_cost_snapshot),
        unit_price_snapshot=float(part.unit_price_snapshot),
        notes=part.notes,
        reversed_at=part.reversed_at,
        reversed_by_user_id=part.reversed_by_user_id,
        created_at=part.created_at,
        item_name=part.item.name,
        item_sku=part.item.sku,
    )


@router.post("/{work_order_id}/reservations/{reservation_id}/release", response_model=WorkOrderReservationRead)
def release_reservation(
    work_order_id: int,
    reservation_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO)),
) -> WorkOrderReservationRead:
    reservation = db.scalar(
        select(WorkOrderReservation)
        .where(WorkOrderReservation.id == reservation_id, WorkOrderReservation.work_order_id == work_order_id)
        .options(selectinload(WorkOrderReservation.item))
    )
    if not reservation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reserva nao encontrada")
    try:
        release_work_order_reservation(reservation.item, reservation)
    except ValueError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    db.commit()
    db.refresh(reservation)
    return WorkOrderReservationRead(
        id=reservation.id,
        work_order_id=reservation.work_order_id,
        item_id=reservation.item_id,
        quantity=float(reservation.quantity),
        notes=reservation.notes,
        created_at=reservation.created_at,
        consumed_at=reservation.consumed_at,
        released_at=reservation.released_at,
        item_name=reservation.item.name,
        item_sku=reservation.item.sku,
    )


@router.get("/{work_order_id}/pdf")
def get_work_order_pdf(
    work_order_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> Response:
    work_order = db.scalar(
        select(WorkOrder)
        .where(WorkOrder.id == work_order_id)
        .options(selectinload(WorkOrder.customer), selectinload(WorkOrder.equipment), selectinload(WorkOrder.technician))
    )
    if not work_order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="OS nao encontrada")
    return Response(
        content=work_order_pdf(work_order),
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{work_order.code}.pdf"'},
    )


@router.get("/{work_order_id}/docx")
def get_work_order_docx(
    work_order_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> Response:
    work_order = db.scalar(
        select(WorkOrder)
        .where(WorkOrder.id == work_order_id)
        .options(
            selectinload(WorkOrder.customer),
            selectinload(WorkOrder.unit),
            selectinload(WorkOrder.equipment),
            selectinload(WorkOrder.technician),
            selectinload(WorkOrder.parts).selectinload(WorkOrderPart.item),
            selectinload(WorkOrder.fiscal_invoices),
        )
    )
    if not work_order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="OS nao encontrada")
    return Response(
        content=work_order_docx(work_order),
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f'attachment; filename="{work_order.code}.docx"'},
    )
