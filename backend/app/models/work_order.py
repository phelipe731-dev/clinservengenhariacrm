import enum
from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class WorkOrderStatus(str, enum.Enum):
    ABERTA = "ABERTA"
    DIAGNOSTICO = "DIAGNOSTICO"
    ORCAMENTO = "ORCAMENTO"
    AGUARDANDO_APROVACAO = "AGUARDANDO_APROVACAO"
    APROVADA = "APROVADA"
    AGUARDANDO_PECA = "AGUARDANDO_PECA"
    EXECUCAO = "EXECUCAO"
    CONCLUIDA = "CONCLUIDA"
    CANCELADA = "CANCELADA"


class WorkOrderPartsStatus(str, enum.Enum):
    """Estado derivado do ciclo de pecas da OS - nao substitui `status`, so descreve
    onde a OS esta em relacao a reserva/consumo de pecas de estoque."""

    SEM_PECAS = "SEM_PECAS"
    PECA_RESERVADA = "PECA_RESERVADA"
    AGUARDANDO_CONSUMO = "AGUARDANDO_CONSUMO"
    PECA_APLICADA = "PECA_APLICADA"


class WorkOrder(Base):
    __tablename__ = "work_orders"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(20), nullable=False, unique=True, index=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id"), nullable=False, index=True)
    unit_id: Mapped[int | None] = mapped_column(ForeignKey("customer_units.id"), nullable=True, index=True)
    equipment_id: Mapped[int | None] = mapped_column(ForeignKey("equipments.id"), nullable=True, index=True)
    demand_id: Mapped[int | None] = mapped_column(ForeignKey("demands.id"), nullable=True, index=True)
    technician_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    status: Mapped[str] = mapped_column(String(40), nullable=False, default=WorkOrderStatus.ABERTA.value)
    reported_issue: Mapped[str | None] = mapped_column(Text, nullable=True)
    inspection_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    diagnosis: Mapped[str | None] = mapped_column(Text, nullable=True)
    probable_cause: Mapped[str | None] = mapped_column(Text, nullable=True)
    recommended_service: Mapped[str | None] = mapped_column(Text, nullable=True)
    executed_service: Mapped[str | None] = mapped_column(Text, nullable=True)
    technical_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    future_recommendations: Mapped[str | None] = mapped_column(Text, nullable=True)
    total_value: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    opened_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )
    service_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    concluded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    customer = relationship("Customer", back_populates="work_orders")
    unit = relationship("CustomerUnit")
    equipment = relationship("Equipment", back_populates="work_orders")
    demand = relationship("Demand", back_populates="work_orders")
    technician = relationship("User")
    quotes = relationship("Quote", back_populates="work_order")
    parts = relationship("WorkOrderPart", back_populates="work_order", cascade="all, delete-orphan")
    stock_movements = relationship("StockMovement", back_populates="work_order")
    reservations = relationship("WorkOrderReservation", back_populates="work_order", cascade="all, delete-orphan")
    fiscal_invoices = relationship("FiscalInvoice", back_populates="work_order", cascade="all, delete-orphan")
