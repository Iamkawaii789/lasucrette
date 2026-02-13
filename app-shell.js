(function () {
  const EXCLUDED_PAGES = ["gcash.html", "bank.html", "creditcard.html"];
  const AUTH_PAGES = ["login.html", "register.html", "otp.html"];

  function pageName() {
    const path = window.location.pathname || "";
    return path.split("/").pop().toLowerCase();
  }

  function shellEnabled() {
    const page = pageName();
    return !EXCLUDED_PAGES.includes(page) && !AUTH_PAGES.includes(page);
  }

  function getUsers() {
    return JSON.parse(localStorage.getItem("users")) || [];
  }

  function getCurrentUserRecord() {
    const users = getUsers();
    const current = localStorage.getItem("currentUser");
    return users.find(u => u.username === current) || null;
  }

  function initials() {
    const u = getCurrentUserRecord();
    if (!u) return "ME";
    const a = (u.firstName || "").slice(0, 1).toUpperCase();
    const b = (u.lastName || "").slice(0, 1).toUpperCase();
    return (a + b) || "ME";
  }

  function getHistory() {
    return JSON.parse(localStorage.getItem("orderHistory")) || [];
  }

  function setHistory(history) {
    localStorage.setItem("orderHistory", JSON.stringify(history));
  }

  function signature(payload) {
    return JSON.stringify(payload);
  }

  function getSafeTotal(items) {
    if (Array.isArray(items) && items.length) {
      const subtotal = items.reduce((sum, i) => sum + (Number(i.price) * Number(i.quantity)), 0);
      return subtotal + 49 + (deliverySpeed() === "priority" ? 35 : 0);
    }

    if (typeof getOrderTotal === "function") return getOrderTotal();
    const cart = JSON.parse(localStorage.getItem("cart")) || [];
    const subtotal = cart.reduce((sum, i) => sum + (Number(i.price) * Number(i.quantity)), 0);
    return subtotal + (cart.length ? 49 + (deliverySpeed() === "priority" ? 35 : 0) : 0);
  }

  function deliverySpeed() {
    const speed = (localStorage.getItem("deliverySpeed") || "standard").toLowerCase();
    return speed === "priority" ? "priority" : "standard";
  }

  function syncHistoryFromLastOrder() {
    const raw = localStorage.getItem("lastOrder");
    if (!raw) return;

    let items = [];
    try {
      items = JSON.parse(raw) || [];
    } catch (e) {
      return;
    }

    if (!Array.isArray(items) || !items.length) return;

    const paymentType = (localStorage.getItem("paymentType") || "unknown").toLowerCase();
    const schedule = JSON.parse(localStorage.getItem("deliverySchedule") || '{"type":"asap","datetime":""}');
    const delivery = JSON.parse(localStorage.getItem("deliveryDetails") || "null");
    const meta = JSON.parse(localStorage.getItem("activeOrderMeta") || "null");
    const total = getSafeTotal(items);

    const sig = signature({ items, paymentType, schedule, total });
    const lastSynced = localStorage.getItem("lastSyncedOrderSig");
    if (sig === lastSynced) return;

    const id = "LS-" + Date.now();
    const now = new Date().toISOString();

    const updated = getHistory().map(o => {
      if (o.status && o.status !== "Delivered") return { ...o, status: "Delivered" };
      return o;
    });

    updated.unshift({
      id,
      createdAt: now,
      status: "Preparing",
      paymentType,
      items,
      total,
      schedule,
      delivery,
      etaText: meta && meta.etaText ? meta.etaText : etaFromSchedule(schedule, now),
      etaStartMs: meta && meta.etaStartMs ? meta.etaStartMs : null,
      etaEndMs: meta && meta.etaEndMs ? meta.etaEndMs : null,
      scheduleType: meta && meta.scheduleType ? meta.scheduleType : (schedule.type || "asap")
    });

    setHistory(updated);
    localStorage.setItem("selectedOrderId", id);
    localStorage.setItem("lastSyncedOrderSig", sig);
  }

  function selectedOrder() {
    const all = getHistory();
    const selectedId = localStorage.getItem("selectedOrderId");
    if (selectedId) {
      const selected = all.find(o => o.id === selectedId);
      if (selected) return selected;
    }
    return all.find(o => o.status !== "Delivered") || all[0] || null;
  }

  function dateLabel(iso) {
    if (!iso) return "";
    return new Date(iso).toLocaleString();
  }

  function paymentLabel(type) {
    const normalized = (type || "").toLowerCase();
    if (normalized === "gcash" || normalized === "qrph") return "QRPH";
    if (normalized === "bank") return "Bank";
    if (normalized === "card") return "Credit Card";
    return "N/A";
  }

  function etaFromSchedule(schedule, createdAtIso) {
    const createdAt = createdAtIso ? new Date(createdAtIso) : new Date();
    if (schedule && schedule.type === "scheduled" && schedule.datetime) {
      return "Scheduled for " + new Date(schedule.datetime).toLocaleString();
    }

    const speed = deliverySpeed();
    const startOffset = speed === "priority" ? 20 : 40;
    const endOffset = speed === "priority" ? 30 : 45;
    const start = new Date(createdAt.getTime() + startOffset * 60000);
    const end = new Date(createdAt.getTime() + endOffset * 60000);
    return (speed === "priority" ? "Priority ETA " : "Standard ETA ") + startOffset + "-" + endOffset + " minutes (" +
      start.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) +
      " - " +
      end.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) +
      ")";
  }

  function orderStage(order) {
    if (!order) return "Preparing";
    if (order.status === "Delivered") return "Delivered";

    const createdAtMs = order.createdAt ? new Date(order.createdAt).getTime() : Date.now();
    const etaEndMs = Number(order.etaEndMs) || (createdAtMs + (deliverySpeed() === "priority" ? 30 : 45) * 60000);
    const now = Date.now();

    if (now >= etaEndMs) return "Delivered";

    const fraction = Math.max(0, Math.min(0.999, (now - createdAtMs) / Math.max(etaEndMs - createdAtMs, 1)));
    if (fraction < 0.2) return "Preparing";
    if (fraction < 0.4) return "Waiting for Rider";
    if (fraction < 0.6) return "Rider Picked up";
    return "On the Way";
  }

  function syncLiveStatuses() {
    const history = getHistory();
    let changed = false;
    const updated = history.map(order => {
      if (!order) return order;
      if (order.status === "Delivered") return order;
      const liveStatus = orderStage(order);
      if (liveStatus !== order.status) {
        changed = true;
        return { ...order, status: liveStatus };
      }
      return order;
    });
    if (changed) setHistory(updated);
    return changed;
  }

  function riderForOrder(orderId) {
    const riders = [
      { name: "Carlo M.", phone: "0917 456 1288", vehicle: "Yamaha Mio", plate: "NCR 54-12", rating: "4.9", photo: "https://placehold.co/96x96/e3d1bf/4a2f1c?text=CM" },
      { name: "Mika D.", phone: "0918 221 9934", vehicle: "Honda Click", plate: "NCR 72-09", rating: "4.8", photo: "https://placehold.co/96x96/dac7b3/4a2f1c?text=MD" },
      { name: "Jules R.", phone: "0995 342 6610", vehicle: "Suzuki Burgman", plate: "NCR 18-64", rating: "4.9", photo: "https://placehold.co/96x96/dfccb8/4a2f1c?text=JR" }
    ];
    const key = String(orderId || "");
    let sum = 0;
    for (let i = 0; i < key.length; i++) sum += key.charCodeAt(i);
    return riders[sum % riders.length];
  }

  function renderOrdersMenu() {
    const menu = document.getElementById("appOrdersMenu");
    if (!menu) return;

    syncHistoryFromLastOrder();
    syncLiveStatuses();

    const all = getHistory();
    const current = all.filter(o => orderStage(o) !== "Delivered");
    const past = all.filter(o => orderStage(o) === "Delivered");

    if (!all.length) {
      menu.innerHTML = `
        <p class="orders-empty">No orders yet.</p>
        <button class="bubble-btn orders-view-all" onclick="openCurrentOrdersPage()">Current Orders</button>
        <button class="bubble-btn orders-view-all" onclick="openPastOrdersPage()">Past Orders</button>
      `;
      return;
    }

    menu.innerHTML = `
      <div class="orders-group-title">Orders</div>
      <button class="order-menu-item" onclick="openCurrentOrdersPage()">
        <strong>Current Orders</strong>
        <small>${current.length} active</small>
      </button>
      <button class="order-menu-item" onclick="openPastOrdersPage()">
        <strong>Past Orders</strong>
        <small>${past.length} delivered</small>
      </button>
    `;
  }

  window.openOrderFromMenu = function (orderId, forceDelivered) {
    if (forceDelivered) {
      const updated = getHistory().map(o => {
        if (o.id === orderId) return { ...o, status: "Delivered" };
        return o;
      });
      setHistory(updated);
    }
    localStorage.setItem("selectedOrderId", orderId);
    window.location.href = "tracking.html";
  };

  window.goToTrackingFromOrders = function () {
    window.location.href = "tracking.html";
  };

  window.openCurrentOrdersPage = function () {
    window.location.href = "current-orders.html";
  };

  window.openPastOrdersPage = function () {
    window.location.href = "past-orders.html";
  };

  function orderListCard(order, forceDelivered) {
    const count = Array.isArray(order.items) ? order.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0) : 0;
    const total = (Number(order.total) > 0) ? Number(order.total) : getSafeTotal(order.items);
    const eta = order.etaText || etaFromSchedule(order.schedule, order.createdAt);
    const statusLabel = forceDelivered ? "Delivered" : orderStage(order);

    return `
      <article class="orders-page-card" onclick="openOrderFromMenu('${order.id}', ${forceDelivered ? "true" : "false"})">
        <div class="orders-page-card-head">
          <strong>${order.id}</strong>
          <span>${statusLabel}</span>
        </div>
        <p>Placed: ${dateLabel(order.createdAt)}</p>
        <p>Items: ${count}</p>
        <p>Total: PHP ${total.toFixed(2)}</p>
        <p>ETA: ${eta}</p>
      </article>
    `;
  }

  function renderCurrentOrdersPage() {
    const root = document.getElementById("currentOrdersList");
    if (!root) return;
    syncHistoryFromLastOrder();
    syncLiveStatuses();
    const current = getHistory().filter(o => orderStage(o) !== "Delivered");

    root.innerHTML = current.length
      ? current.map(order => orderListCard(order, false)).join("")
      : '<p class="orders-empty">No active orders right now.</p>';
  }

  function renderPastOrdersPage() {
    const root = document.getElementById("pastOrdersList");
    if (!root) return;
    syncHistoryFromLastOrder();
    syncLiveStatuses();
    const past = getHistory().filter(o => orderStage(o) === "Delivered");

    root.innerHTML = past.length
      ? past.map(order => orderListCard(order, true)).join("")
      : '<p class="orders-empty">No past orders yet.</p>';
  }

  window.openOrdersMenu = function (event) {
    if (event) event.stopPropagation();
    const menu = document.getElementById("appOrdersMenu");
    if (!menu) return;

    const open = !menu.classList.contains("active");
    document.querySelectorAll(".app-orders-menu.active").forEach(el => el.classList.remove("active"));
    if (open) {
      renderOrdersMenu();
      menu.classList.add("active");
    }
  };

  function renderNav() {
    if (!shellEnabled()) return;

    const nav = document.querySelector(".main-nav") || document.querySelector("nav");
    if (!nav) return;

    nav.classList.add("app-nav");
    nav.innerHTML = `
      <div class="app-nav-left">
        <a class="app-brand" href="index.html">La Sucrette</a>
        <a href="index.html">Home</a>
        <a href="musttry.html">Pastries</a>
        <a href="beverages.html">Beverages</a>
        <a href="contact.html">Contact</a>
      </div>
      <div class="app-nav-right">
        <div class="app-orders-wrap">
          <button class="app-orders-btn" onclick="openOrdersMenu(event)">My Orders</button>
          <div id="appOrdersMenu" class="app-orders-menu"></div>
        </div>
        <a href="javascript:void(0);" onclick="openCart()">Cart</a>
        <a class="profile-mini" href="profile.html" title="My Profile">${initials()}</a>
      </div>
    `;

    const hasBar = document.querySelector(".announcement-bar") || document.querySelector(".app-announcement");
    if (!hasBar) {
      const bar = document.createElement("div");
      bar.className = "app-announcement";
      bar.textContent = "Order by 7 PM for same-day delivery in Metro Manila.";
      nav.parentNode.insertBefore(bar, nav);
    }
  }

  function renderTracking() {
    const itemsEl = document.getElementById("trackingItems");
    const paymentEl = document.getElementById("trackingPayment");
    const metaEl = document.getElementById("trackingMeta");
    const riderEl = document.getElementById("trackingRiderDetails");

    if (!itemsEl || !paymentEl) return;

    syncHistoryFromLastOrder();
    syncLiveStatuses();
    const order = selectedOrder();

    if (!order) {
      itemsEl.innerHTML = "<p>No order available yet.</p>";
      paymentEl.innerHTML = "<p>N/A</p>";
      if (metaEl) metaEl.innerHTML = "";
      if (riderEl) riderEl.innerHTML = "<p>No rider assigned yet.</p>";
      return;
    }

    const currentStatus = orderStage(order);
    const heroStatus = document.getElementById("heroStatus");
    if (heroStatus) {
      if (currentStatus === "Delivered") {
        heroStatus.textContent = "This order is completed and already delivered.";
      } else if (currentStatus === "Preparing") {
        heroStatus.textContent = "Preparing your order now.";
      } else if (currentStatus === "Waiting for Rider") {
        heroStatus.textContent = "Order packed. Waiting for rider assignment.";
      } else if (currentStatus === "Rider Picked up") {
        heroStatus.textContent = "Rider picked up your order.";
      } else {
        heroStatus.textContent = "Rider is on the way to your location.";
      }
    }

    itemsEl.innerHTML = order.items.map(item => {
      const qty = Number(item.quantity) || 1;
      const price = Number(item.price) || 0;
      return `<p class="track-item"><span class="track-name">${item.name}</span><span class="track-qty">x ${qty}</span><strong class="track-price">PHP ${(qty * price).toFixed(2)}</strong></p>`;
    }).join("");

    paymentEl.innerHTML = `<p class="track-payment-pill">${paymentLabel(order.paymentType)}</p>`;

    if (metaEl) {
      const when = order.schedule && order.schedule.type === "scheduled" && order.schedule.datetime
        ? new Date(order.schedule.datetime).toLocaleString()
        : "ASAP";
      const displayTotal = (Number(order.total) > 0) ? Number(order.total) : getSafeTotal(order.items);

      const addr = order.delivery ? `${order.delivery.address}, ${order.delivery.city}` : "No address saved";

      metaEl.innerHTML = `
        <div class="track-meta-chip"><strong>Order ID:</strong> ${order.id}</div>
        <div class="track-meta-chip"><strong>Placed:</strong> ${dateLabel(order.createdAt)}</div>
        <div class="track-meta-chip"><strong>Status:</strong> ${currentStatus}</div>
        <div class="track-meta-chip"><strong>Delivery:</strong> ${when}</div>
        <div class="track-meta-chip"><strong>ETA:</strong> ${order.etaText || etaFromSchedule(order.schedule, order.createdAt)}</div>
        <div class="track-meta-chip"><strong>Address:</strong> ${addr}</div>
        <div class="track-meta-chip"><strong>Total:</strong> PHP ${displayTotal.toFixed(2)}</div>
      `;
    }

    if (riderEl) {
      const rider = riderForOrder(order.id);
      riderEl.innerHTML = `
        <div class="rider-main">
          <img class="rider-photo" src="${rider.photo}" alt="${rider.name}">
          <div class="rider-meta">
            <p><strong>${rider.name}</strong> (${rider.rating} star)</p>
            <p>Contact: ${rider.phone}</p>
            <p>Vehicle: ${rider.vehicle}</p>
            <p>Plate: ${rider.plate}</p>
          </div>
        </div>
      `;
    }
  }

  const baseSimulateProgress = typeof simulateProgress === "function" ? simulateProgress : null;
  window.simulateProgress = function (trackingMeta) {
    if (baseSimulateProgress) baseSimulateProgress(trackingMeta);

    const orders = getHistory();
    const selectedId = localStorage.getItem("selectedOrderId");
    const target = orders.find(o => o.id === selectedId) || orders[0];
    if (!target) return;
    const liveStatus = orderStage(target);

    if (liveStatus === "Delivered") {
      const section = document.querySelector(".progress-section");
      const circle = document.querySelector(".progress-circle");
      const percent = document.getElementById("progressPercent");
      const status = document.getElementById("progressStatus");
      if (section) {
        section.classList.add("is-delivered");
      }
      if (circle) {
        circle.classList.add("delivered");
      }
      if (percent) {
        percent.classList.add("delivered");
        percent.innerText = "Done";
      }
      if (status) {
        status.innerText = "Delivered";
      }
      return;
    }

    const section = document.querySelector(".progress-section");
    if (section) {
      section.classList.remove("is-delivered");
    }

    const now = Date.now();
    const etaEnd = Number(target.etaEndMs) || 0;
    if (etaEnd > 0 && now >= etaEnd) {
      const refreshed = getHistory().map(o => o.id === target.id ? { ...o, status: "Delivered" } : o);
      setHistory(refreshed);
      renderOrdersMenu();
      renderTracking();
    }
  };

  document.addEventListener("click", () => {
    const menu = document.getElementById("appOrdersMenu");
    if (menu) menu.classList.remove("active");
  });

  document.addEventListener("DOMContentLoaded", function () {
    if (shellEnabled()) {
      renderNav();
      renderOrdersMenu();
    }
    renderTracking();
    renderCurrentOrdersPage();
    renderPastOrdersPage();
  });
})();

