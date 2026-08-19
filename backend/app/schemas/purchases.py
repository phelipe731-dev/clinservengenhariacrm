from datetime import date, datetime

from pydantic import BaseModel, Field


class PurchaseItemCreate(BaseModel):
    item_id: int
    quantity: float = Field(gt=0)
    unit_cost: float = Field(ge=0)


class PurchaseItemRead(BaseModel):
    id: int
    purchase_id: int
    item_id: int
    quantity: float
    unit_cost: float
    total_cost: float
    item_name: str
    item_sku: str


class PurchaseCreate(BaseModel):
    supplier_id: int
    status: str = "COTACAO"
    notes: str | None = None
    payment_due_date: date | None = None
    items: list[PurchaseItemCreate] = Field(min_length=1)


class PurchaseInstallmentCreate(BaseModel):
    amount: float = Field(gt=0)
    due_date: date


class PurchasePaymentCreate(BaseModel):
    amount: float = Field(gt=0)
    paid_at: datetime | None = None
    notes: str | None = None


class PurchasePaymentRead(BaseModel):
    id: int
    installment_id: int
    amount: float
    paid_at: datetime
    notes: str | None
    created_by_user_id: int | None
    created_by_user_name: str | None = None
    reversed_at: datetime | None
    reversed_by_user_id: int | None
    created_at: datetime

    model_config = {"from_attributes": True}


class PurchaseInstallmentRead(BaseModel):
    id: int
    purchase_id: int
    sequence: int
    amount: float
    due_date: date
    paid_amount: float
    remaining_amount: float
    paid_at: datetime | None
    payments: list[PurchasePaymentRead] = []

    model_config = {"from_attributes": True}


class PurchaseRead(BaseModel):
    id: int
    code: str
    supplier_id: int
    supplier_name: str
    status: str
    notes: str | None
    total_value: float
    payment_due_date: date | None
    created_at: datetime
    received_at: datetime | None
    paid_at: datetime | None
    payment_status: str
    paid_total: float = 0
    outstanding_total: float = 0
    items: list[PurchaseItemRead]
    installments: list[PurchaseInstallmentRead] = []


class PurchaseReceive(BaseModel):
    notes: str | None = None
    due_date: date | None = None
    installments: list[PurchaseInstallmentCreate] | None = None


class PurchasePay(BaseModel):
    paid_at: datetime | None = None
    notes: str | None = None
