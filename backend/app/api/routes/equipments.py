from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import require_roles
from app.db.session import get_db
from app.models.customer import Customer
from app.models.customer_unit import CustomerUnit
from app.models.demand import Demand
from app.models.equipment import Equipment
from app.models.user import User, UserRole
from app.models.work_order import WorkOrder, WorkOrderStatus
from app.schemas.equipments import EquipmentCreate, EquipmentDetail, EquipmentRead, EquipmentUpdate

router = APIRouter()


@router.get("", response_model=list[EquipmentRead])
def list_equipments(
    q: str | None = Query(default=None),
    customer_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> list[Equipment]:
    query = select(Equipment).order_by(Equipment.name)
    if q:
        like = f"%{q.strip()}%"
        query = query.where(
            or_(Equipment.name.ilike(like), Equipment.serial_number.ilike(like), Equipment.asset_tag.ilike(like))
        )
    if customer_id:
        query = query.where(Equipment.customer_id == customer_id)
    return list(db.scalars(query))


@router.post("", response_model=EquipmentRead, status_code=status.HTTP_201_CREATED)
def create_equipment(
    payload: EquipmentCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR)),
) -> Equipment:
    if not db.get(Customer, payload.customer_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente nao encontrado")
    if payload.unit_id and not db.get(CustomerUnit, payload.unit_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unidade nao encontrada")
    equipment = Equipment(**payload.model_dump())
    db.add(equipment)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Numero de serie ja cadastrado") from exc
    db.refresh(equipment)
    return equipment


@router.get("/{equipment_id}", response_model=EquipmentDetail)
def get_equipment(
    equipment_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> EquipmentDetail:
    equipment = db.get(Equipment, equipment_id)
    if not equipment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Equipamento nao encontrado")
    return EquipmentDetail(
        **EquipmentRead.model_validate(equipment).model_dump(),
        customer_name=equipment.customer.legal_name,
        unit_name=equipment.unit.name if equipment.unit else None,
        open_work_orders_count=db.scalar(
            select(func.count(WorkOrder.id)).where(
                WorkOrder.equipment_id == equipment_id,
                WorkOrder.status.not_in([WorkOrderStatus.CONCLUIDA.value, WorkOrderStatus.CANCELADA.value]),
            )
        )
        or 0,
        demands_count=db.scalar(select(func.count(Demand.id)).where(Demand.equipment_id == equipment_id)) or 0,
    )


@router.patch("/{equipment_id}", response_model=EquipmentRead)
def update_equipment(
    equipment_id: int,
    payload: EquipmentUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR)),
) -> Equipment:
    equipment = db.get(Equipment, equipment_id)
    if not equipment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Equipamento nao encontrado")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(equipment, key, value)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Numero de serie ja cadastrado") from exc
    db.refresh(equipment)
    return equipment
