(() => {
  const api = window.KERMEL_API;
  const byId = (id) => document.getElementById(id);
  const currency = (amount) =>
    Number(amount || 0).toLocaleString("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 0,
    });
  const escapeHtml = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (character) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[character],
    );
  const safeImageUrl = (value) => {
    if (!value) return null;
    try {
      const url = new URL(value, window.location.href);
      return ["http:", "https:"].includes(url.protocol) ? url.href : null;
    } catch {
      return null;
    }
  };
  let categories = [];
  let selectedCategoryId = "";
  let cart = { items: [], total: 0 };
  let currentPage = 1;
  const pageSize = 20;
  let totalPages = 0;
  let currentUser = null;
  const NOT_FOUND_MESSAGE = "El producto buscado no se encuentra disponible en el catálogo";
  const EMPTY_CART_MESSAGE = "El carrito de compras está vacio";
  const NO_ORDERS_MESSAGE = "No tienes pedidos registrados en tu historial";
  const paymentMethodLabels = { efectivo_contra_entrega: "Efectivo contra entrega" };
  const paymentStatusLabels = {
    pendiente: "Pago pendiente",
    pagado: "Pagado",
    no_registrado: "Pago no registrado",
  };

  function setMessage(id, text, type = "") {
    const element = byId(id);
    element.textContent = text;
    element.className = `store-message ${type}`.trim();
  }

  function updateSection() {
    let name = "Catálogo";
    if (byId("productDialog").open) name = "Detalle del producto";
    else if (byId("accountDialog").open) name = "Mi cuenta";
    else if (byId("helpDialog").open) name = "Ayuda";
    else if (!byId("shoppingPanel").hidden) {
      name = byId("cartPanel").hidden ? "Mis pedidos" : "Carrito";
    }
    byId("currentSection").textContent = name;
  }

  function goToCatalog() {
    byId("shoppingPanel").hidden = true;
    byId("accountPanelToggle").setAttribute("aria-expanded", "false");
    updateSection();
    byId("catalogo").scrollIntoView({ behavior: "smooth" });
  }

  async function showProductDetail(productId) {
    try {
      const product = await api.request(`/products/${productId}`);
      const available = product.stock > 0;
      const image = safeImageUrl(product.image);
      byId("productDetail").innerHTML = `
        <div class="detail-layout">
          <div class="product-icon">${
            image
              ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(product.name)}" />`
              : escapeHtml(product.icon || "📦")
          }</div>
          <div class="detail-info">
            <p class="product-meta">${escapeHtml(product.category)} · ${escapeHtml(product.brand)}</p>
            <h3>${escapeHtml(product.name)}</h3>
            <p class="product-price">${currency(product.price)}</p>
            <p class="detail-status ${available ? "" : "stock-unavailable"}">${
              available ? `Disponible · ${product.stock} unidades` : "Agotado"
            }</p>
            ${product.socket ? `<p class="product-meta">Socket ${escapeHtml(product.socket)}</p>` : ""}
            <ul class="product-specs">${(product.specs || []).map((spec) => `<li>${escapeHtml(spec)}</li>`).join("")}</ul>
            ${available ? `<div class="detail-buy">
              <label class="product-quantity">Cantidad
                <input type="number" min="1" max="${product.stock}" value="1" data-detail-quantity aria-label="Cantidad de ${escapeHtml(product.name)}" />
              </label>
              <button type="button" data-detail-add="${product.id}">Agregar al carrito</button>
            </div>` : ""}
          </div>
        </div>`;
      setMessage("productDialogMessage", "");
      byId("productDialog").showModal();
      updateSection();
    } catch (error) {
      setMessage("storeMessage", error.message, "error");
      loadProducts();
    }
  }

  function showAccount() {
    if (!currentUser) return;
    byId("accountDetails").innerHTML = `
      <div><dt>Nombre</dt><dd>${escapeHtml(currentUser.username)}</dd></div>
      <div><dt>Correo electrónico</dt><dd>${escapeHtml(currentUser.email)}</dd></div>
      <div><dt>Tipo de cuenta</dt><dd>Cliente</dd></div>`;
    byId("accountDialog").showModal();
    updateSection();
  }

  async function loadProductFilters() {
    const filters = await api.request("/products/filters");
    byId("brandFilter").innerHTML =
      '<option value="">Todas las marcas</option>' +
      filters.brands.map(
        (brand) =>
          `<option value="${escapeHtml(brand)}">${escapeHtml(brand)}</option>`,
      ).join("");
    byId("socketFilter").innerHTML =
      '<option value="">Todos los sockets</option>' +
      filters.sockets.map(
        (socket) =>
          `<option value="${escapeHtml(socket)}">${escapeHtml(socket)}</option>`,
      ).join("");
  }

  async function loadIdentity() {
    try {
      const user = await api.request("/auth/me");
      if (user.role === "admin") {
        window.location.replace("Dashboard.html");
        return false;
      }
      currentUser = user;
      return true;
    } catch (error) {
      if (error.status === 401) window.location.replace("index.html");
      else setMessage("storeMessage", error.message, "error");
      return false;
    }
  }

  async function loadCategories() {
    categories = await api.request("/categories");
    byId("categoryMenu").innerHTML = [
      `<button type="button" role="menuitem" data-category="" class="${selectedCategoryId === "" ? "selected" : ""}">Todas las categorías</button>`,
      ...categories.map(
        (category) =>
          `<button type="button" role="menuitem" data-category="${category.id}" class="${String(selectedCategoryId) === String(category.id) ? "selected" : ""}">${escapeHtml(category.name)}</button>`,
      ),
    ].join("");
    byId("categoryFilter").innerHTML =
      '<option value="">Todas las categorías</option>' +
      categories.map(
        (category) =>
          `<option value="${category.id}">${escapeHtml(category.name)}</option>`,
      ).join("");
    byId("categoryFilter").value = String(selectedCategoryId);
  }

  function closeFilterPanel() {
    byId("filterPanel").classList.remove("open");
    byId("filterToggle").setAttribute("aria-expanded", "false");
  }

  async function loadProducts() {
    const params = new URLSearchParams();
    const search = byId("search").value.trim();
    const brand = byId("brandFilter").value;
    const socket = byId("socketFilter").value;
    const minPrice = byId("minPrice").value;
    const maxPrice = byId("maxPrice").value;
    if (search) params.set("search", search);
    if (selectedCategoryId) params.set("category_id", selectedCategoryId);
    if (brand) params.set("brand", brand);
    if (socket) params.set("socket", socket);
    if (minPrice) params.set("min_price", minPrice);
    if (maxPrice) params.set("max_price", maxPrice);
    params.set("page", String(currentPage));
    params.set("page_size", String(pageSize));
    const query = params.toString();
    const hasFilters = Boolean(
      search || selectedCategoryId || brand || socket || minPrice || maxPrice,
    );
    try {
      const result = await api.request(`/products${query ? `?${query}` : ""}`);
      const products = result.items;
      totalPages = result.total_pages;
      if (totalPages > 0 && currentPage > totalPages) {
        currentPage = totalPages;
        await loadProducts();
        return;
      }
      const firstResult = result.total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
      const lastResult = Math.min(currentPage * pageSize, result.total);
      const productLabel = result.total === 1 ? "producto" : "productos";
      byId("resultsCount").textContent =
        `${firstResult}-${lastResult} de ${result.total} ${productLabel}`;
      byId("pageInfo").textContent =
        `Página ${currentPage} de ${Math.max(totalPages, 1)}`;
      byId("previousPage").disabled = currentPage <= 1;
      byId("nextPage").disabled = currentPage >= totalPages;
      byId("products").innerHTML = products.length
        ? products
            .map(
              (product) => `
        <article class="product-card">
          <div class="product-icon">${
            safeImageUrl(product.image)
              ? `<img src="${escapeHtml(safeImageUrl(product.image))}" alt="${escapeHtml(product.name)}" loading="lazy" />`
              : escapeHtml(product.icon || "📦")
          }</div>
          <p class="product-meta">${escapeHtml(product.category)} · ${escapeHtml(product.brand)}</p>
          <h3>${escapeHtml(product.name)}</h3>
          <ul class="product-specs">${(product.specs || []).map((spec) => `<li>${escapeHtml(spec)}</li>`).join("")}</ul>
          <p class="product-meta">${product.socket ? `Socket ${escapeHtml(product.socket)} · ` : ""}<span class="${product.stock ? "" : "stock-unavailable"}">${product.stock ? `${product.stock} disponibles` : "Agotado"}</span></p>
          <p class="product-price">${currency(product.price)}</p>
          <button type="button" class="secondary-button" data-detail="${product.id}">Ver detalle</button>
          <label class="product-quantity">Cantidad
            <input type="number" min="1" max="${product.stock}" value="1" data-add-quantity="${product.id}" aria-label="Cantidad de ${escapeHtml(product.name)}" />
          </label>
          <button type="button" data-add="${product.id}" ${product.stock <= 0 ? "disabled" : ""}>Agregar al carrito</button>
        </article>`,
            )
            .join("")
        : `<div class="empty-state empty-state-action"><p>${escapeHtml(result.message || (hasFilters ? NOT_FOUND_MESSAGE : "No hay productos registrados en el catálogo."))}</p><button type="button" id="backToMainMenu" class="secondary-button">Volver al menú principal</button></div>`;
      setMessage(
        "storeMessage",
        `${result.total} ${productLabel} encontrado(s).`,
      );
    } catch (error) {
      setMessage("storeMessage", error.message, "error");
    }
  }

  async function loadCart() {
    try {
      cart = await api.request("/cart");
      byId("cartContents").innerHTML = cart.items.length
        ? cart.items
            .map(
              (item) => `
        <div class="cart-item">
          <div class="cart-item-info"><strong>${escapeHtml(item.name)}</strong><span>${currency(item.price)} c/u · Subtotal ${currency(item.subtotal)}</span><span>${item.available_stock} disponibles</span></div>
          <div class="cart-actions">
            <input type="number" min="1" max="${item.available_stock}" value="${item.quantity}" aria-label="Cantidad de ${escapeHtml(item.name)}" data-quantity="${item.product_id}" />
            <button type="button" data-update="${item.product_id}">Guardar</button>
            <button type="button" class="secondary-button" data-remove="${item.product_id}">Quitar</button>
          </div>
        </div>`,
            )
            .join("")
        : `<div class="empty-state empty-state-action"><p>${escapeHtml(cart.message || EMPTY_CART_MESSAGE)}</p><button type="button" class="secondary-button" data-go-catalog>Ir al catálogo</button></div>`;
      byId("cartTotal").textContent = currency(cart.total);
      byId("cartCount").textContent = cart.items.reduce(
        (sum, item) => sum + item.quantity,
        0,
      );
      byId("checkoutButton").disabled = cart.items.length === 0;
    } catch (error) {
      setMessage("cartMessage", error.message, "error");
    }
  }

  async function loadOrders() {
    try {
      const orders = await api.request("/pedidos/mis-pedidos");
      byId("ordersContents").innerHTML = orders.length
        ? orders
            .map(
              (order) => `
        <div class="order-item">
          <div class="order-item-info">
            <strong>Pedido #${order.id} · ${escapeHtml(order.estado)}</strong>
            <span>${new Date(order.fecha).toLocaleString("es-CO")}</span>
            <span>${escapeHtml(order.producto)} · ${currency(order.total)}</span>
            <span>${escapeHtml(paymentStatusLabels[order.payment_status] || "Pago no registrado")} · ${escapeHtml(paymentMethodLabels[order.payment_method] || "Sin método de pago")}</span>
          </div>
          <div>
            <button type="button" class="secondary-button" data-order-details="${order.id}">Ver detalle</button>
            ${order.estado === "Pendiente" ? `<button type="button" class="secondary-button" data-cancel="${order.id}">Cancelar</button>` : ""}
          </div>
          <div id="orderDetails-${order.id}" class="order-details" hidden></div>
        </div>`,
            )
            .join("")
        : `<div class="empty-state empty-state-action"><p>${NO_ORDERS_MESSAGE}</p><button type="button" class="secondary-button" data-go-catalog>Ir al catálogo</button></div>`;
    } catch (error) {
      setMessage("orderMessage", error.message, "error");
    }
  }

  async function loadNotifications() {
    try {
      const notifications = await api.request("/pedidos/notificaciones");
      byId("notifications").innerHTML = notifications.length
        ? notifications
            .map(
              (notification) => `
        <li><strong>${notification.is_read ? "" : "Nueva · "}${escapeHtml(notification.message)}</strong><br><small>${new Date(notification.created_at).toLocaleString("es-CO")}</small></li>`,
            )
            .join("")
        : '<li class="empty-state">No tienes notificaciones.</li>';
    } catch (error) {
      setMessage("orderMessage", error.message, "error");
    }
  }

  async function showOrderDetails(orderId) {
    const details = byId(`orderDetails-${orderId}`);
    if (!details) return;
    if (!details.hidden) {
      details.hidden = true;
      return;
    }

    try {
      const order = await api.request(`/pedidos/${orderId}`);
      details.innerHTML = `
        <p><strong>Método de pago:</strong> ${escapeHtml(paymentMethodLabels[order.payment_method] || "No registrado")}</p>
        <p><strong>Estado del pago:</strong> ${escapeHtml(paymentStatusLabels[order.payment_status] || "Pago no registrado")}</p>
        ${order.paid_at ? `<p><strong>Pago confirmado:</strong> ${new Date(order.paid_at).toLocaleString("es-CO")}</p>` : ""}
        <ul>${order.items.map((item) => `
          <li>${escapeHtml(item.product_name)} × ${item.quantity} — ${currency(item.subtotal)}</li>
        `).join("")}</ul>`;
      details.hidden = false;
    } catch (error) {
      setMessage("orderMessage", error.message, "error");
    }
  }

  async function addToCart(productId, quantity, messageId = "cartMessage") {
    try {
      const result = await api.request("/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: Number(productId),
          quantity: Number(quantity),
        }),
      });
      setMessage(
        messageId,
        result.message,
        result.adjusted ? "warning" : "success",
      );
      await loadCart();
    } catch (error) {
      setMessage(messageId, error.message, "error");
    }
  }

  async function changeCartItem(productId, quantity) {
    try {
      const result = await api.request(`/cart/items/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity: Number(quantity) }),
      });
      setMessage(
        "cartMessage",
        result.message,
        result.adjusted ? "warning" : "success",
      );
      await loadCart();
    } catch (error) {
      setMessage("cartMessage", error.message, "error");
    }
  }

  async function removeCartItem(productId) {
    try {
      await api.request(`/cart/items/${productId}`, { method: "DELETE" });
      setMessage("cartMessage", "Producto retirado del carrito.", "success");
      await loadCart();
    } catch (error) {
      setMessage("cartMessage", error.message, "error");
    }
  }

  async function checkout() {
    byId("checkoutButton").disabled = true;
    try {
      const order = await api.request(
        "/pedidos",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            payment_method: "efectivo_contra_entrega",
          }),
        },
        "No se pudo confirmar el pedido.",
      );
      setMessage(
        "cartMessage",
        `Pedido #${order.id} creado con estado ${order.estado}.`,
        "success",
      );
      await Promise.all([
        loadCart(),
        loadOrders(),
        loadNotifications(),
        loadProducts(),
      ]);
      setShoppingTab("orders");
    } catch (error) {
      setMessage("cartMessage", error.message, "error");
    } finally {
      byId("checkoutButton").disabled = cart.items.length === 0;
    }
  }

  async function cancelOrder(orderId) {
    try {
      await api.request(`/pedidos/${orderId}/cancelar`, { method: "POST" });
      setMessage("orderMessage", `Pedido #${orderId} cancelado.`, "success");
      await Promise.all([loadOrders(), loadNotifications(), loadProducts()]);
    } catch (error) {
      setMessage("orderMessage", error.message, "error");
    }
  }

  async function logout() {
    try {
      await api.request("/auth/logout", { method: "POST" });
      window.location.assign("index.html");
    } catch (error) {
      setMessage("storeMessage", error.message, "error");
    }
  }

  function setShoppingTab(tab) {
    const showCart = tab === "cart";
    byId("cartPanel").hidden = !showCart;
    byId("ordersPanel").hidden = showCart;
    byId("cartTab").classList.toggle("active", showCart);
    byId("ordersTab").classList.toggle("active", !showCart);
    byId("cartTab").setAttribute("aria-selected", String(showCart));
    byId("ordersTab").setAttribute("aria-selected", String(!showCart));
    updateSection();
  }

  byId("filters").addEventListener("submit", (event) => {
    event.preventDefault();
    currentPage = 1;
    loadProducts();
  });
  byId("refreshButton").addEventListener("click", () => loadProducts());
  function resetFilters() {
    byId("search").value = "";
    byId("brandFilter").value = "";
    byId("socketFilter").value = "";
    byId("minPrice").value = "";
    byId("maxPrice").value = "";
    selectedCategoryId = "";
    byId("categoryLabel").textContent = "Todas las categorías";
    byId("categoryFilter").value = "";
    currentPage = 1;
    loadCategories();
    closeFilterPanel();
    loadProducts();
  }
  byId("clearFilters").addEventListener("click", resetFilters);
  byId("applyFilters").addEventListener("click", () => {
    currentPage = 1;
    loadProducts();
    closeFilterPanel();
  });
  byId("categoryFilter").addEventListener("change", (event) => {
    selectedCategoryId = event.target.value;
    const chosen = categories.find(
      (category) => String(category.id) === String(selectedCategoryId),
    );
    byId("categoryLabel").textContent = chosen
      ? chosen.name
      : "Todas las categorías";
    byId("categoryMenu")
      .querySelectorAll("[data-category]")
      .forEach((item) => {
        item.classList.toggle(
          "selected",
          item.dataset.category === String(selectedCategoryId),
        );
      });
    currentPage = 1;
    loadProducts();
  });
  byId("brandFilter").addEventListener("change", () => {
    currentPage = 1;
    loadProducts();
  });
  byId("socketFilter").addEventListener("change", () => {
    currentPage = 1;
    loadProducts();
  });
  byId("categoryMenu").addEventListener("click", (event) => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    selectedCategoryId = button.dataset.category;
    currentPage = 1;
    byId("categoryLabel").textContent = button.textContent;
    byId("categoryMenu")
      .querySelectorAll("[data-category]")
      .forEach((item) => {
        item.classList.toggle("selected", item === button);
      });
    byId("categoryFilter").value = String(selectedCategoryId);
    button.closest("details").open = false;
    loadProducts();
  });
  byId("filterToggle").addEventListener("click", () => {
    const open = byId("filterPanel").classList.toggle("open");
    byId("filterToggle").setAttribute("aria-expanded", String(open));
  });
  byId("accountPanelToggle").addEventListener("click", () => {
    const panel = byId("shoppingPanel");
    panel.hidden = !panel.hidden;
    byId("accountPanelToggle").setAttribute(
      "aria-expanded",
      String(!panel.hidden),
    );
    updateSection();
  });
  byId("cartTab").addEventListener("click", () => setShoppingTab("cart"));
  byId("ordersTab").addEventListener("click", () => setShoppingTab("orders"));
  document.addEventListener("click", (event) => {
    const shopping = document.querySelector(".shopping-menu");
    if (!shopping.contains(event.target)) {
      byId("shoppingPanel").hidden = true;
      byId("accountPanelToggle").setAttribute("aria-expanded", "false");
      updateSection();
    }
    if (event.target.closest("[data-go-catalog]")) goToCatalog();
    const categoryMenu = document.querySelector(".category-dropdown");
    if (!categoryMenu.contains(event.target)) categoryMenu.open = false;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    byId("shoppingPanel").hidden = true;
    byId("accountPanelToggle").setAttribute("aria-expanded", "false");
    closeFilterPanel();
    updateSection();
  });
  byId("products").addEventListener("click", (event) => {
    if (event.target.closest("#backToMainMenu")) {
      resetFilters();
      return;
    }
    const detail = event.target.closest("[data-detail]");
    if (detail) {
      showProductDetail(detail.dataset.detail);
      return;
    }
    const button = event.target.closest("[data-add]");
    if (!button) return;
    const quantity = byId("products").querySelector(
      `[data-add-quantity="${button.dataset.add}"]`,
    ).value;
    addToCart(button.dataset.add, quantity);
  });
  byId("cartContents").addEventListener("click", (event) => {
    const update = event.target.closest("[data-update]");
    const remove = event.target.closest("[data-remove]");
    if (update)
      changeCartItem(
        update.dataset.update,
        byId("cartContents").querySelector(
          `[data-quantity="${update.dataset.update}"]`,
        ).value,
      );
    if (remove) removeCartItem(remove.dataset.remove);
  });
  byId("ordersContents").addEventListener("click", (event) => {
    const button = event.target.closest("[data-cancel]");
    const details = event.target.closest("[data-order-details]");
    if (details) showOrderDetails(details.dataset.orderDetails);
    if (
      button &&
      window.confirm(`¿Deseas cancelar el pedido #${button.dataset.cancel}?`)
    ) {
      cancelOrder(button.dataset.cancel);
    }
  });
  byId("previousPage").addEventListener("click", () => {
    if (currentPage <= 1) return;
    currentPage -= 1;
    loadProducts();
  });
  byId("nextPage").addEventListener("click", () => {
    if (currentPage >= totalPages) return;
    currentPage += 1;
    loadProducts();
  });
  byId("productDetail").addEventListener("click", (event) => {
    const add = event.target.closest("[data-detail-add]");
    if (!add) return;
    addToCart(
      add.dataset.detailAdd,
      byId("productDetail").querySelector("[data-detail-quantity]").value,
      "productDialogMessage",
    );
  });
  byId("closeProductDialog").addEventListener("click", () => byId("productDialog").close());
  byId("closeAccountDialog").addEventListener("click", () => byId("accountDialog").close());
  byId("closeHelpDialog").addEventListener("click", () => byId("helpDialog").close());
  byId("welcome").addEventListener("click", showAccount);
  byId("helpButton").addEventListener("click", () => {
    byId("helpDialog").showModal();
    updateSection();
  });
  ["productDialog", "accountDialog", "helpDialog"].forEach((id) =>
    byId(id).addEventListener("close", updateSection),
  );
  byId("loadNotifications").addEventListener("click", loadNotifications);
  byId("checkoutButton").addEventListener("click", checkout);
  byId("logoutButton").addEventListener("click", logout);

  (async () => {
    if (!(await loadIdentity())) return;
    try {
      await Promise.all([loadCategories(), loadProductFilters()]);
      await Promise.all([
        loadProducts(),
        loadCart(),
        loadOrders(),
        loadNotifications(),
      ]);
    } catch (error) {
      setMessage("storeMessage", error.message, "error");
    }
  })();
})();
