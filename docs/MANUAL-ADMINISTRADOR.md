# Manual del administrador – Kermel Corp

Las cuentas de administrador no se crean desde el registro público: las
aprovisiona el responsable del sistema. Al iniciar sesión, el administrador
llega al panel (`Dashboard.html`), cuyo menú lateral tiene: **Dashboard**,
**Gráficos**, **Gestión de productos**, **Gestión de categorías** y **Gestión
de pedidos**. El botón **Ayuda** abre una versión resumida de este manual.

## 1. Leer el dashboard de inventario

- **Dashboard (resumen):** total de productos, categorías, unidades
  disponibles, valor del inventario (COP) y productos agotados.
- **Gráficos:** unidades disponibles por categoría, stock por categoría y
  productos por categoría.
- **Controles:** *Actualizar* recarga los datos; *Pausar actualizaciones*
  detiene la actualización automática; *Activar modo oscuro / claro* cambia el
  tema.
- Si los datos de productos no se pueden leer, el panel muestra una alerta de
  error. Con inventario vacío los indicadores se muestran en cero.

“Unidades disponibles” = stock total menos las unidades reservadas por pedidos
pendientes.

## 2. Gestionar categorías

1. Ve a **Gestión de categorías**.
2. Escribe el nombre (y, si quieres, una descripción) y pulsa **Crear
   categoría**.
3. Para renombrar, pulsa *Editar*, cambia los datos y guarda.

El nombre debe ser único; si ya existe verás “Ya existe una categoria
registrada con ese nombre”. Debes crear al menos una categoría antes de
registrar productos.

## 3. Gestionar productos

1. Ve a **Gestión de productos**.
2. Completa **nombre, marca, categoría, precio y stock**. El precio debe ser
   mayor que cero y el stock no puede ser negativo. Opcionalmente: socket,
   icono, especificaciones e imagen.
3. Pulsa **Crear producto**. Cada producto pertenece a una sola categoría.
4. Para modificar, pulsa **Editar**. El stock que editas es el **total**
   (incluye las reservas de pedidos pendientes).
5. **Eliminar** retira el producto del catálogo, previa confirmación.

Un producto con stock disponible 0 se muestra como “agotado” a los clientes.

## 4. Gestionar pedidos

El estado avanza en orden fijo: **Pendiente → Confirmado → Enviado →
Entregado**. No se pueden saltar estados; si se intenta, la acción se bloquea
y se conserva el estado original.

- **Confirmado:** descuenta del inventario las unidades del pedido.
- **Entregado:** confirma también el cobro en efectivo.
- **Cancelar:** solo un pedido *Pendiente*, previa confirmación; las unidades
  reservadas vuelven al inventario. En otro estado se muestra “El pedido no
  puede ser cancelado en su estado actual”.
- Cada cambio de estado notifica al cliente dentro de la tienda y actualiza su
  historial.
- El botón de detalle muestra los productos, cantidades y valores del pedido.

## 5. Soporte

Si algo no funciona, el equipo de desarrollo de Kermel Corp atiende las
solicitudes de soporte. Indica la sección y el mensaje que ves en pantalla.
