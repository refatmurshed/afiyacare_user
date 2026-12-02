
const API_URL = "https://script.google.com/macros/s/AKfycbx6X_qt-unVYTz45GkQR8AI-1_q2lCphsgcTMGyy9iiZMr09FJUKX6e6hlfzT5hkQkGaA/exec";

let medicines = [];
let cart = [];
let category = "All";
let page = 1;
let hasMore = false;
let loading = false;
let pendingReset = false;
let searchTimer = null;

const perPage = 20;

// ==================== API ====================

async function api(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json();

  if (!response.ok || data.success === false) {
    throw new Error(data.error || "Something went wrong");
  }

  return data;
}

// ==================== MEDICINE STORE ====================

function storeMedicines(list) {
  list.forEach(m => {
    const index = medicines.findIndex(x =>
      String(x.medicine_id) === String(m.medicine_id)
    );

    if (index >= 0) {
      medicines[index] = { ...medicines[index], ...m };
    } else {
      medicines.push(m);
    }
  });
}

// ==================== NAVIGATION ====================

function showPage(id) {
  document.querySelectorAll(".page").forEach(p =>
    p.classList.remove("active")
  );

  document.getElementById(id)?.classList.add("active");

  document.querySelectorAll(".nav").forEach(n =>
    n.classList.toggle("active", n.dataset.page === id)
  );

  toggleMenu(false);
  window.scrollTo(0, 0);

  if (id === "cart") {
    renderCart();
  }

  if (id === "all") {
    loadMedicines(true);
  }
}

function toggleMenu(force) {
  const menu = document.getElementById("sideMenu");
  const overlay = document.getElementById("overlay");

  if (!menu || !overlay) return;

  const open = force ?? !menu.classList.contains("open");

  menu.classList.toggle("open", open);
  overlay.classList.toggle("show", open);
}

// ==================== HELPERS ====================

function money(value) {
  return "৳" + Number(value || 0).toFixed(2);
}

function image(url) {
  return url
    ? `<img src="${url}" onerror="this.style.display='none'">`
    : `<div class="no-img">✚</div>`;
}

// ==================== PRODUCT CARDS ====================

function renderProducts(list, target) {
  const area = document.getElementById(target);

  if (!area) return;

  if (!list.length && target === "homeProducts") {
    area.innerHTML = '<div class="empty">No medicines found.</div>';
    return;
  }

  if (!list.length && target === "allProducts" && page === 1) {
    area.innerHTML = '<div class="empty">No medicines found.</div>';
    return;
  }

  if (!list.length) return;

  area.innerHTML += list.map(m => `
    <article class="product" onclick="openDetails('${m.medicine_id}')">
      ${image(m.image_url)}

      <h4>${m.name || ""}</h4>

      <small>${m.strength || m.dosage_form || ""}</small>

      <div class="product-foot">
        <span class="price">${money(m.price)}</span>

        <button class="add"
          onclick="event.stopPropagation();addCart('${m.medicine_id}')">
          +
        </button>
      </div>
    </article>
  `).join("");
}

// ==================== HOME ====================

async function loadHome() {
  try {
    const [featured, result] = await Promise.all([
      api(API_URL + "?action=featured"),
      api(API_URL + "?action=list&page=1&limit=8")
    ]);

    const homeMedicines = result.medicines || [];

    storeMedicines(homeMedicines);

    renderSlider(featured.medicines || []);

    const area = document.getElementById("homeProducts");

    if (area) {
      area.innerHTML = "";
      renderProducts(homeMedicines, "homeProducts");
    }

  } catch (error) {
    showError("homeProducts", error.message);
  }
}

function renderSlider(list) {
  const area = document.getElementById("slider");

  if (!area) return;

  if (!list.length) {
    area.innerHTML = '<div class="empty">No featured medicines.</div>';
    return;
  }

  storeMedicines(list);

  area.innerHTML = list.map(m => `
    <div class="slide" onclick="openDetails('${m.medicine_id}')">
      ${image(m.image_url)}

      <div class="slide-info">
        <small>FEATURED MEDICINE</small>
        <h3>${m.name || ""}</h3>
        <b>${money(m.price)}</b>
      </div>
    </div>
  `).join("");
}

// ==================== ALL MEDICINES ====================

async function loadMedicines(reset = true) {

  // Avoid duplicate requests.
  if (loading) {
    if (reset) pendingReset = true;
    return;
  }

  loading = true;

  if (reset) {
    page = 1;

    const area = document.getElementById("allProducts");

    if (area) {
      area.innerHTML = '<div class="empty">Loading medicines...</div>';
    }
  }

  const q = document.getElementById("allSearch")?.value || "";

  const url = API_URL +
    "?action=list&page=" + page +
    "&limit=" + perPage +
    "&q=" + encodeURIComponent(q) +
    "&category=" + encodeURIComponent(category);

  try {
    const result = await api(url);

    const list = result.medicines || [];

    storeMedicines(list);

    if (reset) {
      const area = document.getElementById("allProducts");
      if (area) area.innerHTML = "";
    }

    renderProducts(list, "allProducts");

    hasMore = Boolean(result.hasMore);

    const btn = document.getElementById("loadMore");

    if (btn) {
      btn.style.display = hasMore ? "block" : "none";
    }

  } catch (error) {
    showError("allProducts", error.message);

  } finally {
    loading = false;

    // If search/category changed during loading,
    // load the latest result once.
    if (pendingReset) {
      pendingReset = false;
      loadMedicines(true);
    }
  }
}

// Search button / hero search
function searchMedicine() {
  loadMedicines(true);
}

// Category filter
function setCategory(value, btn) {
  category = value;

  document.querySelectorAll(".cat").forEach(x =>
    x.classList.remove("active")
  );

  if (btn) btn.classList.add("active");

  loadMedicines(true);
}

// Load More
function loadMore() {
  if (!hasMore || loading) return;

  page++;
  loadMedicines(false);
}

// ==================== MEDICINE DETAILS ====================

async function openDetails(id) {
  const area = document.getElementById("detailsContent");

  if (!area) return;

  area.innerHTML = '<div class="empty">Loading medicine...</div>';

  showPage("details");

  try {
    const result = await api(
      API_URL + "?action=detail&id=" + encodeURIComponent(id)
    );

    const m = result.medicine;

    if (!m) {
      throw new Error("Medicine not found");
    }

    storeMedicines([m]);

    area.innerHTML = `
      <div class="panel detail">

        <div class="detail-img">
          ${image(m.image_url)}
        </div>

        <h2>${m.name || ""}</h2>

        <p>${m.generic_name || ""} · ${m.strength || ""}</p>

        <div class="price">${money(m.price)}</div>

        <p>
          Stock:
          ${Number(m.stock || 0) > 0 ? "Available" : "Out of Stock"}
        </p>

        <button class="primary"
          ${Number(m.stock || 0) <= 0 ? "disabled" : ""}
          onclick='addCart("${m.medicine_id}");showPage("cart")'>
          Add to Cart
        </button>

        ${[
          "dosage_form", "manufacturer", "indications",
          "composition", "pharmacology", "dosage",
          "interaction", "contraindications", "side_effects",
          "pregnancy_lactation", "precautions", "overdose",
          "therapeutic_class", "storage"
        ].map(k => m[k]
          ? `<h4>${k.replaceAll("_", " ")}</h4><p>${m[k]}</p>`
          : ""
        ).join("")}

      </div>
    `;

  } catch (error) {
    area.innerHTML = `<div class="empty">${error.message}</div>`;
  }
}

// ==================== CART ====================

function addCart(id) {
  const m = medicines.find(x =>
    String(x.medicine_id) === String(id)
  );

  if (!m) {
    alert("Medicine information not loaded. Please try again.");
    return;
  }

  if (Number(m.stock || 0) <= 0) {
    alert("Medicine is out of stock.");
    return;
  }

  const item = cart.find(x =>
    String(x.medicine_id) === String(id)
  );

  if (item) {
    if (item.quantity >= Number(m.stock)) {
      alert("Maximum available stock reached.");
      return;
    }

    item.quantity++;

  } else {
    cart.push({
      ...m,
      quantity: 1
    });
  }

  updateCart();
}

function changeQty(id, amount) {
  const item = cart.find(x =>
    String(x.medicine_id) === String(id)
  );

  if (!item) return;

  item.quantity += amount;

  if (item.quantity <= 0) {
    cart = cart.filter(x => x !== item);

  } else if (item.quantity > Number(item.stock || 0)) {
    item.quantity = Number(item.stock || 0);
    alert("Maximum available stock reached.");
  }

  updateCart();
}

function updateCart() {
  const count = document.getElementById("cartCount");

  if (count) {
    count.textContent = cart.reduce(
      (s, x) => s + x.quantity, 0
    );
  }

  renderCart();
}

function renderCart() {
  const area = document.getElementById("cartContent");

  if (!area) return;

  if (!cart.length) {
    area.innerHTML = '<div class="empty">Your cart is empty.</div>';
    return;
  }

  const total = cart.reduce(
    (s, x) => s + Number(x.price) * x.quantity, 0
  );

  area.innerHTML = cart.map(x => `
    <div class="cart-row">

      ${image(x.image_url)}

      <div class="cart-info">
        <b>${x.name}</b>

        <small>${money(x.price)}</small>

        <div class="qty">
          <button onclick="changeQty('${x.medicine_id}',-1)">−</button>

          ${x.quantity}

          <button onclick="changeQty('${x.medicine_id}',1)">+</button>
        </div>
      </div>

    </div>
  `).join("") + `

    <div class="cart-total">
      <span>Total</span>
      <span>${money(total)}</span>
    </div>

    <button class="primary" onclick="openCheckout()">
      Continue to Checkout
    </button>
  `;
}

// ==================== CHECKOUT ====================

function openCheckout() {
  if (!cart.length) return;

  const total = cart.reduce(
    (s, x) => s + Number(x.price) * x.quantity, 0
  );

  const checkoutTotal = document.getElementById("checkoutTotal");

  if (checkoutTotal) {
    checkoutTotal.textContent = money(total);
  }

  showPage("checkout");
}

// ==================== TEMPORARY HANDLERS ====================

document.getElementById("checkoutForm")?.addEventListener("submit", e => {
  e.preventDefault();
  alert("Checkout will be connected next.");
});

document.getElementById("loginForm")?.addEventListener("submit", e => {
  e.preventDefault();
  alert("Login will be connected next.");
});

function logout() {
  alert("Login will be connected next.");
}

// ==================== ERROR ====================

function showError(target, message) {
  const area = document.getElementById(target);

  if (area) {
    area.innerHTML = `<div class="empty">Error: ${message}</div>`;
  }
}

// ==================== SEARCH INPUT ====================

// Wait 400ms after typing before sending request.
document.getElementById("allSearch")?.addEventListener("input", () => {
  clearTimeout(searchTimer);

  searchTimer = setTimeout(() => {
    loadMedicines(true);
  }, 400);
});

// ==================== INITIAL LOAD ====================

loadHome();
renderCart();
