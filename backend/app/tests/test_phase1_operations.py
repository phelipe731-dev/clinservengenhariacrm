from datetime import datetime, timezone
from io import BytesIO
from zipfile import ZipFile


def auth_header(client, email: str) -> dict[str, str]:
    response = client.post("/api/auth/login", json={"email": email, "password": "password123"})
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_admin_creates_customer_and_blocks_duplicate_document(client):
    payload = {
        "legal_name": "Clinica Alpha",
        "trade_name": "Alpha",
        "document": "12.345.678/0001-99",
        "customer_type": "CLINICA",
    }
    first = client.post("/api/customers", json=payload, headers=auth_header(client, "admin@clinserv.com.br"))
    second = client.post("/api/customers", json=payload, headers=auth_header(client, "admin@clinserv.com.br"))

    assert first.status_code == 201
    assert second.status_code == 409


def test_tecnico_cannot_create_customer(client):
    response = client.post(
        "/api/customers",
        json={"legal_name": "Bloqueado", "document": "12345678000188", "customer_type": "OUTRO"},
        headers=auth_header(client, "tecnico@clinserv.com.br"),
    )

    assert response.status_code == 403


def test_work_order_and_quote_flow(client):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    customer = client.post(
        "/api/customers",
        json={"legal_name": "Clinica Beta", "document": "98.765.432/0001-10", "customer_type": "CLINICA"},
        headers=admin_headers,
    ).json()
    equipment = client.post(
        "/api/equipments",
        json={"customer_id": customer["id"], "name": "Autoclave Cristofoli", "category": "Autoclave", "serial_number": "AUTO-001"},
        headers=admin_headers,
    ).json()
    demand = client.post(
        "/api/demands",
        json={
            "customer_id": customer["id"],
            "equipment_id": equipment["id"],
            "title": "Falha no aquecimento",
            "priority": "ALTA",
            "origin": "WHATSAPP",
        },
        headers=auth_header(client, "tecnico@clinserv.com.br"),
    ).json()
    work_order = client.post(
        "/api/work-orders",
        json={
            "customer_id": customer["id"],
            "equipment_id": equipment["id"],
            "demand_id": demand["id"],
            "reported_issue": "Sem aquecimento",
            "diagnosis": "Resistencia queimada",
        },
        headers=auth_header(client, "tecnico@clinserv.com.br"),
    ).json()
    quote = client.post(
        "/api/quotes",
        json={
            "customer_id": customer["id"],
            "work_order_id": work_order["id"],
            "status": "ENVIADO",
            "discount_value": 10,
            "items": [
                {
                    "item_type": "PECA",
                    "description": "Resistencia",
                    "quantity": 1,
                    "unit_cost": 80,
                    "unit_price": 150,
                    "discount_value": 0,
                },
                {
                    "item_type": "SERVICO",
                    "description": "Mao de obra",
                    "quantity": 1,
                    "unit_cost": 0,
                    "unit_price": 90,
                    "discount_value": 0,
                },
            ],
        },
        headers=auth_header(client, "tecnico@clinserv.com.br"),
    )

    assert demand["code"].startswith("DEM-")
    assert work_order["code"].startswith("OS-")
    assert quote.status_code == 201
    assert quote.json()["total_value"] == 230.0
    assert quote.json()["total_cost"] == 80.0

    work_order_detail = client.get(
        f"/api/work-orders/{work_order['id']}",
        headers=auth_header(client, "tecnico@clinserv.com.br"),
    )
    assert work_order_detail.status_code == 200
    assert work_order_detail.json()["customer_name"] == "Clinica Beta"
    assert work_order_detail.json()["equipment_name"] == "Autoclave Cristofoli"


def test_schedule_entry_can_be_created(client):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    customer = client.post(
        "/api/customers",
        json={"legal_name": "Clinica Gama", "document": "22.222.222/0001-22", "customer_type": "CLINICA"},
        headers=admin_headers,
    ).json()
    response = client.post(
        "/api/schedule",
        json={
            "title": "Visita tecnica inicial",
            "customer_id": customer["id"],
            "visit_type": "VISITA_TECNICA",
            "status": "AGENDADO",
            "start_at": datetime(2026, 8, 12, 14, 0, tzinfo=timezone.utc).isoformat(),
        },
        headers=auth_header(client, "tecnico@clinserv.com.br"),
    )

    assert response.status_code == 201


def test_work_order_docx_uses_template_and_returns_filled_document(client):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    customer = client.post(
        "/api/customers",
        json={
            "legal_name": "Clinica Word",
            "document": "44.444.444/0001-44",
            "customer_type": "CLINICA",
            "address": "Rua Exemplo, 123",
            "city": "Santos",
            "state": "SP",
            "zip_code": "11000-000",
        },
        headers=admin_headers,
    ).json()
    unit = client.post(
        "/api/customers/units",
        json={
            "customer_id": customer["id"],
            "name": "Unidade Centro",
            "address": "Rua Exemplo, 123",
            "phone": "(13) 3333-0000",
        },
        headers=admin_headers,
    ).json()
    equipment = client.post(
        "/api/equipments",
        json={
            "customer_id": customer["id"],
            "unit_id": unit["id"],
            "name": "Autoclave",
            "category": "Esterilizacao",
            "manufacturer": "Cristofoli",
            "model": "Vitale",
            "serial_number": "AUTO-123",
            "asset_tag": "PAT-9",
        },
        headers=admin_headers,
    ).json()
    work_order = client.post(
        "/api/work-orders",
        json={
            "customer_id": customer["id"],
            "unit_id": unit["id"],
            "equipment_id": equipment["id"],
            "status": "CONCLUIDA",
            "executed_service": "Troca de resistencia e testes finais.",
            "technical_notes": "Assinatura do responsável técnico: 18/08/2026. Assinatura do cliente: 18/08/2026.",
            "future_recommendations": "Garantia de 90 dias.",
            "total_value": 290.0,
            "service_date": datetime(2026, 8, 18, 14, 0, tzinfo=timezone.utc).isoformat(),
            "concluded_at": datetime(2026, 8, 18, 15, 0, tzinfo=timezone.utc).isoformat(),
        },
        headers=auth_header(client, "tecnico@clinserv.com.br"),
    ).json()

    response = client.get(f"/api/work-orders/{work_order['id']}/docx", headers=auth_header(client, "tecnico@clinserv.com.br"))

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

    with ZipFile(BytesIO(response.content)) as generated:
        document_xml = generated.read("word/document.xml").decode("utf-8")

    assert work_order["code"] in document_xml
    assert "Clinica Word" in document_xml
    assert "Unidade Centro" in document_xml
    assert "Troca de resistencia e testes finais." in document_xml


def test_detail_endpoints_return_enriched_labels(client):
    admin_headers = auth_header(client, "admin@clinserv.com.br")
    customer = client.post(
        "/api/customers",
        json={"legal_name": "Clinica Delta", "document": "33.333.333/0001-33", "customer_type": "CLINICA"},
        headers=admin_headers,
    ).json()
    equipment = client.post(
        "/api/equipments",
        json={"customer_id": customer["id"], "name": "Seladora", "category": "Seladora", "serial_number": "SEL-100"},
        headers=admin_headers,
    ).json()
    demand = client.post(
        "/api/demands",
        json={
            "customer_id": customer["id"],
            "equipment_id": equipment["id"],
            "title": "Falha no fechamento",
            "priority": "NORMAL",
            "origin": "EMAIL",
        },
        headers=auth_header(client, "tecnico@clinserv.com.br"),
    ).json()
    schedule = client.post(
        "/api/schedule",
        json={
            "title": "Vistoria tecnica",
            "customer_id": customer["id"],
            "equipment_id": equipment["id"],
            "demand_id": demand["id"],
            "visit_type": "VISTORIA",
            "status": "AGENDADO",
            "start_at": datetime(2026, 8, 13, 14, 0, tzinfo=timezone.utc).isoformat(),
        },
        headers=auth_header(client, "tecnico@clinserv.com.br"),
    ).json()
    work_order = client.post(
        "/api/work-orders",
        json={
            "customer_id": customer["id"],
            "equipment_id": equipment["id"],
            "demand_id": demand["id"],
            "reported_issue": "Falha no fechamento",
        },
        headers=auth_header(client, "tecnico@clinserv.com.br"),
    ).json()
    quote = client.post(
        "/api/quotes",
        json={
            "customer_id": customer["id"],
            "work_order_id": work_order["id"],
            "status": "ENVIADO",
            "discount_value": 0,
            "items": [
                {
                    "item_type": "SERVICO",
                    "description": "Ajuste e calibracao",
                    "quantity": 1,
                    "unit_cost": 100,
                    "unit_price": 220,
                    "discount_value": 0,
                }
            ],
        },
        headers=auth_header(client, "tecnico@clinserv.com.br"),
    ).json()

    demand_detail = client.get(f"/api/demands/{demand['id']}", headers=auth_header(client, "tecnico@clinserv.com.br"))
    schedule_detail = client.get(f"/api/schedule/{schedule['id']}", headers=auth_header(client, "tecnico@clinserv.com.br"))
    quote_detail = client.get(f"/api/quotes/{quote['id']}", headers=auth_header(client, "tecnico@clinserv.com.br"))

    assert demand_detail.status_code == 200
    assert demand_detail.json()["customer_name"] == "Clinica Delta"
    assert schedule_detail.status_code == 200
    assert schedule_detail.json()["equipment_name"] == "Seladora"
    assert quote_detail.status_code == 200
    assert quote_detail.json()["work_order_code"] == work_order["code"]
