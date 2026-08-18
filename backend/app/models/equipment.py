import enum
from datetime import date, datetime, timezone

from sqlalchemy import Date, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class EquipmentStatus(str, enum.Enum):
    ATIVO = "ATIVO"
    INATIVO = "INATIVO"
    EM_MANUTENCAO = "EM_MANUTENCAO"
    AGUARDANDO_PECA = "AGUARDANDO_PECA"
    CONDENADO = "CONDENADO"
    SUBSTITUIDO = "SUBSTITUIDO"


class Equipment(Base):
    __tablename__ = "equipments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id"), nullable=False, index=True)
    unit_id: Mapped[int | None] = mapped_column(ForeignKey("customer_units.id"), nullable=True, index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(120), nullable=False)
    manufacturer: Mapped[str | None] = mapped_column(String(120), nullable=True)
    model: Mapped[str | None] = mapped_column(String(120), nullable=True)
    serial_number: Mapped[str | None] = mapped_column(String(120), nullable=True, unique=True, index=True)
    asset_tag: Mapped[str | None] = mapped_column(String(120), nullable=True)
    manufacture_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    installation_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    acquisition_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    warranty_info: Mapped[str | None] = mapped_column(String(120), nullable=True)
    supplier_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    status: Mapped[str] = mapped_column(String(30), nullable=False, default=EquipmentStatus.ATIVO.value)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    manual_url: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )

    customer = relationship("Customer", back_populates="equipments")
    unit = relationship("CustomerUnit", back_populates="equipments")
    demands = relationship("Demand", back_populates="equipment")
    work_orders = relationship("WorkOrder", back_populates="equipment")
