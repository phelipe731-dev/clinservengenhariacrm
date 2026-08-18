import enum
from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class ScheduleType(str, enum.Enum):
    VISITA_TECNICA = "VISITA_TECNICA"
    CORRETIVA = "CORRETIVA"
    PREVENTIVA = "PREVENTIVA"
    INSTALACAO = "INSTALACAO"
    RETIRADA = "RETIRADA"
    ENTREGA = "ENTREGA"
    VISTORIA = "VISTORIA"


class ScheduleStatus(str, enum.Enum):
    AGENDADO = "AGENDADO"
    EM_ANDAMENTO = "EM_ANDAMENTO"
    CONCLUIDO = "CONCLUIDO"
    CANCELADO = "CANCELADO"


class ScheduleEntry(Base):
    __tablename__ = "schedule_entries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id"), nullable=False, index=True)
    unit_id: Mapped[int | None] = mapped_column(ForeignKey("customer_units.id"), nullable=True, index=True)
    equipment_id: Mapped[int | None] = mapped_column(ForeignKey("equipments.id"), nullable=True, index=True)
    demand_id: Mapped[int | None] = mapped_column(ForeignKey("demands.id"), nullable=True, index=True)
    technician_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    visit_type: Mapped[str] = mapped_column(String(30), nullable=False, default=ScheduleType.VISITA_TECNICA.value)
    status: Mapped[str] = mapped_column(String(30), nullable=False, default=ScheduleStatus.AGENDADO.value)
    start_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    end_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    address: Mapped[str | None] = mapped_column(String(255), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )

    customer = relationship("Customer")
    unit = relationship("CustomerUnit")
    equipment = relationship("Equipment")
    demand = relationship("Demand", back_populates="schedule_entries")
    technician = relationship("User")
