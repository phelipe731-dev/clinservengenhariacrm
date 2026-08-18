from datetime import datetime

from pydantic import BaseModel, Field


class InventoryItemBase(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    sku: str = Field(min_length=2, max_length=80)
    category: str | None = None
    manufacturer: str | None = None
    compatibility: str | None = None
    default_cost: float = 0
    default_price: float = 0
    current_stock: float = 0
    minimum_stock: float = 0
    location: str | None = None
    supplier_id: int | None = None
    unit: str | None = None
    notes: str | None = None


class InventoryItemCreate(InventoryItemBase):
    pass


class InventoryItemRead(InventoryItemBase):
    id: int
    is_active: bool
    created_at: datetime
    supplier_name: str | None = None
    reserved_stock: float = 0
    available_stock: float = 0

    model_config = {"from_attributes": True}


class StockMovementCreate(BaseModel):
    movement_type: str
    quantity: float = Field(gt=0)
    unit_cost: float | None = None
    notes: str | None = None
    allow_negative_stock: bool = False


class StockMovementRead(BaseModel):
    id: int
    item_id: int
    movement_type: str
    quantity: float
    unit_cost: float
    notes: str | None
    work_order_id: int | None
    created_by_user_id: int | None
    reversed_at: datetime | None = None
    reversed_by_user_id: int | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class WorkOrderPartCreate(BaseModel):
    item_id: int
    quantity: float = Field(gt=0)
    unit_price_snapshot: float | None = None
    notes: str | None = None
    allow_negative_stock: bool = False
    reservation_id: int | None = None


class WorkOrderPartRead(BaseModel):
    id: int
    work_order_id: int
    item_id: int
    quantity: float
    unit_cost_snapshot: float
    unit_price_snapshot: float
    notes: str | None
    reversed_at: datetime | None = None
    reversed_by_user_id: int | None = None
    created_at: datetime
    item_name: str
    item_sku: str

    model_config = {"from_attributes": True}


class WorkOrderReservationCreate(BaseModel):
    item_id: int
    quantity: float = Field(gt=0)
    notes: str | None = None


class WorkOrderReservationRead(BaseModel):
    id: int
    work_order_id: int
    item_id: int
    quantity: float
    notes: str | None
    created_at: datetime
    consumed_at: datetime | None
    released_at: datetime | None
    item_name: str
    item_sku: str

    model_config = {"from_attributes": True}


class InventoryItemDetail(InventoryItemRead):
    recent_movements: list[StockMovementRead]
