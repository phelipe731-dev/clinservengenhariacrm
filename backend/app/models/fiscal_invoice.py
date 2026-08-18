import enum
from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class FiscalInvoiceStatus(str, enum.Enum):
    RASCUNHO = "RASCUNHO"
    PENDENTE_ENVIO = "PENDENTE_ENVIO"
    AUTORIZADA = "AUTORIZADA"
    REJEITADA = "REJEITADA"
    CANCELADA = "CANCELADA"
    ERRO = "ERRO"


class FiscalInvoice(Base):
    __tablename__ = "fiscal_invoices"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    work_order_id: Mapped[int] = mapped_column(ForeignKey("work_orders.id"), nullable=False, index=True)
    provider: Mapped[str] = mapped_column(String(80), nullable=False, default="CUBATAO_ISSWEB")
    status: Mapped[str] = mapped_column(String(40), nullable=False, default=FiscalInvoiceStatus.RASCUNHO.value)
    service_description: Mapped[str] = mapped_column(Text, nullable=False)
    service_value: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    tax_rate: Mapped[float | None] = mapped_column(Numeric(8, 4), nullable=True)
    tax_value: Mapped[float | None] = mapped_column(Numeric(12, 2), nullable=True)
    number: Mapped[str | None] = mapped_column(String(40), nullable=True)
    series: Mapped[str | None] = mapped_column(String(20), nullable=True)
    access_key: Mapped[str | None] = mapped_column(String(80), nullable=True)
    protocol: Mapped[str | None] = mapped_column(String(80), nullable=True)
    provider_request_xml: Mapped[str | None] = mapped_column(Text, nullable=True)
    provider_response_xml: Mapped[str | None] = mapped_column(Text, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    issued_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    authorized_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )

    work_order = relationship("WorkOrder", back_populates="fiscal_invoices")
    created_by_user = relationship("User", foreign_keys=[created_by_user_id])
