"""add reversal columns to work order parts and stock movements

Revision ID: 202608180001
Revises: 202608170001
Create Date: 2026-08-18 00:00:00.000000
"""

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "202608180001"
down_revision = "202608170001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("work_order_parts", sa.Column("reversed_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("work_order_parts", sa.Column("reversed_by_user_id", sa.Integer(), nullable=True))
    op.create_foreign_key(
        "fk_work_order_parts_reversed_by_user_id_users",
        "work_order_parts",
        "users",
        ["reversed_by_user_id"],
        ["id"],
    )
    op.create_index(op.f("ix_work_order_parts_reversed_by_user_id"), "work_order_parts", ["reversed_by_user_id"], unique=False)

    op.add_column("stock_movements", sa.Column("reversed_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("stock_movements", sa.Column("reversed_by_user_id", sa.Integer(), nullable=True))
    op.create_foreign_key(
        "fk_stock_movements_reversed_by_user_id_users",
        "stock_movements",
        "users",
        ["reversed_by_user_id"],
        ["id"],
    )
    op.create_index(op.f("ix_stock_movements_reversed_by_user_id"), "stock_movements", ["reversed_by_user_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_stock_movements_reversed_by_user_id"), table_name="stock_movements")
    op.drop_constraint("fk_stock_movements_reversed_by_user_id_users", "stock_movements", type_="foreignkey")
    op.drop_column("stock_movements", "reversed_by_user_id")
    op.drop_column("stock_movements", "reversed_at")

    op.drop_index(op.f("ix_work_order_parts_reversed_by_user_id"), table_name="work_order_parts")
    op.drop_constraint("fk_work_order_parts_reversed_by_user_id_users", "work_order_parts", type_="foreignkey")
    op.drop_column("work_order_parts", "reversed_by_user_id")
    op.drop_column("work_order_parts", "reversed_at")
