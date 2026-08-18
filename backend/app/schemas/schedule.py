from datetime import datetime

from pydantic import BaseModel, Field


class ScheduleEntryBase(BaseModel):
    title: str = Field(min_length=2, max_length=255)
    customer_id: int
    unit_id: int | None = None
    equipment_id: int | None = None
    demand_id: int | None = None
    technician_id: int | None = None
    visit_type: str = "VISITA_TECNICA"
    status: str = "AGENDADO"
    start_at: datetime
    end_at: datetime | None = None
    address: str | None = None
    notes: str | None = None


class ScheduleEntryCreate(ScheduleEntryBase):
    pass


class ScheduleEntryUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=255)
    technician_id: int | None = None
    visit_type: str | None = None
    status: str | None = None
    start_at: datetime | None = None
    end_at: datetime | None = None
    address: str | None = None
    notes: str | None = None


class ScheduleEntryRead(ScheduleEntryBase):
    id: int
    created_at: datetime

    model_config = {"from_attributes": True}


class ScheduleEntryDetail(ScheduleEntryRead):
    customer_name: str
    unit_name: str | None = None
    equipment_name: str | None = None
    technician_name: str | None = None
    demand_code: str | None = None
