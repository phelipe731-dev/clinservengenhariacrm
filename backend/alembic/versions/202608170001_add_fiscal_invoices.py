"""add fiscal invoices

Revision ID: 202608170001
Revises: 202608140001
Create Date: 2026-08-17 00:00:00.000000
"""

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "202608170001"
down_revision = "202608140001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "fiscal_invoices",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("work_order_id", sa.Integer(), sa.ForeignKey("work_orders.id"), nullable=False),
        sa.Column("provider", sa.String(length=80), nullable=False, server_default="CUBATAO_ISSWEB"),
        sa.Column("status", sa.String(length=40), nullable=False, server_default="RASCUNHO"),
        sa.Column("service_description", sa.Text(), nullable=False),
        sa.Column("service_value", sa.Numeric(12, 2), nullable=False, server_default="0"),
        sa.Column("tax_rate", sa.Numeric(8, 4), nullable=True),
        sa.Column("tax_value", sa.Numeric(12, 2), nullable=True),
        sa.Column("number", sa.String(length=40), nullable=True),
        sa.Column("series", sa.String(length=20), nullable=True),
        sa.Column("access_key", sa.String(length=80), nullable=True),
        sa.Column("protocol", sa.String(length=80), nullable=True),
        sa.Column("provider_request_xml", sa.Text(), nullable=True),
        sa.Column("provider_response_xml", sa.Text(), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("issued_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("authorized_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_by_user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index(op.f("ix_fiscal_invoices_work_order_id"), "fiscal_invoices", ["work_order_id"], unique=False)
    op.create_index(op.f("ix_fiscal_invoices_created_by_user_id"), "fiscal_invoices", ["created_by_user_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_fiscal_invoices_created_by_user_id"), table_name="fiscal_invoices")
    op.drop_index(op.f("ix_fiscal_invoices_work_order_id"), table_name="fiscal_invoices")
    op.drop_table("fiscal_invoices")
