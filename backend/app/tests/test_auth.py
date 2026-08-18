def test_login_returns_token(client):
    response = client.post("/api/auth/login", json={"email": "admin@clinserv.com.br", "password": "password123"})

    assert response.status_code == 200
    assert response.json()["access_token"]


def test_me_requires_valid_token(client):
    login = client.post("/api/auth/login", json={"email": "admin@clinserv.com.br", "password": "password123"})
    token = login.json()["access_token"]

    response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 200
    assert response.json()["role"] == "ADMIN"


def test_invalid_login_is_rejected(client):
    response = client.post("/api/auth/login", json={"email": "admin@clinserv.com.br", "password": "wrong"})

    assert response.status_code == 401
