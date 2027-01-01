const state = {
  products: [],
  category: "ทั้งหมด",
  query: "",
  sort: "default",
  activeProduct: null
};

const gridEl = document.getElementById("productGrid");
const catBarEl = document.getElementById("categoryBar");
const searchEl = document.getElementById("searchInput");
const sortEl = document.getElementById("sortSelect");
const statusEl = document.getElementById("statusText");
const copyBtn = document.getElementById("copyPageLinkBtn");
const jumpGridBtn = document.getElementById("jumpGridBtn");
const backToTopBtn = document.getElementById("backToTopBtn");
const toastEl = document.getElementById("toast");

const modalBackdrop = document.getElementById("modalBackdrop");
const modalCloseBtn = document.getElementById("modalCloseBtn");
const modalImg = document.getElementById("modalImg");
const modalCat = document.getElementById("modalCat");
const modalBadge = document.getElementById("modalBadge");
const modalTitle = document.getElementById("modalTitle");
const modalSummary = document.getElementById("modalSummary");
const modalPrice = document.getElementById("modalPrice");
const modalGoBtn = document.getElementById("modalGoBtn");
const modalCopyBtn = document.getElementById("modalCopyBtn");

let toastTimer;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2000);
}

function buildAffiliateUrl(baseUrl, productId) {
  try {
    const url = new URL(baseUrl);
    const params = new URLSearchParams(window.location.search);
    const source = params.get("utm_source") || "facebook_page";
    if (!url.searchParams.has("utm_source")) {
      url.searchParams.set("utm_source", source);
      url.searchParams.set("utm_medium", "catalog");
      url.searchParams.set("utm_campaign", productId);
    }
    return url.toString();
  } catch {
    return baseUrl;
  }
}

function updateStats() {
  const categories = new Set(state.products.map((p) => p.category));
  document.getElementById("statCount").textContent = state.products.length;
  document.getElementById("statCats").textContent = categories.size;
}

function renderCategories() {
  const cats = ["ทั้งหมด", ...new Set(state.products.map((p) => p.category))];
  catBarEl.innerHTML = "";

  cats.forEach((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `cat-btn ${state.category === cat ? "active" : ""}`;
    btn.textContent = cat;
    btn.addEventListener("click", () => {
      state.category = cat;
      renderCategories();
      renderProducts();
    });
    catBarEl.appendChild(btn);
  });
}

function getFilteredProducts() {
  const q = state.query.trim().toLowerCase();
  const list = state.products.filter((p) => {
    const matchCat = state.category === "ทั้งหมด" || p.category === state.category;
    const matchText =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.summary.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q);
    return matchCat && matchText;
  });

  if (state.sort === "price-asc") list.sort((a, b) => Number(a.price) - Number(b.price));
  if (state.sort === "price-desc") list.sort((a, b) => Number(b.price) - Number(a.price));
  return list;
}

function renderProducts() {
  const filtered = getFilteredProducts();
  statusEl.textContent = `แสดง ${filtered.length} รายการ · หมวด ${state.category}`;

  if (!filtered.length) {
    gridEl.innerHTML = `<p>ไม่พบสินค้าที่ตรงกับคำค้นหา ลองเปลี่ยนหมวดหมู่หรือคำค้นดูครับ</p>`;
    return;
  }

  gridEl.innerHTML = filtered
    .map((p) => {
      const href = buildAffiliateUrl(p.url, p.id);
      return `
        <article class="card" data-id="${p.id}">
          <div class="card-media">
            <img src="${p.image}" alt="${p.name}" loading="lazy" />
            ${p.badge ? `<span class="floating-badge">${p.badge}</span>` : ""}
          </div>
          <div class="card-body">
            <span class="cat-tag">${p.category}</span>
            <h2 class="card-title">${p.name}</h2>
            <p class="card-summary">${p.summary}</p>
            <div class="card-footer">
              <span class="price">฿${Number(p.price).toLocaleString("th-TH")}</span>
              <a class="btn btn-primary go-link" href="${href}" target="_blank" rel="noopener noreferrer sponsored">ดูสินค้า</a>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function openModal(product) {
  state.activeProduct = product;
  modalImg.src = product.image;
  modalImg.alt = product.name;
  modalCat.textContent = product.category;
  modalBadge.textContent = product.badge || "แนะนำ";
  modalTitle.textContent = product.name;
  modalSummary.textContent = product.summary;
  modalPrice.textContent = `฿${Number(product.price).toLocaleString("th-TH")}`;
  modalGoBtn.href = buildAffiliateUrl(product.url, product.id);
  modalBackdrop.hidden = false;
}

function closeModal() {
  modalBackdrop.hidden = true;
  state.activeProduct = null;
}

gridEl.addEventListener("click", (e) => {
  if (e.target.closest(".go-link")) return;
  const card = e.target.closest(".card");
  if (!card) return;
  const product = state.products.find((p) => p.id === card.dataset.id);
  if (product) openModal(product);
});

modalCloseBtn.addEventListener("click", closeModal);
modalBackdrop.addEventListener("click", (e) => {
  if (e.target === modalBackdrop) closeModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !modalBackdrop.hidden) closeModal();
});

modalCopyBtn.addEventListener("click", async () => {
  if (!state.activeProduct) return;
  const link = buildAffiliateUrl(state.activeProduct.url, state.activeProduct.id);
  try {
    await navigator.clipboard.writeText(link);
    showToast("คัดลอกลิงก์สินค้าแล้ว");
  } catch {
    showToast("คัดลอกไม่สำเร็จ");
  }
});

searchEl.addEventListener("input", (e) => {
  state.query = e.target.value;
  renderProducts();
});

sortEl.addEventListener("change", (e) => {
  state.sort = e.target.value;
  renderProducts();
});

copyBtn.addEventListener("click", async () => {
  const shareUrl = `${window.location.origin}${window.location.pathname}?utm_source=facebook_page`;
  try {
    await navigator.clipboard.writeText(shareUrl);
    showToast("คัดลอกลิงก์หน้ารวมพิกัดแล้ว");
  } catch {
    showToast("คัดลอกไม่สำเร็จ");
  }
});

jumpGridBtn.addEventListener("click", () => {
  document.querySelector(".toolbar")?.scrollIntoView({ behavior: "smooth" });
});

window.addEventListener("scroll", () => {
  backToTopBtn.classList.toggle("show", window.scrollY > 420);
});
backToTopBtn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

async function init() {
  try {
    const res = await fetch("./products.json", { cache: "no-store" });
    if (!res.ok) throw new Error("โหลด products.json ไม่สำเร็จ");
    state.products = await res.json();
    updateStats();
    renderCategories();
    renderProducts();
  } catch (err) {
    statusEl.textContent = "ไม่สามารถโหลดรายการสินค้าได้ กรุณาตรวจสอบไฟล์ products.json";
    console.error(err);
  }
}

init();
