"""purchase payment tracking

Revision ID: 202608120005
Revises: 202608120004
Create Date: 2026-08-12 12:30:00
"""

from alembic import op
import sqlalchemy as sa


revision = "202608120005"
down_revision = "202608120004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("purchases", sa.Column("payment_due_date", sa.Date(), nullable=True))
    op.add_column("purchases", sa.Column("paid_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("purchases", "paid_at")
    op.drop_column("purchases", "payment_due_date")
