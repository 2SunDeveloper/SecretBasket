const PRODUCTS_URL = './products.json';
const STATS_ENDPOINT = '/api/stats';
const TRACK_ENDPOINT = '/api/track';

const state = {
  products: [],
  category: 'ทั้งหมด',
  search: '',
  sort: 'default',
  stats: {
    days: {},
    months: {},
    years: {},
    clicks: {},
    totalClicks: 0,
    remote: false,
  },
  activeModalProduct: null,
};

function getPeriodKeys(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return {
    day: `${y}-${m}-${d}`,
    month: `${y}-${m}`,
    year: `${y}`,
  };
}

function loadLocalStats() {
  try {
    return (
      JSON.parse(localStorage.getItem('sb_stats_v1')) || {
        days: {},
        months: {},
        years: {},
        clicks: {},
      }
    );
  } catch {
    return { days: {}, months: {}, years: {}, clicks: {} };
  }
}

function saveLocalStats(stats) {
  try {
    localStorage.setItem('sb_stats_v1', JSON.stringify(stats));
  } catch {
    // ignore storage quota errors
  }
}

function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.classList.remove('is-visible');
  }, 2200);
}

function formatPrice(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 'สอบถามราคา';
  return `เริ่มต้น ฿${num.toLocaleString('th-TH')}`;
}

function renderStatsUI() {
  const { day, month, year } = getPeriodKeys();
  const s = state.stats;

  const dayCount = s.days?.[day] ?? s.day ?? 0;
  const monthCount = s.months?.[month] ?? s.month ?? 0;
  const yearCount = s.years?.[year] ?? s.year ?? 0;
  const totalClicks =
    s.totalClicks ??
    Object.values(s.clicks || {}).reduce((sum, n) => sum + Number(n || 0), 0);

  document.getElementById('views-day').textContent = Number(dayCount).toLocaleString('th-TH');
  document.getElementById('views-month').textContent = Number(monthCount).toLocaleString('th-TH');
  document.getElementById('views-year').textContent = Number(yearCount).toLocaleString('th-TH');
  document.getElementById('clicks-total').textContent = Number(totalClicks).toLocaleString('th-TH');

  const modeBadge = document.getElementById('stats-mode-badge');
  if (modeBadge) {
    modeBadge.textContent = s.remote ? 'โหมดนับ: เซิร์ฟเวอร์กลาง (API)' : 'โหมดนับ: เครื่องนี้ (Local)';
  }

  document.querySelectorAll('[data-product-clicks]').forEach((el) => {
    const pid = el.getAttribute('data-product-clicks');
    const c = Number(s.clicks?.[pid] || 0);
    el.textContent = `กดดูแล้ว ${c.toLocaleString('th-TH')} ครั้ง`;
  });

  if (state.activeModalProduct) {
    const c = Number(s.clicks?.[state.activeModalProduct.id] || 0);
    document.getElementById('modal-clicks').textContent = `กดดูแล้ว ${c.toLocaleString('th-TH')} ครั้ง`;
  }
}

async function fetchRemoteStats() {
  const res = await fetch(STATS_ENDPOINT, { cache: 'no-store' });
  if (!res.ok) throw new Error('no-remote-stats');
  const data = await res.json();
  state.stats = {
    days: data.days || {},
    months: data.months || {},
    years: data.years || {},
    clicks: data.clicks || {},
    totalClicks: data.totalClicks,
    remote: true,
  };
  renderStatsUI();
  renderProducts();
}

async function trackEvent(payload) {
  const local = loadLocalStats();
  const { day, month, year } = getPeriodKeys();

  if (payload.type === 'page_view') {
    local.days[day] = (local.days[day] || 0) + 1;
    local.months[month] = (local.months[month] || 0) + 1;
    local.years[year] = (local.years[year] || 0) + 1;
  } else if (payload.type === 'product_click' && payload.productId) {
    local.clicks[payload.productId] = (local.clicks[payload.productId] || 0) + 1;
  }

  saveLocalStats(local);
  state.stats = { ...state.stats, ...local };
  renderStatsUI();

  try {
    const res = await fetch(TRACK_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    });
    if (res.ok) {
      await fetchRemoteStats();
    }
  } catch {
    // ยังไม่มี Worker API ให้ใช้ค่า local ชั่วคราว
  }
}

function getFilteredProducts() {
  const q = state.search.trim().toLowerCase();

  let list = state.products.filter((item) => {
    const matchCategory = state.category === 'ทั้งหมด' || item.category === state.category;
    const haystack = `${item.name || ''} ${item.category || ''} ${item.summary || ''}`.toLowerCase();
    const matchSearch = !q || haystack.includes(q);
    return matchCategory && matchSearch;
  });

  if (state.sort === 'price-asc') {
    list = [...list].sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
  } else if (state.sort === 'price-desc') {
    list = [...list].sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
  } else if (state.sort === 'clicks-desc') {
    list = [...list].sort(
      (a, b) => Number(state.stats.clicks?.[b.id] || 0) - Number(state.stats.clicks?.[a.id] || 0)
    );
  }

  return list;
}

function renderCategories() {
  const tabsEl = document.getElementById('category-tabs');
  const categories = ['ทั้งหมด', ...new Set(state.products.map((p) => p.category).filter(Boolean))];

  tabsEl.innerHTML = '';
  categories.forEach((cat) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `tab-btn ${state.category === cat ? 'is-active' : ''}`;
    btn.textContent = cat;
    btn.addEventListener('click', () => {
      state.category = cat;
      renderCategories();
      renderProducts();
    });
    tabsEl.appendChild(btn);
  });
}

function renderProducts() {
  const grid = document.getElementById('product-grid');
  const meta = document.getElementById('result-meta');
  const list = getFilteredProducts();

  meta.textContent = `แสดง ${list.length.toLocaleString('th-TH')} รายการ จากทั้งหมด ${state.products.length.toLocaleString('th-TH')} รายการ`;

  if (!list.length) {
    grid.innerHTML = '<p>ไม่พบสินค้าที่ตรงกับเงื่อนไข ลองเปลี่ยนคำค้นหาหรือหมวดหมู่ครับ</p>';
    return;
  }

  grid.innerHTML = '';
  list.forEach((item) => {
    const clicks = Number(state.stats.clicks?.[item.id] || 0);
    const card = document.createElement('article');
    card.className = 'product-card';

    const imgSrc = item.image || './logo.jpg';
    card.innerHTML = `
      <div class="product-thumb-wrap">
        <img src="${imgSrc}" alt="${item.name}" class="product-thumb" loading="lazy" />
      </div>
      <div class="product-body">
        <div class="product-badges">
          <span class="chip chip-blue">${item.category || 'ทั่วไป'}</span>
          ${item.badge ? `<span class="chip chip-gold">${item.badge}</span>` : ''}
        </div>
        <h3 class="product-title">${item.name}</h3>
        <p class="product-price">${formatPrice(item.price)}</p>
        <p class="product-summary">${item.summary || ''}</p>
        <span class="product-clicks" data-product-clicks="${item.id}">กดดูแล้ว ${clicks.toLocaleString('th-TH')} ครั้ง</span>
        <div class="product-actions">
          <a
            href="${item.url}"
            target="_blank"
            rel="noopener noreferrer sponsored"
            class="btn btn-primary"
            data-open-url="${item.id}"
          >
            ไปที่ร้านค้า
          </a>
          <button type="button" class="btn btn-outline" data-quick-view="${item.id}">
            ดูเพิ่ม
          </button>
        </div>
      </div>
    `;

    const imgEl = card.querySelector('.product-thumb');
    imgEl.addEventListener('error', () => {
      imgEl.src = './logo.jpg';
    });

    card.querySelector('[data-open-url]').addEventListener('click', () => {
      trackEvent({
        type: 'product_click',
        productId: item.id,
        productName: item.name,
      });
    });

    card.querySelector('[data-quick-view]').addEventListener('click', () => {
      openQuickModal(item);
    });

    grid.appendChild(card);
  });
}

function openQuickModal(item) {
  state.activeModalProduct = item;
  const modal = document.getElementById('quick-modal');
  const modalImg = document.getElementById('modal-image');
  modalImg.src = item.image || './logo.jpg';
  modalImg.alt = item.name;
  modalImg.onerror = () => {
    modalImg.src = './logo.jpg';
  };

  document.getElementById('modal-category').textContent = item.category || 'ทั่วไป';
  document.getElementById('modal-badge').textContent = item.badge || 'แนะนำ';
  document.getElementById('modal-title').textContent = item.name;
  document.getElementById('modal-price').textContent = formatPrice(item.price);
  document.getElementById('modal-summary').textContent = item.summary || '';
  const clicks = Number(state.stats.clicks?.[item.id] || 0);
  document.getElementById('modal-clicks').textContent = `กดดูแล้ว ${clicks.toLocaleString('th-TH')} ครั้ง`;

  const linkEl = document.getElementById('modal-link');
  linkEl.href = item.url;
  linkEl.onclick = () => {
    trackEvent({
      type: 'product_click',
      productId: item.id,
      productName: item.name,
    });
  };

  modal.hidden = false;
}

function closeQuickModal() {
  state.activeModalProduct = null;
  document.getElementById('quick-modal').hidden = true;
}

function bindEvents() {
  document.getElementById('search-input').addEventListener('input', (e) => {
    state.search = e.target.value;
    renderProducts();
  });

  document.getElementById('sort-select').addEventListener('change', (e) => {
    state.sort = e.target.value;
    renderProducts();
  });

  document.getElementById('toggle-stats-btn').addEventListener('click', () => {
    document.getElementById('analytics-bar').classList.toggle('is-hidden');
  });

  document.getElementById('modal-close-btn').addEventListener('click', closeQuickModal);
  document.querySelector('[data-close-modal="true"]').addEventListener('click', closeQuickModal);

  document.getElementById('modal-copy-btn').addEventListener('click', async () => {
    if (!state.activeModalProduct) return;
    try {
      await navigator.clipboard.writeText(state.activeModalProduct.url);
      showToast('คัดลอกลิงก์สินค้าแล้ว');
    } catch {
      showToast('คัดลอกไม่สำเร็จ ลองกดเปิดร้านค้าแทนครับ');
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeQuickModal();
  });
}

async function init() {
  bindEvents();

  const local = loadLocalStats();
  state.stats = { ...state.stats, ...local };
  renderStatsUI();

  if (!sessionStorage.getItem('sb_viewed_session')) {
    sessionStorage.setItem('sb_viewed_session', '1');
    await trackEvent({ type: 'page_view' });
  } else {
    fetchRemoteStats().catch(() => {});
  }

  try {
    const res = await fetch(`${PRODUCTS_URL}?v=${Date.now()}`, { cache: 'no-store' });
    const data = await res.json();
    state.products = Array.isArray(data) ? data : [];
    renderCategories();
    renderProducts();
  } catch {
    document.getElementById('result-meta').textContent = 'โหลด products.json ไม่สำเร็จ';
  }
}

init();
