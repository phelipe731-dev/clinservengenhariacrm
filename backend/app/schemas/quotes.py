from datetime import date, datetime

from pydantic import BaseModel, Field


class QuoteItemBase(BaseModel):
    item_type: str = "SERVICO"
    description: str = Field(min_length=2, max_length=255)
    quantity: float = 1
    unit_cost: float = 0
    unit_price: float = 0
    discount_value: float = 0


class QuoteItemCreate(QuoteItemBase):
    pass


class QuoteItemRead(QuoteItemBase):
    id: int

    model_config = {"from_attributes": True}


class QuoteBase(BaseModel):
    customer_id: int
    work_order_id: int | None = None
    status: str = "RASCUNHO"
    valid_until: date | None = None
    lead_time: str | None = None
    notes: str | None = None
    payment_terms: str | None = None
    discount_value: float = 0
    items: list[QuoteItemCreate] = Field(min_length=1)


class QuoteCreate(QuoteBase):
    pass


class QuoteUpdate(BaseModel):
    status: str | None = None
    valid_until: date | None = None
    lead_time: str | None = None
    notes: str | None = None
    payment_terms: str | None = None
    discount_value: float | None = None
    items: list[QuoteItemCreate] | None = None


class QuoteRead(BaseModel):
    id: int
    code: str
    customer_id: int
    work_order_id: int | None
    status: str
    valid_until: date | None
    lead_time: str | None
    notes: str | None
    payment_terms: str | None
    subtotal: float
    discount_value: float
    total_value: float
    total_cost: float
    margin_percent: float
    created_at: datetime
    items: list[QuoteItemRead]

    model_config = {"from_attributes": True}


class QuoteDetail(QuoteRead):
    customer_name: str
    work_order_code: str | None = None
