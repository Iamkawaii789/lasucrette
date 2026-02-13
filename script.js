function showMessage(message) {
  let msg = document.getElementById("cartMessage");
  if (!msg) return;

  const text = String(message || "").trim();
  const lower = text.toLowerCase();
  let tone = "info";

  if (
    lower.includes("invalid") ||
    lower.includes("empty") ||
    lower.includes("please") ||
    lower.includes("must")
  ) {
    tone = "error";
  } else if (
    lower.includes("added") ||
    lower.includes("saved") ||
    lower.includes("success") ||
    lower.includes("welcome") ||
    lower.includes("subscribed") ||
    lower.includes("applied") ||
    lower.includes("created")
  ) {
    tone = "success";
  }

  msg.textContent = text;
  msg.setAttribute("role", "status");
  msg.setAttribute("aria-live", "polite");
  msg.classList.remove("toast-info", "toast-success", "toast-error", "show");
  msg.classList.add("toast-" + tone, "show");

  if (window.__toastTimer) {
    clearTimeout(window.__toastTimer);
  }

  window.__toastTimer = setTimeout(() => {
    msg.classList.remove("show");
  }, 2100);
}
function register() {
  let firstName = document.getElementById("regFirstName").value.trim();
  let lastName = document.getElementById("regLastName").value.trim();
  let user = document.getElementById("regUser").value.trim();
  let pass = document.getElementById("regPass").value.trim();

  if (!firstName || !lastName || !user || !pass) {
    showMessage("Please complete all fields.");
    return;
  }

  let users = JSON.parse(localStorage.getItem("users")) || [];

  if (users.find(u => u.username === user)) {
    showMessage("Username already exists.");
    return;
  }

  users.push({ firstName, lastName, username: user, password: pass });
  localStorage.setItem("users", JSON.stringify(users));

  showMessage("Account created!");

  setTimeout(() => {
    window.location.href = "login.html";
  }, 1200);
}

function login() {
  let user = document.getElementById("logUser").value.trim();
  let pass = document.getElementById("logPass").value.trim();

  let users = JSON.parse(localStorage.getItem("users")) || [];
  let foundUser = users.find(u => u.username === user && u.password === pass);

  if (!foundUser) {
    showMessage("Invalid credentials.");
    return;
  }

  localStorage.setItem("isLoggedIn", "true");
  localStorage.setItem("currentUser", user);

  showMessage("Welcome " + foundUser.firstName + "!");

  setTimeout(() => {
    let redirect = localStorage.getItem("redirectAfterLogin") || "index.html";
    localStorage.removeItem("redirectAfterLogin");
    window.location.href = redirect;
  }, 1000);
}

function logout() {
  localStorage.removeItem("isLoggedIn");
  localStorage.removeItem("currentUser");
  window.location.href = "login.html";
}

function allowNumbersOnly(inputId, maxLength) {
  let input = document.getElementById(inputId);
  if (!input) return;

  input.addEventListener("input", function () {
    this.value = this.value.replace(/\D/g, "");
    if (maxLength) {
      this.value = this.value.slice(0, maxLength);
    }
  });
}

function addToCart(name, price, btn, quantity) {

  if (localStorage.getItem("isLoggedIn") !== "true") {
    localStorage.setItem("redirectAfterLogin", window.location.href);
    showMessage("Please login before ordering.");
    setTimeout(() => {
      window.location.href = "login.html";
    }, 800);
    return;
  }

  if (btn) {
    btn.classList.add("bounce");
    setTimeout(() => btn.classList.remove("bounce"), 200);
  }

  let cart = JSON.parse(localStorage.getItem("cart")) || [];
  let existing = cart.find(item => item.name === name);
  let qty = Number(quantity);
  if (!qty || qty < 1) qty = 1;

  if (existing) {
    existing.quantity += qty;
  } else {
    cart.push({ name, price, quantity: qty });
  }

  localStorage.setItem("cart", JSON.stringify(cart));
  showMessage(name + " added to cart");
  displaySidebarCart();
}

function displayCart() {
  let cart = JSON.parse(localStorage.getItem("cart")) || [];
  let container = document.getElementById("cartItems");
  if (!container) return;

  container.innerHTML = "";

  if (!cart.length) {
    container.innerHTML = `
      <div class="cart-empty-state">
        <h4>No products here yet.</h4>
        <p>Add your favorite pastries and drinks to get started.</p>
        <button class="bubble-btn" onclick="window.location.href='musttry.html'">Return to Shop</button>
      </div>
    `;
    updateMainCartTotal();
    updateCheckoutButtonState();
    return;
  }

  cart.forEach((item, index) => {
    let subtotal = item.price * item.quantity;

    container.innerHTML += `
      <div class="card" data-index="${index}">
        <h4>${item.name}</h4>
        <p>PHP ${item.price} each</p>

        <div class="qty-control">
          <button onclick="changeQuantity(${index}, -1)">-</button>
          <span id="cart-qty-${index}">${item.quantity}</span>
          <button onclick="changeQuantity(${index}, 1)">+</button>
        </div>

        <p>Subtotal: PHP
          <span id="cart-subtotal-${index}">${subtotal}</span>
        </p>

        <button onclick="removeItem(${index})">Remove</button>
      </div>
    `;
  });

  updateMainCartTotal();
  updateCheckoutButtonState();
}

function changeQuantity(index, change) {
  let cart = JSON.parse(localStorage.getItem("cart")) || [];
  if (!cart[index]) return;

  cart[index].quantity += change;

  if (cart[index].quantity <= 0) {
    cart.splice(index, 1);
    localStorage.setItem("cart", JSON.stringify(cart));
    displayCart();
    displaySidebarCart();
    return;
  }

  localStorage.setItem("cart", JSON.stringify(cart));

  let qty = document.getElementById("cart-qty-" + index);
  let sub = document.getElementById("cart-subtotal-" + index);

  if (qty) qty.innerText = cart[index].quantity;
  if (sub) sub.innerText = cart[index].price * cart[index].quantity;

  updateMainCartTotal();
  updateSidebarTotal();
  updateCheckoutButtonState();
}

function removeItem(index) {
  let cart = JSON.parse(localStorage.getItem("cart")) || [];
  if (!cart[index]) return;

  let card = document.querySelector(`[data-index="${index}"]`);

  if (card) {
    card.style.transition = "all 0.3s ease";
    card.style.transform = "scale(0.8)";
    card.style.opacity = "0";

    setTimeout(() => {
      cart.splice(index, 1);
      localStorage.setItem("cart", JSON.stringify(cart));
      displayCart();
      displaySidebarCart();
    }, 300);
  }
}

function updateMainCartTotal() {
  let cart = JSON.parse(localStorage.getItem("cart")) || [];
  let subtotal = 0;

  cart.forEach(item => {
    subtotal += item.price * item.quantity;
  });

  let delivery = cart.length > 0 ? 49 : 0;
  let total = subtotal + delivery;

  let el = document.getElementById("total");
  if (!el) return;

  el.innerHTML =
    "Subtotal: PHP " + subtotal +
    "<br>Delivery: PHP " + delivery +
    "<br><strong>Total: PHP " + total + "</strong>";
}

function updateSidebarTotal() {
  let cart = JSON.parse(localStorage.getItem("cart")) || [];
  let subtotal = 0;

  cart.forEach(item => {
    subtotal += item.price * item.quantity;
  });

  let delivery = cart.length > 0 ? 49 : 0;
  let total = subtotal + delivery;

  let el = document.getElementById("sidebarTotal");
  if (!el) return;

  el.innerHTML =
    "Subtotal: PHP " + subtotal +
    "<br>Delivery: PHP " + delivery +
    "<br><strong>Total: PHP " + total + "</strong>";
}

function openCart() {
  document.getElementById("cartSidebar")?.classList.add("active");
  document.getElementById("cartOverlay")?.classList.add("active");
  displaySidebarCart();
}

function closeCart() {
  document.getElementById("cartSidebar")?.classList.remove("active");
  document.getElementById("cartOverlay")?.classList.remove("active");
}

function displaySidebarCart() {
  let cart = JSON.parse(localStorage.getItem("cart")) || [];
  let container = document.getElementById("sidebarCartItems");
  if (!container) return;

  container.innerHTML = "";

  cart.forEach((item, index) => {
    let lineTotal = item.price * item.quantity;
    container.innerHTML += `
      <div class="sidebar-item">
        <div class="sidebar-item-main">
          <strong>${item.name}</strong>
          <span class="sidebar-item-qty">PHP ${item.price} x ${item.quantity}</span>
        </div>
        <div class="sidebar-item-total">PHP ${lineTotal}</div>
      </div>
    `;
  });

  updateSidebarTotal();
}

// Quick add from product grid
function quickAddToCart(cardEl) {
  if (!cardEl) return;
  const name = cardEl.getAttribute("data-name");
  const price = Number(cardEl.getAttribute("data-price"));
  addToCart(name, price);
}

// Product detail modal
let currentModalProduct = null;

function openProductModal(cardEl) {
  if (!cardEl) return;

  const name = cardEl.getAttribute("data-name");
  const price = Number(cardEl.getAttribute("data-price"));
  const image = cardEl.getAttribute("data-image");
  const description = cardEl.getAttribute("data-description") || "";

  currentModalProduct = { name, price, image, description };

  const modal = document.getElementById("productModal");
  const img = document.getElementById("modalProductImage");
  const factsEl = document.getElementById("modalProductFacts");
  const tagEl = document.getElementById("modalProductTag");
  const stockEl = document.getElementById("modalProductStock");

  document.getElementById("modalProductName").innerText = name;
  document.getElementById("modalProductPrice").innerText = "PHP " + price.toFixed(2);
  document.getElementById("modalProductDescription").innerText = description;
  document.getElementById("modalQty").innerText = "1";

  const lower = name.toLowerCase();
  const isDrink =
    lower.includes("latte") ||
    lower.includes("americano") ||
    lower.includes("chocolate") ||
    lower.includes("macchiato") ||
    lower.includes("cappucino") ||
    lower.includes("frappucino") ||
    lower.includes("drink");

  const facts = isDrink
    ? ["Serving: 12oz cup", "Best enjoyed: Hot or iced", "Prep time: 5-8 minutes"]
    : ["Serving: 1 piece", "Best enjoyed: Fresh same day", "Prep time: 8-12 minutes"];

  if (factsEl) {
    factsEl.innerHTML = facts.map(f => `<li>${f}</li>`).join("");
  }

  if (tagEl) {
    tagEl.innerText = isDrink ? "Cafe Selection" : "Pastry Favorite";
  }

  if (stockEl) {
    stockEl.innerText = "Available Today";
  }

  if (img) {
    img.src = image;
    img.classList.remove("zoomed");
    img.onclick = function () {
      this.classList.toggle("zoomed");
    };
  }

  if (modal) modal.classList.add("active");
}

function closeProductModal() {
  const modal = document.getElementById("productModal");
  if (modal) modal.classList.remove("active");
}

function changeModalQty(delta) {
  const span = document.getElementById("modalQty");
  if (!span) return;
  let value = parseInt(span.innerText || "1", 10);
  value += delta;
  if (value < 1) value = 1;
  span.innerText = String(value);
}

function modalAddToCart() {
  if (!currentModalProduct) return;
  const qtyEl = document.getElementById("modalQty");
  const qty = qtyEl ? parseInt(qtyEl.innerText || "1", 10) : 1;
  addToCart(currentModalProduct.name, currentModalProduct.price, null, qty);
}

function modalBuyNow() {
  if (!currentModalProduct) return;

  if (localStorage.getItem("isLoggedIn") !== "true") {
    localStorage.setItem("redirectAfterLogin", "cart.html");
    showMessage("Please login before ordering.");
    setTimeout(() => {
      window.location.href = "login.html";
    }, 800);
    return;
  }

  const qtyEl = document.getElementById("modalQty");
  const qty = qtyEl ? parseInt(qtyEl.innerText || "1", 10) : 1;

  const cart = [
    {
      name: currentModalProduct.name,
      price: currentModalProduct.price,
      quantity: qty
    }
  ];

  localStorage.setItem("cart", JSON.stringify(cart));
  window.location.href = "cart.html";
}

function saveDeliveryDetails() {
  let address = document.getElementById("address").value.trim();
  let city = document.getElementById("city").value.trim();
  let contact = document.getElementById("contact").value.trim();
  let instructions = document.getElementById("instructions").value.trim();

  if (!address || !city || !contact) {
    showMessage("Please complete required delivery details");
    return;
  }

  localStorage.setItem("deliveryDetails",
    JSON.stringify({ address, city, contact, instructions })
  );

  showMessage("Address saved");
  updateCheckoutButtonState();
}

function goToCartPage() {
  if (localStorage.getItem("isLoggedIn") !== "true") {
    localStorage.setItem("redirectAfterLogin", "cart.html");
    window.location.href = "login.html";
    return;
  }
  window.location.href = "cart.html";
}
function openAddressModal() {
  let modal = document.getElementById("addressModal");
  if (modal) {
    modal.classList.add("active");
  }
}

function closeAddressModal() {
  let modal = document.getElementById("addressModal");
  if (modal) {
    modal.classList.remove("active");
  }
}
function saveDeliveryDetails() {

  let address = document.getElementById("address")?.value.trim();
  let city = document.getElementById("city")?.value.trim();
  let contact = document.getElementById("contact")?.value.trim();
  let instructions = document.getElementById("instructions")?.value.trim();

  if (!address || !city || !contact) {
    showMessage("Please complete required delivery details.");
    return;
  }

  let delivery = {
    address,
    city,
    contact,
    instructions
  };

  localStorage.setItem("deliveryDetails", JSON.stringify(delivery));

  updateAddressPreview();
  updateCheckoutButtonState();

  showMessage("Address saved successfully.");

  closeAddressModal();
}

function updateAddressPreview() {

  let preview = document.getElementById("addressPreview");
  if (!preview) return;

  let delivery = JSON.parse(localStorage.getItem("deliveryDetails"));
  let users = JSON.parse(localStorage.getItem("users")) || [];
  let currentUser = localStorage.getItem("currentUser");

  let userData = users.find(u => u.username === currentUser);

  if (!delivery || !userData) {
    preview.innerHTML = "";
    return;
  }

  preview.innerHTML = `
    <strong>Deliver To:</strong><br>
    ${userData.firstName} ${userData.lastName}<br>
    ${delivery.address}, ${delivery.city}<br>
    Contact: ${delivery.contact}
  `;
}
function goToPayment(type) {

  if (localStorage.getItem("isLoggedIn") !== "true") {
    localStorage.setItem("redirectAfterLogin", "checkout.html");
    window.location.href = "login.html";
    return;
  }

  let cart = JSON.parse(localStorage.getItem("cart")) || [];
  let delivery = localStorage.getItem("deliveryDetails");

  if (cart.length === 0) {
    showMessage("Your cart is empty.");
    return;
  }

  if (!delivery) {
    showMessage("Please add delivery address.");
    return;
  }

  if (type === "gcash") {
    window.location.href = "gcash.html";
  }

  if (type === "bank") {
    window.location.href = "bank.html";
  }

  if (type === "card") {
    window.location.href = "creditcard.html";
  }
}
function sendBankOTP() {

  let bank = document.getElementById("bankSelect").value;
  let user = document.getElementById("bankUser").value.trim();
  let pass = document.getElementById("bankPass").value.trim();

  if (!bank || !user || !pass) {
    alert("Please complete all bank fields");
    return;
  }

  localStorage.setItem("paymentType", "bank");
  window.location.href = "otp.html";
}
function validateCard() {

  let number = document.getElementById("cardNumber").value.trim();
  let name = document.getElementById("cardName").value.trim();
  let expiry = document.getElementById("cardExpiry").value.trim();
  let cvv = document.getElementById("cardCVV").value.trim();

  if (!number || !name || !expiry || !cvv) {
    alert("All card fields are required");
    return;
  }

  localStorage.setItem("paymentType", "card");
  window.location.href = "otp.html";
}

function startOTPTimer() {

  let timerEl = document.getElementById("otpTimer");
  if (!timerEl) return;

  let time = 30;

  timerEl.innerText = "Resend Code in 30s";

  let interval = setInterval(() => {

    time--;

    timerEl.innerText = "Resend Code in " + time + "s";

    if (time <= 0) {
      clearInterval(interval);
      timerEl.innerHTML =
        `<span style="color:#f68f3f;cursor:pointer;">Resend Code</span>`;
    }

  }, 1000);
}

function confirmPayment() {

  let otp = document.getElementById("otpInput").value.trim();

  if (otp.length !== 6) {
    alert("Invalid OTP");
    return;
  }

  localStorage.removeItem("cart");

  window.location.href = "tracking.html";
}

function buyNow(name, price) {

  if (localStorage.getItem("isLoggedIn") !== "true") {
    localStorage.setItem("redirectAfterLogin", window.location.href);
    showMessage("Please login before ordering.");
    setTimeout(() => {
      window.location.href = "login.html";
    }, 1000);
    return;
  }

  let cart = [
    {
      name: name,
      price: price,
      quantity: 1
    }
  ];

  localStorage.setItem("cart", JSON.stringify(cart));

  window.location.href = "cart.html";
}

function closeAddressModal() {
  let modal = document.getElementById("addressModal");
  if (modal) {
    modal.classList.remove("active");
  }
}

function updateCheckoutButtonState() {

  let cart = JSON.parse(localStorage.getItem("cart")) || [];
  let delivery = localStorage.getItem("deliveryDetails");
  let btn = document.getElementById("checkoutBtn");

  if (!btn) return;

  if (cart.length === 0 || !delivery) {

    btn.classList.add("checkout-disabled");

  } else {

    btn.classList.remove("checkout-disabled");
  }
}

function gcashVerifyOTP() {

  let otp = "";

  document.querySelectorAll(".otp-input").forEach(input => {
    otp += input.value;
  });

  if (otp.length !== 6) {
    alert("Invalid OTP");
    return;
  }

  let total = getOrderTotal();

  let amountText = document.getElementById("gcashAmountText");
  if (amountText) {
    amountText.innerText = "Pay PHP " + total + " now";
  }

  document.getElementById("gcash-step2").classList.remove("active");
  document.getElementById("gcash-step3").classList.add("active");
}

function gcashConfirm() {

  let pin = document.getElementById("gcashMPIN")?.value.trim();

  if (pin.length !== 4) {
    alert("Invalid MPIN");
    return;
  }

  localStorage.setItem("lastOrder", localStorage.getItem("cart"));
  localStorage.removeItem("cart");
  localStorage.setItem("paymentType", "qrph");
  storeActiveOrderMeta("qrph");

  window.location.href = "tracking.html";
}

function gcashToOTP() {
  let number = document.getElementById("gcashNumber").value.trim();
  if (!number || number.length < 10) {
    alert("Enter valid number");
    return;
  }

  document.getElementById("gcash-step1").style.display = "none";
  document.getElementById("gcash-step2").style.display = "block";
}

function gcashToMPIN() {

  let otp = getOTPValue();

  if (otp.length !== 6) {
    alert("Invalid OTP");
    return;
  }

  let step2 = document.getElementById("gcash-step2");
  let step3 = document.getElementById("gcash-step3");

  if (step2) step2.style.display = "none";
  if (step3) step3.style.display = "block";
}

function gcashConfirm() {

  let pin = document.getElementById("gcashMPIN")?.value.trim();
  if (pin.length !== 4) {
    alert("Invalid MPIN");
    return;
  }

  let text = document.getElementById("gcashProcessText");
  let step3 = document.getElementById("gcash-step3");
  let success = document.getElementById("gcash-success");

  if (text) text.innerText = "Authenticating payment securely...";

  setTimeout(() => {
    if (text) text.innerText = "Payment authorized.";
  }, 1000);

  setTimeout(() => {

    if (step3) step3.style.display = "none";
    if (success) success.style.display = "block";

    localStorage.setItem("lastOrder", localStorage.getItem("cart"));
    localStorage.removeItem("cart");
    localStorage.setItem("paymentType", "qrph");
    storeActiveOrderMeta("qrph");

    window.location.href = "tracking.html";

  }, 2000);
}

function setupOTP() {

  let inputs = document.querySelectorAll(".otp-input");

  if (!inputs.length) return;

  inputs[0].focus(); // Auto-focus first box

  inputs.forEach((input, index) => {

    input.addEventListener("input", function () {

      // Allow only numbers
      this.value = this.value.replace(/\D/g, "");

      // Move forward automatically
      if (this.value && index < inputs.length - 1) {
        inputs[index + 1].focus();
      }

      // If last box filled, remove focus
      if (this.value && index === inputs.length - 1) {
        this.blur();
      }

    });

    input.addEventListener("keydown", function (e) {

      // Backspace moves to previous box
      if (e.key === "Backspace" && !this.value && index > 0) {
        inputs[index - 1].focus();
      }

    });

  });
}

function getOrderTotal() {
  let cart = JSON.parse(localStorage.getItem("cart")) || [];
  let subtotal = 0;

  cart.forEach(item => {
    subtotal += item.price * item.quantity;
  });

  let delivery = cart.length > 0 ? 49 : 0;

  return subtotal + delivery;
}

function cardVerifyOTP() {

  let otp = "";
  document.querySelectorAll(".otp-input").forEach(i => otp += i.value);

  if (otp.length !== 6) {
    alert("Invalid OTP");
    return;
  }

  let total = getOrderTotal();
  let text = document.getElementById("cardAmountText");
  let step2 = document.getElementById("card-step2");
  let step3 = document.getElementById("card-step3");

  if (text) text.innerText = "Pay PHP " + total + " now";

  if (step2) step2.classList.remove("active");
  if (step3) step3.classList.add("active");
}

function bankToOTP() {
  let user = document.getElementById("bankUser").value.trim();
  let pass = document.getElementById("bankPass").value.trim();

  if (!user || !pass) {
    alert("Complete login fields");
    return;
  }

  document.getElementById("bank-step1").style.display = "none";
  document.getElementById("bank-step2").style.display = "block";
}

function bankToPIN() {

  let otp = getOTPValue();

  if (otp.length !== 6) {
    alert("Invalid OTP");
    return;
  }

  let step2 = document.getElementById("bank-step2");
  let step3 = document.getElementById("bank-step3");

  if (step2) step2.style.display = "none";
  if (step3) step3.style.display = "block";
}

function bankConfirm() {

  let pin = document.getElementById("bankPIN")?.value.trim();
  if (!pin) {
    alert("Enter PIN");
    return;
  }

  let success = document.getElementById("bank-success");
  let step3 = document.getElementById("bank-step3");

  if (step3) step3.style.display = "none";
  if (success) success.style.display = "block";

  setTimeout(() => {

    localStorage.setItem("lastOrder", localStorage.getItem("cart"));
    localStorage.removeItem("cart");
    localStorage.setItem("paymentType", "bank");
    storeActiveOrderMeta("bank");

    window.location.href = "tracking.html";

  }, 2000);
}

function cardToOTP() {

  let number = document.getElementById("cardNumber")?.value.replace(/\s/g, "");
  let name = document.getElementById("cardName")?.value.trim();
  let expiry = document.getElementById("cardExpiry")?.value.trim();
  let cvv = document.getElementById("cardCVV")?.value.trim();

  if (!number || number.length !== 16 || !name || !expiry || cvv.length < 3) {
    alert("Please complete valid card details");
    return;
  }

  let step1 = document.getElementById("card-step1");
  let step2 = document.getElementById("card-step2");

  if (step1) step1.style.display = "none";
  if (step2) step2.style.display = "block";

  // Mask card number except last 4 digits
  let last4 = number.slice(-4);
  let last4El = document.getElementById("cardLast4");

  if (last4El) {
    last4El.innerText = last4;
  }

  setupOTP();
  startOTPTimer();
}

function cardConfirm() {

  let otp = getOTPValue();

  if (otp.length !== 6) {
    alert("Invalid OTP");
    return;
  }

  let step2 = document.getElementById("card-step2");
  let processing = document.getElementById("card-processing");

  if (step2) step2.style.display = "none";
  if (processing) processing.style.display = "block";

  setTimeout(() => {

    localStorage.setItem("lastOrder", localStorage.getItem("cart"));
    localStorage.removeItem("cart");
    localStorage.setItem("paymentType", "card");
    storeActiveOrderMeta("card");

    window.location.href = "tracking.html";

  }, 2000);
}

function cardToOTP() {

  let number = document.getElementById("cardNumber").value.trim();
  let name = document.getElementById("cardName").value.trim();
  let expiry = document.getElementById("cardExpiry").value.trim();
  let cvv = document.getElementById("cardCVV").value.trim();

  if (number.length !== 16 || !name || !expiry || cvv.length < 3) {
    alert("Please complete valid card details");
    return;
  }

  document.getElementById("card-step1").classList.remove("active");
  document.getElementById("card-step2").classList.add("active");
}



function cardConfirm() {

  let otp = document.getElementById("cardOTP").value.trim();

  if (otp.length !== 6) {
    alert("Invalid OTP");
    return;
  }

  document.getElementById("card-step2").classList.remove("active");
  document.getElementById("card-processing").style.display = "block";

  setTimeout(() => {

    localStorage.removeItem("cart");
    window.location.href = "tracking.html";

  }, 2000);
}
function simulateProgress(trackingMeta) {

  let circle = document.querySelector(".progress-circle");
  let percentText = document.getElementById("progressPercent");
  let status = document.getElementById("progressStatus");

  if (!circle || !percentText || !status) return; //  IMPORTANT FIX

  if (window.__trackProgressTimer) {
    clearInterval(window.__trackProgressTimer);
  }

  const meta = trackingMeta || JSON.parse(localStorage.getItem("activeOrderMeta") || "null") || {};
  const placedMs = meta.placedAt ? new Date(meta.placedAt).getTime() : Date.now();
  const etaStartMs = Number(meta.etaStartMs) || (placedMs + 40 * 60000);
  const etaEndMs = Number(meta.etaEndMs) || (placedMs + 45 * 60000);

  function paint() {
    const now = Date.now();
    let progress = 0;

    if (now >= etaEndMs) {
      progress = 100;
      status.innerText = "Delivered";
    } else if (meta.scheduleType === "scheduled" && now < etaStartMs) {
      const totalWait = Math.max(etaStartMs - placedMs, 1);
      progress = Math.max(8, Math.min(72, Math.round(((now - placedMs) / totalWait) * 72)));
      status.innerText = "Scheduled order queued for your selected time.";
    } else {
      const totalTransit = Math.max(etaEndMs - placedMs, 1);
      progress = Math.max(10, Math.min(99, Math.round(((now - placedMs) / totalTransit) * 100)));
      if (progress < 20) {
        status.innerText = "Preparing";
      } else if (progress < 40) {
        status.innerText = "Waiting for Rider";
      } else if (progress < 60) {
        status.innerText = "Rider Picked up";
      } else {
        status.innerText = "On the Way";
      }
    }

    circle.style.background = `conic-gradient(#f68f3f ${progress}%, #eee ${progress}%)`;
    percentText.innerText = progress + "%";
  }

  paint();
  window.__trackProgressTimer = setInterval(paint, 15000);
}


function openChat() {
  let modal = document.getElementById("chatModal");
  if (modal) {
    modal.classList.add("active");
  }
}

function closeChat() {
  let modal = document.getElementById("chatModal");
  if (modal) {
    modal.classList.remove("active");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const chatInput = document.getElementById("chatInput");
  if (!chatInput) return;

  chatInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      sendMessage();
    }
  });
});

function sendMessage() {

  let input = document.getElementById("chatInput");
  let chatBox = document.getElementById("chatMessages");

  if (!input || !chatBox) return;

  let message = input.value.trim();
  if (!message) return;

  chatBox.innerHTML += `
    <div class="chat-message you"><strong>You:</strong> ${message}</div>
  `;

  input.value = "";

  setTimeout(() => {
    const priorRiderReplies = chatBox.querySelectorAll(".chat-message.rider").length;
    const riderReply = priorRiderReplies === 0 ? "On my way!" : "Thank you!";
    chatBox.innerHTML += `
      <div class="chat-message rider"><strong>Rider:</strong> ${riderReply}</div>
    `;
    chatBox.scrollTop = chatBox.scrollHeight;
  }, 1000);
}

function proceedToCheckout() {
  let cart = JSON.parse(localStorage.getItem("cart")) || [];
  let delivery = localStorage.getItem("deliveryDetails");

  if (localStorage.getItem("isLoggedIn") !== "true") {
    localStorage.setItem("redirectAfterLogin", "checkout.html");
    window.location.href = "login.html";
    return;
  }

  if (cart.length === 0) {
    showMessage("Your cart is empty");
    return;
  }

  if (!delivery) {
    showMessage("Please add delivery address");
    return;
  }

  window.location.href = "checkout.html";
}

document.addEventListener("DOMContentLoaded", () => {

  // ===== CART PAGE LOGIC =====
  displayCart();
  updateAddressPreview();
  updateCheckoutButtonState();

  let checkoutBtn = document.getElementById("checkoutBtn");
  if (checkoutBtn) {
    checkoutBtn.addEventListener("click", () => {
      let cart = JSON.parse(localStorage.getItem("cart")) || [];
      let delivery = localStorage.getItem("deliveryDetails");

      if (cart.length === 0) {
        showMessage("Your cart is empty.");
        return;
      }

      if (!delivery) {
        showMessage("Please add delivery address.");
        return;
      }

      window.location.href = "checkout.html";
    });
  }

  // ===== TRACKING PAGE =====
  let trackingItems = document.getElementById("trackingItems");
  let trackingPayment = document.getElementById("trackingPayment");

  if (trackingItems) {

    let cart = JSON.parse(localStorage.getItem("lastOrder")) || [];
    let payment = localStorage.getItem("paymentType");
    let trackingMeta = JSON.parse(localStorage.getItem("activeOrderMeta") || "null");
    let trackingMetaEl = document.getElementById("trackingMeta");
    let heroStatus = document.getElementById("heroStatus");

    trackingItems.innerHTML = "";

    cart.forEach(item => {
      trackingItems.innerHTML += `
        <p>${item.name} x ${item.quantity}</p>
      `;
    });

    if (trackingPayment) {
      trackingPayment.innerHTML =
        `<p>${getPaymentLabel(payment)}</p>`;
    }

    if (trackingMetaEl) {
      if (!trackingMeta) {
        const fallbackEta = getDeliveryEtaDetails(getDeliverySchedule(), new Date());
        trackingMeta = {
          placedAt: new Date().toISOString(),
          scheduleType: fallbackEta.type,
          etaText: fallbackEta.etaText,
          etaStartMs: fallbackEta.etaStartMs,
          etaEndMs: fallbackEta.etaEndMs
        };
      }

      const placed = trackingMeta.placedAt ? new Date(trackingMeta.placedAt) : new Date();
      trackingMetaEl.innerHTML = `
        <div class="track-meta-chip"><strong>Order Placed:</strong> ${placed.toLocaleString()}</div>
        <div class="track-meta-chip"><strong>Delivery Type:</strong> ${trackingMeta.scheduleType === "scheduled" ? "Scheduled" : "As soon as possible"}</div>
        <div class="track-meta-chip"><strong>ETA:</strong> ${trackingMeta.etaText || "Pending"}</div>
      `;

      if (heroStatus) {
        heroStatus.textContent = trackingMeta.scheduleType === "scheduled"
          ? "Your order is scheduled. We will deliver at your selected time."
          : "Your rider is on the way. " + (trackingMeta.etaText || "Estimated arrival is 40-45 minutes.");
      }
    }

    simulateProgress(trackingMeta);
  }

  // ===== CARD FORM FORMAT =====
  let cardInput = document.getElementById("cardNumber");
  if (cardInput) {
    cardInput.addEventListener("input", function () {
      let value = this.value.replace(/\D/g, "").slice(0, 16);
      this.value = value.replace(/(.{4})/g, "$1 ").trim();
    });
  }

  let expiry = document.getElementById("cardExpiry");
  if (expiry) {
    expiry.addEventListener("input", function () {
      let value = this.value.replace(/\D/g, "").slice(0, 4);
      if (value.length >= 3) {
        this.value = value.slice(0,2) + "/" + value.slice(2);
      } else {
        this.value = value;
      }
    });
  }

  // ===== CARD FLOW =====
  let continueBtn = document.getElementById("cardContinueBtn");
  let verifyBtn = document.getElementById("cardVerifyBtn");
  let payBtn = document.getElementById("cardPayBtn");

  let step1 = document.getElementById("card-step1");
  let step2 = document.getElementById("card-step2");
  let step3 = document.getElementById("card-step3");

  if (continueBtn) {
    continueBtn.addEventListener("click", () => {
      let number = document.getElementById("cardNumber")?.value.replace(/\s/g, "");
      let name = document.getElementById("cardName")?.value.trim();
      let cvv = document.getElementById("cardCVV")?.value.trim();

      if (!number || number.length !== 16 || !name || cvv.length < 3) {
        alert("Please complete valid card details");
        return;
      }

      document.getElementById("cardLast4").innerText = number.slice(-4);

      step1.classList.remove("active");
      step2.classList.add("active");

      setupOTP();
      startOTPTimer();
    });
  }

  if (verifyBtn) {
    verifyBtn.addEventListener("click", () => {

      let otp = "";
      document.querySelectorAll(".otp-input").forEach(i => otp += i.value);

      if (otp.length !== 6) {
        alert("Invalid OTP");
        return;
      }

      let total = getOrderTotal();
      document.getElementById("cardAmountText").innerText =
        "Pay PHP " + total + " now";

      step2.classList.remove("active");
      step3.classList.add("active");
    });
  }

  if (payBtn) {
    payBtn.addEventListener("click", () => {

      document.getElementById("cardProcessing").style.display = "block";

      setTimeout(() => {

        localStorage.setItem("lastOrder", localStorage.getItem("cart"));
        localStorage.removeItem("cart");
        localStorage.setItem("paymentType", "card");
        storeActiveOrderMeta("card");

        window.location.href = "tracking.html";

      }, 2000);
    });
  }

});
/* ===== Unified cart, promo, and scheduling enhancements ===== */
const DELIVERY_BASE_FEE = 49;
const PRIORITY_DELIVERY_FEE = 35;
const PROMO_DEFINITIONS = {
  SWEET10: { type: "percent", value: 10, label: "10% off items" },
  FREESHIP: { type: "freeship", value: 100, label: "Free delivery" },
  WELCOME50: { type: "fixed", value: 50, label: "PHP 50 off" }
};

function formatPeso(amount) {
  const safe = Number(amount) || 0;
  return "PHP " + safe.toFixed(2);
}

function getCartItems() {
  return JSON.parse(localStorage.getItem("cart")) || [];
}

function getActivePromoCode() {
  return (localStorage.getItem("promoCode") || "").trim().toUpperCase();
}

function getDeliverySchedule() {
  return JSON.parse(localStorage.getItem("deliverySchedule")) || { type: "asap", datetime: "" };
}

function getDeliverySpeed() {
  const speed = (localStorage.getItem("deliverySpeed") || "standard").toLowerCase();
  return speed === "priority" ? "priority" : "standard";
}

function getPaymentLabel(type) {
  if (type === "gcash" || type === "qrph") return "QRPH";
  if (type === "bank") return "Bank";
  if (type === "card") return "Credit Card";
  return "N/A";
}

function getDeliveryEtaDetails(schedule, nowDate) {
  const now = nowDate instanceof Date ? nowDate : new Date();
  const currentSchedule = schedule || getDeliverySchedule();
  const speed = getDeliverySpeed();

  if (currentSchedule.type === "scheduled" && currentSchedule.datetime) {
    const scheduledDate = new Date(currentSchedule.datetime);
    return {
      type: "scheduled",
      etaText: "Scheduled for " + scheduledDate.toLocaleString(),
      etaStartMs: scheduledDate.getTime(),
      etaEndMs: scheduledDate.getTime(),
      scheduledAt: currentSchedule.datetime
    };
  }

  const startMins = speed === "priority" ? 20 : 40;
  const endMins = speed === "priority" ? 30 : 45;
  const etaStart = new Date(now.getTime() + startMins * 60000);
  const etaEnd = new Date(now.getTime() + endMins * 60000);
  return {
    type: "asap",
    etaText: (speed === "priority" ? "Priority ETA " : "Standard ETA ") +
      startMins + "-" + endMins + " minutes (" + etaStart.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) +
      " - " + etaEnd.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + ")",
    etaStartMs: etaStart.getTime(),
    etaEndMs: etaEnd.getTime(),
    scheduledAt: ""
  };
}

function storeActiveOrderMeta(paymentType) {
  const schedule = getDeliverySchedule();
  const eta = getDeliveryEtaDetails(schedule, new Date());

  const meta = {
    placedAt: new Date().toISOString(),
    paymentType,
    scheduleType: eta.type,
    etaText: eta.etaText,
    etaStartMs: eta.etaStartMs,
    etaEndMs: eta.etaEndMs,
    scheduledAt: eta.scheduledAt
  };

  localStorage.setItem("activeOrderMeta", JSON.stringify(meta));
}

function computeCartBreakdown() {
  const cart = getCartItems();
  const subtotal = cart.reduce((sum, item) => sum + (Number(item.price) * Number(item.quantity)), 0);
  const deliverySpeed = getDeliverySpeed();

  let delivery = cart.length > 0
    ? DELIVERY_BASE_FEE + (deliverySpeed === "priority" ? PRIORITY_DELIVERY_FEE : 0)
    : 0;
  const promoCode = getActivePromoCode();
  const promo = PROMO_DEFINITIONS[promoCode];

  let discount = 0;
  let promoText = "No promo applied";

  if (promo) {
    if (promo.type === "percent") {
      discount = subtotal * (promo.value / 100);
    } else if (promo.type === "fixed") {
      discount = promo.value;
    } else if (promo.type === "freeship") {
      const shipDiscount = Math.min(delivery, promo.value);
      discount += shipDiscount;
      delivery -= shipDiscount;
    }

    if (promo.type !== "freeship") {
      discount = Math.min(discount, subtotal + delivery);
    }

    promoText = promoCode + " - " + promo.label;
  } else if (promoCode) {
    promoText = promoCode + " - Invalid code";
  }

  const total = Math.max(0, subtotal + delivery - discount);
  return { subtotal, delivery, discount, total, promoCode, promoText, deliverySpeed };
}

function getOrderTotal() {
  return computeCartBreakdown().total;
}

function renderBreakdownHTML(data) {
  return [
    "Subtotal: " + formatPeso(data.subtotal),
    "Delivery: " + formatPeso(data.delivery),
    "Discount: -" + formatPeso(data.discount),
    "<strong>Total: " + formatPeso(data.total) + "</strong>"
  ].join("<br>");
}

function updateMainCartTotal() {
  const el = document.getElementById("total");
  if (!el) return;
  el.innerHTML = renderBreakdownHTML(computeCartBreakdown());
}

function updateSidebarTotal() {
  const el = document.getElementById("sidebarTotal");
  if (!el) return;
  el.innerHTML = renderBreakdownHTML(computeCartBreakdown());
}

function changeSidebarQty(index, change) {
  const cart = getCartItems();
  if (!cart[index]) return;

  cart[index].quantity += change;
  if (cart[index].quantity <= 0) {
    cart.splice(index, 1);
  }

  localStorage.setItem("cart", JSON.stringify(cart));
  displaySidebarCart();
  displayCart();
  updateCheckoutButtonState();
}

function removeSidebarItem(index) {
  const cart = getCartItems();
  if (!cart[index]) return;

  cart.splice(index, 1);
  localStorage.setItem("cart", JSON.stringify(cart));
  displaySidebarCart();
  displayCart();
  updateCheckoutButtonState();
}

function displaySidebarCart() {
  const cart = getCartItems();
  const container = document.getElementById("sidebarCartItems");
  if (!container) return;

  if (!cart.length) {
    container.innerHTML = `
      <div class="sidebar-empty-state">
        <p class="sidebar-empty">No products here yet.</p>
        <button class="bubble-btn" onclick="window.location.href='musttry.html'">Return to Shop</button>
      </div>
    `;
    updateSidebarTotal();
    return;
  }

  container.innerHTML = cart.map((item, index) => {
    const lineTotal = Number(item.price) * Number(item.quantity);
    return `
      <div class="sidebar-item">
        <div class="sidebar-item-main">
          <strong>${item.name}</strong>
          <span class="sidebar-item-qty">${formatPeso(item.price)} x ${item.quantity}</span>
        </div>
        <div class="sidebar-item-total">${formatPeso(lineTotal)}</div>
        <div class="sidebar-qty-actions">
          <button onclick="changeSidebarQty(${index}, -1)">-</button>
          <button onclick="changeSidebarQty(${index}, 1)">+</button>
          <button onclick="removeSidebarItem(${index})">Remove</button>
        </div>
      </div>
    `;
  }).join("");

  updateSidebarTotal();
}

function applyPromoCode() {
  const input = document.getElementById("promoCodeInput");
  if (!input) return;

  const code = input.value.trim().toUpperCase();
  if (!code) {
    showMessage("Enter a promo code first");
    return;
  }

  if (!PROMO_DEFINITIONS[code]) {
    showMessage("Promo code is invalid");
    localStorage.removeItem("promoCode");
    updatePromoPreview();
    updateMainCartTotal();
    updateSidebarTotal();
    renderCheckoutSummary();
    return;
  }

  localStorage.setItem("promoCode", code);
  showMessage("Promo applied: " + code);
  updatePromoPreview();
  updateMainCartTotal();
  updateSidebarTotal();
  renderCheckoutSummary();
}

function clearPromoCode() {
  localStorage.removeItem("promoCode");
  const input = document.getElementById("promoCodeInput");
  if (input) input.value = "";
  showMessage("Promo removed");
  updatePromoPreview();
  updateMainCartTotal();
  updateSidebarTotal();
  renderCheckoutSummary();
}

function updatePromoPreview() {
  const preview = document.getElementById("promoPreview");
  const input = document.getElementById("promoCodeInput");
  if (!preview && !input) return;

  const breakdown = computeCartBreakdown();

  if (input) {
    input.value = breakdown.promoCode || "";
  }

  if (preview) {
    if (!breakdown.promoCode) {
      preview.textContent = "No promo code applied.";
    } else if (!PROMO_DEFINITIONS[breakdown.promoCode]) {
      preview.textContent = "Promo code is invalid.";
    } else {
      preview.textContent = breakdown.promoText + " | Discount " + formatPeso(breakdown.discount);
    }
  }
}

function toggleDeliveryScheduleInput() {
  const typeEl = document.getElementById("deliveryType");
  const dateEl = document.getElementById("deliveryDatetime");
  if (!typeEl || !dateEl) return;

  if (typeEl.value === "scheduled") {
    dateEl.style.display = "block";
  } else {
    dateEl.style.display = "none";
  }
}

function saveDeliverySchedule() {
  const typeEl = document.getElementById("deliveryType");
  const dateEl = document.getElementById("deliveryDatetime");
  const speedEl = document.getElementById("deliverySpeed");
  if (!typeEl) return;

  const type = typeEl.value;
  const datetime = dateEl ? dateEl.value : "";
  const speed = speedEl ? speedEl.value : "standard";

  if (type === "scheduled") {
    if (!datetime) {
      showMessage("Select a delivery date and time");
      return;
    }

    const selected = new Date(datetime);
    const now = new Date();
    if (selected <= now) {
      showMessage("Scheduled time must be in the future");
      return;
    }
  }

  localStorage.setItem("deliverySchedule", JSON.stringify({ type, datetime: type === "scheduled" ? datetime : "" }));
  localStorage.setItem("deliverySpeed", speed === "priority" ? "priority" : "standard");
  showMessage("Delivery schedule saved");
  updateSchedulePreview();
  renderCheckoutSummary();
}

function updateSchedulePreview() {
  const preview = document.getElementById("deliverySchedulePreview");
  const typeEl = document.getElementById("deliveryType");
  const dateEl = document.getElementById("deliveryDatetime");
  const speedEl = document.getElementById("deliverySpeed");

  const schedule = getDeliverySchedule();
  const speed = getDeliverySpeed();

  if (typeEl) typeEl.value = schedule.type || "asap";
  if (speedEl) speedEl.value = speed;
  if (dateEl) {
    dateEl.value = schedule.datetime || "";
    dateEl.style.display = (schedule.type === "scheduled") ? "block" : "none";
  }

  if (!preview) return;

  if (schedule.type === "scheduled" && schedule.datetime) {
    const when = new Date(schedule.datetime);
    preview.textContent = "Scheduled: " + when.toLocaleString() + " | " + (speed === "priority" ? "Priority" : "Standard");
  } else {
    preview.textContent = speed === "priority"
      ? "Delivery: Priority (ETA 20-30 minutes, extra fee applies)"
      : "Delivery: Standard (ETA 40-45 minutes)";
  }
}

function renderCheckoutSummary() {
  const container = document.getElementById("checkoutSummary");
  if (!container) return;

  const breakdown = computeCartBreakdown();
  const schedule = getDeliverySchedule();
  const eta = getDeliveryEtaDetails(schedule, new Date());

  let scheduleText = "As soon as possible";
  if (schedule.type === "scheduled" && schedule.datetime) {
    scheduleText = new Date(schedule.datetime).toLocaleString();
  }

  container.innerHTML = `
    <h3>Order Summary</h3>
    <p>${renderBreakdownHTML(breakdown)}</p>
    <p><strong>Promo:</strong> ${breakdown.promoText}</p>
    <p><strong>Delivery Option:</strong> ${breakdown.deliverySpeed === "priority" ? "Priority (+PHP " + PRIORITY_DELIVERY_FEE + ")" : "Standard"}</p>
    <p><strong>Delivery:</strong> ${scheduleText}</p>
    <p><strong>ETA:</strong> ${eta.etaText}</p>
  `;
}

const originalGoToPayment = goToPayment;
goToPayment = function(type) {
  const normalizedType = type === "qrph" ? "gcash" : type;
  const cart = getCartItems();
  if (!cart.length) {
    showMessage("Your cart is empty");
    return;
  }

  const hasDelivery = !!localStorage.getItem("deliveryDetails");
  if (!hasDelivery) {
    showMessage("Please add delivery address");
    return;
  }

  const schedule = getDeliverySchedule();
  if (!schedule.type) {
    localStorage.setItem("deliverySchedule", JSON.stringify({ type: "asap", datetime: "" }));
  }
  if (!localStorage.getItem("deliverySpeed")) {
    localStorage.setItem("deliverySpeed", "standard");
  }

  storeActiveOrderMeta(normalizedType === "gcash" ? "qrph" : normalizedType);
  originalGoToPayment(normalizedType);
};

function togglePaymentPanel(type) {
  const buttons = document.querySelectorAll("[data-payment-btn]");
  const panels = document.querySelectorAll("[data-payment-panel]");

  buttons.forEach(btn => {
    if (btn.getAttribute("data-payment-btn") === type) {
      btn.classList.add("is-active");
    } else {
      btn.classList.remove("is-active");
    }
  });

  panels.forEach(panel => {
    if (panel.getAttribute("data-payment-panel") === type) {
      panel.classList.add("active");
    } else {
      panel.classList.remove("active");
    }
  });
}

function submitInlinePayment(type) {
  if (type === "gcash") {
    const number = document.getElementById("inlineGcashNumber");
    const digits = number ? number.value.replace(/\D/g, "") : "";
    if (digits.length < 10) {
      showMessage("Enter a valid mobile number");
      return;
    }
  }

  if (type === "bank") {
    const bank = document.getElementById("inlineBankName");
    const user = document.getElementById("inlineBankUser");
    if (!bank || !bank.value || !user || !user.value.trim()) {
      showMessage("Complete your bank details");
      return;
    }
  }

  if (type === "card") {
    const card = document.getElementById("inlineCardNumber");
    const expiry = document.getElementById("inlineCardExpiry");
    const cvv = document.getElementById("inlineCardCVV");
    const cardDigits = card ? card.value.replace(/\D/g, "") : "";

    if (cardDigits.length < 16 || !expiry || expiry.value.trim().length < 4 || !cvv || cvv.value.trim().length < 3) {
      showMessage("Enter valid card details");
      return;
    }
  }

  renderInlinePaymentFlow(type);
}

function renderInlinePaymentFlow(type) {
  const host = document.getElementById("inlinePaymentFlow");
  if (!host) return;

  const total = formatPeso(getOrderTotal());

  if (type === "gcash") {
    host.innerHTML = `
      <h4>QRPH Secure Payment</h4>
      <div id="inline-qrph-step1" class="payment-step active">
        <p>Enter your QRPH-linked mobile number.</p>
        <input id="inlineFlowGcashNumber" type="tel" placeholder="09XXXXXXXXX">
        <button class="bubble-btn" onclick="inlineQRPHToOTP()">Continue</button>
      </div>
      <div id="inline-qrph-step2" class="payment-step">
        <p>Enter the 6-digit OTP sent to your phone.</p>
        <input id="inlineFlowGcashOTP" placeholder="6-digit OTP" maxlength="6">
        <button class="bubble-btn" onclick="inlineQRPHVerifyOTP()">Verify OTP</button>
      </div>
      <div id="inline-qrph-step3" class="payment-step">
        <p><strong>Amount:</strong> ${total}</p>
        <input id="inlineFlowGcashPIN" type="password" placeholder="Enter MPIN" maxlength="4">
        <button class="bubble-btn" onclick="inlineQRPHPay()">Pay Now</button>
      </div>
    `;
    return;
  }

  if (type === "bank") {
    host.innerHTML = `
      <h4>Bank Secure Payment</h4>
      <div id="inline-bank-step1" class="payment-step active">
        <p>Confirm your bank login details.</p>
        <button class="bubble-btn" onclick="inlineBankToOTP()">Continue</button>
      </div>
      <div id="inline-bank-step2" class="payment-step">
        <p>Enter your bank OTP.</p>
        <input id="inlineFlowBankOTP" placeholder="6-digit OTP" maxlength="6">
        <button class="bubble-btn" onclick="inlineBankVerifyOTP()">Verify OTP</button>
      </div>
      <div id="inline-bank-step3" class="payment-step">
        <p><strong>Amount:</strong> ${total}</p>
        <input id="inlineFlowBankPIN" type="password" placeholder="Enter PIN">
        <button class="bubble-btn" onclick="inlineBankPay()">Pay Now</button>
      </div>
    `;
    return;
  }

  if (type === "card") {
    host.innerHTML = `
      <h4>Card Secure Payment</h4>
      <div id="inline-card-step1" class="payment-step active">
        <p>Card details verified. Continue to OTP.</p>
        <button class="bubble-btn" onclick="inlineCardToOTP()">Continue</button>
      </div>
      <div id="inline-card-step2" class="payment-step">
        <p>Enter the OTP sent by your card issuer.</p>
        <input id="inlineFlowCardOTP" placeholder="6-digit OTP" maxlength="6">
        <button class="bubble-btn" onclick="inlineCardVerifyOTP()">Verify OTP</button>
      </div>
      <div id="inline-card-step3" class="payment-step">
        <p><strong>Amount:</strong> ${total}</p>
        <button class="bubble-btn" onclick="inlineCardPay()">Pay Now</button>
      </div>
    `;
  }
}

function inlineSetStep(group, step) {
  const steps = document.querySelectorAll("#inline-" + group + "-step1, #inline-" + group + "-step2, #inline-" + group + "-step3");
  steps.forEach((el, idx) => {
    if (idx === step - 1) {
      el.classList.add("active");
    } else {
      el.classList.remove("active");
    }
  });
}

function finalizeInlinePayment(paymentType) {
  const cart = getCartItems();
  if (!cart.length) {
    showMessage("Your cart is empty");
    return;
  }

  localStorage.setItem("lastOrder", JSON.stringify(cart));
  localStorage.removeItem("cart");
  localStorage.setItem("paymentType", paymentType);
  storeActiveOrderMeta(paymentType);
  window.location.href = "tracking.html";
}

function inlineQRPHToOTP() {
  const input = document.getElementById("inlineFlowGcashNumber");
  const digits = input ? input.value.replace(/\D/g, "") : "";
  if (digits.length < 10) {
    showMessage("Enter a valid mobile number");
    return;
  }
  inlineSetStep("qrph", 2);
}

function inlineQRPHVerifyOTP() {
  const otp = document.getElementById("inlineFlowGcashOTP");
  if (!otp || otp.value.trim().length !== 6) {
    showMessage("Enter a valid 6-digit OTP");
    return;
  }
  inlineSetStep("qrph", 3);
}

function inlineQRPHPay() {
  const pin = document.getElementById("inlineFlowGcashPIN");
  if (!pin || pin.value.trim().length !== 4) {
    showMessage("Enter a valid 4-digit MPIN");
    return;
  }
  finalizeInlinePayment("qrph");
}

function inlineBankToOTP() {
  const bank = document.getElementById("inlineBankName");
  const user = document.getElementById("inlineBankUser");
  if (!bank || !bank.value || !user || !user.value.trim()) {
    showMessage("Complete your bank details");
    return;
  }
  inlineSetStep("bank", 2);
}

function inlineBankVerifyOTP() {
  const otp = document.getElementById("inlineFlowBankOTP");
  if (!otp || otp.value.trim().length !== 6) {
    showMessage("Enter a valid 6-digit OTP");
    return;
  }
  inlineSetStep("bank", 3);
}

function inlineBankPay() {
  const pin = document.getElementById("inlineFlowBankPIN");
  if (!pin || !pin.value.trim()) {
    showMessage("Enter your bank PIN");
    return;
  }
  finalizeInlinePayment("bank");
}

function inlineCardToOTP() {
  inlineSetStep("card", 2);
}

function inlineCardVerifyOTP() {
  const otp = document.getElementById("inlineFlowCardOTP");
  if (!otp || otp.value.trim().length !== 6) {
    showMessage("Enter a valid 6-digit OTP");
    return;
  }
  inlineSetStep("card", 3);
}

function inlineCardPay() {
  finalizeInlinePayment("card");
}

let reviewSlideIndex = 0;
let reviewSlideTimer = null;

function updateReviewSlide() {
  const track = document.getElementById("reviewsTrack");
  const dotsWrap = document.getElementById("reviewsDots");
  if (!track || !dotsWrap) return;

  const slides = track.children.length;
  if (!slides) return;

  if (reviewSlideIndex >= slides) reviewSlideIndex = 0;
  if (reviewSlideIndex < 0) reviewSlideIndex = slides - 1;

  track.style.transform = "translateX(-" + (reviewSlideIndex * 100) + "%)";

  const dots = dotsWrap.querySelectorAll("button");
  dots.forEach((dot, idx) => {
    if (idx === reviewSlideIndex) {
      dot.classList.add("active");
    } else {
      dot.classList.remove("active");
    }
  });
}

function setReviewSlide(index) {
  reviewSlideIndex = Number(index) || 0;
  updateReviewSlide();
  if (reviewSlideTimer) clearInterval(reviewSlideTimer);
  reviewSlideTimer = setInterval(() => {
    reviewSlideIndex += 1;
    updateReviewSlide();
  }, 20000);
}

function initReviewsCarousel() {
  const track = document.getElementById("reviewsTrack");
  if (!track) return;
  reviewSlideIndex = 0;
  updateReviewSlide();
  if (reviewSlideTimer) clearInterval(reviewSlideTimer);
  reviewSlideTimer = setInterval(() => {
    reviewSlideIndex += 1;
    updateReviewSlide();
  }, 20000);
}

document.addEventListener("DOMContentLoaded", () => {
  displaySidebarCart();
  updateMainCartTotal();
  updateSidebarTotal();
  updatePromoPreview();
  updateSchedulePreview();
  renderCheckoutSummary();
  initReviewsCarousel();

  const checkoutOptions = document.querySelectorAll("[data-payment-btn]");
  if (checkoutOptions.length) {
    togglePaymentPanel("gcash");
  }

  const cart = getCartItems();
  if (!cart.length) {
    updateCheckoutButtonState();
  }
});
