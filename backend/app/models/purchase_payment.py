from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, Numeric, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class PurchasePayment(Base):
    """Lancamento individual de baixa (total ou parcial) de uma parcela de compra.
    Preserva historico completo - uma reversao marca `reversed_at`/`reversed_by_user_id`
    em vez de apagar o registro."""

    __tablename__ = "purchase_payments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    installment_id: Mapped[int] = mapped_column(ForeignKey("purchase_installments.id"), nullable=False, index=True)
    amount: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    paid_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    reversed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    reversed_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )

    installment = relationship("PurchaseInstallment", back_populates="payments")
    created_by_user = relationship("User", foreign_keys=[created_by_user_id])
    reversed_by_user = relationship("User", foreign_keys=[reversed_by_user_id])
