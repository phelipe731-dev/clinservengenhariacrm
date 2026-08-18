def auth_header(client, email: str) -> dict[str, str]:
    response = client.post("/api/auth/login", json={"email": email, "password": "password123"})
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_admin_can_create_user(client):
    response = client.post(
        "/api/users",
        json={
            "name": "Financeiro",
            "email": "financeiro@clinserv.com.br",
            "password": "password123",
            "role": "FINANCEIRO",
        },
        headers=auth_header(client, "admin@clinserv.com.br"),
    )

    assert response.status_code == 201
    assert response.json()["role"] == "FINANCEIRO"


def test_tecnico_cannot_create_user(client):
    response = client.post(
        "/api/users",
        json={
            "name": "Bloqueado",
            "email": "bloqueado@clinserv.com.br",
            "password": "password123",
            "role": "GESTOR",
        },
        headers=auth_header(client, "tecnico@clinserv.com.br"),
    )

    assert response.status_code == 403


def test_dashboard_available_to_tecnico(client):
    response = client.get("/api/dashboard", headers=auth_header(client, "tecnico@clinserv.com.br"))

    assert response.status_code == 200
    assert response.json()["operational"]
