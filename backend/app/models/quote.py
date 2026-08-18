import enum
from datetime import date, datetime, timezone

from sqlalchemy import Date, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class QuoteStatus(str, enum.Enum):
    RASCUNHO = "RASCUNHO"
    ENVIADO = "ENVIADO"
    VISUALIZADO = "VISUALIZADO"
    APROVADO = "APROVADO"
    RECUSADO = "RECUSADO"
    EXPIRADO = "EXPIRADO"


class QuoteItemType(str, enum.Enum):
    PRODUTO = "PRODUTO"
    PECA = "PECA"
    SERVICO = "SERVICO"
    MAO_DE_OBRA = "MAO_DE_OBRA"
    DESLOCAMENTO = "DESLOCAMENTO"


class Quote(Base):
    __tablename__ = "quotes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(20), nullable=False, unique=True, index=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id"), nullable=False, index=True)
    work_order_id: Mapped[int | None] = mapped_column(ForeignKey("work_orders.id"), nullable=True, index=True)
    status: Mapped[str] = mapped_column(String(30), nullable=False, default=QuoteStatus.RASCUNHO.value)
    valid_until: Mapped[date | None] = mapped_column(Date, nullable=True)
    lead_time: Mapped[str | None] = mapped_column(String(120), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    payment_terms: Mapped[str | None] = mapped_column(Text, nullable=True)
    subtotal: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    discount_value: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    total_value: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    total_cost: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    margin_percent: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )

    customer = relationship("Customer", back_populates="quotes")
    work_order = relationship("WorkOrder", back_populates="quotes")
    items = relationship("QuoteItem", back_populates="quote", cascade="all, delete-orphan")


class QuoteItem(Base):
    __tablename__ = "quote_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    quote_id: Mapped[int] = mapped_column(ForeignKey("quotes.id"), nullable=False, index=True)
    item_type: Mapped[str] = mapped_column(String(30), nullable=False, default=QuoteItemType.SERVICO.value)
    description: Mapped[str] = mapped_column(String(255), nullable=False)
    quantity: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False, default=1)
    unit_cost: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    unit_price: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    discount_value: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False, default=0)

    quote = relationship("Quote", back_populates="items")
