from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import require_roles
from app.db.session import get_db
from app.models.customer import Customer
from app.models.customer_unit import CustomerUnit
from app.models.demand import Demand, DemandStatus
from app.models.equipment import Equipment
from app.models.user import User, UserRole
from app.models.work_order import WorkOrder, WorkOrderStatus
from app.schemas.customers import (
    CustomerCreate,
    CustomerDetail,
    CustomerRead,
    CustomerUnitCreate,
    CustomerUnitRead,
    CustomerUnitUpdate,
    CustomerUpdate,
)
from app.services.operations import normalize_document

router = APIRouter()


@router.get("", response_model=list[CustomerRead])
def list_customers(
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> list[Customer]:
    query = select(Customer).order_by(Customer.legal_name)
    if q:
        like = f"%{q.strip()}%"
        query = query.where(or_(Customer.legal_name.ilike(like), Customer.trade_name.ilike(like), Customer.document.ilike(like)))
    return list(db.scalars(query))


@router.post("", response_model=CustomerRead, status_code=status.HTTP_201_CREATED)
def create_customer(
    payload: CustomerCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR)),
) -> Customer:
    customer = Customer(**payload.model_dump())
    customer.document = normalize_document(payload.document)
    db.add(customer)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Cliente com este documento ja existe") from exc
    db.refresh(customer)
    return customer


@router.get("/{customer_id}", response_model=CustomerDetail)
def get_customer(
    customer_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> CustomerDetail:
    customer = db.get(Customer, customer_id)
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente nao encontrado")
    return CustomerDetail(
        **CustomerRead.model_validate(customer).model_dump(),
        units_count=db.scalar(select(func.count(CustomerUnit.id)).where(CustomerUnit.customer_id == customer_id)) or 0,
        equipments_count=db.scalar(select(func.count(Equipment.id)).where(Equipment.customer_id == customer_id)) or 0,
        open_demands_count=db.scalar(
            select(func.count(Demand.id)).where(
                Demand.customer_id == customer_id, Demand.status.not_in([DemandStatus.CONCLUIDA.value, DemandStatus.CANCELADA.value])
            )
        )
        or 0,
        open_work_orders_count=db.scalar(
            select(func.count(WorkOrder.id)).where(
                WorkOrder.customer_id == customer_id,
                WorkOrder.status.not_in([WorkOrderStatus.CONCLUIDA.value, WorkOrderStatus.CANCELADA.value]),
            )
        )
        or 0,
    )


@router.patch("/{customer_id}", response_model=CustomerRead)
def update_customer(
    customer_id: int,
    payload: CustomerUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR)),
) -> Customer:
    customer = db.get(Customer, customer_id)
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente nao encontrado")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(customer, key, value)
    db.commit()
    db.refresh(customer)
    return customer


@router.get("/{customer_id}/units", response_model=list[CustomerUnitRead])
def list_customer_units(
    customer_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> list[CustomerUnit]:
    return list(db.scalars(select(CustomerUnit).where(CustomerUnit.customer_id == customer_id).order_by(CustomerUnit.name)))


@router.post("/units", response_model=CustomerUnitRead, status_code=status.HTTP_201_CREATED)
def create_customer_unit(
    payload: CustomerUnitCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR)),
) -> CustomerUnit:
    customer = db.get(Customer, payload.customer_id)
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente nao encontrado")
    unit = CustomerUnit(**payload.model_dump())
    db.add(unit)
    db.commit()
    db.refresh(unit)
    return unit


@router.patch("/units/{unit_id}", response_model=CustomerUnitRead)
def update_customer_unit(
    unit_id: int,
    payload: CustomerUnitUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR)),
) -> CustomerUnit:
    unit = db.get(CustomerUnit, unit_id)
    if not unit:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unidade nao encontrada")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(unit, key, value)
    db.commit()
    db.refresh(unit)
    return unit
