from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class InventoryItem(Base):
    __tablename__ = "inventory_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    sku: Mapped[str] = mapped_column(String(80), nullable=False, unique=True, index=True)
    category: Mapped[str | None] = mapped_column(String(120), nullable=True)
    manufacturer: Mapped[str | None] = mapped_column(String(120), nullable=True)
    compatibility: Mapped[str | None] = mapped_column(Text, nullable=True)
    default_cost: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    default_price: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    current_stock: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    reserved_stock: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    minimum_stock: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    location: Mapped[str | None] = mapped_column(String(120), nullable=True)
    supplier_id: Mapped[int | None] = mapped_column(ForeignKey("suppliers.id"), nullable=True, index=True)
    unit: Mapped[str | None] = mapped_column(String(40), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )

    supplier = relationship("Supplier", back_populates="inventory_items")
    stock_movements = relationship("StockMovement", back_populates="item", cascade="all, delete-orphan")
    work_order_parts = relationship("WorkOrderPart", back_populates="item")
    reservations = relationship("WorkOrderReservation", back_populates="item")
