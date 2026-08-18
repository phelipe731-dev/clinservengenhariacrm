import enum
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class CustomerType(str, enum.Enum):
    EMPRESA_PRIVADA = "EMPRESA_PRIVADA"
    ORGAO_PUBLICO = "ORGAO_PUBLICO"
    CLINICA = "CLINICA"
    HOSPITAL = "HOSPITAL"
    CONSULTORIO = "CONSULTORIO"
    OUTRO = "OUTRO"


class Customer(Base):
    __tablename__ = "customers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    legal_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    trade_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    document: Mapped[str] = mapped_column(String(18), nullable=False, unique=True, index=True)
    state_registration: Mapped[str | None] = mapped_column(String(30), nullable=True)
    municipal_registration: Mapped[str | None] = mapped_column(String(30), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    address: Mapped[str | None] = mapped_column(String(255), nullable=True)
    city: Mapped[str | None] = mapped_column(String(120), nullable=True)
    state: Mapped[str | None] = mapped_column(String(2), nullable=True)
    zip_code: Mapped[str | None] = mapped_column(String(12), nullable=True)
    contact_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    contact_phone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    customer_type: Mapped[str] = mapped_column(String(30), nullable=False, default=CustomerType.OUTRO.value)
    retains_iss: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    default_tax_rate: Mapped[str | None] = mapped_column(String(20), nullable=True)
    tax_city: Mapped[str | None] = mapped_column(String(120), nullable=True)
    tax_collection_city: Mapped[str | None] = mapped_column(String(120), nullable=True)
    retains_ir: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    retains_inss: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    retains_pis: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    retains_cofins: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    retains_csll: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    fiscal_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    payment_documents: Mapped[str | None] = mapped_column(Text, nullable=True)
    average_payment_term: Mapped[str | None] = mapped_column(String(120), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    units = relationship("CustomerUnit", back_populates="customer", cascade="all, delete-orphan")
    equipments = relationship("Equipment", back_populates="customer")
    demands = relationship("Demand", back_populates="customer")
    work_orders = relationship("WorkOrder", back_populates="customer")
    quotes = relationship("Quote", back_populates="customer")
