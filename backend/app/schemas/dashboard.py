from pydantic import BaseModel


class DashboardMetric(BaseModel):
    label: str
    value: str
    tone: str


class AttentionItem(BaseModel):
    title: str
    detail: str
    status: str


class DashboardResponse(BaseModel):
    operational: list[DashboardMetric]
    commercial: list[DashboardMetric]
    financial: list[DashboardMetric]
    attention: list[AttentionItem]
