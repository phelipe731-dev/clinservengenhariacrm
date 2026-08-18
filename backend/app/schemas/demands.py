from datetime import datetime

from pydantic import BaseModel, Field


class DemandBase(BaseModel):
    customer_id: int
    unit_id: int | None = None
    equipment_id: int | None = None
    requester_name: str | None = None
    requester_phone: str | None = None
    title: str = Field(min_length=2, max_length=255)
    description: str | None = None
    origin: str = "OUTRO"
    priority: str = "NORMAL"
    status: str = "NOVA"
    assigned_user_id: int | None = None


class DemandCreate(DemandBase):
    pass


class DemandUpdate(BaseModel):
    unit_id: int | None = None
    equipment_id: int | None = None
    requester_name: str | None = None
    requester_phone: str | None = None
    title: str | None = Field(default=None, min_length=2, max_length=255)
    description: str | None = None
    origin: str | None = None
    priority: str | None = None
    status: str | None = None
    assigned_user_id: int | None = None


class DemandRead(DemandBase):
    id: int
    code: str
    created_by_user_id: int | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class DemandDetail(DemandRead):
    customer_name: str
    unit_name: str | None = None
    equipment_name: str | None = None
    assigned_user_name: str | None = None
    created_by_user_name: str | None = None
