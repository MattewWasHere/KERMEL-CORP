# Documentación técnica – Kermel Corp

## 1. Arquitectura

- **Frontend:** HTML, CSS y JavaScript sin framework, con arquitectura MVC
  (`frontend/model`, `frontend/view`, `frontend/controller`).
- **Backend:** API REST con FastAPI (`backend/app`). Intercambia JSON por HTTP.
- **Base de datos:** SQLite en `backend/data/kermel.db`.
- **Productos precargados:** `backend/data/products.json`. Se importa a SQLite
  en el primer inicio; después SQLite es la fuente de las lecturas del
  catálogo y del dashboard, y el JSON queda como respaldo de los datos
  iniciales.
- **Revisión automática:** mientras la API está activa revisa su estado cada
  5 minutos (`KERMEL_HEALTHCHECK_SECONDS`, 300 por defecto).

## 2. Instalación y ejecución en localhost

Los pasos completos (Linux, macOS y Windows) están en el
[README principal](../README.md). Resumen:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
cd backend && ../.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
# en otra terminal, desde la raíz:
python3 -m http.server 5500 --directory frontend
```

Frontend: <http://127.0.0.1:5500> · API: <http://127.0.0.1:8000> · Documentación
interactiva: <http://127.0.0.1:8000/docs>.

| Variable de entorno | Efecto | Valor por defecto |
| --- | --- | --- |
| `KERMEL_ALLOWED_ORIGINS` | Orígenes CORS permitidos (separados por coma) | puertos 5500 y 5501 en `localhost` y `127.0.0.1` |
| `KERMEL_COOKIE_SECURE` | `true` marca la cookie de sesión como segura (usar con HTTPS) | `false` |
| `KERMEL_HEALTHCHECK_SECONDS` | Intervalo de la revisión automática | `300` |

Pruebas: desde `backend/`, `python -m pytest -q` (requiere
`backend/requirements-dev.txt`).

## 3. Endpoints de la API

La sesión se maneja con una cookie que crea `POST /api/auth/login`. “Admin”
exige rol `admin`; “Sesión” exige un usuario autenticado; “Público” no exige
sesión. Los mensajes de error están en español.

### Autenticación (`/api/auth`)

| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| POST | `/register` | Público | Crea una cuenta de cliente (201). Cuerpo: `name`, `email`, `password` (mín. 8) |
| POST | `/login` | Público | Inicia sesión. Cuerpo: `username` (correo), `password` |
| GET | `/me` | Sesión | Datos del usuario autenticado |
| POST | `/logout` | Sesión | Cierra la sesión |

### Productos (`/api/products`)

| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| GET | `` | Público | Catálogo paginado. Parámetros: `page`, `page_size` (máx. 100) y filtros de categoría, marca, precio, nombre y socket. Respuesta: `items`, `page`, `page_size`, `total`, `total_pages` |
| GET | `/filters` | Público | Valores disponibles para los filtros |
| GET | `/{product_id}` | Público | Detalle de un producto |
| GET | `/admin` | Admin | Catálogo con stock total y reservado |
| POST | `` | Admin | Crea un producto (201) |
| PUT | `/{product_id}` | Admin | Modifica un producto |
| DELETE | `/{product_id}` | Admin | Elimina un producto (204) |

### Categorías (`/api/categories`)

| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| GET | `` | Público | Lista de categorías |
| POST | `` | Admin | Crea una categoría (201); el nombre debe ser único |
| PUT | `/{category_id}` | Admin | Renombra o edita una categoría |

### Carrito (`/api/cart`) – requiere sesión

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `` | Carrito del usuario con subtotales y total |
| POST | `/items` | Agrega un producto. Cuerpo: `product_id`, `quantity` (1–1000) |
| PATCH | `/items/{product_id}` | Cambia la cantidad (ajusta al máximo disponible) |
| DELETE | `/items/{product_id}` | Quita un producto (204) |

### Pedidos (`/api/pedidos`)

| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| POST | `` | Sesión | Genera un pedido desde el carrito (201). `payment_method`: `efectivo_contra_entrega` |
| GET | `/mis-pedidos` | Sesión | Historial del cliente |
| GET | `/notificaciones` | Sesión | Notificaciones de cambio de estado |
| GET | `/{order_id}` | Sesión | Detalle de un pedido (el cliente solo ve los suyos) |
| POST | `/{order_id}/cancelar` | Sesión | Cancela un pedido Pendiente |
| GET | `` | Admin | Pedidos desde un momento dado (actualización del panel) |
| GET | `/recientes` | Admin | Pedidos recientes |
| PATCH | `/{order_id}/estado` | Admin | Cambia el estado en orden. Cuerpo: `estado` |
| POST | `/{order_id}/entregar-y-cobrar` | Admin | Marca Entregado y confirma el cobro |

### Dashboard y salud

| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| GET | `/api/admin/dashboard/inventory` | Admin | Indicadores del inventario (ver sección 5) |
| GET | `/api/health` | Público | Comprobación de estado |

> Los permisos por ruta deben contrastarse con la documentación interactiva
> `/docs`, que se genera del código y es la referencia vigente.

## 4. Estructura del archivo JSON de productos

`backend/data/products.json` es una lista de objetos:

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `id` | entero | Identificador del producto |
| `name` | texto | Nombre |
| `category` | texto | Nombre de la categoría (se crea si no existe) |
| `brand` | texto | Marca |
| `price` | entero | Precio en COP |
| `socket` | texto o `null` | Socket / compatibilidad |
| `stock` | entero | Unidades en inventario |
| `icon` | texto | Emoji mostrado sin imagen |
| `specs` | lista de textos | Características |
| `image` | texto o `null` | URL de la imagen |

```json
{
  "id": 1, "name": "Ryzen 5 5600", "category": "Procesador", "brand": "AMD",
  "price": 520000, "socket": "AM4", "stock": 12, "icon": "🧠",
  "specs": ["6 núcleos / 12 hilos", "Hasta 4.4 GHz"], "image": null
}
```

Si el archivo no se puede leer, el dashboard responde con un error 503
(“No fue posible leer los datos de productos.”) y el panel muestra una alerta.

## 5. Modelo de datos (SQLite)

| Tabla | Contenido principal |
| --- | --- |
| `users` | `id`, `name`, `email` (único), `password_hash`, `role` (`cliente` o `admin`) |
| `sessions` | `token_hash`, `user_id`, `expires_at` |
| `categories` | `id`, `name` (único), `description` |
| `products` | `id`, `name`, `category`, `brand`, `price`, `socket`, `stock`, `reserved_stock`, `icon`, `specs`, `image`, `category_id`, `is_active` |
| `carts` / `cart_items` | Carrito por usuario; ítems `(user_id, product_id, quantity)` |
| `orders` | `id`, `created_by`, `cliente`, `producto`, `categoria`, `total`, `estado` (`Pendiente`, `Confirmado`, `Enviado`, `Entregado`, `Cancelado`), `created_at`, `payment_method` |
| `order_items` | `order_id`, `product_id`, `product_name`, `quantity`, `unit_price` |
| `notifications` | `user_id`, `order_id`, `message`, `created_at`, `is_read` |
| `app_metadata` | Pares clave/valor internos (p. ej. marca de importación del JSON) |

Indicadores del dashboard (`/api/admin/dashboard/inventory`): `total_productos`,
`total_categorias`, `unidades_disponibles`, `unidades_totales`,
`valor_inventario`, `productos_agotados`, `stock_por_categoria` y
`productos_por_categoria`.

## 6. Reglas relevantes del backend

- Disponibilidad: stock disponible = `stock − reserved_stock`; en 0 el producto
  está “agotado” y no se puede agregar al carrito.
- Pedido: al crearlo queda *Pendiente* y reserva unidades; al pasar a
  *Confirmado* se descuenta el inventario; cancelar (solo *Pendiente*) libera
  la reserva.
- Ciclo de vida: Pendiente → Confirmado → Enviado → Entregado, sin saltos.

## 7. Estándares y mantenimiento

El código Python sigue PEP 8 con anotaciones de tipos; los cambios de
funcionalidades se despliegan reiniciando la API (la base SQLite persiste en
`backend/data/kermel.db`). El equipo de desarrollo mantiene esta documentación
y la actualiza en cada versión.
