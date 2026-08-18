"""phase1 operations

Revision ID: 202608120002
Revises: 202608120001
Create Date: 2026-08-12 09:20:00.000000
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "202608120002"
down_revision: str | None = "202608120001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "customers",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("legal_name", sa.String(length=255), nullable=False),
        sa.Column("trade_name", sa.String(length=255), nullable=True),
        sa.Column("document", sa.String(length=18), nullable=False),
        sa.Column("state_registration", sa.String(length=30), nullable=True),
        sa.Column("municipal_registration", sa.String(length=30), nullable=True),
        sa.Column("phone", sa.String(length=30), nullable=True),
        sa.Column("email", sa.String(length=255), nullable=True),
        sa.Column("address", sa.String(length=255), nullable=True),
        sa.Column("city", sa.String(length=120), nullable=True),
        sa.Column("state", sa.String(length=2), nullable=True),
        sa.Column("zip_code", sa.String(length=12), nullable=True),
        sa.Column("contact_name", sa.String(length=160), nullable=True),
        sa.Column("contact_phone", sa.String(length=30), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("customer_type", sa.String(length=30), nullable=False),
        sa.Column("retains_iss", sa.Boolean(), nullable=False),
        sa.Column("default_tax_rate", sa.String(length=20), nullable=True),
        sa.Column("tax_city", sa.String(length=120), nullable=True),
        sa.Column("tax_collection_city", sa.String(length=120), nullable=True),
        sa.Column("retains_ir", sa.Boolean(), nullable=False),
        sa.Column("retains_inss", sa.Boolean(), nullable=False),
        sa.Column("retains_pis", sa.Boolean(), nullable=False),
        sa.Column("retains_cofins", sa.Boolean(), nullable=False),
        sa.Column("retains_csll", sa.Boolean(), nullable=False),
        sa.Column("fiscal_notes", sa.Text(), nullable=True),
        sa.Column("payment_documents", sa.Text(), nullable=True),
        sa.Column("average_payment_term", sa.String(length=120), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_customers_document", "customers", ["document"], unique=True)
    op.create_index("ix_customers_legal_name", "customers", ["legal_name"], unique=False)

    op.create_table(
        "customer_units",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("customer_id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("address", sa.String(length=255), nullable=True),
        sa.Column("contact_name", sa.String(length=160), nullable=True),
        sa.Column("phone", sa.String(length=30), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["customer_id"], ["customers.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_customer_units_customer_id", "customer_units", ["customer_id"], unique=False)

    op.create_table(
        "equipments",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("customer_id", sa.Integer(), nullable=False),
        sa.Column("unit_id", sa.Integer(), nullable=True),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("category", sa.String(length=120), nullable=False),
        sa.Column("manufacturer", sa.String(length=120), nullable=True),
        sa.Column("model", sa.String(length=120), nullable=True),
        sa.Column("serial_number", sa.String(length=120), nullable=True),
        sa.Column("asset_tag", sa.String(length=120), nullable=True),
        sa.Column("manufacture_year", sa.Integer(), nullable=True),
        sa.Column("installation_date", sa.Date(), nullable=True),
        sa.Column("acquisition_date", sa.Date(), nullable=True),
        sa.Column("warranty_info", sa.String(length=120), nullable=True),
        sa.Column("supplier_name", sa.String(length=160), nullable=True),
        sa.Column("status", sa.String(length=30), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("manual_url", sa.String(length=255), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["customer_id"], ["customers.id"]),
        sa.ForeignKeyConstraint(["unit_id"], ["customer_units.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_equipments_customer_id", "equipments", ["customer_id"], unique=False)
    op.create_index("ix_equipments_name", "equipments", ["name"], unique=False)
    op.create_index("ix_equipments_serial_number", "equipments", ["serial_number"], unique=True)
    op.create_index("ix_equipments_unit_id", "equipments", ["unit_id"], unique=False)

    op.create_table(
        "demands",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("code", sa.String(length=20), nullable=False),
        sa.Column("customer_id", sa.Integer(), nullable=False),
        sa.Column("unit_id", sa.Integer(), nullable=True),
        sa.Column("equipment_id", sa.Integer(), nullable=True),
        sa.Column("requester_name", sa.String(length=160), nullable=True),
        sa.Column("requester_phone", sa.String(length=30), nullable=True),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("origin", sa.String(length=30), nullable=False),
        sa.Column("priority", sa.String(length=20), nullable=False),
        sa.Column("status", sa.String(length=40), nullable=False),
        sa.Column("assigned_user_id", sa.Integer(), nullable=True),
        sa.Column("created_by_user_id", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["assigned_user_id"], ["users.id"]),
        sa.ForeignKeyConstraint(["created_by_user_id"], ["users.id"]),
        sa.ForeignKeyConstraint(["customer_id"], ["customers.id"]),
        sa.ForeignKeyConstraint(["equipment_id"], ["equipments.id"]),
        sa.ForeignKeyConstraint(["unit_id"], ["customer_units.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_demands_code", "demands", ["code"], unique=True)
    op.create_index("ix_demands_created_by_user_id", "demands", ["created_by_user_id"], unique=False)
    op.create_index("ix_demands_customer_id", "demands", ["customer_id"], unique=False)
    op.create_index("ix_demands_equipment_id", "demands", ["equipment_id"], unique=False)
    op.create_index("ix_demands_title", "demands", ["title"], unique=False)
    op.create_index("ix_demands_unit_id", "demands", ["unit_id"], unique=False)
    op.create_index("ix_demands_assigned_user_id", "demands", ["assigned_user_id"], unique=False)

    op.create_table(
        "schedule_entries",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("customer_id", sa.Integer(), nullable=False),
        sa.Column("unit_id", sa.Integer(), nullable=True),
        sa.Column("equipment_id", sa.Integer(), nullable=True),
        sa.Column("demand_id", sa.Integer(), nullable=True),
        sa.Column("technician_id", sa.Integer(), nullable=True),
        sa.Column("visit_type", sa.String(length=30), nullable=False),
        sa.Column("status", sa.String(length=30), nullable=False),
        sa.Column("start_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("end_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("address", sa.String(length=255), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["customer_id"], ["customers.id"]),
        sa.ForeignKeyConstraint(["demand_id"], ["demands.id"]),
        sa.ForeignKeyConstraint(["equipment_id"], ["equipments.id"]),
        sa.ForeignKeyConstraint(["technician_id"], ["users.id"]),
        sa.ForeignKeyConstraint(["unit_id"], ["customer_units.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_schedule_entries_customer_id", "schedule_entries", ["customer_id"], unique=False)
    op.create_index("ix_schedule_entries_demand_id", "schedule_entries", ["demand_id"], unique=False)
    op.create_index("ix_schedule_entries_equipment_id", "schedule_entries", ["equipment_id"], unique=False)
    op.create_index("ix_schedule_entries_start_at", "schedule_entries", ["start_at"], unique=False)
    op.create_index("ix_schedule_entries_technician_id", "schedule_entries", ["technician_id"], unique=False)
    op.create_index("ix_schedule_entries_unit_id", "schedule_entries", ["unit_id"], unique=False)

    op.create_table(
        "work_orders",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("code", sa.String(length=20), nullable=False),
        sa.Column("customer_id", sa.Integer(), nullable=False),
        sa.Column("unit_id", sa.Integer(), nullable=True),
        sa.Column("equipment_id", sa.Integer(), nullable=True),
        sa.Column("demand_id", sa.Integer(), nullable=True),
        sa.Column("technician_id", sa.Integer(), nullable=True),
        sa.Column("status", sa.String(length=40), nullable=False),
        sa.Column("reported_issue", sa.Text(), nullable=True),
        sa.Column("inspection_notes", sa.Text(), nullable=True),
        sa.Column("diagnosis", sa.Text(), nullable=True),
        sa.Column("probable_cause", sa.Text(), nullable=True),
        sa.Column("recommended_service", sa.Text(), nullable=True),
        sa.Column("executed_service", sa.Text(), nullable=True),
        sa.Column("technical_notes", sa.Text(), nullable=True),
        sa.Column("future_recommendations", sa.Text(), nullable=True),
        sa.Column("total_value", sa.Numeric(12, 2), nullable=False),
        sa.Column("opened_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("service_date", sa.DateTime(timezone=True), nullable=True),
        sa.Column("concluded_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["customer_id"], ["customers.id"]),
        sa.ForeignKeyConstraint(["demand_id"], ["demands.id"]),
        sa.ForeignKeyConstraint(["equipment_id"], ["equipments.id"]),
        sa.ForeignKeyConstraint(["technician_id"], ["users.id"]),
        sa.ForeignKeyConstraint(["unit_id"], ["customer_units.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_work_orders_code", "work_orders", ["code"], unique=True)
    op.create_index("ix_work_orders_customer_id", "work_orders", ["customer_id"], unique=False)
    op.create_index("ix_work_orders_demand_id", "work_orders", ["demand_id"], unique=False)
    op.create_index("ix_work_orders_equipment_id", "work_orders", ["equipment_id"], unique=False)
    op.create_index("ix_work_orders_opened_at", "work_orders", ["opened_at"], unique=False)
    op.create_index("ix_work_orders_technician_id", "work_orders", ["technician_id"], unique=False)
    op.create_index("ix_work_orders_unit_id", "work_orders", ["unit_id"], unique=False)

    op.create_table(
        "quotes",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("code", sa.String(length=20), nullable=False),
        sa.Column("customer_id", sa.Integer(), nullable=False),
        sa.Column("work_order_id", sa.Integer(), nullable=True),
        sa.Column("status", sa.String(length=30), nullable=False),
        sa.Column("valid_until", sa.Date(), nullable=True),
        sa.Column("lead_time", sa.String(length=120), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("payment_terms", sa.Text(), nullable=True),
        sa.Column("subtotal", sa.Numeric(12, 2), nullable=False),
        sa.Column("discount_value", sa.Numeric(12, 2), nullable=False),
        sa.Column("total_value", sa.Numeric(12, 2), nullable=False),
        sa.Column("total_cost", sa.Numeric(12, 2), nullable=False),
        sa.Column("margin_percent", sa.Numeric(12, 2), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["customer_id"], ["customers.id"]),
        sa.ForeignKeyConstraint(["work_order_id"], ["work_orders.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_quotes_code", "quotes", ["code"], unique=True)
    op.create_index("ix_quotes_customer_id", "quotes", ["customer_id"], unique=False)
    op.create_index("ix_quotes_work_order_id", "quotes", ["work_order_id"], unique=False)

    op.create_table(
        "quote_items",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("quote_id", sa.Integer(), nullable=False),
        sa.Column("item_type", sa.String(length=30), nullable=False),
        sa.Column("description", sa.String(length=255), nullable=False),
        sa.Column("quantity", sa.Numeric(12, 2), nullable=False),
        sa.Column("unit_cost", sa.Numeric(12, 2), nullable=False),
        sa.Column("unit_price", sa.Numeric(12, 2), nullable=False),
        sa.Column("discount_value", sa.Numeric(12, 2), nullable=False),
        sa.ForeignKeyConstraint(["quote_id"], ["quotes.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_quote_items_quote_id", "quote_items", ["quote_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_quote_items_quote_id", table_name="quote_items")
    op.drop_table("quote_items")
    op.drop_index("ix_quotes_work_order_id", table_name="quotes")
    op.drop_index("ix_quotes_customer_id", table_name="quotes")
    op.drop_index("ix_quotes_code", table_name="quotes")
    op.drop_table("quotes")
    op.drop_index("ix_work_orders_unit_id", table_name="work_orders")
    op.drop_index("ix_work_orders_technician_id", table_name="work_orders")
    op.drop_index("ix_work_orders_opened_at", table_name="work_orders")
    op.drop_index("ix_work_orders_equipment_id", table_name="work_orders")
    op.drop_index("ix_work_orders_demand_id", table_name="work_orders")
    op.drop_index("ix_work_orders_customer_id", table_name="work_orders")
    op.drop_index("ix_work_orders_code", table_name="work_orders")
    op.drop_table("work_orders")
    op.drop_index("ix_schedule_entries_unit_id", table_name="schedule_entries")
    op.drop_index("ix_schedule_entries_technician_id", table_name="schedule_entries")
    op.drop_index("ix_schedule_entries_start_at", table_name="schedule_entries")
    op.drop_index("ix_schedule_entries_equipment_id", table_name="schedule_entries")
    op.drop_index("ix_schedule_entries_demand_id", table_name="schedule_entries")
    op.drop_index("ix_schedule_entries_customer_id", table_name="schedule_entries")
    op.drop_table("schedule_entries")
    op.drop_index("ix_demands_assigned_user_id", table_name="demands")
    op.drop_index("ix_demands_unit_id", table_name="demands")
    op.drop_index("ix_demands_title", table_name="demands")
    op.drop_index("ix_demands_equipment_id", table_name="demands")
    op.drop_index("ix_demands_customer_id", table_name="demands")
    op.drop_index("ix_demands_created_by_user_id", table_name="demands")
    op.drop_index("ix_demands_code", table_name="demands")
    op.drop_table("demands")
    op.drop_index("ix_equipments_unit_id", table_name="equipments")
    op.drop_index("ix_equipments_serial_number", table_name="equipments")
    op.drop_index("ix_equipments_name", table_name="equipments")
    op.drop_index("ix_equipments_customer_id", table_name="equipments")
    op.drop_table("equipments")
    op.drop_index("ix_customer_units_customer_id", table_name="customer_units")
    op.drop_table("customer_units")
    op.drop_index("ix_customers_legal_name", table_name="customers")
    op.drop_index("ix_customers_document", table_name="customers")
    op.drop_table("customers")
