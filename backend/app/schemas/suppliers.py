from datetime import datetime

from pydantic import BaseModel, Field


class SupplierBase(BaseModel):
    legal_name: str = Field(min_length=2, max_length=255)
    document: str | None = None
    contact_name: str | None = None
    vendor_name: str | None = None
    phone: str | None = None
    email: str | None = None
    address: str | None = None
    lead_time_days: int | None = None
    notes: str | None = None


class SupplierCreate(SupplierBase):
    pass


class SupplierRead(SupplierBase):
    id: int
    created_at: datetime

    model_config = {"from_attributes": True}
