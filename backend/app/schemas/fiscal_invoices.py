from datetime import datetime

from pydantic import BaseModel


class FiscalInvoiceRead(BaseModel):
    id: int
    work_order_id: int
    provider: str
    status: str
    service_description: str
    service_value: float
    tax_rate: float | None = None
    tax_value: float | None = None
    number: str | None = None
    series: str | None = None
    access_key: str | None = None
    protocol: str | None = None
    error_message: str | None = None
    issued_at: datetime | None = None
    authorized_at: datetime | None = None
    created_by_user_id: int | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class FiscalInvoiceCreateResponse(FiscalInvoiceRead):
    provider_request_xml: str | None = None
    provider_response_xml: str | None = None


class FiscalInvoicePreview(BaseModel):
    invoice_id: int
    is_valid: bool
    errors: list[str]
    warnings: list[str]
    provider_request_xml: str
    soap_preview_xml: str
