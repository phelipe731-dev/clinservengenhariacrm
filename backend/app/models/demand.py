import enum
from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class DemandOrigin(str, enum.Enum):
    WHATSAPP = "WHATSAPP"
    TELEFONE = "TELEFONE"
    EMAIL = "EMAIL"
    PRESENCIAL = "PRESENCIAL"
    CONTRATO = "CONTRATO"
    PREVENTIVA = "PREVENTIVA"
    OUTRO = "OUTRO"


class DemandPriority(str, enum.Enum):
    BAIXA = "BAIXA"
    NORMAL = "NORMAL"
    ALTA = "ALTA"
    URGENTE = "URGENTE"


class DemandStatus(str, enum.Enum):
    NOVA = "NOVA"
    TRIAGEM = "TRIAGEM"
    AGENDADA = "AGENDADA"
    ATENDIMENTO = "ATENDIMENTO"
    AGUARDANDO_DIAGNOSTICO = "AGUARDANDO_DIAGNOSTICO"
    AGUARDANDO_ORCAMENTO = "AGUARDANDO_ORCAMENTO"
    AGUARDANDO_APROVACAO = "AGUARDANDO_APROVACAO"
    AGUARDANDO_PECA = "AGUARDANDO_PECA"
    EXECUCAO = "EXECUCAO"
    CONCLUIDA = "CONCLUIDA"
    CANCELADA = "CANCELADA"


class Demand(Base):
    __tablename__ = "demands"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(20), nullable=False, unique=True, index=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id"), nullable=False, index=True)
    unit_id: Mapped[int | None] = mapped_column(ForeignKey("customer_units.id"), nullable=True, index=True)
    equipment_id: Mapped[int | None] = mapped_column(ForeignKey("equipments.id"), nullable=True, index=True)
    requester_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    requester_phone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    origin: Mapped[str] = mapped_column(String(30), nullable=False, default=DemandOrigin.OUTRO.value)
    priority: Mapped[str] = mapped_column(String(20), nullable=False, default=DemandPriority.NORMAL.value)
    status: Mapped[str] = mapped_column(String(40), nullable=False, default=DemandStatus.NOVA.value)
    assigned_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    created_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    customer = relationship("Customer", back_populates="demands")
    unit = relationship("CustomerUnit")
    equipment = relationship("Equipment", back_populates="demands")
    assigned_user = relationship("User", foreign_keys=[assigned_user_id])
    created_by_user = relationship("User", foreign_keys=[created_by_user_id])
    schedule_entries = relationship("ScheduleEntry", back_populates="demand")
    work_orders = relationship("WorkOrder", back_populates="demand")
