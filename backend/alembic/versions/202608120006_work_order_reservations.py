"""work order reservations

Revision ID: 202608120006
Revises: 202608120005
Create Date: 2026-08-12 14:10:00
"""

from alembic import op
import sqlalchemy as sa


revision = "202608120006"
down_revision = "202608120005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("inventory_items", sa.Column("reserved_stock", sa.Numeric(12, 2), nullable=False, server_default="0"))
    op.alter_column("inventory_items", "reserved_stock", server_default=None)
    op.create_table(
        "work_order_reservations",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("work_order_id", sa.Integer(), nullable=False),
        sa.Column("item_id", sa.Integer(), nullable=False),
        sa.Column("quantity", sa.Numeric(12, 2), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("consumed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("released_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["item_id"], ["inventory_items.id"]),
        sa.ForeignKeyConstraint(["work_order_id"], ["work_orders.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_work_order_reservations_item_id"), "work_order_reservations", ["item_id"], unique=False)
    op.create_index(op.f("ix_work_order_reservations_work_order_id"), "work_order_reservations", ["work_order_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_work_order_reservations_work_order_id"), table_name="work_order_reservations")
    op.drop_index(op.f("ix_work_order_reservations_item_id"), table_name="work_order_reservations")
    op.drop_table("work_order_reservations")
    op.drop_column("inventory_items", "reserved_stock")
