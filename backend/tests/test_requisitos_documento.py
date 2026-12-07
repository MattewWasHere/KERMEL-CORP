"""Pruebas de concordancia entre la API y el documento de requisitos (SRS)."""

import asyncio

import pytest
from fastapi.testclient import TestClient

from app import database, products_store
from app.main import app, run_health_monitor
from app.security import hash_password


CASH = {"payment_method": "efectivo_contra_entrega"}


def same_text(actual, expected):
    """Compara textos ignorando mayúsculas y el punto final."""
    return actual.strip().rstrip(".").lower() == expected.lower()


@pytest.fixture
def env(tmp_path, monkeypatch):
    monkeypatch.setattr(database, "DATABASE_PATH", tmp_path / "kermel.db")
    monkeypatch.setattr(products_store, "PRODUCTS_PATH", tmp_path / "no.json")

    with TestClient(app) as anonymous:
        with database.get_connection() as connection:
            for name, email, role in (
                ("Admin", "admin@test.co", "admin"),
                ("Ana", "ana@test.co", "cliente"),
            ):
                connection.execute(
                    """
                    INSERT INTO users (name, email, password_hash, role)
                    VALUES (?, ?, ?, ?)
                    """,
                    (name, email, hash_password("clave12345"), role),
                )

        admin, customer = TestClient(app), TestClient(app)
        for client, email in ((admin, "admin@test.co"), (customer, "ana@test.co")):
            response = client.post(
                "/api/auth/login",
                json={"username": email, "password": "clave12345"},
            )
            assert response.status_code == 200

        yield {"anonymous": anonymous, "admin": admin, "customer": customer}


def _product(client, name):
    items = client.get("/api/products", params={"search": name}).json()["items"]
    return items[0]


# --- Mensajes exactos del documento -------------------------------------

def test_validation_errors_are_in_spanish(env):
    response = env["admin"].post(
        "/api/products",
        json={"name": "X", "brand": "Y", "category_id": 1, "price": 0, "stock": 1},
    )
    assert response.status_code == 422
    detail = response.json()["detail"]
    assert isinstance(detail, str)
    assert "inválidos o están incompletos" in detail


def test_duplicate_category_message_matches_document(env):
    admin = env["admin"]
    assert admin.post("/api/categories", json={"name": "Monitores"}).status_code == 201
    response = admin.post("/api/categories", json={"name": "monitores"})
    assert response.status_code == 409
    assert same_text(
        response.json()["detail"],
        "Ya existe una categoria registrada con ese nombre",
    )


def test_missing_product_message_matches_document(env):
    response = env["anonymous"].get("/api/products/99999")
    assert response.status_code == 404
    assert same_text(
        response.json()["detail"],
        "el producto buscado no se encuentra disponible en el catálogo",
    )


def test_search_without_results_returns_document_message(env):
    body = env["anonymous"].get(
        "/api/products", params={"search": "inexistente-xyz"}
    ).json()
    assert body["total"] == 0
    assert same_text(
        body["message"],
        "el producto buscado no se encuentra disponible en el catálogo",
    )


def test_no_categories_message_matches_document(env):
    with database.get_connection() as connection:
        connection.execute("DELETE FROM products")
        connection.execute("DELETE FROM categories")

    response = env["admin"].post(
        "/api/products",
        json={"name": "A", "brand": "B", "category_id": 1, "price": 10, "stock": 1},
    )
    assert response.status_code == 400
    assert "No hay categorias disponibles" in response.json()["detail"]


def test_empty_cart_messages_match_document(env):
    customer = env["customer"]
    cart = customer.get("/api/cart").json()
    assert cart["items"] == []
    assert same_text(cart["message"], "el carrito de compras está vacio")

    response = customer.post("/api/pedidos", json=CASH)
    assert response.status_code == 400
    assert same_text(
        response.json()["detail"], "el carrito de compras está vacio"
    )


# --- RN04: disponible / agotado -----------------------------------------

def test_products_expose_availability_status(env):
    anonymous = env["anonymous"]
    assert _product(anonymous, "Ryzen 5 5600")["estado"] == "disponible"
    assert _product(anonymous, "Core i7-14700K")["estado"] == "agotado"


# --- REQ10: agregar al carrito -------------------------------------------

def test_add_to_cart_over_stock_is_rejected_and_cart_unchanged(env):
    customer = env["customer"]
    product = _product(customer, "Ryzen 7 7700X")  # stock 5

    assert customer.post(
        "/api/cart/items", json={"product_id": product["id"], "quantity": 3}
    ).status_code == 200

    response = customer.post(
        "/api/cart/items", json={"product_id": product["id"], "quantity": 3}
    )
    assert response.status_code == 409
    assert "No hay unidades suficientes" in response.json()["detail"]
    assert "5" in response.json()["detail"]

    items = customer.get("/api/cart").json()["items"]
    assert items[0]["quantity"] == 3


def test_edit_cart_over_stock_adjusts_to_maximum(env):
    customer = env["customer"]
    product = _product(customer, "Ryzen 7 7700X")
    customer.post(
        "/api/cart/items", json={"product_id": product["id"], "quantity": 1}
    )

    body = customer.patch(
        f"/api/cart/items/{product['id']}", json={"quantity": 99}
    ).json()
    assert body["quantity"] == 5
    assert body["adjusted"] is True
    assert "5" in body["message"]


# --- REQ7 / RN08: pedido sin stock ---------------------------------------

def test_order_without_stock_is_rejected_and_customer_notified(env):
    customer, admin = env["customer"], env["admin"]
    product = _product(customer, "Ryzen 7 7700X")  # stock 5
    customer.post(
        "/api/cart/items", json={"product_id": product["id"], "quantity": 4}
    )
    # El administrador reduce el stock después de que el cliente llenó el carrito.
    full = {
        "name": product["name"],
        "brand": product["brand"],
        "category_id": product["category_id"],
        "price": product["price"],
        "stock": 2,
        "socket": product["socket"],
        "specs": product["specs"],
    }
    assert admin.put(f"/api/products/{product['id']}", json=full).status_code == 200

    response = customer.post("/api/pedidos", json=CASH)
    assert response.status_code == 409
    assert "Modifica tu carrito" in response.json()["detail"]

    notes = customer.get("/api/pedidos/notificaciones").json()
    assert any("Modifica tu carrito" in note["message"] for note in notes)
    assert customer.get("/api/pedidos/mis-pedidos").json() == []


def test_order_defaults_to_cash_on_delivery(env):
    customer = env["customer"]
    product = _product(customer, "Ryzen 5 5600")
    customer.post(
        "/api/cart/items", json={"product_id": product["id"], "quantity": 1}
    )
    response = customer.post("/api/pedidos", json={})
    assert response.status_code == 201
    assert response.json()["estado"] == "Pendiente"
    assert response.json()["payment_method"] == "efectivo_contra_entrega"


# --- REQ12: ciclo completo hecho por el administrador --------------------

def test_admin_completes_full_lifecycle_with_status_changes(env):
    customer, admin = env["customer"], env["admin"]
    product = _product(customer, "Ryzen 5 5600")
    customer.post(
        "/api/cart/items", json={"product_id": product["id"], "quantity": 2}
    )
    order_id = customer.post("/api/pedidos", json={}).json()["id"]

    def move(state):
        return admin.patch(
            f"/api/pedidos/{order_id}/estado", json={"estado": state}
        )

    assert move("Entregado").status_code == 409
    assert move("Confirmado").status_code == 200
    assert move("Enviado").status_code == 200
    delivered = move("Entregado")
    assert delivered.status_code == 200
    assert delivered.json()["estado"] == "Entregado"
    assert delivered.json()["payment_status"] == "pagado"
    assert move("Pendiente").status_code == 409


# --- REQ14: dashboard ----------------------------------------------------

def test_dashboard_reports_error_when_data_cannot_be_read(env, monkeypatch):
    import sqlite3

    from app.routers import dashboard

    def broken():
        raise sqlite3.OperationalError("boom")

    monkeypatch.setattr(dashboard, "_read_inventory", broken)
    response = env["admin"].get("/api/admin/dashboard/inventory")
    assert response.status_code == 503
    assert "No fue posible leer los datos de productos" in response.json()["detail"]


# --- 3.2 Confiabilidad: revisión automática ------------------------------

def test_health_monitor_checks_periodically_and_reports_failures(monkeypatch, caplog):
    calls = []

    def fake_check():
        calls.append(1)
        if len(calls) == 2:
            raise RuntimeError("falla simulada")

    async def scenario():
        task = asyncio.create_task(run_health_monitor(0.01, fake_check))
        await asyncio.sleep(0.1)
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task

    with caplog.at_level("ERROR", logger="kermel.health"):
        asyncio.run(scenario())

    assert len(calls) >= 3
    assert any("falla simulada" in record.message for record in caplog.records)
