'use strict';

(function () {
  const DATA = window.DEMO_DATA;
  if (!DATA) return;

  const STORAGE_CART_KEY = 'demo_gym_cart_v1';
  const STORAGE_PROMO_KEY = 'demo_gym_promo_v1';

  const state = {
    scheduleDay: 'Пн',
    scheduleCat: 'all',
    bookedSessions: {},
    catalogCat: 'all',
    durationMonths: 1,
    galleryCat: 'all',
    activeZoneId: DATA.zones[0].id,
    newsCat: 'all',
    faqCat: 'all',
    faqQuery: '',
    openFaqId: DATA.faq[0].id,
    lightboxIndex: 0,
    filteredGallery: DATA.gallery.slice(),
    cart: loadCart(),
    promoApplied: loadPromo()
  };

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRub(amount) {
    return new Intl.NumberFormat('ru-RU').format(Math.round(amount)) + ' ₽';
  }

  function loadCart() {
    try {
      const raw = localStorage.getItem(STORAGE_CART_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(state.cart));
    } catch (_) {
      // Ignore storage quota / private mode restrictions
    }
  }

  function loadPromo() {
    try {
      return localStorage.getItem(STORAGE_PROMO_KEY) === 'DEMO10';
    } catch (_) {
      return false;
    }
  }

  function savePromo(active) {
    try {
      if (active) {
        localStorage.setItem(STORAGE_PROMO_KEY, 'DEMO10');
      } else {
        localStorage.removeItem(STORAGE_PROMO_KEY);
      }
    } catch (_) {
      // Ignore storage restrictions
    }
  }

  function showToast(message) {
    const stack = document.getElementById('toastStack');
    if (!stack) return;
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    stack.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'opacity 180ms ease, transform 180ms ease';
      setTimeout(() => toast.remove(), 200);
    }, 3000);
  }

  /* ------------------------------------------------------------------------
     Header, Scroll Progress & ScrollSpy
     ------------------------------------------------------------------------ */
  function initNavigation() {
    const header = document.getElementById('siteHeader');
    const progress = document.getElementById('scrollProgress');
    const navLinks = Array.from(document.querySelectorAll('.nav-link'));
    const sections = navLinks
      .map((link) => document.getElementById(link.dataset.section))
      .filter(Boolean);

    function onScroll() {
      const y = window.scrollY;
      if (header) {
        header.classList.toggle('is-scrolled', y > 24);
      }
      if (progress) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const pct = max > 0 ? Math.min(100, Math.max(0, (y / max) * 100)) : 0;
        progress.style.width = pct.toFixed(2) + '%';
      }

      const probe = y + 140;
      let currentId = 'hero';
      for (const sec of sections) {
        if (sec.offsetTop <= probe) {
          currentId = sec.id;
        }
      }
      for (const link of navLinks) {
        link.classList.toggle('is-active', link.dataset.section === currentId);
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Mobile drawer
    const burger = document.getElementById('burgerBtn');
    const drawer = document.getElementById('mobileDrawer');

    function setMobileOpen(open) {
      if (!drawer || !burger) return;
      drawer.classList.toggle('is-open', open);
      drawer.setAttribute('aria-hidden', String(!open));
      burger.setAttribute('aria-expanded', String(open));
      document.body.style.overflow = open ? 'hidden' : '';
    }

    if (burger) {
      burger.addEventListener('click', () => {
        const isOpen = drawer.classList.contains('is-open');
        setMobileOpen(!isOpen);
      });
    }

    document.querySelectorAll('[data-close-mobile]').forEach((el) => {
      el.addEventListener('click', () => setMobileOpen(false));
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawer && drawer.classList.contains('is-open')) {
        setMobileOpen(false);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Live Club Telemetry Pill
     ------------------------------------------------------------------------ */
  function initOccupancy() {
    const el = document.getElementById('liveOccupancy');
    if (!el) return;
    const hour = new Date().getHours();
    let pct = 38;
    let freeRacks = 9;
    if (hour >= 18 && hour <= 21) {
      pct = 62;
      freeRacks = 5;
    } else if (hour >= 6 && hour < 10) {
      pct = 28;
      freeRacks = 10;
    } else if (hour >= 11 && hour < 17) {
      pct = 34;
      freeRacks = 9;
    }
    el.textContent = `ЗАГРУЗКА ЗАЛА: ${pct}% · СВОБОДНО ${freeRacks} ИЗ 12 СТОЕК`;
  }

  /* ------------------------------------------------------------------------
     Schedule Widget
     ------------------------------------------------------------------------ */
  function initSchedule() {
    const days = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
    const dayPills = document.getElementById('scheduleDayPills');
    const catPills = document.getElementById('scheduleCategoryPills');
    const listEl = document.getElementById('scheduleList');
    if (!dayPills || !catPills || !listEl) return;

    function renderDays() {
      dayPills.innerHTML = days
        .map(
          (d) =>
            `<button type="button" class="day-btn ${state.scheduleDay === d ? 'is-active' : ''}" data-day="${d}">${d}</button>`
        )
        .join('');
    }

    function renderList() {
      const items = DATA.schedule.filter((item) => {
        const dayMatch = item.day === state.scheduleDay;
        const catMatch = state.scheduleCat === 'all' || item.category === state.scheduleCat;
        return dayMatch && catMatch;
      });

      if (!items.length) {
        listEl.innerHTML =
          '<div class="empty-state">На выбранный день нет занятий этого направления. Попробуйте выбрать «Все» или другой день недели.</div>';
        return;
      }

      listEl.innerHTML = items
        .map((item) => {
          const key = `${item.day}-${item.time}-${item.title}`;
          const taken = state.bookedSessions[key] || 0;
          const spotsLeft = Math.max(0, item.spots - taken);
          const isBooked = taken > 0;
          return `
            <article class="schedule-item">
              <span class="schedule-time">${escapeHtml(item.time)}</span>
              <div class="schedule-info">
                <h4>${escapeHtml(item.title)}</h4>
                <div class="schedule-meta">
                  <span>${escapeHtml(item.category)}</span>
                  <span>• ${escapeHtml(item.coach)}</span>
                  <span>• ${escapeHtml(item.zone)}</span>
                </div>
              </div>
              <div class="schedule-action">
                <span class="spots-tag ${spotsLeft <= 2 ? 'is-low' : ''}">
                  ${spotsLeft > 0 ? `${spotsLeft} мест` : 'Мест нет'}
                </span>
                <button
                  type="button"
                  class="btn ${isBooked ? 'btn-ghost' : 'btn-outline'} btn-sm"
                  data-book-class="${escapeHtml(key)}"
                  data-class-title="${escapeHtml(item.title)}"
                  data-class-meta="${escapeHtml(`${item.day}, ${item.time} · ${item.coach}`)}"
                  ${spotsLeft === 0 ? 'disabled' : ''}
                >
                  ${isBooked ? 'Вы записаны' : 'Записаться'}
                </button>
              </div>
            </article>
          `;
        })
        .join('');
    }

    dayPills.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-day]');
      if (!btn) return;
      state.scheduleDay = btn.dataset.day;
      renderDays();
      renderList();
    });

    catPills.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-schedule-cat]');
      if (!btn) return;
      state.scheduleCat = btn.dataset.scheduleCat;
      catPills.querySelectorAll('.pill-btn').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
      });
      renderList();
    });

    listEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-book-class]');
      if (!btn) return;
      const key = btn.dataset.bookClass;
      const title = btn.dataset.classTitle;
      const meta = btn.dataset.classMeta;
      openBookingModal({
        title: `Бронирование: ${title}`,
        context: meta,
        onConfirm: () => {
          state.bookedSessions[key] = (state.bookedSessions[key] || 0) + 1;
          renderList();
        }
      });
    });

    renderDays();
    renderList();
  }

  /* ------------------------------------------------------------------------
     Progress Calculator (1RM + Macros)
     ------------------------------------------------------------------------ */
  function initCalculator() {
    const tabBtns = document.querySelectorAll('[data-calc-tab]');
    const rmPanel = document.getElementById('calcPanelRm');
    const macrosPanel = document.getElementById('calcPanelMacros');

    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.calcTab;
        tabBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
        rmPanel.classList.toggle('is-active', mode === 'rm');
        macrosPanel.classList.toggle('is-active', mode === 'macros');
      });
    });

    // 1RM calculation
    const rmWeightEl = document.getElementById('rmWeight');
    const rmRepsEl = document.getElementById('rmReps');
    const rmOut = document.getElementById('rmOutput');

    function updateRm() {
      const weight = Math.max(10, Math.min(450, Number(rmWeightEl.value) || 0));
      const reps = Math.max(1, Math.min(20, Number(rmRepsEl.value) || 1));
      const oneRm = reps === 1 ? weight : Math.round(weight * (1 + reps / 30));
      const pct = (p) => Math.round((oneRm * p) / 2.5) * 2.5;

      rmOut.innerHTML = `
        <div class="calc-hero-num">
          <div>
            <small class="mono-tag">РАСЧЁТНЫЙ 1ПМ (ЭПЛИ)</small>
            <div><strong>${oneRm} кг</strong></div>
          </div>
          <span>Ориентир в базовых упражнениях</span>
        </div>
        <div class="calc-breakdown">
          <div class="calc-cell"><small>90% СИЛА</small><b>${pct(0.9)} кг</b></div>
          <div class="calc-cell"><small>80% БАЗА</small><b>${pct(0.8)} кг</b></div>
          <div class="calc-cell"><small>70% РОСТ</small><b>${pct(0.7)} кг</b></div>
          <div class="calc-cell"><small>60% ТЕХНИКА</small><b>${pct(0.6)} кг</b></div>
        </div>
        <div class="calc-recommend">
          Рекомендация DEMO: для роста силового пика подойдёт сессия <strong>Barbell Foundation</strong> с Артёмом Волковым.
        </div>
      `;
    }

    rmWeightEl.addEventListener('input', updateRm);
    rmRepsEl.addEventListener('input', updateRm);
    const rmForm = document.getElementById('rmForm');
    if (rmForm) rmForm.addEventListener('submit', (e) => e.preventDefault());
    updateRm();

    // Macros calculation
    const mGender = document.getElementById('macroGender');
    const mAge = document.getElementById('macroAge');
    const mWeight = document.getElementById('macroWeight');
    const mHeight = document.getElementById('macroHeight');
    const mActivity = document.getElementById('macroActivity');
    const mGoal = document.getElementById('macroGoal');
    const mOut = document.getElementById('macrosOutput');

    function updateMacros() {
      const gender = mGender.value;
      const age = Math.max(16, Math.min(85, Number(mAge.value) || 26));
      const weight = Math.max(40, Math.min(180, Number(mWeight.value) || 75));
      const height = Math.max(140, Math.min(220, Number(mHeight.value) || 178));
      const activity = Number(mActivity.value) || 1.55;
      const goal = mGoal.value;

      const bmr = 10 * weight + 6.25 * height - 5 * age + (gender === 'male' ? 5 : -161);
      const tdee = bmr * activity;
      const mult = goal === 'cut' ? 0.85 : goal === 'bulk' ? 1.12 : 1.0;
      const kcal = Math.round(tdee * mult);

      const protein = Math.round(weight * (goal === 'cut' ? 2.1 : 1.9));
      const fat = Math.round(weight * 0.9);
      const carbs = Math.max(70, Math.round((kcal - protein * 4 - fat * 9) / 4));

      const track =
        goal === 'cut'
          ? 'HIIT / HYROX + силовая база 3 раза в неделю (тариф DEMO PRO)'
          : goal === 'bulk'
          ? 'Силовая гипертрофия 4 раза в неделю + изолят DEMO после сессии'
          : 'Сплит Сила + Мобилити + сауна для восстановления ЦНС';

      mOut.innerHTML = `
        <div class="calc-hero-num">
          <div>
            <small class="mono-tag">ЦЕЛЕВАЯ НОРМА В ДЕНЬ</small>
            <div><strong>${kcal} ккал</strong></div>
          </div>
          <span>Баланс Миффлина — Сан-Жеора</span>
        </div>
        <div class="calc-breakdown">
          <div class="calc-cell"><small>БЕЛКИ</small><b>${protein} г</b></div>
          <div class="calc-cell"><small>ЖИРЫ</small><b>${fat} г</b></div>
          <div class="calc-cell"><small>УГЛЕВОДЫ</small><b>${carbs} г</b></div>
          <div class="calc-cell"><small>ВОДА</small><b>${(weight * 0.035).toFixed(1)} л</b></div>
        </div>
        <div class="calc-recommend">
          Трек в DEMO: <strong>${track}</strong>.
        </div>
      `;
    }

    [mGender, mAge, mWeight, mHeight, mActivity, mGoal].forEach((el) => {
      el.addEventListener('input', updateMacros);
      el.addEventListener('change', updateMacros);
    });
    const macrosForm = document.getElementById('macrosForm');
    if (macrosForm) macrosForm.addEventListener('submit', (e) => e.preventDefault());
    updateMacros();
  }

  /* ------------------------------------------------------------------------
     Catalog & Shopping Cart
     ------------------------------------------------------------------------ */
  function getMembershipPricing(item) {
    const m = state.durationMonths;
    const discount = m === 12 ? 0.78 : m === 6 ? 0.88 : 1;
    const monthly = Math.round((item.monthlyPrice * discount) / 10) * 10;
    const total = monthly * m;
    return {
      price: total,
      subLabel:
        m === 1
          ? 'за 1 месяц · без автосписания'
          : `${formatRub(monthly)}/мес · итого за ${m} мес`
    };
  }

  function initCatalog() {
    const grid = document.getElementById('catalogGrid');
    const filters = document.getElementById('catalogFilters');
    const billing = document.getElementById('billingToggle');
    const copyPromoBtn = document.getElementById('copyPromoBtn');
    if (!grid || !filters) return;

    function renderCatalog() {
      const items = DATA.catalog.filter(
        (item) => state.catalogCat === 'all' || item.category === state.catalogCat
      );

      if (billing) {
        const showBilling = state.catalogCat === 'all' || state.catalogCat === 'memberships';
        billing.style.opacity = showBilling ? '1' : '0.45';
      }

      grid.innerHTML = items
        .map((item) => {
          const isMem = item.category === 'memberships';
          const pricing = isMem
            ? getMembershipPricing(item)
            : { price: item.price, subLabel: item.unitLabel };

          return `
            <article class="product-card ${item.featured ? 'is-featured' : ''}">
              <div class="product-media">
                <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" loading="lazy" />
              </div>
              <div class="product-top">
                <span class="product-cat">${escapeHtml(item.categoryLabel)}</span>
                <span class="product-badge ${item.badgeSecondary ? 'is-secondary' : ''}">${escapeHtml(item.badge)}</span>
              </div>
              <h3 class="product-title">${escapeHtml(item.title)}</h3>
              <p class="product-desc">${escapeHtml(item.description)}</p>
              <ul class="product-features">
                ${item.features.map((f) => `<li>${escapeHtml(f)}</li>`).join('')}
              </ul>
              <div class="product-footer">
                <div class="price-wrap">
                  <span class="price-main">${formatRub(pricing.price)}</span>
                  <span class="price-sub">${escapeHtml(pricing.subLabel)}</span>
                </div>
                <button type="button" class="btn btn-primary btn-sm" data-add-cart="${escapeHtml(item.id)}">
                  В корзину
                </button>
              </div>
            </article>
          `;
        })
        .join('');
    }

    filters.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-catalog-cat]');
      if (!btn) return;
      state.catalogCat = btn.dataset.catalogCat;
      filters.querySelectorAll('.pill-btn').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
      });
      renderCatalog();
    });

    if (billing) {
      billing.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-duration]');
        if (!btn) return;
        state.durationMonths = Number(btn.dataset.duration) || 1;
        billing.querySelectorAll('.seg-btn').forEach((b) => {
          b.classList.toggle('is-active', b === btn);
        });
        renderCatalog();
      });
    }

    grid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-add-cart]');
      if (!btn) return;
      addToCart(btn.dataset.addCart);
    });

    if (copyPromoBtn) {
      copyPromoBtn.addEventListener('click', () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText('DEMO10').catch(() => {});
        }
        state.promoApplied = true;
        savePromo(true);
        renderCart();
        showToast('Промокод DEMO10 скопирован и применён к корзине (-10%)');
      });
    }

    renderCatalog();
  }

  function addToCart(itemId) {
    const product = DATA.catalog.find((i) => i.id === itemId);
    if (!product) return;

    const isMem = product.category === 'memberships';
    const months = isMem ? state.durationMonths : 0;
    const cartKey = isMem ? `${product.id}-${months}m` : product.id;
    const unitPrice = isMem ? getMembershipPricing(product).price : product.price;
    const variantLabel = isMem
      ? `Срок: ${months} мес.`
      : product.unitLabel;

    const existing = state.cart.find((c) => c.key === cartKey);
    if (existing) {
      existing.qty += 1;
    } else {
      state.cart.push({
        key: cartKey,
        id: product.id,
        title: product.title,
        variant: variantLabel,
        price: unitPrice,
        qty: 1
      });
    }

    saveCart();
    renderCart();
    showToast(`Добавлено в корзину: ${product.title}`);
  }

  function renderCart() {
    const countEl = document.getElementById('cartCount');
    const bodyEl = document.getElementById('cartBody');
    const footEl = document.getElementById('cartFooter');
    if (!countEl || !bodyEl || !footEl) return;

    const totalCount = state.cart.reduce((sum, i) => sum + i.qty, 0);
    countEl.textContent = String(totalCount);

    if (!state.cart.length) {
      bodyEl.innerHTML = `
        <div class="empty-state">
          <p>Корзина пока пуста.</p>
          <p>Выберите абонемент, пакет тренировок или экипировку в разделе «Товары и услуги».</p>
        </div>
      `;
      footEl.innerHTML = `
        <a href="#catalog" class="btn btn-outline btn-block" data-close-cart>
          Перейти в каталог
        </a>
      `;
      return;
    }

    bodyEl.innerHTML = state.cart
      .map(
        (item) => `
          <div class="cart-item">
            <div class="cart-item-top">
              <div>
                <div class="cart-item-title">${escapeHtml(item.title)}</div>
                <div class="cart-item-meta">${escapeHtml(item.variant)}</div>
              </div>
              <button type="button" class="icon-close" data-cart-remove="${escapeHtml(item.key)}" aria-label="Удалить позицию">&times;</button>
            </div>
            <div class="cart-item-bottom">
              <div class="qty-control">
                <button type="button" data-cart-dec="${escapeHtml(item.key)}" aria-label="Уменьшить">−</button>
                <span>${item.qty}</span>
                <button type="button" data-cart-inc="${escapeHtml(item.key)}" aria-label="Увеличить">+</button>
              </div>
              <strong>${formatRub(item.price * item.qty)}</strong>
            </div>
          </div>
        `
      )
      .join('');

    const subtotal = state.cart.reduce((sum, i) => sum + i.price * i.qty, 0);
    const discount = state.promoApplied ? Math.round(subtotal * 0.1) : 0;
    const total = subtotal - discount;

    footEl.innerHTML = `
      <form class="promo-row" id="promoForm">
        <input
          type="text"
          id="promoInput"
          placeholder="Промокод (DEMO10)"
          value="${state.promoApplied ? 'DEMO10' : ''}"
          aria-label="Промокод"
        />
        <button type="submit" class="btn btn-ghost btn-sm">Применить</button>
      </form>
      <div class="cart-summary-row">
        <span>Подытог</span>
        <span>${formatRub(subtotal)}</span>
      </div>
      ${
        state.promoApplied
          ? `<div class="cart-summary-row"><span>Скидка DEMO10 (10%)</span><span class="text-accent">−${formatRub(discount)}</span></div>`
          : ''
      }
      <div class="cart-summary-row total">
        <span>Итого</span>
        <span>${formatRub(total)}</span>
      </div>
      <form id="checkoutForm" class="stacked-form">
        <label class="field">
          <input type="text" id="checkoutPhone" placeholder="Телефон для подтверждения заказа" required />
        </label>
        <button type="submit" class="btn btn-primary btn-block">Оформить заявку</button>
      </form>
    `;
  }

  function initCartDrawer() {
    const drawer = document.getElementById('cartDrawer');
    const trigger = document.getElementById('cartTrigger');
    if (!drawer || !trigger) return;

    function setCartOpen(open) {
      drawer.classList.toggle('is-open', open);
      drawer.setAttribute('aria-hidden', String(!open));
      document.body.style.overflow = open ? 'hidden' : '';
    }

    trigger.addEventListener('click', () => setCartOpen(true));

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) {
        setCartOpen(false);
      }
    });

    drawer.addEventListener('click', (e) => {
      if (e.target.closest('[data-close-cart]')) {
        setCartOpen(false);
        return;
      }

      const inc = e.target.closest('[data-cart-inc]');
      if (inc) {
        const item = state.cart.find((i) => i.key === inc.dataset.cartInc);
        if (item) item.qty += 1;
        saveCart();
        renderCart();
        return;
      }

      const dec = e.target.closest('[data-cart-dec]');
      if (dec) {
        const item = state.cart.find((i) => i.key === dec.dataset.cartDec);
        if (item) {
          item.qty -= 1;
          if (item.qty <= 0) {
            state.cart = state.cart.filter((i) => i.key !== item.key);
          }
        }
        saveCart();
        renderCart();
        return;
      }

      const rem = e.target.closest('[data-cart-remove]');
      if (rem) {
        state.cart = state.cart.filter((i) => i.key !== rem.dataset.cartRemove);
        saveCart();
        renderCart();
      }
    });

    drawer.addEventListener('submit', (e) => {
      if (e.target.id === 'promoForm') {
        e.preventDefault();
        const code = (document.getElementById('promoInput').value || '').trim().toUpperCase();
        if (code === 'DEMO10') {
          state.promoApplied = true;
          savePromo(true);
          renderCart();
          showToast('Промокод DEMO10 активирован: скидка 10%');
        } else if (!code) {
          state.promoApplied = false;
          savePromo(false);
          renderCart();
        } else {
          showToast('Промокод не найден. Попробуйте DEMO10');
        }
      }

      if (e.target.id === 'checkoutForm') {
        e.preventDefault();
        const phone = (document.getElementById('checkoutPhone').value || '').trim();
        if (phone.length < 5) {
          showToast('Укажите контактный телефон для оформления');
          return;
        }
        const orderCode = 'ORD-' + Math.floor(1000 + Math.random() * 9000);
        state.cart = [];
        saveCart();
        renderCart();
        setCartOpen(false);
        showToast(`Заказ ${orderCode} оформлен! Администратор свяжется по номеру ${phone}`);
      }
    });

    renderCart();
  }

  /* ------------------------------------------------------------------------
     Gallery & Lightbox
     ------------------------------------------------------------------------ */
  function initGallery() {
    const grid = document.getElementById('galleryGrid');
    const filters = document.getElementById('galleryFilters');
    const modal = document.getElementById('lightboxModal');
    const imgEl = document.getElementById('lightboxImg');
    const tagEl = document.getElementById('lightboxTag');
    const titleEl = document.getElementById('lightboxTitle');
    const descEl = document.getElementById('lightboxDesc');
    const counterEl = document.getElementById('lightboxCounter');
    const prevBtn = document.getElementById('lightboxPrev');
    const nextBtn = document.getElementById('lightboxNext');
    if (!grid || !filters || !modal) return;

    function renderGallery() {
      state.filteredGallery = DATA.gallery.filter(
        (g) => state.galleryCat === 'all' || g.category === state.galleryCat
      );

      grid.innerHTML = state.filteredGallery
        .map(
          (g, idx) => `
            <figure
              class="gallery-item ${g.wide && state.galleryCat === 'all' ? 'is-wide' : ''}"
              data-gallery-idx="${idx}"
              tabindex="0"
              role="button"
              aria-label="Открыть фото: ${escapeHtml(g.title)}"
            >
              <img src="${escapeHtml(g.image)}" alt="${escapeHtml(g.title)}" loading="lazy" />
              <figcaption class="gallery-caption">
                <div>
                  <span class="mono-tag">${escapeHtml(g.categoryLabel)}</span>
                  <h3>${escapeHtml(g.title)}</h3>
                </div>
                <span class="gallery-zoom-badge" aria-hidden="true">+</span>
              </figcaption>
            </figure>
          `
        )
        .join('');
    }

    function updateLightbox() {
      const list = state.filteredGallery;
      if (!list.length) return;
      const item = list[state.lightboxIndex];
      imgEl.src = item.image;
      imgEl.alt = item.title;
      tagEl.textContent = item.categoryLabel;
      titleEl.textContent = item.title;
      descEl.textContent = item.description;
      counterEl.textContent = `${String(state.lightboxIndex + 1).padStart(2, '0')} / ${String(list.length).padStart(2, '0')}`;
    }

    function openLightbox(idx) {
      state.lightboxIndex = idx;
      updateLightbox();
      modal.classList.add('is-open');
      modal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
    }

    function closeLightbox() {
      modal.classList.remove('is-open');
      modal.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    }

    function stepLightbox(dir) {
      const len = state.filteredGallery.length;
      if (!len) return;
      state.lightboxIndex = (state.lightboxIndex + dir + len) % len;
      updateLightbox();
    }

    filters.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-gallery-cat]');
      if (!btn) return;
      state.galleryCat = btn.dataset.galleryCat;
      filters.querySelectorAll('.pill-btn').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
      });
      renderGallery();
    });

    grid.addEventListener('click', (e) => {
      const item = e.target.closest('[data-gallery-idx]');
      if (!item) return;
      openLightbox(Number(item.dataset.galleryIdx) || 0);
    });

    grid.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const item = e.target.closest('[data-gallery-idx]');
        if (!item) return;
        e.preventDefault();
        openLightbox(Number(item.dataset.galleryIdx) || 0);
      }
    });

    modal.addEventListener('click', (e) => {
      if (e.target.closest('[data-close-lightbox]')) closeLightbox();
    });
    prevBtn.addEventListener('click', () => stepLightbox(-1));
    nextBtn.addEventListener('click', () => stepLightbox(1));

    document.addEventListener('keydown', (e) => {
      if (!modal.classList.contains('is-open')) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') stepLightbox(-1);
      if (e.key === 'ArrowRight') stepLightbox(1);
    });

    renderGallery();
  }

  /* ------------------------------------------------------------------------
     About: Zone Explorer & Trainers
     ------------------------------------------------------------------------ */
  function initAbout() {
    const tabsEl = document.getElementById('zoneTabs');
    const stageEl = document.getElementById('zoneStage');
    const trainersGrid = document.getElementById('trainersGrid');

    if (tabsEl && stageEl) {
      function renderZones() {
        tabsEl.innerHTML = DATA.zones
          .map(
            (z) => `
              <button type="button" class="zone-tab ${z.id === state.activeZoneId ? 'is-active' : ''}" data-zone-id="${z.id}">
                <small>${escapeHtml(z.num)}</small>
                <span>${escapeHtml(z.shortTitle)}</span>
              </button>
            `
          )
          .join('');

        const zone = DATA.zones.find((z) => z.id === state.activeZoneId) || DATA.zones[0];
        stageEl.innerHTML = `
          <div class="zone-stage-media">
            <img src="${escapeHtml(zone.image)}" alt="${escapeHtml(zone.title)}" />
          </div>
          <div class="zone-stage-stats">
            <div class="zone-stat"><small>ПЛОЩАДЬ</small><strong>${escapeHtml(zone.area)}</strong></div>
            <div class="zone-stat"><small>ПОТОЛКИ</small><strong>${escapeHtml(zone.ceiling)}</strong></div>
            <div class="zone-stat"><small>ОБОРУДОВАНИЕ</small><strong>${escapeHtml(zone.brands)}</strong></div>
          </div>
          <p class="zone-stage-desc">${escapeHtml(zone.description)}</p>
        `;
      }

      tabsEl.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-zone-id]');
        if (!btn) return;
        state.activeZoneId = btn.dataset.zoneId;
        renderZones();
      });

      renderZones();
    }

    if (trainersGrid) {
      trainersGrid.innerHTML = DATA.trainers
        .map(
          (tr) => `
            <article class="trainer-card">
              <div class="trainer-photo">
                <img src="${escapeHtml(tr.image)}" alt="${escapeHtml(tr.name)}" loading="lazy" />
                <span class="trainer-exp">${escapeHtml(tr.exp)}</span>
              </div>
              <div class="trainer-body">
                <span class="trainer-role">${escapeHtml(tr.role)}</span>
                <h4 class="trainer-name">${escapeHtml(tr.name)}</h4>
                <p class="trainer-bio">${escapeHtml(tr.bio)}</p>
                <div class="trainer-tags">
                  ${tr.tags.map((t) => `<span class="trainer-tag">${escapeHtml(t)}</span>`).join('')}
                </div>
                <button
                  type="button"
                  class="btn btn-outline btn-sm btn-block"
                  data-trainer-book="${escapeHtml(tr.name)}"
                >
                  Записаться к тренеру
                </button>
              </div>
            </article>
          `
        )
        .join('');

      trainersGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-trainer-book]');
        if (!btn) return;
        const name = btn.dataset.trainerBook;
        openBookingModal({
          title: `Персональная тренировка: ${name}`,
          context: `Индивидуальная сессия с наставником (${name})`
        });
      });
    }
  }

  /* ------------------------------------------------------------------------
     News & Articles + Reader Modal
     ------------------------------------------------------------------------ */
  function initNews() {
    const grid = document.getElementById('newsGrid');
    const filters = document.getElementById('newsFilters');
    if (!grid || !filters) return;

    function renderNews() {
      const items = DATA.news.filter(
        (n) => state.newsCat === 'all' || n.category === state.newsCat
      );

      grid.innerHTML = items
        .map(
          (n) => `
            <article class="news-card">
              <div class="news-media">
                <img src="${escapeHtml(n.image)}" alt="${escapeHtml(n.title)}" loading="lazy" />
              </div>
              <div class="news-body">
                <div class="news-meta">
                  <span class="news-cat">${escapeHtml(n.category)}</span>
                  <span>${escapeHtml(n.date)} · ${escapeHtml(n.readTime)}</span>
                </div>
                <h3 class="news-title">${escapeHtml(n.title)}</h3>
                <p class="news-excerpt">${escapeHtml(n.excerpt)}</p>
                <button type="button" class="news-read-btn" data-read-article="${escapeHtml(n.id)}">
                  Читать полностью →
                </button>
              </div>
            </article>
          `
        )
        .join('');
    }

    filters.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-news-cat]');
      if (!btn) return;
      state.newsCat = btn.dataset.newsCat;
      filters.querySelectorAll('.pill-btn').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
      });
      renderNews();
    });

    grid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-read-article]');
      if (!btn) return;
      const article = DATA.news.find((n) => n.id === btn.dataset.readArticle);
      if (!article) return;

      openAppModal({
        eyebrow: `${article.category} · ${article.date}`,
        title: article.title,
        html: `
          <div class="article-body">
            <img src="${escapeHtml(article.image)}" alt="${escapeHtml(article.title)}" />
            ${article.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}
            ${
              article.bullets && article.bullets.length
                ? `<ul>${article.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
                : ''
            }
            <div style="margin-top: 0.5rem;">
              <button type="button" class="btn btn-primary" data-modal-to-book="${escapeHtml(article.title)}">
                Записаться на визит в DEMO
              </button>
            </div>
          </div>
        `
      });
    });

    renderNews();
  }

  /* ------------------------------------------------------------------------
     FAQ Search & Accordion
     ------------------------------------------------------------------------ */
  function initFaq() {
    const listEl = document.getElementById('faqList');
    const searchEl = document.getElementById('faqSearch');
    const filters = document.getElementById('faqFilters');
    if (!listEl || !searchEl || !filters) return;

    function renderFaq() {
      const q = state.faqQuery.trim().toLowerCase();
      const items = DATA.faq.filter((item) => {
        const catOk = state.faqCat === 'all' || item.category === state.faqCat;
        const textOk =
          !q ||
          item.question.toLowerCase().includes(q) ||
          item.answer.toLowerCase().includes(q);
        return catOk && textOk;
      });

      if (!items.length) {
        listEl.innerHTML =
          '<div class="empty-state">По вашему запросу ничего не найдено. Очистите строку поиска или задайте вопрос в разделе «Контакты».</div>';
        return;
      }

      listEl.innerHTML = items
        .map((item) => {
          const isOpen = state.openFaqId === item.id;
          return `
            <div class="faq-item ${isOpen ? 'is-open' : ''}">
              <button
                type="button"
                class="faq-trigger"
                aria-expanded="${isOpen}"
                data-faq-toggle="${escapeHtml(item.id)}"
              >
                <span>${escapeHtml(item.question)}</span>
                <span class="faq-icon" aria-hidden="true">+</span>
              </button>
              <div class="faq-panel">
                <div class="faq-panel-inner">
                  <p>${escapeHtml(item.answer)}</p>
                </div>
              </div>
            </div>
          `;
        })
        .join('');
    }

    listEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-faq-toggle]');
      if (!btn) return;
      const id = btn.dataset.faqToggle;
      state.openFaqId = state.openFaqId === id ? null : id;
      renderFaq();
    });

    filters.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-faq-cat]');
      if (!btn) return;
      state.faqCat = btn.dataset.faqCat;
      filters.querySelectorAll('.pill-btn').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
      });
      renderFaq();
    });

    searchEl.addEventListener('input', () => {
      state.faqQuery = searchEl.value;
      renderFaq();
    });

    renderFaq();
  }

  /* ------------------------------------------------------------------------
     Contacts Form
     ------------------------------------------------------------------------ */
  function initContactsForm() {
    const form = document.getElementById('contactForm');
    const successBox = document.getElementById('contactSuccess');
    if (!form || !successBox) return;

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = (document.getElementById('contactName').value || '').trim();
      const phone = (document.getElementById('contactPhone').value || '').trim();
      const topic = document.getElementById('contactTopic').value;
      const consent = document.getElementById('contactConsent').checked;

      if (name.length < 2 || phone.length < 5 || !consent) {
        showToast('Заполните имя, контакт и подтвердите согласие');
        return;
      }

      const code = 'DEMO-' + Math.floor(1000 + Math.random() * 9000);
      form.hidden = true;
      successBox.hidden = false;
      successBox.innerHTML = `
        <span class="mono-tag">ЗАЯВКА ПРИНЯТА · ${code}</span>
        <h4 style="margin: 0.45rem 0 0.4rem;">Спасибо, ${escapeHtml(name)}!</h4>
        <p style="margin: 0 0 0.9rem; color: #cbd5e1;">
          Запрос по теме «${escapeHtml(topic)}» зарегистрирован. Администратор свяжется по контакту <strong>${escapeHtml(phone)}</strong> в течение 15 минут.
        </p>
        <button type="button" class="btn btn-outline btn-sm" id="resetContactForm">Отправить ещё одну заявку</button>
      `;

      document.getElementById('resetContactForm').addEventListener('click', () => {
        form.reset();
        successBox.hidden = true;
        form.hidden = false;
      });

      showToast(`Заявка ${code} успешно отправлена`);
    });
  }

  /* ------------------------------------------------------------------------
     Shared App Modal (Bookings, Articles, Legal Docs)
     ------------------------------------------------------------------------ */
  let modalEl;
  let modalEyebrowEl;
  let modalTitleEl;
  let modalBodyEl;

  function openAppModal({ eyebrow, title, html }) {
    if (!modalEl) return;
    modalEyebrowEl.textContent = eyebrow || 'DEMO ATHLETIC CLUB';
    modalTitleEl.textContent = title || '';
    modalBodyEl.innerHTML = html || '';
    modalEl.classList.add('is-open');
    modalEl.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeAppModal() {
    if (!modalEl) return;
    modalEl.classList.remove('is-open');
    modalEl.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function openBookingModal({ title, context, onConfirm }) {
    openAppModal({
      eyebrow: 'БЫСТРАЯ ЗАПИСЬ',
      title: title || 'Запись в DEMO',
      html: `
        <p class="form-desc" style="margin-bottom: 1rem;">
          Формат: <strong>${escapeHtml(context || 'Пробный визит в клуб')}</strong>
        </p>
        <form id="modalBookingForm" class="stacked-form">
          <label class="field">
            <span class="field-label">Имя</span>
            <input type="text" id="modalBookName" placeholder="Как к вам обращаться" required />
          </label>
          <label class="field">
            <span class="field-label">Телефон или Telegram</span>
            <input type="text" id="modalBookPhone" placeholder="+7 (999) 000-00-00" required />
          </label>
          <label class="field">
            <span class="field-label">Удобный день</span>
            <select id="modalBookSlot">
              <option>Сегодня вечером (18:00 — 22:00)</option>
              <option>Завтра утром (07:00 — 12:00)</option>
              <option>Завтра вечером (17:00 — 22:00)</option>
              <option>В выходные</option>
            </select>
          </label>
          <button type="submit" class="btn btn-primary btn-block">Подтвердить запись</button>
        </form>
      `
    });

    const form = document.getElementById('modalBookingForm');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = (document.getElementById('modalBookName').value || '').trim();
        const phone = (document.getElementById('modalBookPhone').value || '').trim();
        if (name.length < 2 || phone.length < 5) {
          showToast('Проверьте имя и номер телефона');
          return;
        }
        if (typeof onConfirm === 'function') onConfirm();
        const passCode = 'PASS-' + Math.floor(1000 + Math.random() * 9000);
        modalBodyEl.innerHTML = `
          <div class="form-success-box">
            <span class="mono-tag">ПРОПУСК ОФОРМЛЕН · ${passCode}</span>
            <h4 style="margin: 0.45rem 0;">Ждём вас в DEMO, ${escapeHtml(name)}!</h4>
            <p style="margin: 0; color: #cbd5e1;">
              На ресепшен назовите код <strong>${passCode}</strong>. Детали визита продублируем на ${escapeHtml(phone)}.
            </p>
          </div>
        `;
        showToast(`Запись подтверждена · код ${passCode}`);
      });
    }
  }

  function initModals() {
    modalEl = document.getElementById('appModal');
    modalEyebrowEl = document.getElementById('modalEyebrow');
    modalTitleEl = document.getElementById('modalTitle');
    modalBodyEl = document.getElementById('modalBody');
    if (!modalEl) return;

    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-close-modal]')) {
        closeAppModal();
        return;
      }

      const bookingBtn = e.target.closest('[data-booking-trigger]');
      if (bookingBtn) {
        openBookingModal({
          title: bookingBtn.dataset.bookingTitle,
          context: bookingBtn.dataset.bookingContext
        });
        return;
      }

      const modalToBook = e.target.closest('[data-modal-to-book]');
      if (modalToBook) {
        openBookingModal({
          title: 'Запись на гостевой визит',
          context: modalToBook.dataset.modalToBook
        });
        return;
      }

      const infoBtn = e.target.closest('[data-info-modal]');
      if (infoBtn) {
        const doc = DATA.legalDocs[infoBtn.dataset.infoModal];
        if (!doc) return;
        openAppModal({
          eyebrow: doc.eyebrow,
          title: doc.title,
          html: `<div class="article-body">${doc.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}</div>`
        });
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modalEl.classList.contains('is-open')) {
        closeAppModal();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Scroll Reveal Observer
     ------------------------------------------------------------------------ */
  function initReveal() {
    const els = Array.from(document.querySelectorAll('.reveal'));
    if (!els.length) return;

    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    document.documentElement.classList.add('js-ready');

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.05, rootMargin: '80px 0px 80px 0px' }
    );

    els.forEach((el) => observer.observe(el));

    // Safety net in case initial viewport items weren't triggered
    setTimeout(() => {
      els.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 1.1) {
          el.classList.add('is-visible');
        }
      });
    }, 300);
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    initNavigation();
    initOccupancy();
    initSchedule();
    initCalculator();
    initCatalog();
    initCartDrawer();
    initGallery();
    initAbout();
    initNews();
    initFaq();
    initContactsForm();
    initModals();
    initReveal();
  });
})();
