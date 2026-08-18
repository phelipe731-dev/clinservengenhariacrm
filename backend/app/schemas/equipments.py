from datetime import date, datetime

from pydantic import BaseModel, Field


class EquipmentBase(BaseModel):
    customer_id: int
    unit_id: int | None = None
    name: str = Field(min_length=2, max_length=160)
    category: str = Field(min_length=2, max_length=120)
    manufacturer: str | None = None
    model: str | None = None
    serial_number: str | None = None
    asset_tag: str | None = None
    manufacture_year: int | None = None
    installation_date: date | None = None
    acquisition_date: date | None = None
    warranty_info: str | None = None
    supplier_name: str | None = None
    status: str = "ATIVO"
    notes: str | None = None
    manual_url: str | None = None


class EquipmentCreate(EquipmentBase):
    pass


class EquipmentUpdate(BaseModel):
    unit_id: int | None = None
    name: str | None = Field(default=None, min_length=2, max_length=160)
    category: str | None = None
    manufacturer: str | None = None
    model: str | None = None
    serial_number: str | None = None
    asset_tag: str | None = None
    manufacture_year: int | None = None
    installation_date: date | None = None
    acquisition_date: date | None = None
    warranty_info: str | None = None
    supplier_name: str | None = None
    status: str | None = None
    notes: str | None = None
    manual_url: str | None = None


class EquipmentRead(EquipmentBase):
    id: int
    created_at: datetime

    model_config = {"from_attributes": True}


class EquipmentDetail(EquipmentRead):
    customer_name: str
    unit_name: str | None
    open_work_orders_count: int
    demands_count: int
