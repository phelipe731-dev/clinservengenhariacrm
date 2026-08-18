from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import require_roles
from app.db.session import get_db
from app.models.customer import Customer
from app.models.customer_unit import CustomerUnit
from app.models.demand import Demand
from app.models.equipment import Equipment
from app.models.schedule_entry import ScheduleEntry
from app.models.user import User, UserRole
from app.schemas.schedule import ScheduleEntryCreate, ScheduleEntryDetail, ScheduleEntryRead, ScheduleEntryUpdate

router = APIRouter()


@router.get("", response_model=list[ScheduleEntryRead])
def list_schedule_entries(
    technician_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> list[ScheduleEntry]:
    query = select(ScheduleEntry).order_by(ScheduleEntry.start_at.desc())
    if technician_id:
        query = query.where(ScheduleEntry.technician_id == technician_id)
    return list(db.scalars(query))


@router.post("", response_model=ScheduleEntryRead, status_code=status.HTTP_201_CREATED)
def create_schedule_entry(
    payload: ScheduleEntryCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO)),
) -> ScheduleEntry:
    if not db.get(Customer, payload.customer_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente nao encontrado")
    if payload.unit_id and not db.get(CustomerUnit, payload.unit_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unidade nao encontrada")
    if payload.equipment_id and not db.get(Equipment, payload.equipment_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Equipamento nao encontrado")
    if payload.demand_id and not db.get(Demand, payload.demand_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Demanda nao encontrada")

    entry = ScheduleEntry(**payload.model_dump())
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@router.patch("/{entry_id}", response_model=ScheduleEntryRead)
def update_schedule_entry(
    entry_id: int,
    payload: ScheduleEntryUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO)),
) -> ScheduleEntry:
    entry = db.get(ScheduleEntry, entry_id)
    if not entry:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agenda nao encontrada")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(entry, key, value)
    db.commit()
    db.refresh(entry)
    return entry


@router.get("/{entry_id}", response_model=ScheduleEntryDetail)
def get_schedule_entry(
    entry_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN, UserRole.GESTOR, UserRole.TECNICO, UserRole.FINANCEIRO)),
) -> ScheduleEntryDetail:
    entry = db.scalar(
        select(ScheduleEntry)
        .where(ScheduleEntry.id == entry_id)
        .options(
            selectinload(ScheduleEntry.customer),
            selectinload(ScheduleEntry.unit),
            selectinload(ScheduleEntry.equipment),
            selectinload(ScheduleEntry.technician),
            selectinload(ScheduleEntry.demand),
        )
    )
    if not entry:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agenda nao encontrada")
    return ScheduleEntryDetail(
        **ScheduleEntryRead.model_validate(entry).model_dump(),
        customer_name=entry.customer.legal_name,
        unit_name=entry.unit.name if entry.unit else None,
        equipment_name=entry.equipment.name if entry.equipment else None,
        technician_name=entry.technician.name if entry.technician else None,
        demand_code=entry.demand.code if entry.demand else None,
    )
