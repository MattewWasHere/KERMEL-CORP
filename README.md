# KERMEL CORP

Aplicación web para la gestión y venta de componentes tecnológicos. El proyecto
está dividido en una API backend y un frontend estático; ambos se ejecutan por
separado en desarrollo.

## Tecnologías

- **Backend:** Python 3.10 o superior, FastAPI y Uvicorn.
- **Base de datos:** SQLite. La API la inicializa y usa
  `backend/data/kermel.db` para guardar los datos.
- **Frontend:** HTML, CSS y JavaScript sin framework ni proceso de compilación.
- **Gráficos:** dibujados con HTML y CSS en el panel, sin librerías externas.
- **Tipografía:** Inter, cargada desde Google Fonts.

No se necesita Node.js ni npm para ejecutar el frontend. Para cargar la
tipografía desde Google Fonts sí se necesita conexión a internet; sin ella, la
aplicación funciona con la fuente del sistema.

## Requisitos

- Python 3.10 o superior.
- Un navegador web moderno.
- Git, si vas a clonar el repositorio.

## Configuración inicial

Ejecuta estos pasos desde la carpeta raíz del proyecto.

### Linux o macOS

```bash
python3 --version
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
```

### Windows PowerShell

```powershell
py --version
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

Si ya existe el entorno `.venv`, no hace falta volver a crearlo: instala o
actualiza las dependencias con el comando de `pip`.

## Iniciar la aplicación

La API y el frontend se inician por separado. Necesitas dos terminales abiertas
en la raíz del proyecto: una para la API y otra para el frontend.

### 1. Iniciar la API

En la primera terminal, entra a `backend` y ejecuta Uvicorn.

**Linux o macOS:**

```bash
cd backend
../.venv/bin/python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

**Windows PowerShell:**

```powershell
cd backend
..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Deja esta terminal abierta mientras uses la aplicación. La API se inicia en
<http://127.0.0.1:8000>. Puedes comprobar que está activa en
<http://127.0.0.1:8000/api/health> y consultar sus endpoints en
<http://127.0.0.1:8000/docs>.

Al iniciar, la aplicación prepara la base de datos. En una instalación nueva,
el catálogo se importa desde `backend/data/products.json` si está disponible;
de lo contrario, utiliza el catálogo inicial definido por el backend. La base
de datos permanece en `backend/data/kermel.db`: no la borres si quieres
conservar los datos guardados.

### 2. Iniciar el frontend

Abre una segunda terminal en la raíz del proyecto y sirve la carpeta `frontend`
por HTTP.

**Linux o macOS:**

```bash
python3 -m http.server 5500 --directory frontend
```

**Windows PowerShell:**

```powershell
py -m http.server 5500 --directory frontend
```

Deja también esta terminal abierta. Abre <http://127.0.0.1:5500> en el
navegador; la página de inicio de sesión es `index.html`. Los clientes llegan
a la tienda (`store.html`) tras iniciar sesión; los administradores llegan al
panel de gestión (`Dashboard.html`).

| Página | Uso |
| --- | --- |
| `index.html` | Inicio de sesión para clientes y administradores. |
| `register.html` | Registro público; siempre crea cuentas de cliente. |
| `admin.html` | Inicio de sesión exclusivo para administradores: rechaza las cuentas de cliente. No hay enlace hacia ella; ábrela escribiendo la dirección, por ejemplo <http://127.0.0.1:5500/admin.html>. |
| `store.html` | Tienda del cliente. |
| `Dashboard.html` | Panel de gestión del administrador. |

No abras los archivos HTML directamente con `file://`: el frontend necesita un
origen HTTP para comunicarse correctamente con la API.

### 3. Detener los servidores

En cada terminal, pulsa `Ctrl+C`.

## Direcciones locales

| Servicio | Dirección |
| --- | --- |
| Frontend | <http://127.0.0.1:5500> |
| API | <http://127.0.0.1:8000> |
| Documentación de la API | <http://127.0.0.1:8000/docs> |
| Comprobación de salud | <http://127.0.0.1:8000/api/health> |

El frontend construye la dirección de la API con el mismo nombre de host que
usas para abrirlo y el puerto `8000`. Por eso, usa el mismo host en ambos
servicios (por ejemplo, `127.0.0.1` en los dos). La configuración CORS del
backend permite por defecto los puertos de frontend `5500` y `5501`.

Si necesitas usar otro puerto para el frontend, define
`KERMEL_ALLOWED_ORIGINS` con el origen completo antes de iniciar la API. Por
ejemplo, para el puerto `3000`:

**Linux o macOS:**

```bash
export KERMEL_ALLOWED_ORIGINS="http://127.0.0.1:3000,http://localhost:3000"
```

**Windows PowerShell:**

```powershell
$env:KERMEL_ALLOWED_ORIGINS = "http://127.0.0.1:3000,http://localhost:3000"
```

Después, inicia o reinicia la API desde esa misma terminal.

`KERMEL_ALLOWED_ORIGINS` reemplaza la lista por defecto; no se suma a ella. En
el ejemplo anterior, los puertos `5500` y `5501` dejan de estar permitidos. Si
quieres seguir usándolos, inclúyelos también en la variable, separados por
comas.

## Variables de entorno

Todas son opcionales. Defínelas en la terminal de la API antes de iniciarla,
igual que `KERMEL_ALLOWED_ORIGINS`.

| Variable | Valor por defecto | Uso |
| --- | --- | --- |
| `KERMEL_ALLOWED_ORIGINS` | Puertos `5500` y `5501` en `localhost` y `127.0.0.1` | Orígenes del frontend que pueden llamar a la API (CORS), separados por comas. |
| `KERMEL_COOKIE_SECURE` | `false` | Con `true`, la cookie de sesión solo se envía por HTTPS. Actívala cuando sirvas la aplicación con HTTPS. |
| `KERMEL_HEALTHCHECK_SECONDS` | `300` | Cada cuántos segundos la API comprueba automáticamente la base de datos. El resultado se registra en el log de la terminal de la API. |

## Crear una cuenta de administrador

La API no crea ningún administrador al iniciar y el registro público solo crea
clientes. Para obtener un administrador:

1. Con la API en marcha, registra la cuenta en `register.html`.
2. Detén la API (`Ctrl+C`) y, desde la raíz del proyecto, cambia el rol de esa
   cuenta. Sustituye el correo del ejemplo por el que registraste.

   **Linux o macOS:**

   ```bash
   .venv/bin/python -c "import sqlite3; c = sqlite3.connect('backend/data/kermel.db'); n = c.execute(\"UPDATE users SET role = 'admin' WHERE email = 'admin@ejemplo.com'\").rowcount; c.commit(); print(n, 'cuenta(s) actualizada(s)')"
   ```

   **Windows PowerShell:**

   ```powershell
   .\.venv\Scripts\python.exe -c "import sqlite3; c = sqlite3.connect('backend/data/kermel.db'); n = c.execute(\"UPDATE users SET role = 'admin' WHERE email = 'admin@ejemplo.com'\").rowcount; c.commit(); print(n, 'cuenta(s) actualizada(s)')"
   ```

   Si el comando muestra `0 cuenta(s) actualizada(s)`, el correo no coincide
   con ninguna cuenta registrada.
3. Vuelve a iniciar la API y entra con esa cuenta en `index.html` o
   `admin.html`. Si ya tenías la sesión abierta, cierra sesión y entra de
   nuevo para llegar al panel.

## Pruebas

Las pruebas del backend usan pytest. Instala las dependencias de desarrollo y
ejecútalas desde la carpeta `backend/`.

**Linux o macOS:**

```bash
.venv/bin/python -m pip install -r backend/requirements-dev.txt
cd backend
../.venv/bin/python -m pytest -q
```

**Windows PowerShell:**

```powershell
.\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt
cd backend
..\.venv\Scripts\python.exe -m pytest -q
```

## Estructura principal

```text
backend/
  app/                 API FastAPI, rutas y lógica de la aplicación
  data/                Base SQLite y catálogo inicial
  tests/               Pruebas de la API con pytest
  requirements.txt     Dependencias del backend
  requirements-dev.txt Dependencias para ejecutar las pruebas
frontend/
  controller/          Controladores y configuración de la API
  model/               Modelos del frontend
  view/                Vistas y estilos
  *.html               Login, registro, tienda y panel administrativo
```

La tienda conecta el catálogo, filtros, carrito, checkout, pedidos y
notificaciones de la API. El único método de pago es efectivo contra entrega:
el pedido queda con el pago pendiente hasta que el administrador cambia su
estado a `Entregado`, y en ese momento se registra el cobro. El panel administrativo gestiona inventario,
productos, categorías y estados de pedidos. El registro público crea cuentas
de cliente; las cuentas con rol `admin` no se pueden crear desde el
formulario público (consulta [Crear una cuenta de administrador](#crear-una-cuenta-de-administrador)).
El catálogo administrativo usa `GET /api/products/admin`, que requiere sesión
de administrador y devuelve el stock total y el reservado para que las
actualizaciones de inventario no confundan disponibilidad con unidades físicas.

Consulta la [guía de integración del frontend y el backend](./GUIA-INTEGRACION-FRONTEND-BACKEND.md)
para ver el flujo del panel, los campos de productos, las rutas disponibles y
las reglas del inventario y los pedidos.

## Documentación

- [Manual de usuario (cliente)](./docs/MANUAL-USUARIO.md)
- [Manual del administrador](./docs/MANUAL-ADMINISTRADOR.md)
- [Documentación técnica](./docs/DOCUMENTACION-TECNICA.md): endpoints, JSON de
  productos, modelo de datos e instalación.
