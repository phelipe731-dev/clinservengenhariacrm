from datetime import date, timedelta

from app.models.inventory_item import InventoryItem
from app.services.fiscal import nfse_password_hash

def auth_header(client, email: str) -> dict[str, str]:
    response = client.post("/api/auth/login", json={"email": email, "password": "password123"})
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_nfse_password_hash_matches_smarapd_example():
    assert nfse_password_hash("1234") == "cRDtpNCeBiql5KOQsKVyrA0sAiA="


def test_admin_creates_supplier_and_inventory_item(client):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    supplier = client.post(
        "/api/suppliers",
        json={"legal_name": "Dental Parts", "document": "11.222.333/0001-44", "lead_time_days": 7},
        headers=admin_headers,
    )
    assert supplier.status_code == 201

    item = client.post(
        "/api/inventory",
        json={
            "name": "Pressostato Schulz",
            "sku": "PRS-001",
            "category": "Peca",
            "default_cost": 120,
            "default_price": 220,
            "current_stock": 5,
            "minimum_stock": 2,
            "supplier_id": supplier.json()["id"],
            "unit": "un",
        },
        headers=admin_headers,
    )
    assert item.status_code == 201
    assert item.json()["supplier_name"] == "Dental Parts"


def test_work_order_part_consumes_stock_and_preserves_snapshot(client, db_session):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    customer = client.post(
        "/api/customers",
        json={"legal_name": "Clinica Estoque", "document": "12.999.000/0001-11", "customer_type": "CLINICA"},
        headers=admin_headers,
    ).json()
    item = client.post(
        "/api/inventory",
        json={
            "name": "Valvula de Seguranca",
            "sku": "VALV-001",
            "default_cost": 80,
            "default_price": 180,
            "current_stock": 3,
            "minimum_stock": 1,
        },
        headers=admin_headers,
    ).json()
    work_order = client.post(
        "/api/work-orders",
        json={"customer_id": customer["id"], "reported_issue": "Teste estoque"},
        headers=auth_header(client, "tecnico@clinserv.com.br"),
    ).json()

    part = client.post(
        f"/api/work-orders/{work_order['id']}/parts",
        json={"item_id": item["id"], "quantity": 2, "unit_price_snapshot": 190},
        headers=auth_header(client, "tecnico@clinserv.com.br"),
    )
    assert part.status_code == 201
    assert part.json()["unit_cost_snapshot"] == 80.0
    assert part.json()["unit_price_snapshot"] == 190.0

    db_item = db_session.get(InventoryItem, item["id"])
    assert float(db_item.current_stock) == 1.0


def test_non_admin_cannot_force_negative_stock(client):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    item = client.post(
        "/api/inventory",
        json={
            "name": "Resistencia",
            "sku": "RES-001",
            "default_cost": 50,
            "default_price": 120,
            "current_stock": 1,
            "minimum_stock": 1,
        },
        headers=admin_headers,
    ).json()
    response = client.post(
        f"/api/inventory/{item['id']}/movements",
        json={"movement_type": "EXIT", "quantity": 2, "allow_negative_stock": True},
        headers=auth_header(client, "tecnico@clinserv.com.br"),
    )
    assert response.status_code == 403


def test_admin_can_force_negative_stock(client, db_session):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    item = client.post(
        "/api/inventory",
        json={
            "name": "Filtro",
            "sku": "FLT-001",
            "default_cost": 20,
            "default_price": 45,
            "current_stock": 0,
            "minimum_stock": 1,
        },
        headers=admin_headers,
    ).json()
    response = client.post(
        f"/api/inventory/{item['id']}/movements",
        json={"movement_type": "EXIT", "quantity": 1, "allow_negative_stock": True},
        headers=admin_headers,
    )
    assert response.status_code == 201
    db_item = db_session.get(InventoryItem, item["id"])
    assert float(db_item.current_stock) == -1.0


def test_purchase_receipt_adds_stock_and_updates_cost(client, db_session):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    supplier = client.post(
        "/api/suppliers",
        json={"legal_name": "Dental Stock", "document": "55.666.777/0001-80"},
        headers=admin_headers,
    ).json()
    item = client.post(
        "/api/inventory",
        json={
            "name": "Kit Valvulas",
            "sku": "KIT-001",
            "default_cost": 30,
            "default_price": 70,
            "current_stock": 1,
            "minimum_stock": 1,
            "supplier_id": supplier["id"],
        },
        headers=admin_headers,
    ).json()
    purchase = client.post(
        "/api/purchases",
        json={
            "supplier_id": supplier["id"],
            "status": "PEDIDO",
            "payment_due_date": "2026-08-20",
            "items": [{"item_id": item["id"], "quantity": 4, "unit_cost": 45}],
        },
        headers=admin_headers,
    )
    assert purchase.status_code == 201
    assert purchase.json()["payment_due_date"] == "2026-08-20"

    receipt = client.post(f"/api/purchases/{purchase.json()['id']}/receive", json={}, headers=admin_headers)
    assert receipt.status_code == 200
    assert receipt.json()["status"] == "RECEBIDO"
    assert receipt.json()["payment_status"] == "EM_ABERTO"

    db_item = db_session.get(InventoryItem, item["id"])
    assert float(db_item.current_stock) == 5.0
    assert float(db_item.default_cost) == 45.0


def test_purchase_can_be_paid_after_receipt(client):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    supplier = client.post("/api/suppliers", json={"legal_name": "Pague Bem"}, headers=admin_headers).json()
    item = client.post(
        "/api/inventory",
        json={"name": "Valvula", "sku": "VAL-001", "default_cost": 10, "default_price": 30, "minimum_stock": 1, "supplier_id": supplier["id"]},
        headers=admin_headers,
    ).json()
    purchase = client.post(
        "/api/purchases",
        json={
            "supplier_id": supplier["id"],
            "status": "PEDIDO",
            "payment_due_date": "2026-08-18",
            "items": [{"item_id": item["id"], "quantity": 2, "unit_cost": 15}],
        },
        headers=admin_headers,
    ).json()
    client.post(f"/api/purchases/{purchase['id']}/receive", json={}, headers=admin_headers)

    payment = client.post(f"/api/purchases/{purchase['id']}/pay", json={}, headers=admin_headers)
    assert payment.status_code == 200
    assert payment.json()["status"] == "PAGO"
    assert payment.json()["payment_status"] == "PAGO"
    assert payment.json()["paid_at"] is not None


def test_dashboard_counts_overdue_purchase(client):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    supplier = client.post("/api/suppliers", json={"legal_name": "Fornecedor Vencido"}, headers=admin_headers).json()
    item = client.post(
        "/api/inventory",
        json={"name": "Kit", "sku": "KIT-001", "default_cost": 10, "default_price": 30, "minimum_stock": 1, "supplier_id": supplier["id"]},
        headers=admin_headers,
    ).json()
    purchase = client.post(
        "/api/purchases",
        json={
            "supplier_id": supplier["id"],
            "status": "PEDIDO",
            "payment_due_date": str(date.today() - timedelta(days=2)),
            "items": [{"item_id": item["id"], "quantity": 2, "unit_cost": 50}],
        },
        headers=admin_headers,
    ).json()
    client.post(f"/api/purchases/{purchase['id']}/receive", json={}, headers=admin_headers)

    dashboard = client.get("/api/dashboard", headers=admin_headers)
    assert dashboard.status_code == 200
    financial = {metric["label"]: metric["value"] for metric in dashboard.json()["financial"]}
    assert financial["Compras em aberto"] == "R$ 100.00"
    assert financial["Compras vencidas"] == "1"
    assert any(item["title"] == f"Compra vencida · {purchase['code']}" for item in dashboard.json()["attention"])


def test_dashboard_low_stock_uses_available_stock(client):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    tech_headers = auth_header(client, "tecnico@clinserv.com.br")
    supplier = client.post("/api/suppliers", json={"legal_name": "Gestao Estoque"}, headers=admin_headers).json()
    customer = client.post(
        "/api/customers",
        json={"legal_name": "Clinica Estoque Baixo", "document": "12.555.000/0001-11", "customer_type": "CLINICA"},
        headers=admin_headers,
    ).json()
    client.post(
        "/api/inventory",
        json={
            "name": "Item Reservado",
            "sku": "RES-LOW",
            "default_cost": 10,
            "default_price": 20,
            "current_stock": 5,
            "minimum_stock": 2,
            "supplier_id": supplier["id"],
        },
        headers=admin_headers,
    )
    item = client.get("/api/inventory", headers=admin_headers).json()[0]
    work_order = client.post(
        "/api/work-orders",
        json={"customer_id": customer["id"], "reported_issue": "Reserva para teste de dashboard"},
        headers=tech_headers,
    ).json()
    client.post(
        f"/api/work-orders/{work_order['id']}/reservations",
        json={"item_id": item["id"], "quantity": 4},
        headers=tech_headers,
    )
    dashboard = client.get("/api/dashboard", headers=admin_headers)
    assert dashboard.status_code == 200
    operational = {metric["label"]: metric["value"] for metric in dashboard.json()["operational"]}
    assert operational["Itens com estoque baixo"] == "1"


def test_work_order_part_reversal_restores_stock_and_updates_status(client, db_session):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    tech_headers = auth_header(client, "tecnico@clinserv.com.br")
    customer = client.post(
        "/api/customers",
        json={"legal_name": "Clinica Reversao", "document": "12.444.000/0001-11", "customer_type": "CLINICA"},
        headers=admin_headers,
    ).json()
    item = client.post(
        "/api/inventory",
        json={"name": "Peca Reversao", "sku": "REV-001", "default_cost": 70, "default_price": 120, "current_stock": 2, "minimum_stock": 1},
        headers=admin_headers,
    ).json()
    work_order = client.post(
        "/api/work-orders",
        json={"customer_id": customer["id"], "reported_issue": "Reverter peca"},
        headers=tech_headers,
    ).json()
    reservation = client.post(
        f"/api/work-orders/{work_order['id']}/reservations",
        json={"item_id": item["id"], "quantity": 1},
        headers=tech_headers,
    ).json()
    part = client.post(
        f"/api/work-orders/{work_order['id']}/parts",
        json={"item_id": item["id"], "quantity": 1, "reservation_id": reservation["id"]},
        headers=tech_headers,
    ).json()

    reversed_part = client.post(f"/api/work-orders/{work_order['id']}/parts/{part['id']}/reverse", json={}, headers=tech_headers)
    assert reversed_part.status_code == 200
    assert reversed_part.json()["reversed_at"] is not None

    db_item = db_session.get(InventoryItem, item["id"])
    assert float(db_item.current_stock) == 2.0
    detail = client.get(f"/api/work-orders/{work_order['id']}", headers=tech_headers).json()
    assert detail["parts_status"] == "SEM_PECAS"


def test_stock_movement_reversal_restores_item_balance(client, db_session):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    item = client.post(
        "/api/inventory",
        json={"name": "Movimentacao", "sku": "MOV-001", "default_cost": 15, "default_price": 30, "current_stock": 3, "minimum_stock": 1},
        headers=admin_headers,
    ).json()
    movement = client.post(
        f"/api/inventory/{item['id']}/movements",
        json={"movement_type": "EXIT", "quantity": 2, "notes": "Ajuste manual"},
        headers=admin_headers,
    ).json()
    assert movement["movement_type"] == "EXIT"
    assert float(db_session.get(InventoryItem, item["id"]).current_stock) == 1.0

    reversed_movement = client.post(f"/api/inventory/{item['id']}/movements/{movement['id']}/reverse", json={}, headers=admin_headers)
    assert reversed_movement.status_code == 200
    assert reversed_movement.json()["movement_type"] == "ENTRY"
    assert reversed_movement.json()["reversed_at"] is None
    assert float(db_session.get(InventoryItem, item["id"]).current_stock) == 3.0


def test_work_order_reservation_blocks_available_stock_and_can_consume(client, db_session):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    tech_headers = auth_header(client, "tecnico@clinserv.com.br")
    customer = client.post(
        "/api/customers",
        json={"legal_name": "Clinica Reserva", "document": "12.111.000/0001-11", "customer_type": "CLINICA"},
        headers=admin_headers,
    ).json()
    item = client.post(
        "/api/inventory",
        json={"name": "Pressostato", "sku": "PRS-RES", "default_cost": 100, "default_price": 180, "current_stock": 5, "minimum_stock": 1},
        headers=admin_headers,
    ).json()
    work_order = client.post(
        "/api/work-orders",
        json={"customer_id": customer["id"], "reported_issue": "Reserva de peca"},
        headers=tech_headers,
    ).json()

    reservation = client.post(
        f"/api/work-orders/{work_order['id']}/reservations",
        json={"item_id": item["id"], "quantity": 3, "notes": "Separar para retorno"},
        headers=tech_headers,
    )
    assert reservation.status_code == 201

    item_detail = client.get(f"/api/inventory/{item['id']}", headers=admin_headers).json()
    assert item_detail["reserved_stock"] == 3.0
    assert item_detail["available_stock"] == 2.0

    part = client.post(
        f"/api/work-orders/{work_order['id']}/parts",
        json={"item_id": item["id"], "quantity": 1, "reservation_id": reservation.json()["id"], "unit_price_snapshot": 190},
        headers=tech_headers,
    )
    assert part.status_code == 201

    db_item = db_session.get(InventoryItem, item["id"])
    assert float(db_item.current_stock) == 2.0
    assert float(db_item.reserved_stock) == 0.0


def test_work_order_reservation_can_be_released(client, db_session):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    tech_headers = auth_header(client, "tecnico@clinserv.com.br")
    customer = client.post(
        "/api/customers",
        json={"legal_name": "Clinica Libera", "document": "12.222.000/0001-11", "customer_type": "CLINICA"},
        headers=admin_headers,
    ).json()
    item = client.post(
        "/api/inventory",
        json={"name": "Valvula Reserva", "sku": "VAL-RES", "default_cost": 80, "default_price": 160, "current_stock": 4, "minimum_stock": 1},
        headers=admin_headers,
    ).json()
    work_order = client.post(
        "/api/work-orders",
        json={"customer_id": customer["id"], "reported_issue": "Liberar peca"},
        headers=tech_headers,
    ).json()
    reservation = client.post(
        f"/api/work-orders/{work_order['id']}/reservations",
        json={"item_id": item["id"], "quantity": 2},
        headers=tech_headers,
    ).json()

    release = client.post(f"/api/work-orders/{work_order['id']}/reservations/{reservation['id']}/release", json={}, headers=tech_headers)
    assert release.status_code == 200
    assert release.json()["released_at"] is not None

    db_item = db_session.get(InventoryItem, item["id"])
    assert float(db_item.current_stock) == 4.0
    assert float(db_item.reserved_stock) == 0.0


def _create_received_purchase(client, admin_headers, *, total_items=1, unit_cost=100, quantity=1, due_date="2026-08-20"):
    supplier = client.post("/api/suppliers", json={"legal_name": "Fornecedor Parcelado"}, headers=admin_headers).json()
    item = client.post(
        "/api/inventory",
        json={"name": "Item Parcelado", "sku": f"PARC-{supplier['id']}", "default_cost": 10, "default_price": 20, "minimum_stock": 1, "supplier_id": supplier["id"]},
        headers=admin_headers,
    ).json()
    purchase = client.post(
        "/api/purchases",
        json={
            "supplier_id": supplier["id"],
            "status": "PEDIDO",
            "payment_due_date": due_date,
            "items": [{"item_id": item["id"], "quantity": quantity, "unit_cost": unit_cost}],
        },
        headers=admin_headers,
    ).json()
    return purchase, item


def test_purchase_receipt_with_installment_plan_and_partial_payment(client):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    purchase, _ = _create_received_purchase(client, admin_headers, unit_cost=150, quantity=2)  # total 300

    receipt = client.post(
        f"/api/purchases/{purchase['id']}/receive",
        json={"installments": [{"amount": 150, "due_date": "2026-08-20"}, {"amount": 150, "due_date": "2026-09-20"}]},
        headers=admin_headers,
    )
    assert receipt.status_code == 200
    body = receipt.json()
    assert len(body["installments"]) == 2
    assert body["payment_status"] == "EM_ABERTO"
    assert body["outstanding_total"] == 300.0

    first_installment_id = body["installments"][0]["id"]
    partial = client.post(
        f"/api/purchases/{purchase['id']}/installments/{first_installment_id}/payments",
        json={"amount": 60, "notes": "Sinal"},
        headers=admin_headers,
    )
    assert partial.status_code == 201
    partial_body = partial.json()
    assert partial_body["payment_status"] == "EM_ABERTO"
    assert partial_body["paid_total"] == 60.0
    assert partial_body["outstanding_total"] == 240.0
    first_installment = next(i for i in partial_body["installments"] if i["id"] == first_installment_id)
    assert first_installment["paid_amount"] == 60.0
    assert first_installment["remaining_amount"] == 90.0
    assert first_installment["paid_at"] is None
    assert len(first_installment["payments"]) == 1

    overpay = client.post(
        f"/api/purchases/{purchase['id']}/installments/{first_installment_id}/payments",
        json={"amount": 999},
        headers=admin_headers,
    )
    assert overpay.status_code == 400

    complete_first = client.post(
        f"/api/purchases/{purchase['id']}/installments/{first_installment_id}/payments",
        json={"amount": 90},
        headers=admin_headers,
    )
    assert complete_first.status_code == 201
    first_installment = next(i for i in complete_first.json()["installments"] if i["id"] == first_installment_id)
    assert first_installment["paid_at"] is not None
    assert complete_first.json()["payment_status"] == "EM_ABERTO"

    second_installment_id = complete_first.json()["installments"][1]["id"]
    final_payment = client.post(
        f"/api/purchases/{purchase['id']}/installments/{second_installment_id}/payments",
        json={"amount": 150},
        headers=admin_headers,
    )
    assert final_payment.status_code == 201
    final_body = final_payment.json()
    assert final_body["status"] == "PAGO"
    assert final_body["payment_status"] == "PAGO"
    assert final_body["paid_at"] is not None
    assert final_body["outstanding_total"] == 0.0


def test_purchase_installment_plan_must_match_total_value(client):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    purchase, _ = _create_received_purchase(client, admin_headers, unit_cost=100, quantity=1)

    receipt = client.post(
        f"/api/purchases/{purchase['id']}/receive",
        json={"installments": [{"amount": 40, "due_date": "2026-08-20"}]},
        headers=admin_headers,
    )
    assert receipt.status_code == 400
    assert "parcelas" in receipt.json()["detail"].lower()


def test_purchase_payment_can_be_reversed(client):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    purchase, _ = _create_received_purchase(client, admin_headers, unit_cost=200, quantity=1)

    client.post(f"/api/purchases/{purchase['id']}/receive", json={}, headers=admin_headers)
    pay = client.post(f"/api/purchases/{purchase['id']}/pay", json={}, headers=admin_headers)
    assert pay.status_code == 200
    assert pay.json()["status"] == "PAGO"
    payment_id = pay.json()["installments"][0]["payments"][0]["id"]

    reversal = client.post(f"/api/purchases/{purchase['id']}/payments/{payment_id}/reverse", json={}, headers=admin_headers)
    assert reversal.status_code == 200
    reversed_body = reversal.json()
    assert reversed_body["status"] == "RECEBIDO"
    assert reversed_body["payment_status"] == "EM_ABERTO"
    assert reversed_body["paid_at"] is None
    assert reversed_body["outstanding_total"] == 200.0
    reversed_payment = reversed_body["installments"][0]["payments"][0]
    assert reversed_payment["reversed_at"] is not None

    double_reversal = client.post(f"/api/purchases/{purchase['id']}/payments/{payment_id}/reverse", json={}, headers=admin_headers)
    assert double_reversal.status_code == 400


def test_purchase_pay_backfills_installments_for_legacy_data(client, db_session):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    purchase, _ = _create_received_purchase(client, admin_headers, unit_cost=90, quantity=1, due_date="2026-08-15")
    client.post(f"/api/purchases/{purchase['id']}/receive", json={}, headers=admin_headers)

    from app.models.purchase import Purchase as PurchaseModel

    db_purchase = db_session.get(PurchaseModel, purchase["id"])
    for installment in list(db_purchase.installments):
        db_session.delete(installment)
    db_session.commit()

    pay = client.post(f"/api/purchases/{purchase['id']}/pay", json={}, headers=admin_headers)
    assert pay.status_code == 200
    assert pay.json()["status"] == "PAGO"
    assert len(pay.json()["installments"]) == 1


def test_work_order_parts_status_follows_reservation_and_consumption_cycle(client):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    tech_headers = auth_header(client, "tecnico@clinserv.com.br")
    customer = client.post(
        "/api/customers",
        json={"legal_name": "Clinica Ciclo", "document": "12.333.000/0001-11", "customer_type": "CLINICA"},
        headers=admin_headers,
    ).json()
    item_a = client.post(
        "/api/inventory",
        json={"name": "Peca A", "sku": "PC-A", "default_cost": 50, "default_price": 100, "current_stock": 5, "minimum_stock": 1},
        headers=admin_headers,
    ).json()
    item_b = client.post(
        "/api/inventory",
        json={"name": "Peca B", "sku": "PC-B", "default_cost": 30, "default_price": 60, "current_stock": 5, "minimum_stock": 1},
        headers=admin_headers,
    ).json()
    work_order = client.post(
        "/api/work-orders",
        json={"customer_id": customer["id"], "reported_issue": "Ciclo de pecas"},
        headers=tech_headers,
    ).json()

    def get_status() -> str:
        detail = client.get(f"/api/work-orders/{work_order['id']}", headers=tech_headers).json()
        listed = next(wo for wo in client.get("/api/work-orders", headers=tech_headers).json() if wo["id"] == work_order["id"])
        assert detail["parts_status"] == listed["parts_status"]
        return detail["parts_status"]

    assert get_status() == "SEM_PECAS"

    reservation_a = client.post(
        f"/api/work-orders/{work_order['id']}/reservations",
        json={"item_id": item_a["id"], "quantity": 1},
        headers=tech_headers,
    ).json()
    assert get_status() == "PECA_RESERVADA"

    reservation_b = client.post(
        f"/api/work-orders/{work_order['id']}/reservations",
        json={"item_id": item_b["id"], "quantity": 1},
        headers=tech_headers,
    ).json()

    client.post(
        f"/api/work-orders/{work_order['id']}/parts",
        json={"item_id": item_a["id"], "quantity": 1, "reservation_id": reservation_a["id"]},
        headers=tech_headers,
    )
    assert get_status() == "AGUARDANDO_CONSUMO"

    client.post(
        f"/api/work-orders/{work_order['id']}/parts",
        json={"item_id": item_b["id"], "quantity": 1, "reservation_id": reservation_b["id"]},
        headers=tech_headers,
    )
    assert get_status() == "PECA_APLICADA"


def test_work_order_nfse_draft_is_linked_to_os(client):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    tech_headers = auth_header(client, "tecnico@clinserv.com.br")
    customer = client.post(
        "/api/customers",
        json={"legal_name": "Clinica Fiscal", "document": "12.666.000/0001-11", "customer_type": "CLINICA"},
        headers=admin_headers,
    ).json()
    work_order = client.post(
        "/api/work-orders",
        json={
            "customer_id": customer["id"],
            "reported_issue": "Emissao fiscal",
            "executed_service": "Servico concluido para emissao de NFS-e",
            "total_value": 520,
            "status": "CONCLUIDA",
        },
        headers=tech_headers,
    ).json()

    invoice = client.post(f"/api/work-orders/{work_order['id']}/nfse", json={}, headers=admin_headers)
    assert invoice.status_code == 201
    body = invoice.json()
    assert body["work_order_id"] == work_order["id"]
    assert body["status"] in {"RASCUNHO", "PENDENTE_ENVIO"}
    assert body["service_description"] == "Servico concluido para emissao de NFS-e"
    assert body["tax_rate"] == 2.14
    assert "<EnviarLoteRpsEnvio" in body["provider_request_xml"]
    assert "<Numero>" in body["provider_request_xml"]

    preview = client.get(f"/api/fiscal-invoices/{body['id']}/preview", headers=admin_headers)
    assert preview.status_code == 200
    preview_body = preview.json()
    assert preview_body["invoice_id"] == body["id"]
    assert preview_body["is_valid"] is True
    assert "<EnviarLoteRpsEnvio" in preview_body["provider_request_xml"]
    assert "<web:execute>" in preview_body["soap_preview_xml"]

    send_attempt = client.post(f"/api/fiscal-invoices/{body['id']}/send", json={}, headers=admin_headers)
    assert send_attempt.status_code == 400

    duplicate = client.post(f"/api/work-orders/{work_order['id']}/nfse", json={}, headers=admin_headers)
    assert duplicate.status_code == 400


def test_nfse_wsinterface_send_requires_credentials(client, monkeypatch):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    tech_headers = auth_header(client, "tecnico@clinserv.com.br")
    customer = client.post(
        "/api/customers",
        json={"legal_name": "Clinica WSInterface", "document": "12.777.000/0001-11", "customer_type": "CLINICA"},
        headers=admin_headers,
    ).json()
    work_order = client.post(
        "/api/work-orders",
        json={"customer_id": customer["id"], "reported_issue": "Teste WSInterface", "total_value": 100},
        headers=tech_headers,
    ).json()
    invoice = client.post(f"/api/work-orders/{work_order['id']}/nfse", json={}, headers=admin_headers).json()

    monkeypatch.setattr("app.services.fiscal.settings.NFSE_SEND_ENABLED", True)
    monkeypatch.setattr("app.services.fiscal.settings.NFSE_AUTH_MODE", "WSINTERFACE")
    monkeypatch.setattr("app.services.fiscal.settings.NFSE_WS_USER", None)
    monkeypatch.setattr("app.services.fiscal.settings.NFSE_WS_PASSWORD_HASH", None)

    send_attempt = client.post(f"/api/fiscal-invoices/{invoice['id']}/send", json={}, headers=admin_headers)
    assert send_attempt.status_code == 400
    assert "Credenciais" in send_attempt.json()["detail"]


def test_work_order_nfse_requires_concluded_status_and_customer_fiscal_data(client):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    tech_headers = auth_header(client, "tecnico@clinserv.com.br")
    customer = client.post(
        "/api/customers",
        json={"legal_name": "Cliente Incompleto", "document": "12.888.000/0001-11", "customer_type": "CLINICA"},
        headers=admin_headers,
    ).json()
    work_order = client.post(
        "/api/work-orders",
        json={
            "customer_id": customer["id"],
            "reported_issue": "OS sem conclusao",
            "executed_service": "Servico ainda sem fechamento",
            "total_value": 150,
            "status": "ABERTA",
        },
        headers=tech_headers,
    ).json()

    invoice = client.post(f"/api/work-orders/{work_order['id']}/nfse", json={}, headers=admin_headers)
    assert invoice.status_code == 400
    assert "CONCLUIDA" in invoice.json()["detail"]


def test_nfse_send_marks_invoice_rejected_when_provider_returns_error_message(client, monkeypatch):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    tech_headers = auth_header(client, "tecnico@clinserv.com.br")
    customer = client.post(
        "/api/customers",
        json={
            "legal_name": "Clinica Rejeicao",
            "document": "12.999.000/0001-11",
            "customer_type": "CLINICA",
            "address": "Rua A, 10",
            "city": "Santos",
            "state": "SP",
            "zip_code": "11000-000",
        },
        headers=admin_headers,
    ).json()
    work_order = client.post(
        "/api/work-orders",
        json={
            "customer_id": customer["id"],
            "reported_issue": "Emissao fiscal",
            "executed_service": "Servico concluido",
            "total_value": 200,
            "status": "CONCLUIDA",
            "concluded_at": "2026-08-18T10:00:00Z",
        },
        headers=tech_headers,
    ).json()
    invoice = client.post(f"/api/work-orders/{work_order['id']}/nfse", json={}, headers=admin_headers).json()

    class DummyResponse:
        status_code = 200
        text = """
        <soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/">
          <soapenv:Body>
            <return><![CDATA[
              <Retorno>
                <ListaMensagemRetorno>
                  <MensagemRetorno>
                    <Codigo>E123</Codigo>
                    <Mensagem>RPS rejeitado</Mensagem>
                  </MensagemRetorno>
                </ListaMensagemRetorno>
              </Retorno>
            ]]></return>
          </soapenv:Body>
        </soapenv:Envelope>
        """

        @property
        def is_success(self):
            return True

    monkeypatch.setattr("app.services.fiscal.settings.NFSE_SEND_ENABLED", True)
    monkeypatch.setattr("app.services.fiscal.settings.NFSE_AUTH_MODE", "WSINTERFACE")
    monkeypatch.setattr("app.services.fiscal.settings.NFSE_WS_USER", "usuario")
    monkeypatch.setattr("app.services.fiscal.settings.NFSE_WS_PASSWORD_HASH", "hash")
    monkeypatch.setattr("app.services.fiscal.httpx.post", lambda *args, **kwargs: DummyResponse())

    send_attempt = client.post(f"/api/fiscal-invoices/{invoice['id']}/send", json={}, headers=admin_headers)
    assert send_attempt.status_code == 200
    body = send_attempt.json()
    assert body["status"] == "REJEITADA"
    assert "RPS rejeitado" in body["error_message"]
