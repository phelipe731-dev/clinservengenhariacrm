from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import get_current_user, require_roles
from app.db.session import get_db
from app.models.customer import Customer
from app.models.customer_unit import CustomerUnit
from app.models.demand import Demand
from app.models.equipment import Equipment
from app.models.user import User, UserRole
from app.schemas.demands import DemandCreate, DemandDetail, DemandRead, DemandUpdate
from app.services.operations import create_demand_code

router = APIRouter()


@router.get("", response_model=list[DemandRead])
def list_demands(
    q: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> list[Demand]:
    query = select(Demand).order_by(Demand.created_at.desc())
    if q:
        like = f"%{q.strip()}%"
        query = query.where(or_(Demand.code.ilike(like), Demand.title.ilike(like), Demand.requester_name.ilike(like)))
    if status_filter:
        query = query.where(Demand.status == status_filter)
    return list(db.scalars(query))


@router.post("", response_model=DemandRead, status_code=status.HTTP_201_CREATED)
def create_demand(
    payload: DemandCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO)),
) -> Demand:
    if not db.get(Customer, payload.customer_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente nao encontrado")
    if payload.unit_id and not db.get(CustomerUnit, payload.unit_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unidade nao encontrada")
    if payload.equipment_id and not db.get(Equipment, payload.equipment_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Equipamento nao encontrado")

    demand = Demand(**payload.model_dump(), code=create_demand_code(db), created_by_user_id=current_user.id)
    db.add(demand)
    db.commit()
    db.refresh(demand)
    return demand


@router.patch("/{demand_id}", response_model=DemandRead)
def update_demand(
    demand_id: int,
    payload: DemandUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO)),
) -> Demand:
    demand = db.get(Demand, demand_id)
    if not demand:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Demanda nao encontrada")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(demand, key, value)
    db.commit()
    db.refresh(demand)
    return demand


@router.get("/{demand_id}", response_model=DemandDetail)
def get_demand(
    demand_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> DemandDetail:
    demand = db.scalar(
        select(Demand)
        .where(Demand.id == demand_id)
        .options(
            selectinload(Demand.customer),
            selectinload(Demand.unit),
            selectinload(Demand.equipment),
            selectinload(Demand.assigned_user),
            selectinload(Demand.created_by_user),
        )
    )
    if not demand:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Demanda nao encontrada")
    return DemandDetail(
        **DemandRead.model_validate(demand).model_dump(),
        customer_name=demand.customer.legal_name,
        unit_name=demand.unit.name if demand.unit else None,
        equipment_name=demand.equipment.name if demand.equipment else None,
        assigned_user_name=demand.assigned_user.name if demand.assigned_user else None,
        created_by_user_name=demand.created_by_user.name if demand.created_by_user else None,
    )
