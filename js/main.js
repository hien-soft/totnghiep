/**
 * HKD-HIENSOFT - Logic trang công khai
 * - Dựng Header/Footer dùng chung (Footer: Google Maps cột phải, kênh YouTube).
 * - Đọc dữ liệu từ SQLite (AppDB) để render dịch vụ, tin tức, thông tin công ty.
 * - Form liên hệ / báo giá: validate -> lưu bảng contacts -> Toast.
 * - Nếu không tải được sql.js (mất mạng...), hiển thị dữ liệu mẫu tĩnh dự phòng.
 */
(function () {
  'use strict';

  const { escapeHtml: esc, toast } = window.HKD;
  const page = document.body.dataset.page || '';
  const PAGE_SIZE = 6;
  const FALLBACK_THUMB = 'Images/logo.webp';

  const CATEGORIES = [
    { value: '', label: 'Tất cả' },
    { value: 'Hạ tầng', label: 'Kiến thức Hạ tầng' },
    { value: 'Mail Server', label: 'Bảo mật Mail Server' },
    { value: 'Phần mềm', label: 'Xu hướng Phần mềm' },
    { value: 'Outsource', label: 'Kinh nghiệm Outsource' },
    { value: 'Tin doanh nghiệp', label: 'Tin doanh nghiệp' }
  ];

  let dbReady = false;

  /* =========================================================================
   * LỚP TRUY XUẤT DỮ LIỆU (SQLite, dự phòng Seed tĩnh)
   * ========================================================================= */
  const seed = window.AppDB.SEED;
  const norm = window.HKD.removeDiacritics;

  function seedServices() {
    return seed.services.map((s, i) => ({
      id: i + 1, slug: s.slug, name: s.name, icon: s.icon, summary: s.summary,
      content: s.content, features_json: JSON.stringify(s.features), sort_order: s.sort_order, is_active: 1
    }));
  }

  function seedArticles() {
    return seed.articles.map((a, i) => ({ id: i + 1, ...a, is_published: 1 }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  const Data = {
    footerLinks() {
      if (dbReady) {
        return window.AppDB.query('SELECT * FROM footer_links WHERE is_active = 1 ORDER BY sort_order, id');
      }
      return seed.footerLinks.map((l, i) => ({ id: i + 1, ...l, is_active: 1, open_new_tab: 0 }));
    },

    /** Cấu hình Header/Footer: object { key: value }, thiếu khóa nào thì lấy mặc định. */
    settings() {
      const result = { ...seed.settings };
      if (dbReady) {
        window.AppDB.query("SELECT key, value FROM site_settings WHERE key LIKE 'header_%' OR key LIKE 'footer_%'")
          .forEach((row) => { result[row.key] = row.value === null ? '' : String(row.value); });
      }
      return result;
    },

    menu() {
      if (dbReady) {
        return window.AppDB.query('SELECT * FROM menu_items WHERE is_active = 1 ORDER BY sort_order, id');
      }
      return seed.menu.map((m, i) => ({ id: i + 1, ...m, is_active: 1, open_new_tab: 0 }));
    },

    company() {
      if (dbReady) {
        return window.AppDB.get('SELECT * FROM company_info ORDER BY id LIMIT 1') || seed.company;
      }
      return seed.company;
    },

    services() {
      if (dbReady) {
        return window.AppDB.query('SELECT * FROM services WHERE is_active = 1 ORDER BY sort_order, id');
      }
      return seedServices();
    },

    service(slug) {
      if (dbReady) {
        return window.AppDB.get('SELECT * FROM services WHERE slug = ? AND is_active = 1', [slug]);
      }
      return seedServices().find((s) => s.slug === slug) || null;
    },

    /** Danh sách bài viết có lọc danh mục + tìm kiếm không dấu ngay trong SQLite. */
    articles({ category = '', q = '', limit = PAGE_SIZE, offset = 0 } = {}) {
      const keyword = norm(q.trim());
      if (dbReady) {
        const where = ['is_published = 1'];
        const params = [];
        if (category) {
          where.push('vn_norm(category) = vn_norm(?)');
          params.push(category);
        }
        if (keyword) {
          where.push('(vn_norm(title) LIKE ? OR vn_norm(summary) LIKE ? OR vn_norm(content) LIKE ?)');
          const like = `%${keyword}%`;
          params.push(like, like, like);
        }
        const whereSql = where.join(' AND ');
        const total = window.AppDB.get(`SELECT COUNT(*) AS total FROM articles WHERE ${whereSql}`, params).total;
        const rows = window.AppDB.query(
          `SELECT id, slug, title, category, thumbnail, summary, author, views, created_at
           FROM articles WHERE ${whereSql} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
          [...params, limit, offset]
        );
        return { rows, total };
      }
      let list = seedArticles();
      if (category) list = list.filter((a) => norm(a.category) === norm(category));
      if (keyword) list = list.filter((a) => norm(a.title + ' ' + a.summary + ' ' + a.content).includes(keyword));
      return { rows: list.slice(offset, offset + limit), total: list.length };
    },

    article(id) {
      if (dbReady) {
        return window.AppDB.get('SELECT * FROM articles WHERE id = ? AND is_published = 1', [id]);
      }
      return seedArticles().find((a) => a.id === Number(id)) || null;
    },

    related(article, limit = 3) {
      if (dbReady) {
        let rows = window.AppDB.query(
          `SELECT id, title, thumbnail, category, created_at FROM articles
           WHERE is_published = 1 AND id <> ? AND vn_norm(category) = vn_norm(?)
           ORDER BY created_at DESC LIMIT ?`,
          [article.id, article.category, limit]
        );
        if (rows.length < limit) {
          const exclude = [article.id, ...rows.map((r) => r.id)];
          const more = window.AppDB.query(
            `SELECT id, title, thumbnail, category, created_at FROM articles
             WHERE is_published = 1 AND id NOT IN (${exclude.map(() => '?').join(',')})
             ORDER BY created_at DESC LIMIT ?`,
            [...exclude, limit - rows.length]
          );
          rows = rows.concat(more);
        }
        return rows;
      }
      const others = seedArticles().filter((a) => a.id !== article.id);
      const same = others.filter((a) => a.category === article.category);
      return same.concat(others.filter((a) => a.category !== article.category)).slice(0, limit);
    },

    async addContact(data) {
      if (!dbReady) throw new Error('CSDL chưa sẵn sàng. Vui lòng gọi hotline để được hỗ trợ.');
      return window.AppDB.run(
        `INSERT INTO contacts (full_name, phone, email, company_name, service_id, message, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'NEW', ?)`,
        [data.full_name, data.phone, data.email, data.company_name || null,
          data.service_id ? Number(data.service_id) : null, data.message, window.AppDB.now()]
      );
    },

    async increaseViews(id) {
      if (!dbReady) return;
      const key = `hkd_viewed_${id}`;
      try {
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, '1');
      } catch (e) { /* bỏ qua */ }
      await window.AppDB.run('UPDATE articles SET views = views + 1 WHERE id = ?', [id]);
    }
  };

  /* =========================================================================
   * TIỆN ÍCH RENDER
   * ========================================================================= */
  const safeIcon = (icon) => String(icon || 'fa-solid fa-gear').replace(/[^a-z0-9\s-]/gi, '');
  const phoneHref = (phone) => 'tel:' + String(phone || '').replace(/[^\d+]/g, '');
  const zaloHref = (phone) => 'https://zalo.me/' + String(phone || '').replace(/[^\d]/g, '');
  const thumbSrc = (src) => esc(src || FALLBACK_THUMB);
  const categoryLabel = (value) => {
    const found = CATEGORIES.find((c) => c.value && norm(c.value) === norm(value));
    return found ? found.value : value;
  };

  function $(sel, root = document) { return root.querySelector(sel); }
  function $$(sel, root = document) { return [...root.querySelectorAll(sel)]; }

  function serviceCard(s) {
    return `
      <article class="service-card reveal">
        <div class="service-icon"><i class="${safeIcon(s.icon)}" aria-hidden="true"></i></div>
        <h3>${esc(s.name)}</h3>
        <p>${esc(s.summary)}</p>
        <a class="link-arrow" href="service-detail.html?slug=${encodeURIComponent(s.slug)}">Xem chi tiết <i class="fa-solid fa-arrow-right"></i></a>
      </article>`;
  }

  function newsCard(a) {
    const url = `news-detail.html?id=${encodeURIComponent(a.id)}`;
    return `
      <article class="news-card reveal">
        <a class="news-thumb" href="${url}" aria-label="${esc(a.title)}">
          <img src="${thumbSrc(a.thumbnail)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='${FALLBACK_THUMB}'">
          <span class="news-cat">${esc(categoryLabel(a.category))}</span>
        </a>
        <div class="news-body">
          <div class="news-meta">
            <span><i class="fa-regular fa-calendar"></i>${esc(window.HKD.formatDate(a.created_at))}</span>
            <span><i class="fa-regular fa-user"></i>${esc(a.author || 'HKD-HIENSOFT')}</span>
          </div>
          <h3 class="line-clamp-2"><a href="${url}">${esc(a.title)}</a></h3>
          <p class="line-clamp-3">${esc(a.summary)}</p>
          <a class="link-arrow" href="${url}">Đọc tiếp <i class="fa-solid fa-arrow-right"></i></a>
        </div>
      </article>`;
  }

  function mapIframe(company, title) {
    const src = window.HKD.toMapEmbed(company.google_map_embed);
    if (!src) {
      return `<div class="video-placeholder" style="position:static;height:100%;min-height:220px">
        <div><i class="fa-solid fa-map-location-dot"></i><p>${esc(company.address)}</p></div></div>`;
    }
    return `<iframe src="${esc(src)}" title="${esc(title || 'Bản đồ ' + company.company_name)}" loading="lazy"
      referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>`;
  }

  /* =========================================================================
   * HEADER & FOOTER DÙNG CHUNG (đọc cấu hình từ site_settings + menu_items)
   * ========================================================================= */
  const ADMIN_TOKEN_KEY = 'hkd_admin_token';
  const PAGE_ALIASES = { 'news-detail.html': 'news.html' };

  /** Chỉ cho phép URL an toàn (tương đối, http/https, mailto, tel, #). */
  function safeUrl(url, fallback = '#') {
    const value = String(url || '').trim();
    if (!value) return fallback;
    if (/^(javascript|data|vbscript):/i.test(value.replace(/\s/g, ''))) return fallback;
    return value;
  }

  function currentFile() {
    const file = window.location.pathname.split('/').pop() || 'index.html';
    return PAGE_ALIASES[file] || file;
  }

  function isMenuActive(item) {
    if (item.type === 'services') return page === 'service';
    const url = String(item.url || '');
    if (url.includes('#') || /^https?:/i.test(url)) return false;
    const file = url.split('?')[0].split('/').pop() || 'index.html';
    return file === currentFile();
  }

  function isAdminLoggedIn() {
    try { return !!sessionStorage.getItem(ADMIN_TOKEN_KEY); } catch (e) { return false; }
  }

  function brandHtml(settings, company) {
    return `
      <img src="${esc(safeUrl(settings.header_logo, FALLBACK_THUMB))}" alt="Logo ${esc(company.company_name)}" width="44" height="44" onerror="this.onerror=null;this.src='${FALLBACK_THUMB}'">
      <span class="brand-text">
        <span class="brand-name">${esc(settings.header_brand_prefix)}<span>${esc(settings.header_brand_highlight)}</span></span>
        ${settings.header_tagline ? `<span class="brand-tag">${esc(settings.header_tagline)}</span>` : ''}
      </span>`;
  }

  /** Nút CTA: link rỗng -> mở modal báo giá; có link -> chuyển trang. */
  function ctaHtml(settings, extraClass) {
    const icon = `<i class="${safeIcon(settings.header_cta_icon)}" aria-hidden="true"></i>`;
    const text = esc(settings.header_cta_text || 'Nhận Báo Giá');
    const link = String(settings.header_cta_link || '').trim();
    return link
      ? `<a class="btn btn-primary ${extraClass}" href="${esc(safeUrl(link))}">${icon} <span>${text}</span></a>`
      : `<button class="btn btn-primary ${extraClass}" type="button" data-open-quote>${icon} <span>${text}</span></button>`;
  }

  /** Nút Đăng nhập: khi đã đăng nhập trong phiên hiện tại thì đổi thành "Trang quản trị". */
  function loginHtml(settings, extraClass) {
    const logged = isAdminLoggedIn();
    const icon = logged ? 'fa-solid fa-gauge-high' : safeIcon(settings.header_login_icon);
    const text = logged ? 'Trang quản trị' : (settings.header_login_text || 'Đăng nhập');
    const href = esc(safeUrl(settings.header_login_link, 'admin.html'));
    return `<a class="btn btn-outline ${extraClass}" href="${href}" title="${esc(text)}"><i class="${icon}" aria-hidden="true"></i> <span>${esc(text)}</span></a>`;
  }

  function menuItemHtml(item, services) {
    const active = isMenuActive(item) ? ' active' : '';
    const target = item.open_new_tab ? ' target="_blank" rel="noopener"' : '';
    if (item.type === 'services') {
      const links = services.map((s) => `
        <li><a href="service-detail.html?slug=${encodeURIComponent(s.slug)}"><i class="${safeIcon(s.icon)}" aria-hidden="true"></i>${esc(s.name)}</a></li>`).join('');
      return `
        <li class="has-dropdown">
          <a class="nav-link${active}" href="${esc(safeUrl(item.url))}" data-dropdown-toggle aria-haspopup="true">
            ${esc(item.label)} <i class="fa-solid fa-chevron-down"></i>
          </a>
          <ul class="dropdown-menu">${links}</ul>
        </li>`;
    }
    return `<li><a class="nav-link${active}" href="${esc(safeUrl(item.url))}"${target}>${esc(item.label)}</a></li>`;
  }

  /** Chèn markup mới vào vị trí phần tử cũ và gỡ các phần tử cũ (cho phép vẽ lại khi cấu hình đổi). */
  function replaceElements(anchor, html, oldElements) {
    anchor.insertAdjacentHTML('beforebegin', html);
    anchor.remove();
    oldElements.forEach((el) => { if (el && el !== anchor) el.remove(); });
  }

  function renderHeader(company, services, settings, menu) {
    const anchor = $('#site-header');
    if (!anchor) return;
    const oldTopbar = $('.topbar');
    const oldOverlay = $('.nav-overlay');
    const showTopbar = settings.header_show_topbar !== '0';
    const showCta = settings.header_cta_show !== '0';
    const showLogin = settings.header_login_show !== '0';
    const hotline = company.hotline || company.phone;

    const topbar = showTopbar ? `
      <div class="topbar">
        <div class="container">
          <div class="topbar-info">
            <a href="${phoneHref(hotline)}"><i class="fa-solid fa-phone-volume"></i>${esc(hotline)}</a>
            <a href="mailto:${esc(company.email)}" class="hide-sm"><i class="fa-regular fa-envelope"></i>${esc(company.email)}</a>
            <span class="hide-sm"><i class="fa-regular fa-clock"></i>T2 - T7: 8:00 - 17:30 · Kỹ thuật 24/7</span>
          </div>
          <div class="topbar-social">
            <a href="${esc(safeUrl(company.youtube_channel_url))}" target="_blank" rel="noopener" aria-label="YouTube"><i class="fa-brands fa-youtube"></i></a>
            <a href="#" aria-label="Facebook"><i class="fa-brands fa-facebook-f"></i></a>
            <a href="#" aria-label="LinkedIn"><i class="fa-brands fa-linkedin-in"></i></a>
          </div>
        </div>
      </div>` : '';

    const html = `${topbar}
      <header class="site-header${settings.header_sticky === '0' ? ' not-sticky' : ''}" id="site-header">
        <div class="container navbar">
          <a class="brand" href="index.html" aria-label="${esc(company.company_name)} - Trang chủ">${brandHtml(settings, company)}</a>
          <nav aria-label="Menu chính">
            <ul class="nav-menu" id="nav-menu">
              <li><button class="nav-close" type="button" aria-label="Đóng menu"><i class="fa-solid fa-xmark"></i></button></li>
              ${menu.map((item) => menuItemHtml(item, services)).join('')}
              ${showCta ? `<li class="nav-mobile-cta">${ctaHtml(settings, 'btn-block')}</li>` : ''}
              ${showLogin ? `<li class="nav-mobile-cta">${loginHtml(settings, 'btn-block')}</li>` : ''}
            </ul>
          </nav>
          <div class="nav-actions">
            ${showLogin ? loginHtml(settings, 'btn-login') : ''}
            ${showCta ? ctaHtml(settings, 'btn-quote') : ''}
            <button class="nav-toggle" type="button" aria-label="Mở menu" aria-controls="nav-menu" aria-expanded="false"><i class="fa-solid fa-bars"></i></button>
          </div>
        </div>
      </header>
      <div class="nav-overlay"></div>`;

    replaceElements(anchor, html, [oldTopbar, oldOverlay]);
    document.body.style.overflow = '';
    updateScrollState();
  }

  /** Các nút mạng xã hội ở Footer theo cấu hình (YouTube/Zalo rỗng -> lấy từ thông tin công ty). */
  function footerSocials(settings, company) {
    const hotline = company.hotline || company.phone;
    const zaloValue = String(settings.footer_social_zalo_url || '').trim();
    const zaloLink = !zaloValue ? zaloHref(hotline)
      : (/^(https?:)?\/\//i.test(zaloValue) ? safeUrl(zaloValue) : zaloHref(zaloValue));
    const items = [
      { key: 'youtube', cls: 'youtube', label: 'Kênh YouTube', icon: '<i class="fa-brands fa-youtube"></i>', url: settings.footer_social_youtube_url || company.youtube_channel_url },
      { key: 'facebook', cls: '', label: 'Facebook', icon: '<i class="fa-brands fa-facebook-f"></i>', url: settings.footer_social_facebook_url },
      { key: 'linkedin', cls: '', label: 'LinkedIn', icon: '<i class="fa-brands fa-linkedin-in"></i>', url: settings.footer_social_linkedin_url },
      { key: 'zalo', cls: '', label: 'Zalo', icon: '<strong style="font-size:.7rem">Zalo</strong>', url: zaloLink }
    ].filter((s) => settings[`footer_social_${s.key}_show`] !== '0');
    if (!items.length) return '';
    return `<div class="socials">${items.map((s) => {
      const url = safeUrl(s.url);
      const ext = url !== '#' ? ' target="_blank" rel="noopener"' : '';
      return `<a class="social-btn ${s.cls}" href="${esc(url)}"${ext} aria-label="${s.label}">${s.icon}</a>`;
    }).join('')}</div>`;
  }

  function renderFooter(company, services, settings, links) {
    const anchor = $('#site-footer');
    if (!anchor) return;
    const oldFab = $('.floating-actions');
    const hotline = company.hotline || company.phone;
    const about = settings.footer_about || company.about_short;

    // Mỗi cột kèm tỉ lệ độ rộng; cột bị tắt sẽ không chiếm chỗ
    const cols = [{
      fr: '1.3fr',
      html: `
        <div class="footer-col">
          <a class="brand" href="index.html">${brandHtml(settings, company)}</a>
          ${about ? `<p class="footer-about">${esc(about)}</p>` : ''}
          ${footerSocials(settings, company)}
        </div>`
    }];
    if (settings.footer_services_show !== '0') {
      cols.push({
        fr: '1fr',
        html: `
          <div class="footer-col">
            <h4>${esc(settings.footer_services_title)}</h4>
            <ul class="footer-links">
              ${services.map((s) => `<li><a href="service-detail.html?slug=${encodeURIComponent(s.slug)}"><i class="fa-solid fa-chevron-right"></i>${esc(s.name)}</a></li>`).join('')}
            </ul>
          </div>`
      });
    }
    if (settings.footer_links_show !== '0') {
      cols.push({
        fr: '0.9fr',
        html: `
          <div class="footer-col">
            <h4>${esc(settings.footer_links_title)}</h4>
            <ul class="footer-links">
              ${links.map((l) => `<li><a href="${esc(safeUrl(l.url))}"${l.open_new_tab ? ' target="_blank" rel="noopener"' : ''}><i class="fa-solid fa-chevron-right"></i>${esc(l.label)}</a></li>`).join('')}
            </ul>
          </div>`
      });
    }
    if (settings.footer_map_show !== '0') {
      cols.push({
        fr: '1.4fr',
        html: `
          <div class="footer-col footer-map">
            <h4>${esc(settings.footer_map_title)}</h4>
            <div class="map-embed">${mapIframe(company, 'Bản đồ Google Maps văn phòng ' + company.company_name)}</div>
          </div>`
      });
    }

    const bottom = [settings.footer_copyright, settings.footer_bottom_note].filter(Boolean);
    const fab = settings.footer_show_fab !== '0' ? `
      <div class="floating-actions">
        <a class="fab fab-zalo" href="${zaloHref(hotline)}" target="_blank" rel="noopener" aria-label="Chat Zalo">Zalo</a>
        <a class="fab fab-phone" href="${phoneHref(hotline)}" aria-label="Gọi hotline"><i class="fa-solid fa-phone"></i></a>
        <button class="fab fab-top" type="button" aria-label="Lên đầu trang"><i class="fa-solid fa-arrow-up"></i></button>
      </div>` : '';

    const html = `
      <footer class="site-footer" id="site-footer">
        <div class="container footer-grid footer-cols-${cols.length}" style="--footer-cols:${cols.map((c) => c.fr).join(' ')}">
          ${cols.map((c) => c.html).join('')}
        </div>
        ${bottom.length ? `<div class="footer-bottom"><div class="container">${bottom.map((t) => `<span>${esc(t)}</span>`).join('')}</div></div>` : ''}
      </footer>${fab}`;
    replaceElements(anchor, html, [oldFab]);
    updateScrollState();
  }

  /** Điền thông tin công ty vào các phần tử có data-company / data-tel / data-mailto. */
  function bindCompany(company) {
    $$('[data-company]').forEach((el) => {
      const value = company[el.dataset.company];
      if (value) el.textContent = value;
    });
    $$('[data-tel]').forEach((el) => {
      const value = company[el.dataset.tel] || company.phone;
      el.setAttribute('href', phoneHref(value));
    });
    $$('[data-mailto]').forEach((el) => el.setAttribute('href', 'mailto:' + company.email));
    $$('[data-map]').forEach((el) => { el.innerHTML = mapIframe(company); });
    $$('[data-directions]').forEach((el) => el.setAttribute('href', window.HKD.directionsUrl(company.address)));
  }

  /* =========================================================================
   * TƯƠNG TÁC CHUNG (gắn sự kiện ủy quyền 1 lần, header có thể vẽ lại tự do)
   * ========================================================================= */
  function setMenuOpen(open) {
    const menu = $('#nav-menu');
    if (!menu) return;
    menu.classList.toggle('open', open);
    const overlay = $('.nav-overlay');
    if (overlay) overlay.classList.toggle('show', open);
    const toggle = $('.nav-toggle');
    if (toggle) toggle.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  }

  function updateScrollState() {
    const header = $('.site-header');
    if (header) header.classList.toggle('scrolled', window.scrollY > 10);
    const topBtn = $('.fab-top');
    if (topBtn) topBtn.classList.toggle('show', window.scrollY > 500);
  }

  function initNav() {
    const mobile = window.matchMedia('(max-width: 1024px)');
    document.addEventListener('click', (e) => {
      if (e.target.closest('.nav-toggle')) {
        const menu = $('#nav-menu');
        return setMenuOpen(!(menu && menu.classList.contains('open')));
      }
      if (e.target.closest('.nav-overlay') || e.target.closest('.nav-close')) return setMenuOpen(false);
      const ddToggle = e.target.closest('[data-dropdown-toggle]');
      if (ddToggle && mobile.matches) {
        e.preventDefault();
        ddToggle.parentElement.classList.toggle('open');
        return;
      }
      if (e.target.closest('#nav-menu a:not([data-dropdown-toggle])') || e.target.closest('#nav-menu [data-open-quote]')) setMenuOpen(false);
      if (e.target.closest('.fab-top')) window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenuOpen(false); });
    window.addEventListener('scroll', updateScrollState, { passive: true });
  }

  let revealObserver = null;
  function initReveal() {
    const items = $$('.reveal:not(.visible)');
    if (!('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('visible'));
      return;
    }
    if (!revealObserver) {
      revealObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            revealObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    }
    items.forEach((el) => revealObserver.observe(el));
  }

  function initCounters() {
    const counters = $$('[data-count]');
    if (!counters.length) return;
    const animate = (el) => {
      const target = parseFloat(el.dataset.count);
      const decimals = (el.dataset.count.split('.')[1] || '').length;
      const suffix = el.dataset.suffix || '';
      const start = performance.now();
      const duration = 1600;
      const step = (now) => {
        const p = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = (target * eased).toFixed(decimals) + suffix;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    if (!('IntersectionObserver' in window)) { counters.forEach(animate); return; }
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { animate(entry.target); obs.unobserve(entry.target); }
      });
    }, { threshold: 0.5 });
    counters.forEach((el) => obs.observe(el));
  }

  /* =========================================================================
   * FORM LIÊN HỆ / BÁO GIÁ
   * ========================================================================= */
  function fillServiceSelect(select, services) {
    if (!select) return;
    const current = select.value;
    select.innerHTML = '<option value="">-- Chọn dịch vụ quan tâm --</option>' +
      services.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('') +
      '<option value="other">Khác</option>';
    const preset = window.HKD.getParam('service');
    if (current) select.value = current;
    else if (preset) {
      const match = services.find((s) => s.slug === preset);
      if (match) select.value = String(match.id);
    }
  }

  const RULES = {
    full_name: (v) => (v.trim().length >= 2 ? '' : 'Vui lòng nhập họ và tên.'),
    phone: (v) => (window.HKD.isValidPhone(v) ? '' : 'Số điện thoại / Zalo không hợp lệ.'),
    email: (v) => (window.HKD.isValidEmail(v) ? '' : 'Địa chỉ email không hợp lệ.'),
    message: (v) => (v.trim().length >= 10 ? '' : 'Nội dung yêu cầu tối thiểu 10 ký tự.')
  };

  function validateField(input) {
    const rule = RULES[input.name];
    if (!rule) return true;
    const error = rule(input.value || '');
    const group = input.closest('.form-group');
    if (group) {
      group.classList.toggle('invalid', !!error);
      const msg = $('.field-error', group);
      if (msg) msg.textContent = error;
    }
    return !error;
  }

  function bindContactForm(form, { onSuccess } = {}) {
    if (!form || form.dataset.bound) return;
    form.dataset.bound = '1';
    $$('input, textarea', form).forEach((input) => {
      input.addEventListener('blur', () => validateField(input));
      input.addEventListener('input', () => {
        if (input.closest('.form-group.invalid')) validateField(input);
      });
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fields = $$('[name]', form);
      const valid = fields.map(validateField).every(Boolean);
      if (!valid) {
        toast('Vui lòng kiểm tra lại các trường được đánh dấu.', 'error');
        const firstInvalid = $('.form-group.invalid .form-control', form);
        if (firstInvalid) firstInvalid.focus();
        return;
      }
      const data = Object.fromEntries(new FormData(form).entries());
      // Honeypot chống spam bot
      if (data.website) { form.reset(); return; }
      if (data.service_id === 'other') data.service_id = '';

      const btn = $('button[type="submit"]', form);
      const label = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang gửi...';
      try {
        await Data.addContact({
          full_name: data.full_name.trim(),
          phone: data.phone.trim(),
          email: data.email.trim(),
          company_name: (data.company_name || '').trim(),
          service_id: data.service_id,
          message: data.message.trim()
        });
        form.reset();
        toast('Gửi yêu cầu thành công! HKD-HIENSOFT sẽ liên hệ lại trong thời gian sớm nhất.', 'success', 5000);
        if (onSuccess) onSuccess(data);
      } catch (err) {
        console.error(err);
        toast(err.message || 'Không thể gửi yêu cầu. Vui lòng thử lại.', 'error', 5000);
      } finally {
        btn.disabled = false;
        btn.innerHTML = label;
      }
    });
  }

  function contactFieldsHtml(prefix) {
    return `
      <div class="form-grid">
        <div class="form-group">
          <label for="${prefix}-name">Họ và tên <span class="req">*</span></label>
          <input class="form-control" id="${prefix}-name" name="full_name" type="text" autocomplete="name" placeholder="Nguyễn Văn A" required>
          <span class="field-error"></span>
        </div>
        <div class="form-group">
          <label for="${prefix}-phone">Số điện thoại / Zalo <span class="req">*</span></label>
          <input class="form-control" id="${prefix}-phone" name="phone" type="tel" autocomplete="tel" placeholder="0909 123 456" required>
          <span class="field-error"></span>
        </div>
        <div class="form-group">
          <label for="${prefix}-email">Email <span class="req">*</span></label>
          <input class="form-control" id="${prefix}-email" name="email" type="email" autocomplete="email" placeholder="ban@congty.com" required>
          <span class="field-error"></span>
        </div>
        <div class="form-group">
          <label for="${prefix}-company">Tên công ty</label>
          <input class="form-control" id="${prefix}-company" name="company_name" type="text" autocomplete="organization" placeholder="Công ty TNHH ...">
        </div>
        <div class="form-group full">
          <label for="${prefix}-service">Dịch vụ quan tâm</label>
          <select class="form-control" id="${prefix}-service" name="service_id"></select>
        </div>
        <div class="form-group full">
          <label for="${prefix}-message">Nội dung yêu cầu <span class="req">*</span></label>
          <textarea class="form-control" id="${prefix}-message" name="message" placeholder="Mô tả nhu cầu: số lượng người dùng, hệ thống hiện tại, thời gian mong muốn..." required></textarea>
          <span class="field-error"></span>
        </div>
        <input type="text" name="website" tabindex="-1" autocomplete="off" class="sr-only" aria-hidden="true">
      </div>`;
  }

  /** Modal "Nhận Báo Giá" dùng chung trên mọi trang. */
  function initQuoteModal(services) {
    let modal = $('#quote-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.className = 'modal';
      modal.id = 'quote-modal';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-labelledby', 'quote-title');
      modal.innerHTML = `
        <div class="modal-dialog">
          <button class="modal-close" type="button" aria-label="Đóng"><i class="fa-solid fa-xmark"></i></button>
          <span class="eyebrow"><i class="fa-solid fa-bolt"></i> Phản hồi trong 30 phút</span>
          <h2 id="quote-title">Nhận Báo Giá & Tư Vấn Miễn Phí</h2>
          <p class="text-muted">Để lại thông tin, chuyên gia HKD-HIENSOFT sẽ khảo sát và gửi báo giá chi tiết cho bạn.</p>
          <form id="quote-form" novalidate>
            ${contactFieldsHtml('q')}
            <button class="btn btn-primary btn-lg btn-block" type="submit" style="margin-top:1.25rem"><i class="fa-solid fa-paper-plane"></i> Gửi Yêu Cầu</button>
          </form>
        </div>`;
      document.body.appendChild(modal);
    }
    fillServiceSelect($('#q-service'), services);

    let lastFocus = null;
    const open = () => {
      lastFocus = document.activeElement;
      modal.classList.add('show');
      document.body.style.overflow = 'hidden';
      setTimeout(() => $('#q-name').focus(), 50);
    };
    const close = () => {
      modal.classList.remove('show');
      document.body.style.overflow = '';
      if (lastFocus) lastFocus.focus();
    };
    if (!modal.dataset.bound) {
      modal.dataset.bound = '1';
      document.addEventListener('click', (e) => {
        if (e.target.closest('[data-open-quote]')) { e.preventDefault(); open(); }
      });
      $('.modal-close', modal).addEventListener('click', close);
      modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.classList.contains('show')) close(); });
      bindContactForm($('#quote-form'), { onSuccess: close });
    }
  }

  /* =========================================================================
   * RENDER THEO TỪNG TRANG
   * ========================================================================= */
  const pages = {
    home(company) {
      const services = Data.services();
      const grid = $('#services-grid');
      if (grid) grid.innerHTML = services.map(serviceCard).join('') || '<div class="empty-state">Chưa có dịch vụ.</div>';

      const latest = $('#latest-news');
      if (latest) {
        const { rows } = Data.articles({ limit: 3 });
        latest.innerHTML = rows.length ? rows.map(newsCard).join('')
          : '<div class="empty-state"><i class="fa-regular fa-newspaper"></i><p>Chưa có bài viết nào.</p></div>';
      }

      const video = $('#home-video');
      if (video) {
        const embed = window.HKD.toYouTubeEmbed(company.youtube_video_embed);
        video.innerHTML = embed
          ? `<iframe src="${esc(embed)}?rel=0" title="Video giới thiệu ${esc(company.company_name)}" loading="lazy"
               allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
               referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`
          : `<a class="video-placeholder" href="${esc(company.youtube_channel_url || '#')}" target="_blank" rel="noopener">
               <div><i class="fa-brands fa-youtube"></i><p>Xem video trên kênh YouTube</p></div></a>`;
      }
      const ytLink = $('#yt-channel-link');
      if (ytLink) ytLink.href = company.youtube_channel_url || '#';
    },

    about(company) {
      const story = $('#about-story');
      if (story && company.about_story) story.textContent = company.about_story;
    },

    news() {
      const state = {
        category: window.HKD.getParam('category') || '',
        q: window.HKD.getParam('q') || '',
        offset: 0
      };
      const chips = $('#filter-chips');
      const search = $('#news-search');
      const grid = $('#news-grid');
      const info = $('#result-info');
      const more = $('#load-more');

      chips.innerHTML = CATEGORIES.map((c) =>
        `<button type="button" class="chip${norm(c.value) === norm(state.category) ? ' active' : ''}" data-category="${esc(c.value)}">${esc(c.label)}</button>`
      ).join('');
      search.value = state.q;

      const updateUrl = () => {
        const params = new URLSearchParams();
        if (state.category) params.set('category', state.category);
        if (state.q) params.set('q', state.q);
        const qs = params.toString();
        history.replaceState(null, '', qs ? `?${qs}` : window.location.pathname);
      };

      const load = (append = false) => {
        if (!append) state.offset = 0;
        const { rows, total } = Data.articles({ category: state.category, q: state.q, limit: PAGE_SIZE, offset: state.offset });
        const html = rows.map(newsCard).join('');
        if (append) grid.insertAdjacentHTML('beforeend', html);
        else grid.innerHTML = html || `<div class="empty-state"><i class="fa-solid fa-magnifying-glass"></i>
          <p>Không tìm thấy bài viết phù hợp${state.q ? ` với từ khóa "<strong>${esc(state.q)}</strong>"` : ''}.</p></div>`;
        state.offset += rows.length;
        info.textContent = total ? `Hiển thị ${state.offset} / ${total} bài viết` : '';
        more.hidden = state.offset >= total;
        initReveal();
      };

      chips.onclick = (e) => {
        const chip = e.target.closest('.chip');
        if (!chip) return;
        $$('.chip', chips).forEach((c) => c.classList.toggle('active', c === chip));
        state.category = chip.dataset.category;
        updateUrl();
        load();
      };
      let timer;
      search.oninput = () => {
        clearTimeout(timer);
        timer = setTimeout(() => { state.q = search.value.trim(); updateUrl(); load(); }, 200);
      };
      more.onclick = () => load(true);
      load();
    },

    'news-detail'(company, { first }) {
      const id = Number(window.HKD.getParam('id'));
      const wrap = $('#article-wrap');
      const article = id ? Data.article(id) : null;
      if (!article) {
        wrap.innerHTML = `<div class="empty-state"><i class="fa-regular fa-file-lines"></i>
          <h2>Không tìm thấy bài viết</h2><p>Bài viết không tồn tại hoặc đã bị gỡ.</p>
          <a class="btn btn-primary" href="news.html">Quay lại Tin tức</a></div>`;
        return;
      }
      document.title = `${article.title} | HKD-HIENSOFT`;
      const meta = $('meta[name="description"]');
      if (meta) meta.setAttribute('content', article.summary);
      $('#crumb-title').textContent = article.title;

      const shareUrl = encodeURIComponent(window.location.href);
      const shareTitle = encodeURIComponent(article.title);
      wrap.innerHTML = `
        <article class="article-main">
          <div class="article-cover"><img src="${thumbSrc(article.thumbnail)}" alt="${esc(article.title)}" onerror="this.onerror=null;this.src='${FALLBACK_THUMB}'"></div>
          <div class="article-inner">
            <a class="eyebrow" href="news.html?category=${encodeURIComponent(article.category)}"><i class="fa-solid fa-tag"></i> ${esc(categoryLabel(article.category))}</a>
            <h1>${esc(article.title)}</h1>
            <div class="news-meta">
              <span><i class="fa-regular fa-calendar"></i>${esc(window.HKD.formatDate(article.created_at))}</span>
              <span><i class="fa-regular fa-user"></i>${esc(article.author)}</span>
              <span><i class="fa-regular fa-eye"></i>${Number(article.views || 0) + (first ? 1 : 0)} lượt xem</span>
            </div>
            <p class="article-summary">${esc(article.summary)}</p>
            <div class="prose">${window.HKD.sanitizeHtml(article.content)}</div>
            <div class="share-bar">
              <strong>Chia sẻ:</strong>
              <a class="share-btn" href="https://www.facebook.com/sharer/sharer.php?u=${shareUrl}" target="_blank" rel="noopener" aria-label="Chia sẻ Facebook"><i class="fa-brands fa-facebook-f"></i></a>
              <a class="share-btn" href="https://www.linkedin.com/sharing/share-offsite/?url=${shareUrl}" target="_blank" rel="noopener" aria-label="Chia sẻ LinkedIn"><i class="fa-brands fa-linkedin-in"></i></a>
              <a class="share-btn" href="https://twitter.com/intent/tweet?url=${shareUrl}&text=${shareTitle}" target="_blank" rel="noopener" aria-label="Chia sẻ X"><i class="fa-brands fa-x-twitter"></i></a>
              <a class="share-btn" href="https://zalo.me/share?url=${shareUrl}" target="_blank" rel="noopener" aria-label="Chia sẻ Zalo"><strong style="font-size:.62rem">Zalo</strong></a>
              <button class="share-btn" type="button" id="copy-link" aria-label="Sao chép liên kết"><i class="fa-solid fa-link"></i></button>
            </div>
          </div>
        </article>
        <aside>
          <div class="sidebar-card">
            <h3>Bài viết liên quan</h3>
            <ul class="mini-list">
              ${Data.related(article).map((r) => `
                <li class="mini-item">
                  <img src="${thumbSrc(r.thumbnail)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='${FALLBACK_THUMB}'">
                  <div><a class="line-clamp-2" href="news-detail.html?id=${r.id}">${esc(r.title)}</a><small>${esc(window.HKD.formatDate(r.created_at))}</small></div>
                </li>`).join('') || '<li class="text-muted">Chưa có bài viết liên quan.</li>'}
            </ul>
          </div>
          <div class="sidebar-card sidebar-cta">
            <h3>Cần tư vấn giải pháp?</h3>
            <p>Đội ngũ kỹ sư HKD-HIENSOFT sẵn sàng khảo sát miễn phí hệ thống của bạn.</p>
            <button class="btn btn-white btn-block" type="button" data-open-quote><i class="fa-solid fa-headset"></i> Nhận tư vấn ngay</button>
          </div>
        </aside>`;

      $('#copy-link').addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(window.location.href);
          toast('Đã sao chép liên kết bài viết.', 'success');
        } catch (e) {
          toast('Không sao chép được, hãy copy từ thanh địa chỉ.', 'warning');
        }
      });
      if (first) Data.increaseViews(article.id).catch((e) => console.warn(e));
    },

    service() {
      const slug = window.HKD.getParam('slug') || 'ha-tang';
      const services = Data.services();
      const service = Data.service(slug);
      const wrap = $('#service-wrap');
      if (!service) {
        wrap.innerHTML = `<div class="empty-state"><i class="fa-solid fa-circle-question"></i>
          <h2>Không tìm thấy dịch vụ</h2><a class="btn btn-primary" href="index.html#services">Xem tất cả dịch vụ</a></div>`;
        return;
      }
      document.title = `${service.name} | HKD-HIENSOFT`;
      const meta = $('meta[name="description"]');
      if (meta) meta.setAttribute('content', service.summary);
      $('#service-title').textContent = service.name;
      $('#service-summary').textContent = service.summary;
      $('#crumb-title').textContent = service.name;
      const features = window.HKD.parseJsonArray(service.features_json);
      wrap.innerHTML = `
        <article class="article-main">
          <div class="article-inner">
            <div class="service-icon"><i class="${safeIcon(service.icon)}" aria-hidden="true"></i></div>
            <div class="prose">${window.HKD.sanitizeHtml(service.content)}</div>
            ${features.length ? `<h2 style="margin-top:2rem">Điểm nổi bật</h2>
              <ul class="feature-list">${features.map((f) => `<li><i class="fa-solid fa-check"></i><span>${esc(f)}</span></li>`).join('')}</ul>` : ''}
            <div class="hero-actions" style="margin:2rem 0 0">
              <a class="btn btn-primary btn-lg" href="contact.html?service=${encodeURIComponent(service.slug)}"><i class="fa-solid fa-paper-plane"></i> Yêu cầu báo giá</a>
              <a class="btn btn-outline btn-lg" data-tel="hotline" href="#"><i class="fa-solid fa-phone"></i> Gọi hotline</a>
            </div>
          </div>
        </article>
        <aside>
          <div class="sidebar-card">
            <h3>Các dịch vụ khác</h3>
            <ul class="service-nav">
              ${services.map((s) => `<li><a class="${s.slug === service.slug ? 'active' : ''}" href="service-detail.html?slug=${encodeURIComponent(s.slug)}"><i class="${safeIcon(s.icon)}"></i>${esc(s.name)}</a></li>`).join('')}
            </ul>
          </div>
          <div class="sidebar-card sidebar-cta">
            <h3>Khảo sát miễn phí</h3>
            <p>Nhận đánh giá hiện trạng và đề xuất giải pháp tối ưu chi phí trong 24 giờ.</p>
            <button class="btn btn-white btn-block" type="button" data-open-quote><i class="fa-solid fa-file-invoice-dollar"></i> Nhận báo giá</button>
          </div>
        </aside>`;
    },

    contact(company, { services }) {
      fillServiceSelect($('#c-service'), services);
      const form = $('#contact-form');
      const success = $('#form-success');
      bindContactForm(form, {
        onSuccess: (data) => {
          form.hidden = true;
          $('#success-name').textContent = data.full_name;
          success.classList.add('show');
        }
      });
      const again = $('#send-again');
      if (again && !again.dataset.bound) {
        again.dataset.bound = '1';
        again.addEventListener('click', () => {
          success.classList.remove('show');
          form.hidden = false;
        });
      }
    }
  };

  /* =========================================================================
   * KHỞI ĐỘNG
   * ========================================================================= */
  let navBound = false;

  function renderAll(first) {
    const company = Data.company();
    const services = Data.services();
    const settings = Data.settings();
    // Header/Footer được vẽ lại mỗi lần để phản ánh ngay cấu hình mới từ trang quản trị
    renderHeader(company, services, settings, Data.menu());
    renderFooter(company, services, settings, Data.footerLinks());
    if (!navBound) { initNav(); navBound = true; }
    bindCompany(company);
    initQuoteModal(services);
    const handler = pages[page];
    if (handler) handler(company, { first, services });
    bindCompany(company);
    initReveal();
  }

  async function boot() {
    try {
      await window.AppDB.init();
      dbReady = true;
    } catch (err) {
      console.error('[HKD] Không khởi tạo được SQLite, dùng dữ liệu tĩnh dự phòng.', err);
      const banner = $('#db-banner');
      if (banner) {
        banner.textContent = 'Không tải được CSDL SQLite (kiểm tra kết nối Internet). Website đang hiển thị dữ liệu mẫu.';
        banner.classList.add('show');
      }
    }
    renderAll(true);
    initCounters();

    // Cập nhật lại khi trang quản trị (tab khác) thay đổi dữ liệu
    window.AppDB.onChange((source) => {
      if (source === 'remote' || source === 'import' || source === 'reset') renderAll(false);
    });
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
