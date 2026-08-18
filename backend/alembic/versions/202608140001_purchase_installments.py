"""purchase installments and payments

Revision ID: 202608140001
Revises: 202608120006
Create Date: 2026-08-14 15:00:00
"""

from alembic import op
import sqlalchemy as sa


revision = "202608140001"
down_revision = "202608120006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "purchase_installments",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("purchase_id", sa.Integer(), nullable=False),
        sa.Column("sequence", sa.Integer(), nullable=False),
        sa.Column("amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("due_date", sa.Date(), nullable=False),
        sa.Column("paid_amount", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("paid_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["purchase_id"], ["purchases.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.alter_column("purchase_installments", "paid_amount", server_default=None)
    op.create_index(op.f("ix_purchase_installments_purchase_id"), "purchase_installments", ["purchase_id"], unique=False)

    op.create_table(
        "purchase_payments",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("installment_id", sa.Integer(), nullable=False),
        sa.Column("amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("paid_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_by_user_id", sa.Integer(), nullable=True),
        sa.Column("reversed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("reversed_by_user_id", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["installment_id"], ["purchase_installments.id"]),
        sa.ForeignKeyConstraint(["created_by_user_id"], ["users.id"]),
        sa.ForeignKeyConstraint(["reversed_by_user_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_purchase_payments_installment_id"), "purchase_payments", ["installment_id"], unique=False)
    op.create_index(op.f("ix_purchase_payments_created_by_user_id"), "purchase_payments", ["created_by_user_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_purchase_payments_created_by_user_id"), table_name="purchase_payments")
    op.drop_index(op.f("ix_purchase_payments_installment_id"), table_name="purchase_payments")
    op.drop_table("purchase_payments")
    op.drop_index(op.f("ix_purchase_installments_purchase_id"), table_name="purchase_installments")
    op.drop_table("purchase_installments")
