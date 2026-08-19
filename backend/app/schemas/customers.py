from datetime import datetime

from pydantic import BaseModel, EmailStr, Field


class CustomerBase(BaseModel):
    legal_name: str = Field(min_length=2, max_length=255)
    trade_name: str | None = None
    document: str = Field(min_length=11, max_length=18)
    state_registration: str | None = None
    municipal_registration: str | None = None
    phone: str | None = None
    email: EmailStr | None = None
    address: str | None = None
    city: str | None = None
    state: str | None = Field(default=None, min_length=2, max_length=2)
    zip_code: str | None = None
    contact_name: str | None = None
    contact_phone: str | None = None
    notes: str | None = None
    customer_type: str = "OUTRO"
    retains_iss: bool = False
    default_tax_rate: str | None = None
    tax_city: str | None = None
    tax_collection_city: str | None = None
    retains_ir: bool = False
    retains_inss: bool = False
    retains_pis: bool = False
    retains_cofins: bool = False
    retains_csll: bool = False
    fiscal_notes: str | None = None
    payment_documents: str | None = None
    average_payment_term: str | None = None


class CustomerCreate(CustomerBase):
    pass


class CustomerUpdate(BaseModel):
    legal_name: str | None = Field(default=None, min_length=2, max_length=255)
    trade_name: str | None = None
    phone: str | None = None
    email: EmailStr | None = None
    address: str | None = None
    city: str | None = None
    state: str | None = Field(default=None, min_length=2, max_length=2)
    zip_code: str | None = None
    contact_name: str | None = None
    contact_phone: str | None = None
    notes: str | None = None
    customer_type: str | None = None
    retains_iss: bool | None = None
    default_tax_rate: str | None = None
    tax_city: str | None = None
    tax_collection_city: str | None = None
    retains_ir: bool | None = None
    retains_inss: bool | None = None
    retains_pis: bool | None = None
    retains_cofins: bool | None = None
    retains_csll: bool | None = None
    fiscal_notes: str | None = None
    payment_documents: str | None = None
    average_payment_term: str | None = None
    is_active: bool | None = None


class CustomerRead(CustomerBase):
    id: int
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class CustomerDetail(CustomerRead):
    units_count: int
    equipments_count: int
    open_demands_count: int
    open_work_orders_count: int


class CustomerUnitCreate(BaseModel):
    customer_id: int
    name: str = Field(min_length=2, max_length=160)
    address: str | None = None
    contact_name: str | None = None
    phone: str | None = None
    notes: str | None = None


class CustomerUnitUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    address: str | None = None
    contact_name: str | None = None
    phone: str | None = None
    notes: str | None = None


class CustomerUnitRead(CustomerUnitCreate):
    id: int
    created_at: datetime

    model_config = {"from_attributes": True}
