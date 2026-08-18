from datetime import datetime

from pydantic import BaseModel


class WorkOrderBase(BaseModel):
    customer_id: int
    unit_id: int | None = None
    equipment_id: int | None = None
    demand_id: int | None = None
    technician_id: int | None = None
    status: str = "ABERTA"
    reported_issue: str | None = None
    inspection_notes: str | None = None
    diagnosis: str | None = None
    probable_cause: str | None = None
    recommended_service: str | None = None
    executed_service: str | None = None
    technical_notes: str | None = None
    future_recommendations: str | None = None
    total_value: float = 0
    service_date: datetime | None = None
    concluded_at: datetime | None = None


class WorkOrderCreate(WorkOrderBase):
    pass


class WorkOrderUpdate(BaseModel):
    technician_id: int | None = None
    status: str | None = None
    reported_issue: str | None = None
    inspection_notes: str | None = None
    diagnosis: str | None = None
    probable_cause: str | None = None
    recommended_service: str | None = None
    executed_service: str | None = None
    technical_notes: str | None = None
    future_recommendations: str | None = None
    total_value: float | None = None
    service_date: datetime | None = None
    concluded_at: datetime | None = None


class WorkOrderRead(WorkOrderBase):
    id: int
    code: str
    opened_at: datetime
    parts_status: str = "SEM_PECAS"

    model_config = {"from_attributes": True}


class WorkOrderDetail(WorkOrderRead):
    customer_name: str
    unit_name: str | None = None
    equipment_name: str | None = None
    technician_name: str | None = None
    demand_code: str | None = None
    parts_cost_total: float = 0
    parts_revenue_total: float = 0
    gross_profit: float = 0
    margin_percent_real: float = 0
    reserved_parts_total: float = 0
