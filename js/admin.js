/**
 * HKD-HIENSOFT - Trang Quản Trị CSM
 * Đăng nhập SHA-256 + sessionStorage, CRUD Dịch vụ / Tin tức / Liên hệ / Cấu hình công ty,
 * Sao lưu - Khôi phục file SQLite, đổi mật khẩu. Mọi thay đổi tự lưu IndexedDB qua AppDB.run().
 */
(function () {
  'use strict';

  const H = window.HKD;
  const esc = H.escapeHtml;
  const DB = window.AppDB;
  const TOKEN_KEY = 'hkd_admin_token';

  const VIEWS = {
    dashboard: 'Tổng Quan',
    services: 'Quản Lý Dịch Vụ',
    articles: 'Quản Lý Tin Tức',
    contacts: 'Yêu Cầu Liên Hệ',
    header: 'Cấu Hình Header & Menu',
    footer: 'Cấu Hình Footer',
    company: 'Cấu Hình Công Ty, Bản Đồ & YouTube',
    backup: 'Sao Lưu & Phục Hồi CSDL',
    account: 'Tài Khoản Quản Trị'
  };

  const STATUS = {
    NEW: { label: 'Mới', cls: 'badge-new' },
    PROCESSING: { label: 'Đang xử lý', cls: 'badge-processing' },
    CONTACTED: { label: 'Đã liên hệ', cls: 'badge-contacted' },
    COMPLETED: { label: 'Hoàn tất', cls: 'badge-completed' }
  };

  const CATEGORIES = ['Hạ tầng', 'Mail Server', 'Phần mềm', 'Outsource', 'Tin doanh nghiệp'];

  const ICONS = [
    'fa-solid fa-server', 'fa-solid fa-envelope-open-text', 'fa-solid fa-code', 'fa-solid fa-users-gear',
    'fa-solid fa-network-wired', 'fa-solid fa-shield-halved', 'fa-solid fa-cloud', 'fa-solid fa-database',
    'fa-solid fa-mobile-screen', 'fa-solid fa-headset', 'fa-solid fa-laptop-code', 'fa-solid fa-gears'
  ];

  const state = {
    view: 'dashboard',
    user: null,
    filters: {
      services: { q: '' },
      articles: { q: '', category: '', status: '' },
      contacts: { q: '', status: '' }
    }
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const safeIcon = (icon) => String(icon || 'fa-solid fa-gear').replace(/[^a-z0-9\s-]/gi, '');
  const statusBadge = (s) => {
    const st = STATUS[s] || STATUS.NEW;
    return `<span class="badge ${st.cls}">${st.label}</span>`;
  };
  const toDateInput = (v) => (v ? String(v).slice(0, 16).replace(' ', 'T') : '');
  const fromDateInput = (v) => (v ? v.replace('T', ' ') + (v.length === 16 ? ':00' : '') : DB.now());
  const ymd = () => {
    const d = new Date();
    return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  };

  /* =========================================================================
   * TRẠNG THÁI CSDL & GHI DỮ LIỆU
   * ========================================================================= */
  function setDbStatus(mode, text) {
    const el = $('#db-status');
    if (!el) return;
    el.classList.remove('saving', 'error');
    if (mode !== 'ok') el.classList.add(mode);
    $('span', el).textContent = text || (mode === 'saving' ? 'SQLite: Đang lưu...' : mode === 'error' ? 'SQLite: Lỗi' : 'SQLite: Đã kết nối');
  }

  /** Thực thi câu lệnh ghi, cập nhật trạng thái; ném lỗi lên để form xử lý. */
  async function save(sql, params) {
    setDbStatus('saving');
    try {
      const result = await DB.run(sql, params);
      setDbStatus('ok', 'SQLite: Đã lưu');
      setTimeout(() => setDbStatus('ok'), 1500);
      return result;
    } catch (err) {
      setDbStatus('error');
      console.error('[Admin] SQL error', err);
      throw err;
    }
  }

  function friendlyError(err) {
    const msg = String(err && err.message || err);
    if (msg.includes('UNIQUE')) return 'Slug đã tồn tại, vui lòng chọn slug khác.';
    if (msg.includes('NOT NULL')) return 'Thiếu dữ liệu bắt buộc.';
    return msg;
  }

  /* =========================================================================
   * XÁC THỰC
   * ========================================================================= */
  function getSession() {
    try {
      const raw = sessionStorage.getItem(TOKEN_KEY);
      if (!raw) return null;
      const token = JSON.parse(raw);
      const user = DB.get('SELECT id, username, role, last_login FROM admin_auth WHERE username = ?', [token.username]);
      return user || null;
    } catch (e) {
      return null;
    }
  }

  async function login(username, password) {
    const user = DB.get('SELECT * FROM admin_auth WHERE username = ?', [username.trim()]);
    if (!user) return null;
    const hash = await H.sha256(password);
    if (hash !== user.password_hash) return null;
    await save('UPDATE admin_auth SET last_login = ? WHERE id = ?', [DB.now(), user.id]);
    sessionStorage.setItem(TOKEN_KEY, JSON.stringify({ username: user.username, role: user.role, at: Date.now() }));
    return DB.get('SELECT id, username, role, last_login FROM admin_auth WHERE id = ?', [user.id]);
  }

  function logout() {
    sessionStorage.removeItem(TOKEN_KEY);
    state.user = null;
    closeModal();
    $('#admin-app').hidden = true;
    $('#login-screen').hidden = false;
    $('#login-form').reset();
    $('#login-user').focus();
  }

  function showApp(user) {
    state.user = user;
    $('#login-screen').hidden = true;
    $('#admin-app').hidden = false;
    $('#user-name').textContent = user.username;
    $('#user-avatar').textContent = user.username.charAt(0).toUpperCase();
    const fromHash = window.location.hash.replace('#', '');
    navigate(VIEWS[fromHash] ? fromHash : 'dashboard');
  }

  function updateLoginHint() {
    const admin = DB.get("SELECT password_hash FROM admin_auth WHERE username = 'admin'");
    const isDefault = admin && admin.password_hash === DB.SEED.admin.password_hash;
    $('#login-hint').hidden = !isDefault;
  }

  function initLogin() {
    const form = $('#login-form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = $('#login-user').value;
      const password = $('#login-pass').value;
      if (!username || !password) {
        H.toast('Vui lòng nhập tên đăng nhập và mật khẩu.', 'warning');
        return;
      }
      const btn = $('button[type="submit"]', form);
      btn.disabled = true;
      try {
        const user = await login(username, password);
        if (!user) {
          H.toast('Tên đăng nhập hoặc mật khẩu không đúng.', 'error');
          $('#login-pass').select();
          return;
        }
        H.toast(`Đăng nhập thành công. Xin chào ${user.username}!`, 'success');
        showApp(user);
      } catch (err) {
        H.toast('Đăng nhập lỗi: ' + err.message, 'error');
      } finally {
        btn.disabled = false;
      }
    });
    $('.toggle-pass').addEventListener('click', (e) => {
      const input = $('#login-pass');
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      e.currentTarget.innerHTML = `<i class="fa-regular ${show ? 'fa-eye-slash' : 'fa-eye'}"></i>`;
    });
  }

  /* =========================================================================
   * MODAL & XÁC NHẬN
   * ========================================================================= */
  let modalCleanup = null;

  function openModal({ title, body, size = '', onMount }) {
    const modal = $('#modal');
    modal.className = `modal ${size}`;
    $('#modal-title').textContent = title;
    $('#modal-content').innerHTML = body;
    void modal.offsetWidth; // ép reflow để hiệu ứng chuyển động vẫn chạy
    modal.classList.add('show');
    document.body.style.overflow = 'hidden';
    modalCleanup = onMount ? onMount($('#modal-content')) : null;
    const first = $('#modal-content input:not([type=hidden]):not([type=file]), #modal-content textarea, #modal-content select');
    if (first) setTimeout(() => first.focus(), 60);
  }

  function closeModal() {
    const modal = $('#modal');
    if (!modal.classList.contains('show')) return;
    modal.classList.remove('show');
    document.body.style.overflow = '';
    if (typeof modalCleanup === 'function') modalCleanup();
    modalCleanup = null;
    setTimeout(() => { if (!modal.classList.contains('show')) $('#modal-content').innerHTML = ''; }, 250);
    if (state.user && state.pendingRender) {
      state.pendingRender = false;
      renderView();
    }
  }

  const isModalOpen = () => $('#modal').classList.contains('show');

  function confirmDialog({ title = 'Xác nhận', message, okText = 'Xác nhận', danger = true }) {
    return new Promise((resolve) => {
      const modal = $('#confirm-modal');
      $('#confirm-title').textContent = title;
      $('#confirm-message').textContent = message;
      const ok = $('#confirm-ok');
      ok.textContent = okText;
      ok.className = `btn ${danger ? 'btn-danger' : 'btn-primary'}`;
      modal.classList.add('show');
      setTimeout(() => $('#confirm-cancel').focus(), 50);
      const done = (value) => {
        modal.classList.remove('show');
        ok.onclick = null;
        $('#confirm-cancel').onclick = null;
        modal.onclick = null;
        document.removeEventListener('keydown', onKey);
        resolve(value);
      };
      const onKey = (e) => { if (e.key === 'Escape') done(false); };
      ok.onclick = () => done(true);
      $('#confirm-cancel').onclick = () => done(false);
      modal.onclick = (e) => { if (e.target === modal) done(false); };
      document.addEventListener('keydown', onKey);
    });
  }

  /* =========================================================================
   * TRÌNH SOẠN THẢO VĂN BẢN (contenteditable)
   * ========================================================================= */
  function createEditor(host, html, placeholder = 'Nhập nội dung...') {
    host.classList.add('rich-editor');
    host.innerHTML = `
      <div class="re-toolbar">
        <button type="button" data-cmd="bold" title="In đậm"><i class="fa-solid fa-bold"></i></button>
        <button type="button" data-cmd="italic" title="In nghiêng"><i class="fa-solid fa-italic"></i></button>
        <button type="button" data-cmd="underline" title="Gạch chân"><i class="fa-solid fa-underline"></i></button>
        <span class="sep"></span>
        <button type="button" data-block="H2" title="Tiêu đề lớn">H2</button>
        <button type="button" data-block="H3" title="Tiêu đề nhỏ">H3</button>
        <button type="button" data-block="P" title="Đoạn văn"><i class="fa-solid fa-paragraph"></i></button>
        <button type="button" data-block="BLOCKQUOTE" title="Trích dẫn"><i class="fa-solid fa-quote-left"></i></button>
        <span class="sep"></span>
        <button type="button" data-cmd="insertUnorderedList" title="Danh sách"><i class="fa-solid fa-list-ul"></i></button>
        <button type="button" data-cmd="insertOrderedList" title="Danh sách số"><i class="fa-solid fa-list-ol"></i></button>
        <span class="sep"></span>
        <button type="button" data-action="link" title="Chèn liên kết"><i class="fa-solid fa-link"></i></button>
        <button type="button" data-action="image" title="Chèn ảnh từ URL"><i class="fa-regular fa-image"></i></button>
        <button type="button" data-cmd="removeFormat" title="Xóa định dạng"><i class="fa-solid fa-text-slash"></i></button>
        <span class="sep"></span>
        <button type="button" data-action="source" title="Xem mã HTML"><i class="fa-solid fa-code"></i></button>
      </div>
      <div class="re-content" contenteditable="true" data-placeholder="${esc(placeholder)}"></div>
      <textarea class="re-source" spellcheck="false" aria-label="Mã HTML"></textarea>`;
    const content = $('.re-content', host);
    const source = $('.re-source', host);
    content.innerHTML = html || '';

    host.querySelector('.re-toolbar').addEventListener('mousedown', (e) => {
      if (e.target.closest('button')) e.preventDefault(); // giữ vùng chọn
    });
    host.querySelector('.re-toolbar').addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.dataset.action === 'source') {
        const toSource = !host.classList.contains('source');
        if (toSource) source.value = content.innerHTML;
        else content.innerHTML = source.value;
        host.classList.toggle('source', toSource);
        btn.classList.toggle('active', toSource);
        return;
      }
      if (host.classList.contains('source')) return;
      content.focus();
      if (btn.dataset.cmd) document.execCommand(btn.dataset.cmd, false, null);
      if (btn.dataset.block) document.execCommand('formatBlock', false, btn.dataset.block);
      if (btn.dataset.action === 'link') {
        const url = window.prompt('Nhập địa chỉ liên kết (https://...)');
        if (url && /^(https?:|mailto:|tel:|\/|#|[\w-]+\.html)/i.test(url)) document.execCommand('createLink', false, url);
      }
      if (btn.dataset.action === 'image') {
        const url = window.prompt('Nhập URL ảnh (https://... hoặc Images/...)');
        if (url && /^(https?:|Images\/|data:image\/)/i.test(url)) document.execCommand('insertImage', false, url);
      }
    });

    return {
      getHTML() {
        const html = host.classList.contains('source') ? source.value : content.innerHTML;
        return H.sanitizeHtml(html).trim();
      },
      isEmpty() {
        const tmp = document.createElement('div');
        tmp.innerHTML = this.getHTML();
        return !tmp.textContent.trim() && !tmp.querySelector('img');
      }
    };
  }

  /* =========================================================================
   * ĐIỀU HƯỚNG
   * ========================================================================= */
  function navigate(view) {
    state.view = view;
    $$('.side-link').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    $('#view-title').textContent = VIEWS[view];
    document.title = `${VIEWS[view]} | CSM HKD-HIENSOFT`;
    if (window.location.hash !== '#' + view) history.replaceState(null, '', '#' + view);
    closeSidebar();
    renderView();
    window.scrollTo(0, 0);
  }

  function renderView() {
    const renderers = {
      dashboard: renderDashboard,
      services: renderServices,
      articles: renderArticles,
      contacts: renderContacts,
      header: renderHeaderConfig,
      footer: renderFooterConfig,
      company: renderCompany,
      backup: renderBackup,
      account: renderAccount
    };
    $('#view-root').onclick = null;
    try {
      renderers[state.view]();
    } catch (err) {
      console.error(err);
      $('#view-root').innerHTML = `<div class="card"><div class="card-body">Lỗi hiển thị: ${esc(err.message)}</div></div>`;
    }
    refreshBadge();
  }

  function refreshBadge() {
    const n = DB.get("SELECT COUNT(*) AS n FROM contacts WHERE status = 'NEW'").n;
    const el = $('#new-count');
    el.textContent = n;
    el.hidden = !n;
  }

  function openSidebar() { $('#sidebar').classList.add('open'); $('#sidebar-overlay').classList.add('show'); }
  function closeSidebar() { $('#sidebar').classList.remove('open'); $('#sidebar-overlay').classList.remove('show'); }

  /* =========================================================================
   * 1. TỔNG QUAN
   * ========================================================================= */
  function renderDashboard() {
    const svc = DB.get('SELECT COUNT(*) AS total, SUM(is_active) AS active FROM services');
    const art = DB.get('SELECT COUNT(*) AS total, SUM(is_published) AS published, SUM(views) AS views FROM articles');
    const ct = DB.get("SELECT COUNT(*) AS total, SUM(status = 'NEW') AS fresh FROM contacts");
    const size = DB.getSize();
    const recent = DB.query(`SELECT c.*, s.name AS service_name FROM contacts c
      LEFT JOIN services s ON s.id = c.service_id ORDER BY c.created_at DESC, c.id DESC LIMIT 5`);
    const top = DB.query('SELECT id, title, views, category FROM articles ORDER BY views DESC LIMIT 5');
    const byStatus = DB.query('SELECT status, COUNT(*) AS n FROM contacts GROUP BY status');
    const statusMap = Object.fromEntries(byStatus.map((r) => [r.status, r.n]));
    const maxViews = Math.max(1, ...top.map((t) => t.views || 0));

    $('#view-root').innerHTML = `
      <div class="welcome">
        <div>
          <h2>Xin chào, ${esc(state.user.username)} 👋</h2>
          <p>Bạn có <strong>${ct.fresh || 0}</strong> yêu cầu liên hệ mới cần xử lý.</p>
        </div>
        <button class="btn" type="button" data-go="contacts"><i class="fa-solid fa-inbox"></i> Xử lý ngay</button>
      </div>

      <div class="stat-cards">
        <button class="stat-card" data-go="services"><span class="sc-icon sc-orange"><i class="fa-solid fa-layer-group"></i></span>
          <span><span class="sc-value">${svc.total || 0}</span><span class="sc-label">Dịch vụ (${svc.active || 0} đang hiển thị)</span></span></button>
        <button class="stat-card" data-go="articles"><span class="sc-icon sc-gold"><i class="fa-regular fa-newspaper"></i></span>
          <span><span class="sc-value">${art.total || 0}</span><span class="sc-label">Bài viết · ${art.views || 0} lượt xem</span></span></button>
        <button class="stat-card" data-go="contacts"><span class="sc-icon sc-blue"><i class="fa-regular fa-envelope"></i></span>
          <span><span class="sc-value">${ct.fresh || 0}</span><span class="sc-label">Yêu cầu mới / ${ct.total || 0} tổng</span></span></button>
        <button class="stat-card" data-go="backup"><span class="sc-icon sc-green"><i class="fa-solid fa-database"></i></span>
          <span><span class="sc-value">${H.formatBytes(size)}</span><span class="sc-label">Dung lượng CSDL SQLite</span></span></button>
      </div>

      <div class="grid-2" style="grid-template-columns: minmax(0,1.6fr) minmax(0,1fr)">
        <div class="card">
          <div class="card-header"><h2><i class="fa-solid fa-inbox"></i> Yêu cầu liên hệ gần đây</h2>
            <button class="btn btn-outline btn-sm" data-go="contacts">Xem tất cả</button></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Khách hàng</th><th>Dịch vụ</th><th>Thời gian</th><th>Trạng thái</th></tr></thead>
              <tbody>${recent.map((c) => `
                <tr class="clickable" data-contact="${c.id}">
                  <td><div class="cell-title">${esc(c.full_name)}</div><div class="cell-sub">${esc(c.phone)}</div></td>
                  <td>${esc(c.service_name || 'Khác')}</td>
                  <td>${esc(H.formatDateTime(c.created_at))}</td>
                  <td>${statusBadge(c.status)}</td>
                </tr>`).join('') || '<tr><td colspan="4" class="table-empty"><i class="fa-regular fa-envelope-open"></i>Chưa có yêu cầu nào.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
        <div class="stack">
          <div class="card">
            <div class="card-header"><h2><i class="fa-solid fa-chart-simple"></i> Tiến độ xử lý liên hệ</h2></div>
            <div class="card-body bar-list">
              ${Object.entries(STATUS).map(([key, st]) => {
                const n = statusMap[key] || 0;
                const pct = ct.total ? Math.round((n / ct.total) * 100) : 0;
                return `<div class="bar-row"><div class="bar-head"><span class="badge ${st.cls}">${st.label}</span><strong>${n}</strong></div>
                  <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div></div>`;
              }).join('')}
            </div>
          </div>
          <div class="card">
            <div class="card-header"><h2><i class="fa-solid fa-fire"></i> Bài viết xem nhiều</h2></div>
            <div class="card-body bar-list">
              ${top.map((t) => `<div class="bar-row"><div class="bar-head"><span class="cell-clip" style="max-width:75%">${esc(t.title)}</span><strong>${t.views}</strong></div>
                <div class="bar-track"><div class="bar-fill" style="width:${Math.round((t.views / maxViews) * 100)}%"></div></div></div>`).join('') || '<p class="text-muted">Chưa có bài viết.</p>'}
            </div>
          </div>
        </div>
      </div>

      <div class="card" style="margin-top:1.25rem">
        <div class="card-header"><h2><i class="fa-solid fa-bolt"></i> Thao tác nhanh</h2></div>
        <div class="card-body quick-actions" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">
          <button class="btn btn-outline" data-quick="article"><i class="fa-solid fa-pen-to-square"></i> Viết bài mới</button>
          <button class="btn btn-outline" data-quick="service"><i class="fa-solid fa-plus"></i> Thêm dịch vụ</button>
          <button class="btn btn-outline" data-go="company"><i class="fa-solid fa-map-location-dot"></i> Cập nhật bản đồ & YouTube</button>
          <button class="btn btn-outline" data-quick="export"><i class="fa-solid fa-download"></i> Tải bản sao lưu SQLite</button>
        </div>
      </div>`;

    const root = $('#view-root');
    root.onclick = (e) => {
      const go = e.target.closest('[data-go]');
      if (go) return navigate(go.dataset.go);
      const row = e.target.closest('[data-contact]');
      if (row) return openContactDetail(Number(row.dataset.contact));
      const quick = e.target.closest('[data-quick]');
      if (!quick) return;
      if (quick.dataset.quick === 'article') { navigate('articles'); openArticleForm(); }
      if (quick.dataset.quick === 'service') { navigate('services'); openServiceForm(); }
      if (quick.dataset.quick === 'export') exportDatabase();
    };
  }

  /* =========================================================================
   * 2. QUẢN LÝ DỊCH VỤ
   * ========================================================================= */
  function renderServices() {
    const f = state.filters.services;
    $('#view-root').innerHTML = `
      <div class="card">
        <div class="card-header">
          <div class="toolbar" style="flex:1">
            <button class="btn btn-primary" id="add-service"><i class="fa-solid fa-plus"></i> Thêm dịch vụ</button>
            <span class="spacer"></span>
            <label class="search-input"><i class="fa-solid fa-magnifying-glass"></i><span class="sr-only">Tìm dịch vụ</span>
              <input class="form-control" id="svc-search" placeholder="Tìm theo tên, slug..." value="${esc(f.q)}"></label>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Icon</th><th>Tên dịch vụ</th><th>Slug URL</th><th>Tóm tắt</th><th>Thứ tự</th><th>Hiển thị</th><th style="text-align:right">Thao tác</th></tr></thead>
            <tbody id="svc-body"></tbody>
          </table>
        </div>
        <div class="table-footer" id="svc-footer"></div>
      </div>`;

    $('#add-service').onclick = () => openServiceForm();
    let t;
    $('#svc-search').oninput = (e) => {
      clearTimeout(t);
      t = setTimeout(() => { f.q = e.target.value; updateServicesTable(); }, 150);
    };
    $('#svc-body').onclick = async (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const id = Number(btn.closest('tr').dataset.id);
      if (btn.dataset.action === 'edit') openServiceForm(id);
      if (btn.dataset.action === 'delete') deleteService(id);
    };
    $('#svc-body').onchange = async (e) => {
      if (!e.target.matches('[data-toggle]')) return;
      const id = Number(e.target.closest('tr').dataset.id);
      const active = e.target.checked ? 1 : 0;
      try {
        await save('UPDATE services SET is_active = ?, updated_at = ? WHERE id = ?', [active, DB.now(), id]);
        $('.switch-text', e.target.closest('.switch')).textContent = active ? 'Đang hiển thị' : 'Tạm ẩn';
        H.toast(active ? 'Đã bật hiển thị dịch vụ.' : 'Đã ẩn dịch vụ khỏi website.', 'success');
      } catch (err) {
        e.target.checked = !e.target.checked;
        H.toast(friendlyError(err), 'error');
      }
    };
    updateServicesTable();
  }

  function updateServicesTable() {
    const q = H.removeDiacritics(state.filters.services.q.trim());
    const rows = q
      ? DB.query('SELECT * FROM services WHERE vn_norm(name) LIKE ? OR slug LIKE ? ORDER BY sort_order, id', [`%${q}%`, `%${q}%`])
      : DB.query('SELECT * FROM services ORDER BY sort_order, id');
    $('#svc-body').innerHTML = rows.map((s) => `
      <tr data-id="${s.id}">
        <td><span class="svc-icon"><i class="${safeIcon(s.icon)}"></i></span></td>
        <td><div class="cell-title">${esc(s.name)}</div><div class="cell-sub">Cập nhật: ${esc(H.formatDateTime(s.updated_at))}</div></td>
        <td><code>${esc(s.slug)}</code></td>
        <td><div class="cell-clip" title="${esc(s.summary)}">${esc(s.summary)}</div></td>
        <td>${s.sort_order}</td>
        <td><label class="switch"><input type="checkbox" data-toggle ${s.is_active ? 'checked' : ''} aria-label="Bật/tắt hiển thị ${esc(s.name)}"><span class="slider"></span><span class="switch-text">${s.is_active ? 'Đang hiển thị' : 'Tạm ẩn'}</span></label></td>
        <td><div class="actions">
          <a class="icon-btn" href="service-detail.html?slug=${encodeURIComponent(s.slug)}" target="_blank" rel="noopener" title="Xem trên website"><i class="fa-solid fa-eye"></i></a>
          <button class="icon-btn" data-action="edit" title="Sửa"><i class="fa-solid fa-pen"></i></button>
          <button class="icon-btn danger" data-action="delete" title="Xóa"><i class="fa-solid fa-trash"></i></button>
        </div></td>
      </tr>`).join('') || '<tr><td colspan="7" class="table-empty"><i class="fa-solid fa-layer-group"></i>Không có dịch vụ phù hợp.</td></tr>';
    $('#svc-footer').textContent = `Tổng cộng ${rows.length} dịch vụ`;
  }

  function openServiceForm(id) {
    const s = id ? DB.get('SELECT * FROM services WHERE id = ?', [id]) : null;
    const nextOrder = (DB.get('SELECT COALESCE(MAX(sort_order), 0) + 1 AS n FROM services').n);
    const features = s ? H.parseJsonArray(s.features_json).join('\n') : '';
    let editor;
    openModal({
      title: s ? 'Chỉnh sửa dịch vụ' : 'Thêm dịch vụ mới',
      size: 'modal-lg',
      body: `
        <form id="service-form" novalidate>
          <div class="modal-body">
            <div class="form-grid">
              <div class="form-group">
                <label for="sv-name">Tên dịch vụ <span class="req">*</span></label>
                <input class="form-control" id="sv-name" name="name" value="${esc(s ? s.name : '')}" required>
              </div>
              <div class="form-group">
                <label for="sv-slug">Slug URL <span class="req">*</span></label>
                <input class="form-control" id="sv-slug" name="slug" value="${esc(s ? s.slug : '')}" required>
                <span class="form-help">Tự động tạo từ tên dịch vụ. Dùng cho đường dẫn service-detail.html?slug=...</span>
              </div>
              <div class="form-group full">
                <label for="sv-icon">Icon minh họa (class FontAwesome) <span class="req">*</span></label>
                <div class="input-group">
                  <span class="input-preview"><i id="sv-icon-preview" class="${safeIcon(s ? s.icon : ICONS[0])}"></i></span>
                  <input class="form-control" id="sv-icon" name="icon" value="${esc(s ? s.icon : ICONS[0])}" required>
                </div>
                <div class="icon-picker">${ICONS.map((ic) => `<button type="button" data-icon="${ic}" title="${ic}"><i class="${ic}"></i></button>`).join('')}</div>
              </div>
              <div class="form-group full">
                <label for="sv-summary">Giới thiệu tóm tắt <span class="req">*</span></label>
                <textarea class="form-control" id="sv-summary" name="summary" rows="2" required>${esc(s ? s.summary : '')}</textarea>
              </div>
              <div class="form-group full">
                <span class="form-label">Nội dung giải pháp chi tiết <span class="req" style="color:var(--color-danger)">*</span></span>
                <div id="sv-content"></div>
              </div>
              <div class="form-group full">
                <label for="sv-features">Các điểm nổi bật (mỗi dòng một ý)</label>
                <textarea class="form-control" id="sv-features" name="features" rows="5" placeholder="Ví dụ:&#10;Hỗ trợ 24/7&#10;SLA 99.9%">${esc(features)}</textarea>
              </div>
              <div class="form-group">
                <label for="sv-order">Thứ tự sắp xếp</label>
                <input class="form-control" id="sv-order" name="sort_order" type="number" min="0" value="${s ? s.sort_order : nextOrder}">
              </div>
              <div class="form-group">
                <span class="form-label">Trạng thái</span>
                <label class="switch" style="margin-top:.4rem"><input type="checkbox" name="is_active" ${!s || s.is_active ? 'checked' : ''}><span class="slider"></span><span class="switch-text">Hiển thị trên website</span></label>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-outline" type="button" data-close-modal>Hủy</button>
            <button class="btn btn-primary" type="submit"><i class="fa-solid fa-floppy-disk"></i> ${s ? 'Lưu thay đổi' : 'Thêm dịch vụ'}</button>
          </div>
        </form>`,
      onMount(root) {
        editor = createEditor($('#sv-content', root), s ? s.content : '', 'Mô tả chi tiết giải pháp...');
        const name = $('#sv-name', root);
        const slug = $('#sv-slug', root);
        let slugTouched = !!s;
        slug.addEventListener('input', () => { slugTouched = true; });
        name.addEventListener('input', () => { if (!slugTouched) slug.value = H.slugify(name.value); });
        const icon = $('#sv-icon', root);
        const preview = $('#sv-icon-preview', root);
        const syncIcon = () => {
          preview.className = safeIcon(icon.value);
          $$('.icon-picker button', root).forEach((b) => b.classList.toggle('active', b.dataset.icon === icon.value.trim()));
        };
        icon.addEventListener('input', syncIcon);
        $('.icon-picker', root).addEventListener('click', (e) => {
          const b = e.target.closest('[data-icon]');
          if (!b) return;
          icon.value = b.dataset.icon;
          syncIcon();
        });
        syncIcon();

        $('#service-form', root).addEventListener('submit', async (e) => {
          e.preventDefault();
          const form = e.target;
          const data = {
            name: form.name.value.trim(),
            slug: H.slugify(form.slug.value),
            icon: safeIcon(form.icon.value.trim()),
            summary: form.summary.value.trim(),
            content: editor.getHTML(),
            features: form.features.value.split('\n').map((x) => x.trim()).filter(Boolean),
            sort_order: parseInt(form.sort_order.value, 10) || 0,
            is_active: form.is_active.checked ? 1 : 0
          };
          const errors = [];
          $$('.is-invalid', form).forEach((el) => el.classList.remove('is-invalid'));
          if (!data.name) { errors.push('Tên dịch vụ'); form.name.classList.add('is-invalid'); }
          if (!data.slug) { errors.push('Slug'); form.slug.classList.add('is-invalid'); }
          if (!data.icon) { errors.push('Icon'); form.icon.classList.add('is-invalid'); }
          if (!data.summary) { errors.push('Tóm tắt'); form.summary.classList.add('is-invalid'); }
          if (editor.isEmpty()) errors.push('Nội dung chi tiết');
          if (errors.length) return H.toast('Vui lòng nhập: ' + errors.join(', '), 'error');
          const dup = DB.get('SELECT id FROM services WHERE slug = ? AND id <> ?', [data.slug, id || 0]);
          if (dup) { form.slug.classList.add('is-invalid'); return H.toast('Slug đã tồn tại, vui lòng chọn slug khác.', 'error'); }

          try {
            if (s) {
              await save(`UPDATE services SET slug=?, name=?, icon=?, summary=?, content=?, features_json=?, sort_order=?, is_active=?, updated_at=? WHERE id=?`,
                [data.slug, data.name, data.icon, data.summary, data.content, JSON.stringify(data.features), data.sort_order, data.is_active, DB.now(), id]);
              H.toast('Đã cập nhật dịch vụ.', 'success');
            } else {
              const now = DB.now();
              await save(`INSERT INTO services (slug, name, icon, summary, content, features_json, sort_order, is_active, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)`,
                [data.slug, data.name, data.icon, data.summary, data.content, JSON.stringify(data.features), data.sort_order, data.is_active, now, now]);
              H.toast('Đã thêm dịch vụ mới.', 'success');
            }
            closeModal();
            renderView();
          } catch (err) {
            H.toast(friendlyError(err), 'error');
          }
        });
      }
    });
  }

  async function deleteService(id) {
    const s = DB.get('SELECT name FROM services WHERE id = ?', [id]);
    if (!s) return;
    const ok = await confirmDialog({
      title: 'Xóa dịch vụ?',
      message: `Bạn có chắc chắn muốn xóa dịch vụ "${s.name}" không? Thao tác này không thể hoàn tác.`,
      okText: 'Xóa dịch vụ'
    });
    if (!ok) return;
    try {
      await save('DELETE FROM services WHERE id = ?', [id]);
      H.toast('Đã xóa dịch vụ.', 'success');
      renderView();
    } catch (err) {
      H.toast(friendlyError(err), 'error');
    }
  }

  /* =========================================================================
   * 3. QUẢN LÝ TIN TỨC
   * ========================================================================= */
  function renderArticles() {
    const f = state.filters.articles;
    $('#view-root').innerHTML = `
      <div class="card">
        <div class="card-header">
          <div class="toolbar" style="flex:1">
            <button class="btn btn-primary" id="add-article"><i class="fa-solid fa-plus"></i> Thêm bài viết</button>
            <span class="spacer"></span>
            <label class="search-input"><i class="fa-solid fa-magnifying-glass"></i><span class="sr-only">Tìm bài viết</span>
              <input class="form-control" id="art-search" placeholder="Tìm theo tiêu đề, nội dung..." value="${esc(f.q)}"></label>
            <select class="form-control" id="art-cat" style="width:auto" aria-label="Lọc danh mục">
              <option value="">Tất cả danh mục</option>
              ${CATEGORIES.map((c) => `<option ${f.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
            </select>
            <select class="form-control" id="art-status" style="width:auto" aria-label="Lọc trạng thái">
              <option value="">Mọi trạng thái</option>
              <option value="1" ${f.status === '1' ? 'selected' : ''}>Xuất bản</option>
              <option value="0" ${f.status === '0' ? 'selected' : ''}>Nháp</option>
            </select>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Ảnh</th><th>Tiêu đề bài viết</th><th>Danh mục</th><th>Lượt xem</th><th>Ngày đăng</th><th>Trạng thái</th><th style="text-align:right">Thao tác</th></tr></thead>
            <tbody id="art-body"></tbody>
          </table>
        </div>
        <div class="table-footer" id="art-footer"></div>
      </div>`;

    $('#add-article').onclick = () => openArticleForm();
    let t;
    $('#art-search').oninput = (e) => {
      clearTimeout(t);
      t = setTimeout(() => { f.q = e.target.value; updateArticlesTable(); }, 150);
    };
    $('#art-cat').onchange = (e) => { f.category = e.target.value; updateArticlesTable(); };
    $('#art-status').onchange = (e) => { f.status = e.target.value; updateArticlesTable(); };
    $('#art-body').onclick = (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const id = Number(btn.closest('tr').dataset.id);
      if (btn.dataset.action === 'edit') openArticleForm(id);
      if (btn.dataset.action === 'delete') deleteArticle(id);
    };
    updateArticlesTable();
  }

  function updateArticlesTable() {
    const f = state.filters.articles;
    const where = ['1=1'];
    const params = [];
    const q = H.removeDiacritics(f.q.trim());
    if (q) {
      where.push('(vn_norm(title) LIKE ? OR vn_norm(summary) LIKE ? OR vn_norm(content) LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (f.category) { where.push('vn_norm(category) = vn_norm(?)'); params.push(f.category); }
    if (f.status !== '') { where.push('is_published = ?'); params.push(Number(f.status)); }
    const rows = DB.query(`SELECT id, title, slug, category, thumbnail, views, is_published, created_at, author
      FROM articles WHERE ${where.join(' AND ')} ORDER BY created_at DESC, id DESC`, params);
    $('#art-body').innerHTML = rows.map((a) => `
      <tr data-id="${a.id}">
        <td><img class="thumb" src="${esc(a.thumbnail || 'Images/logo.webp')}" alt="" onerror="this.onerror=null;this.src='Images/logo.webp'"></td>
        <td><div class="cell-title">${esc(a.title)}</div><div class="cell-sub">${esc(a.author)}</div></td>
        <td><span class="badge badge-cat">${esc(a.category)}</span></td>
        <td>${a.views || 0}</td>
        <td>${esc(H.formatDate(a.created_at))}</td>
        <td>${a.is_published ? '<span class="badge badge-published">Xuất bản</span>' : '<span class="badge badge-draft">Nháp</span>'}</td>
        <td><div class="actions">
          ${a.is_published ? `<a class="icon-btn" href="news-detail.html?id=${a.id}" target="_blank" rel="noopener" title="Xem trên website"><i class="fa-solid fa-eye"></i></a>` : ''}
          <button class="icon-btn" data-action="edit" title="Sửa"><i class="fa-solid fa-pen"></i></button>
          <button class="icon-btn danger" data-action="delete" title="Xóa"><i class="fa-solid fa-trash"></i></button>
        </div></td>
      </tr>`).join('') || '<tr><td colspan="7" class="table-empty"><i class="fa-regular fa-newspaper"></i>Không có bài viết phù hợp.</td></tr>';
    $('#art-footer').textContent = `Hiển thị ${rows.length} bài viết`;
  }

  /** Đọc file ảnh -> Data URL (Base64), thu nhỏ ảnh lớn để CSDL gọn nhẹ. */
  function readImageAsDataUrl(file, maxWidth = 1200, mime = 'image/jpeg') {
    return new Promise((resolve, reject) => {
      if (!file.type.startsWith('image/')) return reject(new Error('File không phải hình ảnh'));
      if (file.size > 8 * 1024 * 1024) return reject(new Error('Ảnh quá lớn (tối đa 8MB)'));
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error);
      reader.onload = () => {
        if (file.type === 'image/svg+xml' || file.type === 'image/gif') return resolve(reader.result);
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxWidth / img.width);
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL(mime, 0.82));
        };
        img.onerror = () => reject(new Error('Không đọc được ảnh'));
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function openArticleForm(id) {
    const a = id ? DB.get('SELECT * FROM articles WHERE id = ?', [id]) : null;
    let editor;
    let thumbnail = a ? a.thumbnail : 'Images/news/doanh-nghiep.svg';
    openModal({
      title: a ? 'Chỉnh sửa bài viết' : 'Thêm bài viết mới',
      size: 'modal-lg',
      body: `
        <form id="article-form" novalidate>
          <div class="modal-body">
            <div class="form-grid">
              <div class="form-group full">
                <label for="ar-title">Tiêu đề bài viết <span class="req">*</span></label>
                <input class="form-control" id="ar-title" name="title" value="${esc(a ? a.title : '')}" required>
              </div>
              <div class="form-group">
                <label for="ar-slug">Slug URL <span class="req">*</span></label>
                <input class="form-control" id="ar-slug" name="slug" value="${esc(a ? a.slug : '')}" required>
              </div>
              <div class="form-group">
                <label for="ar-cat">Danh mục <span class="req">*</span></label>
                <select class="form-control" id="ar-cat" name="category">
                  ${CATEGORIES.map((c) => `<option ${a && H.removeDiacritics(a.category) === H.removeDiacritics(c) ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group full">
                <span class="form-label">Ảnh đại diện</span>
                <div class="thumb-field">
                  <img class="thumb-preview" id="ar-thumb-preview" src="${esc(thumbnail)}" alt="Xem trước ảnh đại diện" onerror="this.src='Images/logo.webp'">
                  <div class="thumb-inputs">
                    <input class="form-control" id="ar-thumb-url" placeholder="URL ảnh (https://... hoặc Images/...)" value="${esc(thumbnail && !thumbnail.startsWith('data:') ? thumbnail : '')}">
                    <div class="toolbar">
                      <label class="btn btn-outline btn-sm"><i class="fa-solid fa-upload"></i> Tải ảnh lên (Base64)
                        <input type="file" id="ar-thumb-file" accept="image/*" hidden></label>
                      <select class="form-control" id="ar-thumb-preset" style="width:auto" aria-label="Ảnh có sẵn">
                        <option value="">Ảnh có sẵn...</option>
                        <option value="Images/news/ha-tang.svg">Hạ tầng</option>
                        <option value="Images/news/mail-server.svg">Mail Server</option>
                        <option value="Images/news/phan-mem.svg">Phần mềm</option>
                        <option value="Images/news/outsource.svg">Outsource</option>
                        <option value="Images/news/doanh-nghiep.svg">Tin doanh nghiệp</option>
                      </select>
                    </div>
                    <span class="form-help" id="ar-thumb-info">${thumbnail && thumbnail.startsWith('data:') ? 'Đang dùng ảnh tải lên (Base64).' : 'Ảnh tải lên được tự động thu nhỏ và lưu dạng Base64 trong SQLite.'}</span>
                  </div>
                </div>
              </div>
              <div class="form-group full">
                <label for="ar-summary">Tóm tắt (Meta description) <span class="req">*</span></label>
                <textarea class="form-control" id="ar-summary" name="summary" rows="2" maxlength="300" required>${esc(a ? a.summary : '')}</textarea>
              </div>
              <div class="form-group full">
                <span class="form-label">Nội dung chi tiết <span style="color:var(--color-danger)">*</span></span>
                <div id="ar-content"></div>
              </div>
              <div class="form-group">
                <label for="ar-author">Tác giả</label>
                <input class="form-control" id="ar-author" name="author" value="${esc(a ? a.author : 'HKD-HIENSOFT Tech Team')}">
              </div>
              <div class="form-group">
                <label for="ar-date">Ngày đăng</label>
                <input class="form-control" id="ar-date" name="created_at" type="datetime-local" value="${esc(toDateInput(a ? a.created_at : DB.now()))}">
              </div>
              <div class="form-group">
                <label for="ar-status">Tình trạng</label>
                <select class="form-control" id="ar-status" name="is_published">
                  <option value="1" ${!a || a.is_published ? 'selected' : ''}>Xuất bản ngay</option>
                  <option value="0" ${a && !a.is_published ? 'selected' : ''}>Lưu nháp</option>
                </select>
              </div>
              ${a ? `<div class="form-group"><span class="form-label">Lượt xem</span><p style="margin:.55rem 0 0">${a.views || 0} lượt</p></div>` : ''}
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-outline" type="button" data-close-modal>Hủy</button>
            <button class="btn btn-primary" type="submit"><i class="fa-solid fa-floppy-disk"></i> ${a ? 'Lưu thay đổi' : 'Đăng bài viết'}</button>
          </div>
        </form>`,
      onMount(root) {
        editor = createEditor($('#ar-content', root), a ? a.content : '', 'Soạn nội dung bài viết...');
        const title = $('#ar-title', root);
        const slug = $('#ar-slug', root);
        let slugTouched = !!a;
        slug.addEventListener('input', () => { slugTouched = true; });
        title.addEventListener('input', () => { if (!slugTouched) slug.value = H.slugify(title.value); });

        const preview = $('#ar-thumb-preview', root);
        const urlInput = $('#ar-thumb-url', root);
        const info = $('#ar-thumb-info', root);
        const setThumb = (src, note) => {
          thumbnail = src;
          preview.src = src || 'Images/logo.webp';
          if (note) info.textContent = note;
        };
        urlInput.addEventListener('input', () => setThumb(urlInput.value.trim(), 'Đang dùng ảnh từ URL.'));
        $('#ar-thumb-preset', root).addEventListener('change', (e) => {
          if (!e.target.value) return;
          urlInput.value = e.target.value;
          setThumb(e.target.value, 'Đang dùng ảnh có sẵn.');
        });
        $('#ar-thumb-file', root).addEventListener('change', async (e) => {
          const file = e.target.files[0];
          if (!file) return;
          try {
            const dataUrl = await readImageAsDataUrl(file);
            urlInput.value = '';
            setThumb(dataUrl, `Đã tải lên "${file.name}" (${H.formatBytes(Math.round(dataUrl.length * 0.75))}, Base64).`);
          } catch (err) {
            H.toast(err.message, 'error');
          }
          e.target.value = '';
        });

        $('#article-form', root).addEventListener('submit', async (e) => {
          e.preventDefault();
          const form = e.target;
          const data = {
            title: form.title.value.trim(),
            slug: H.slugify(form.slug.value),
            category: form.category.value,
            thumbnail: (thumbnail || '').trim() || 'Images/logo.webp',
            summary: form.summary.value.trim(),
            content: editor.getHTML(),
            author: form.author.value.trim() || 'HKD-HIENSOFT Tech Team',
            created_at: fromDateInput(form.created_at.value),
            is_published: Number(form.is_published.value)
          };
          $$('.is-invalid', form).forEach((el) => el.classList.remove('is-invalid'));
          const errors = [];
          if (!data.title) { errors.push('Tiêu đề'); form.title.classList.add('is-invalid'); }
          if (!data.slug) { errors.push('Slug'); form.slug.classList.add('is-invalid'); }
          if (!data.summary) { errors.push('Tóm tắt'); form.summary.classList.add('is-invalid'); }
          if (editor.isEmpty()) errors.push('Nội dung');
          if (/^javascript:/i.test(data.thumbnail)) { errors.push('Ảnh đại diện hợp lệ'); }
          if (errors.length) return H.toast('Vui lòng nhập: ' + errors.join(', '), 'error');
          const dup = DB.get('SELECT id FROM articles WHERE slug = ? AND id <> ?', [data.slug, id || 0]);
          if (dup) { form.slug.classList.add('is-invalid'); return H.toast('Slug đã tồn tại, vui lòng chọn slug khác.', 'error'); }

          try {
            if (a) {
              await save(`UPDATE articles SET title=?, slug=?, category=?, thumbnail=?, summary=?, content=?, author=?, created_at=?, is_published=?, updated_at=? WHERE id=?`,
                [data.title, data.slug, data.category, data.thumbnail, data.summary, data.content, data.author, data.created_at, data.is_published, DB.now(), id]);
              H.toast('Đã cập nhật bài viết.', 'success');
            } else {
              await save(`INSERT INTO articles (title, slug, category, thumbnail, summary, content, author, created_at, is_published, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)`,
                [data.title, data.slug, data.category, data.thumbnail, data.summary, data.content, data.author, data.created_at, data.is_published, DB.now()]);
              H.toast(data.is_published ? 'Đã đăng bài viết mới.' : 'Đã lưu nháp bài viết.', 'success');
            }
            closeModal();
            renderView();
          } catch (err) {
            H.toast(friendlyError(err), 'error');
          }
        });
      }
    });
  }

  async function deleteArticle(id) {
    const a = DB.get('SELECT title FROM articles WHERE id = ?', [id]);
    if (!a) return;
    const ok = await confirmDialog({
      title: 'Xóa bài viết?',
      message: `Bài viết "${a.title}" sẽ bị xóa vĩnh viễn khỏi CSDL SQLite.`,
      okText: 'Xóa bài viết'
    });
    if (!ok) return;
    try {
      await save('DELETE FROM articles WHERE id = ?', [id]);
      H.toast('Đã xóa bài viết.', 'success');
      renderView();
    } catch (err) {
      H.toast(friendlyError(err), 'error');
    }
  }

  /* =========================================================================
   * 4. YÊU CẦU LIÊN HỆ
   * ========================================================================= */
  function contactsQuery() {
    const f = state.filters.contacts;
    const where = ['1=1'];
    const params = [];
    const q = H.removeDiacritics(f.q.trim());
    if (q) {
      where.push('(vn_norm(c.full_name) LIKE ? OR c.phone LIKE ? OR vn_norm(c.email) LIKE ? OR vn_norm(c.company_name) LIKE ? OR vn_norm(c.message) LIKE ?)');
      params.push(`%${q}%`, `%${f.q.trim()}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (f.status) { where.push('c.status = ?'); params.push(f.status); }
    return DB.query(`SELECT c.*, s.name AS service_name FROM contacts c
      LEFT JOIN services s ON s.id = c.service_id
      WHERE ${where.join(' AND ')} ORDER BY c.created_at DESC, c.id DESC`, params);
  }

  function renderContacts() {
    const f = state.filters.contacts;
    $('#view-root').innerHTML = `
      <div class="card">
        <div class="card-header">
          <div class="toolbar" style="flex:1">
            <label class="search-input"><i class="fa-solid fa-magnifying-glass"></i><span class="sr-only">Tìm liên hệ</span>
              <input class="form-control" id="ct-search" placeholder="Tìm tên, SĐT, email, công ty..." value="${esc(f.q)}"></label>
            <select class="form-control" id="ct-status" style="width:auto" aria-label="Lọc trạng thái">
              <option value="">Mọi trạng thái</option>
              ${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${f.status === k ? 'selected' : ''}>${v.label}</option>`).join('')}
            </select>
            <span class="spacer"></span>
            <button class="btn btn-success" id="ct-export"><i class="fa-solid fa-file-excel"></i> Xuất Excel/CSV</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Thời gian gửi</th><th>Khách hàng</th><th>SĐT / Zalo</th><th>Email</th><th>Công ty</th><th>Dịch vụ</th><th>Trạng thái</th><th style="text-align:right">Thao tác</th></tr></thead>
            <tbody id="ct-body"></tbody>
          </table>
        </div>
        <div class="table-footer" id="ct-footer"></div>
      </div>`;

    let t;
    $('#ct-search').oninput = (e) => {
      clearTimeout(t);
      t = setTimeout(() => { f.q = e.target.value; updateContactsTable(); }, 150);
    };
    $('#ct-status').onchange = (e) => { f.status = e.target.value; updateContactsTable(); };
    $('#ct-export').onclick = exportContactsCsv;
    $('#ct-body').onclick = (e) => {
      const tr = e.target.closest('tr[data-id]');
      if (!tr) return;
      if (e.target.closest('a')) return;
      const id = Number(tr.dataset.id);
      if (e.target.closest('[data-action="delete"]')) return deleteContact(id);
      openContactDetail(id);
    };
    updateContactsTable();
  }

  function updateContactsTable() {
    const rows = contactsQuery();
    $('#ct-body').innerHTML = rows.map((c) => `
      <tr class="clickable" data-id="${c.id}">
        <td>${esc(H.formatDateTime(c.created_at))}</td>
        <td><div class="cell-title">${esc(c.full_name)}</div>${c.notes ? '<div class="cell-sub"><i class="fa-regular fa-note-sticky"></i> Có ghi chú</div>' : ''}</td>
        <td><a href="tel:${esc(String(c.phone).replace(/[^\d+]/g, ''))}">${esc(c.phone)}</a></td>
        <td><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></td>
        <td>${esc(c.company_name || '—')}</td>
        <td>${esc(c.service_name || 'Khác')}</td>
        <td>${statusBadge(c.status)}</td>
        <td><div class="actions">
          <button class="icon-btn" data-action="view" title="Xem chi tiết"><i class="fa-solid fa-eye"></i></button>
          <button class="icon-btn danger" data-action="delete" title="Xóa"><i class="fa-solid fa-trash"></i></button>
        </div></td>
      </tr>`).join('') || '<tr><td colspan="8" class="table-empty"><i class="fa-regular fa-envelope-open"></i>Chưa có yêu cầu liên hệ phù hợp.</td></tr>';
    $('#ct-footer').textContent = `Tổng cộng ${rows.length} yêu cầu`;
  }

  function openContactDetail(id) {
    const c = DB.get(`SELECT c.*, s.name AS service_name FROM contacts c LEFT JOIN services s ON s.id = c.service_id WHERE c.id = ?`, [id]);
    if (!c) return H.toast('Không tìm thấy yêu cầu.', 'error');
    const tel = String(c.phone).replace(/[^\d+]/g, '');
    openModal({
      title: `Yêu cầu #${c.id} - ${c.full_name}`,
      body: `
        <form id="contact-detail-form">
          <div class="modal-body">
            <dl class="detail-list">
              <dt>Thời gian gửi</dt><dd>${esc(H.formatDateTime(c.created_at))}</dd>
              <dt>Họ và tên</dt><dd>${esc(c.full_name)}</dd>
              <dt>Số điện thoại / Zalo</dt><dd><a href="tel:${esc(tel)}">${esc(c.phone)}</a> · <a href="https://zalo.me/${esc(tel.replace('+', ''))}" target="_blank" rel="noopener">Zalo</a></dd>
              <dt>Email</dt><dd><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></dd>
              <dt>Công ty</dt><dd>${esc(c.company_name || '—')}</dd>
              <dt>Dịch vụ quan tâm</dt><dd>${esc(c.service_name || 'Khác')}</dd>
            </dl>
            <span class="form-label">Nội dung yêu cầu</span>
            <div class="message-box">${esc(c.message)}</div>
            <div class="form-group" style="margin-bottom:1rem">
              <span class="form-label">Trạng thái xử lý</span>
              <div class="status-steps">
                ${Object.entries(STATUS).map(([k, v]) => `
                  <label><input type="radio" name="status" value="${k}" ${c.status === k ? 'checked' : ''}><span class="badge ${v.cls}">${v.label}</span></label>`).join('<i class="fa-solid fa-chevron-right text-muted" style="align-self:center;font-size:.7rem"></i>')}
              </div>
            </div>
            <div class="form-group">
              <label for="ct-notes">Ghi chú nội bộ</label>
              <textarea class="form-control" id="ct-notes" name="notes" rows="3" placeholder="Ví dụ: Đã gọi điện lúc 10h, khách hẹn gửi báo giá hạ tầng 3 máy chủ qua email">${esc(c.notes || '')}</textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-outline" type="button" id="ct-delete" style="margin-right:auto;color:var(--color-danger)"><i class="fa-solid fa-trash"></i> Xóa</button>
            <a class="btn btn-outline" href="mailto:${esc(c.email)}?subject=${encodeURIComponent('HKD-HIENSOFT phản hồi yêu cầu tư vấn')}"><i class="fa-regular fa-envelope"></i> Gửi email</a>
            <button class="btn btn-primary" type="submit"><i class="fa-solid fa-floppy-disk"></i> Lưu cập nhật</button>
          </div>
        </form>`,
      onMount(root) {
        $('#contact-detail-form', root).addEventListener('submit', async (e) => {
          e.preventDefault();
          const form = e.target;
          try {
            await save('UPDATE contacts SET status = ?, notes = ? WHERE id = ?', [form.status.value, form.notes.value.trim(), id]);
            H.toast('Đã cập nhật tiến độ xử lý.', 'success');
            closeModal();
            renderView();
          } catch (err) {
            H.toast(friendlyError(err), 'error');
          }
        });
        $('#ct-delete', root).addEventListener('click', async () => {
          closeModal();
          await deleteContact(id);
        });
      }
    });
  }

  async function deleteContact(id) {
    const c = DB.get('SELECT full_name FROM contacts WHERE id = ?', [id]);
    if (!c) return;
    const ok = await confirmDialog({
      title: 'Xóa yêu cầu liên hệ?',
      message: `Yêu cầu của "${c.full_name}" sẽ bị xóa vĩnh viễn.`,
      okText: 'Xóa yêu cầu'
    });
    if (!ok) return;
    try {
      await save('DELETE FROM contacts WHERE id = ?', [id]);
      H.toast('Đã xóa yêu cầu liên hệ.', 'success');
      renderView();
    } catch (err) {
      H.toast(friendlyError(err), 'error');
    }
  }

  function exportContactsCsv() {
    const rows = contactsQuery();
    if (!rows.length) return H.toast('Không có dữ liệu để xuất.', 'warning');
    const cell = (v) => {
      let s = v === null || v === undefined ? '' : String(v);
      if (/^[=+\-@]/.test(s)) s = "'" + s; // chống CSV injection khi mở bằng Excel
      return `"${s.replace(/"/g, '""')}"`;
    };
    const header = ['ID', 'Thời gian', 'Họ tên', 'SĐT/Zalo', 'Email', 'Công ty', 'Dịch vụ', 'Nội dung', 'Trạng thái', 'Ghi chú'];
    const lines = rows.map((c) => [c.id, c.created_at, c.full_name, c.phone, c.email, c.company_name, c.service_name || 'Khác',
      c.message, (STATUS[c.status] || STATUS.NEW).label, c.notes].map(cell).join(','));
    const csv = '﻿' + [header.map(cell).join(','), ...lines].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hkd_hiensoft_lien_he_${ymd()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    H.toast(`Đã xuất ${rows.length} yêu cầu ra file CSV.`, 'success');
  }

  /* =========================================================================
   * 5. CẤU HÌNH CÔNG TY
   * ========================================================================= */
  function renderCompany() {
    const c = DB.get('SELECT * FROM company_info ORDER BY id LIMIT 1') || {};
    $('#view-root').innerHTML = `
      <form id="company-form" novalidate>
        <div class="grid-2" style="grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);align-items:start">
          <div class="stack">
            <div class="card">
              <div class="card-header"><h2><i class="fa-solid fa-building"></i> Thông tin doanh nghiệp</h2></div>
              <div class="card-body form-grid">
                <div class="form-group"><label for="co-name">Tên doanh nghiệp <span class="req">*</span></label>
                  <input class="form-control" id="co-name" name="company_name" value="${esc(c.company_name)}" required></div>
                <div class="form-group"><label for="co-slogan">Slogan thương hiệu</label>
                  <input class="form-control" id="co-slogan" name="slogan" value="${esc(c.slogan)}"></div>
                <div class="form-group"><label for="co-phone">Số điện thoại kinh doanh / Zalo <span class="req">*</span></label>
                  <input class="form-control" id="co-phone" name="phone" value="${esc(c.phone)}" required></div>
                <div class="form-group"><label for="co-hotline">Hotline kỹ thuật</label>
                  <input class="form-control" id="co-hotline" name="hotline" value="${esc(c.hotline)}"></div>
                <div class="form-group"><label for="co-email">Email tiếp nhận liên hệ <span class="req">*</span></label>
                  <input class="form-control" id="co-email" name="email" type="email" value="${esc(c.email)}" required></div>
                <div class="form-group"><label for="co-address">Địa chỉ văn phòng <span class="req">*</span></label>
                  <input class="form-control" id="co-address" name="address" value="${esc(c.address)}" required></div>
                <div class="form-group full"><label for="co-short">Giới thiệu tóm tắt (Footer, Trang chủ)</label>
                  <textarea class="form-control" id="co-short" name="about_short" rows="3">${esc(c.about_short)}</textarea></div>
                <div class="form-group full"><label for="co-story">Câu chuyện đầy đủ (Trang Về Chúng Tôi)</label>
                  <textarea class="form-control" id="co-story" name="about_story" rows="5">${esc(c.about_story)}</textarea></div>
              </div>
            </div>
          </div>
          <div class="stack">
            <div class="card">
              <div class="card-header"><h2><i class="fa-solid fa-map-location-dot"></i> Google Maps (Footer bên phải)</h2></div>
              <div class="card-body">
                <div class="form-group" style="margin-bottom:1rem">
                  <label for="co-map">Mã nhúng iframe hoặc link embed <span class="req">*</span></label>
                  <textarea class="form-control code" id="co-map" name="google_map_embed" rows="4" required>${esc(c.google_map_embed)}</textarea>
                  <span class="form-help">Google Maps → Chia sẻ → Nhúng bản đồ → Sao chép HTML, dán vào đây.</span>
                </div>
                <div class="preview-frame" id="map-preview"></div>
              </div>
            </div>
            <div class="card">
              <div class="card-header"><h2><i class="fa-brands fa-youtube" style="color:#FF0000"></i> YouTube</h2></div>
              <div class="card-body">
                <div class="form-group" style="margin-bottom:1rem">
                  <label for="co-yt-channel">Link kênh YouTube</label>
                  <input class="form-control" id="co-yt-channel" name="youtube_channel_url" value="${esc(c.youtube_channel_url)}" placeholder="https://www.youtube.com/@ten-kenh">
                </div>
                <div class="form-group" style="margin-bottom:1rem">
                  <label for="co-yt-video">Video giới thiệu (link xem, youtu.be hoặc mã nhúng)</label>
                  <input class="form-control" id="co-yt-video" name="youtube_video_embed" value="${esc(c.youtube_video_embed)}" placeholder="https://www.youtube.com/watch?v=...">
                </div>
                <div class="preview-frame" id="yt-preview"></div>
              </div>
            </div>
          </div>
        </div>
        <div class="form-actions">
          <button class="btn btn-outline" type="reset"><i class="fa-solid fa-rotate-left"></i> Hoàn tác</button>
          <button class="btn btn-primary btn-lg" type="submit"><i class="fa-solid fa-floppy-disk"></i> Cập Nhật Thông Tin</button>
        </div>
      </form>`;

    const form = $('#company-form');
    const updateMap = () => {
      const src = H.toMapEmbed(form.google_map_embed.value);
      $('#map-preview').innerHTML = src
        ? `<iframe src="${esc(src)}" title="Xem trước bản đồ" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>`
        : '<span><i class="fa-solid fa-map"></i><br>Mã nhúng Google Maps chưa hợp lệ</span>';
    };
    const updateYt = () => {
      const src = H.toYouTubeEmbed(form.youtube_video_embed.value);
      $('#yt-preview').innerHTML = src
        ? `<iframe src="${esc(src)}" title="Xem trước video" loading="lazy" allowfullscreen></iframe>`
        : '<span><i class="fa-brands fa-youtube"></i><br>Chưa có video hợp lệ</span>';
    };
    form.google_map_embed.addEventListener('input', updateMap);
    form.youtube_video_embed.addEventListener('input', updateYt);
    form.addEventListener('reset', () => setTimeout(() => { updateMap(); updateYt(); }, 0));
    updateMap();
    updateYt();

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = (name) => form[name].value.trim();
      $$('.is-invalid', form).forEach((el) => el.classList.remove('is-invalid'));
      const errors = [];
      const mark = (name, label) => { form[name].classList.add('is-invalid'); errors.push(label); };
      if (!v('company_name')) mark('company_name', 'Tên doanh nghiệp');
      if (!v('phone')) mark('phone', 'Số điện thoại');
      if (!H.isValidEmail(v('email'))) mark('email', 'Email hợp lệ');
      if (!v('address')) mark('address', 'Địa chỉ');
      const mapSrc = H.toMapEmbed(v('google_map_embed'));
      if (!mapSrc) mark('google_map_embed', 'Mã nhúng Google Maps hợp lệ');
      const ytSrc = v('youtube_video_embed') ? H.toYouTubeEmbed(v('youtube_video_embed')) : '';
      if (v('youtube_video_embed') && !ytSrc) mark('youtube_video_embed', 'Link video YouTube hợp lệ');
      const channel = v('youtube_channel_url');
      if (channel && !/^https?:\/\//i.test(channel)) mark('youtube_channel_url', 'Link kênh YouTube (https://...)');
      if (errors.length) return H.toast('Vui lòng kiểm tra: ' + errors.join(', '), 'error');

      const params = [v('company_name'), v('slogan'), v('phone'), v('hotline'), v('email'), v('address'),
        mapSrc, channel, ytSrc, v('about_short'), v('about_story'), DB.now()];
      try {
        if (c.id) {
          await save(`UPDATE company_info SET company_name=?, slogan=?, phone=?, hotline=?, email=?, address=?, google_map_embed=?,
            youtube_channel_url=?, youtube_video_embed=?, about_short=?, about_story=?, updated_at=? WHERE id=?`, [...params, c.id]);
        } else {
          await save(`INSERT INTO company_info (company_name, slogan, phone, hotline, email, address, google_map_embed,
            youtube_channel_url, youtube_video_embed, about_short, about_story, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, params);
        }
        H.toast('Đã cập nhật thông tin công ty. Footer & trang chủ sẽ hiển thị thông tin mới.', 'success', 4500);
        renderCompany();
      } catch (err) {
        H.toast(friendlyError(err), 'error');
      }
    });
  }

  /* =========================================================================
   * 5b. CẤU HÌNH HEADER & MENU ĐIỀU HƯỚNG
   * ========================================================================= */
  const MENU_TYPES = {
    link: 'Liên kết',
    services: 'Xổ xuống: danh sách Dịch vụ'
  };
  const PAGE_SUGGESTIONS = ['index.html', 'about.html', 'index.html#services', 'news.html', 'contact.html', 'admin.html'];
  const BUTTON_ICONS = [
    'fa-solid fa-file-invoice-dollar', 'fa-solid fa-headset', 'fa-solid fa-paper-plane', 'fa-solid fa-phone',
    'fa-regular fa-circle-user', 'fa-solid fa-right-to-bracket', 'fa-solid fa-user-shield', 'fa-solid fa-lock'
  ];
  const isUnsafeUrl = (url) => /^(javascript|data|vbscript):/i.test(String(url || '').replace(/\s/g, ''));

  function getSiteSettings() {
    const result = { ...DB.SEED.settings };
    DB.query("SELECT key, value FROM site_settings WHERE key LIKE 'header_%' OR key LIKE 'footer_%'")
      .forEach((r) => { result[r.key] = r.value === null ? '' : String(r.value); });
    return result;
  }

  /** Bản xem trước Header (mô phỏng giao diện website). */
  function headerPreviewHtml(s, menu) {
    const items = menu.filter((m) => m.is_active).map((m) =>
      `<span class="hp-link">${esc(m.label)}${m.type === 'services' ? ' <i class="fa-solid fa-chevron-down"></i>' : ''}</span>`).join('');
    return `
      ${s.header_show_topbar !== '0' ? '<div class="hp-topbar"><span><i class="fa-solid fa-phone-volume"></i> Hotline · Email · Giờ làm việc</span><span><i class="fa-brands fa-youtube"></i> <i class="fa-brands fa-facebook-f"></i></span></div>' : ''}
      <div class="hp-bar">
        <div class="hp-brand">
          <img src="${esc(s.header_logo || 'Images/logo.webp')}" alt="" onerror="this.src='Images/logo.webp'">
          <div><strong>${esc(s.header_brand_prefix)}<span>${esc(s.header_brand_highlight)}</span></strong>${s.header_tagline ? `<small>${esc(s.header_tagline)}</small>` : ''}</div>
        </div>
        <div class="hp-menu">${items || '<span class="text-muted">(Chưa có mục menu)</span>'}</div>
        <div class="hp-actions">
          ${s.header_login_show !== '0' ? `<span class="hp-btn hp-outline"><i class="${safeIcon(s.header_login_icon)}"></i> ${esc(s.header_login_text)}</span>` : ''}
          ${s.header_cta_show !== '0' ? `<span class="hp-btn hp-primary"><i class="${safeIcon(s.header_cta_icon)}"></i> ${esc(s.header_cta_text)}</span>` : ''}
        </div>
      </div>`;
  }

  function iconPickerHtml(name) {
    return `<div class="icon-picker" data-picker-for="${name}">${BUTTON_ICONS.map((ic) => `<button type="button" data-icon="${ic}" title="${ic}"><i class="${ic}"></i></button>`).join('')}</div>`;
  }

  function renderHeaderConfig() {
    const s = getSiteSettings();
    const sw = (name, label) => `<label class="switch"><input type="checkbox" name="${name}" ${s[name] !== '0' ? 'checked' : ''}><span class="slider"></span><span class="switch-text">${label}</span></label>`;
    $('#view-root').innerHTML = `
      <div class="card" style="margin-bottom:1.25rem">
        <div class="card-header"><h2><i class="fa-solid fa-eye"></i> Xem trước Header</h2>
          <a class="btn btn-outline btn-sm" href="index.html" target="_blank" rel="noopener"><i class="fa-solid fa-arrow-up-right-from-square"></i> Mở website</a></div>
        <div class="card-body"><div class="header-preview" id="header-preview"></div></div>
      </div>

      <form id="header-form" novalidate>
        <datalist id="page-suggestions">${PAGE_SUGGESTIONS.map((p) => `<option value="${p}">`).join('')}</datalist>
        <div class="grid-2" style="align-items:start">
          <div class="card">
            <div class="card-header"><h2><i class="fa-solid fa-copyright"></i> Thương hiệu & Logo</h2></div>
            <div class="card-body form-grid">
              <div class="form-group full">
                <span class="form-label">Logo</span>
                <div class="thumb-field">
                  <img class="logo-preview" id="hd-logo-preview" src="${esc(s.header_logo)}" alt="Xem trước logo" onerror="this.src='Images/logo.webp'">
                  <div class="thumb-inputs">
                    <input class="form-control" name="header_logo_url" placeholder="Images/logo.webp hoặc https://..." value="${esc(s.header_logo.startsWith('data:') ? '' : s.header_logo)}">
                    <div class="toolbar">
                      <label class="btn btn-outline btn-sm"><i class="fa-solid fa-upload"></i> Tải logo lên
                        <input type="file" id="hd-logo-file" accept="image/*" hidden></label>
                      <button class="btn btn-outline btn-sm" type="button" id="hd-logo-default"><i class="fa-solid fa-rotate-left"></i> Logo mặc định</button>
                    </div>
                    <span class="form-help" id="hd-logo-info">${s.header_logo.startsWith('data:') ? 'Đang dùng logo tải lên (Base64).' : 'Logo tải lên được thu nhỏ còn 256px, giữ nền trong suốt (PNG).'}</span>
                  </div>
                </div>
              </div>
              <div class="form-group"><label for="hd-prefix">Tên thương hiệu (phần đầu)</label>
                <input class="form-control" id="hd-prefix" name="header_brand_prefix" value="${esc(s.header_brand_prefix)}" maxlength="30"></div>
              <div class="form-group"><label for="hd-highlight">Tên thương hiệu (phần tô màu cam)</label>
                <input class="form-control" id="hd-highlight" name="header_brand_highlight" value="${esc(s.header_brand_highlight)}" maxlength="30"></div>
              <div class="form-group full"><label for="hd-tagline">Dòng mô tả dưới tên</label>
                <input class="form-control" id="hd-tagline" name="header_tagline" value="${esc(s.header_tagline)}" maxlength="40" placeholder="Để trống nếu không muốn hiển thị"></div>
              <div class="form-group">${sw('header_show_topbar', 'Hiện thanh thông tin trên cùng (hotline, email)')}</div>
              <div class="form-group">${sw('header_sticky', 'Header dính khi cuộn trang')}</div>
            </div>
          </div>

          <div class="stack">
            <div class="card">
              <div class="card-header"><h2><i class="fa-solid fa-hand-pointer"></i> Nút "Nhận Báo Giá"</h2>${sw('header_cta_show', 'Hiển thị')}</div>
              <div class="card-body form-grid">
                <div class="form-group"><label for="hd-cta-text">Chữ trên nút</label>
                  <input class="form-control" id="hd-cta-text" name="header_cta_text" value="${esc(s.header_cta_text)}" maxlength="30"></div>
                <div class="form-group"><label for="hd-cta-link">Liên kết</label>
                  <input class="form-control" id="hd-cta-link" name="header_cta_link" list="page-suggestions" value="${esc(s.header_cta_link)}" placeholder="Để trống = mở form báo giá">
                  <span class="form-help">Để trống: bấm nút sẽ mở popup form báo giá.</span></div>
                <div class="form-group full"><label for="hd-cta-icon">Icon (class FontAwesome)</label>
                  <div class="input-group"><span class="input-preview"><i data-icon-preview="header_cta_icon" class="${safeIcon(s.header_cta_icon)}"></i></span>
                    <input class="form-control" id="hd-cta-icon" name="header_cta_icon" value="${esc(s.header_cta_icon)}"></div>
                  ${iconPickerHtml('header_cta_icon')}</div>
              </div>
            </div>
            <div class="card">
              <div class="card-header"><h2><i class="fa-solid fa-right-to-bracket"></i> Nút "Đăng nhập"</h2>${sw('header_login_show', 'Hiển thị')}</div>
              <div class="card-body form-grid">
                <div class="form-group"><label for="hd-login-text">Chữ trên nút</label>
                  <input class="form-control" id="hd-login-text" name="header_login_text" value="${esc(s.header_login_text)}" maxlength="30"></div>
                <div class="form-group"><label for="hd-login-link">Liên kết</label>
                  <input class="form-control" id="hd-login-link" name="header_login_link" list="page-suggestions" value="${esc(s.header_login_link)}" placeholder="admin.html"></div>
                <div class="form-group full"><label for="hd-login-icon">Icon (class FontAwesome)</label>
                  <div class="input-group"><span class="input-preview"><i data-icon-preview="header_login_icon" class="${safeIcon(s.header_login_icon)}"></i></span>
                    <input class="form-control" id="hd-login-icon" name="header_login_icon" value="${esc(s.header_login_icon)}"></div>
                  ${iconPickerHtml('header_login_icon')}
                  <span class="form-help">Khi quản trị viên đã đăng nhập (cùng tab), nút tự đổi thành "Trang quản trị".</span></div>
              </div>
            </div>
          </div>
        </div>
        <div class="form-actions" style="margin-bottom:1.25rem">
          <button class="btn btn-outline" type="button" id="hd-reset"><i class="fa-solid fa-rotate-left"></i> Khôi phục mặc định</button>
          <button class="btn btn-primary btn-lg" type="submit"><i class="fa-solid fa-floppy-disk"></i> Lưu Cấu Hình Header</button>
        </div>
      </form>

      <div class="card">
        <div class="card-header">
          <h2><i class="fa-solid fa-bars"></i> Menu điều hướng</h2>
          <button class="btn btn-primary btn-sm" id="add-menu"><i class="fa-solid fa-plus"></i> Thêm mục menu</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Thứ tự</th><th>Nhãn hiển thị</th><th>Liên kết</th><th>Loại</th><th>Mở tab mới</th><th>Hiển thị</th><th style="text-align:right">Thao tác</th></tr></thead>
            <tbody id="menu-body"></tbody>
          </table>
        </div>
      </div>`;

    const form = $('#header-form');
    let logo = s.header_logo;

    const collect = () => ({
      header_logo: logo || 'Images/logo.webp',
      header_brand_prefix: form.header_brand_prefix.value.trim(),
      header_brand_highlight: form.header_brand_highlight.value.trim(),
      header_tagline: form.header_tagline.value.trim(),
      header_show_topbar: form.header_show_topbar.checked ? '1' : '0',
      header_sticky: form.header_sticky.checked ? '1' : '0',
      header_cta_show: form.header_cta_show.checked ? '1' : '0',
      header_cta_text: form.header_cta_text.value.trim(),
      header_cta_icon: safeIcon(form.header_cta_icon.value.trim()),
      header_cta_link: form.header_cta_link.value.trim(),
      header_login_show: form.header_login_show.checked ? '1' : '0',
      header_login_text: form.header_login_text.value.trim(),
      header_login_icon: safeIcon(form.header_login_icon.value.trim()),
      header_login_link: form.header_login_link.value.trim()
    });
    const menuRows = () => DB.query('SELECT * FROM menu_items ORDER BY sort_order, id');
    const updatePreview = () => {
      const box = $('#header-preview');
      if (box) box.innerHTML = headerPreviewHtml(collect(), menuRows());
    };

    const syncIcons = () => {
      $$('[data-icon-preview]').forEach((el) => { el.className = safeIcon(form[el.dataset.iconPreview].value); });
      $$('[data-picker-for]').forEach((picker) => {
        const val = form[picker.dataset.pickerFor].value.trim();
        $$('button', picker).forEach((b) => b.classList.toggle('active', b.dataset.icon === val));
      });
    };
    $$('[data-picker-for]').forEach((picker) => picker.addEventListener('click', (e) => {
      const b = e.target.closest('[data-icon]');
      if (!b) return;
      form[picker.dataset.pickerFor].value = b.dataset.icon;
      syncIcons();
      updatePreview();
    }));
    form.addEventListener('input', () => { syncIcons(); updatePreview(); });
    form.addEventListener('change', updatePreview);

    const setLogo = (src, note) => {
      logo = src;
      $('#hd-logo-preview').src = src || 'Images/logo.webp';
      if (note) $('#hd-logo-info').textContent = note;
      updatePreview();
    };
    form.header_logo_url.addEventListener('input', () => setLogo(form.header_logo_url.value.trim(), 'Đang dùng logo từ URL.'));
    $('#hd-logo-default').onclick = () => { form.header_logo_url.value = 'Images/logo.webp'; setLogo('Images/logo.webp', 'Đang dùng logo mặc định.'); };
    $('#hd-logo-file').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await readImageAsDataUrl(file, 256, 'image/png');
        form.header_logo_url.value = '';
        setLogo(dataUrl, `Đã tải lên "${file.name}" (${H.formatBytes(Math.round(dataUrl.length * 0.75))}, Base64).`);
      } catch (err) {
        H.toast(err.message, 'error');
      }
      e.target.value = '';
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = collect();
      $$('.is-invalid', form).forEach((el) => el.classList.remove('is-invalid'));
      const errors = [];
      if (!v.header_brand_prefix && !v.header_brand_highlight) { errors.push('Tên thương hiệu'); form.header_brand_highlight.classList.add('is-invalid'); }
      if (v.header_cta_show === '1' && !v.header_cta_text) { errors.push('Chữ trên nút báo giá'); form.header_cta_text.classList.add('is-invalid'); }
      if (v.header_login_show === '1' && !v.header_login_text) { errors.push('Chữ trên nút đăng nhập'); form.header_login_text.classList.add('is-invalid'); }
      if (v.header_login_show === '1' && !v.header_login_link) { errors.push('Liên kết đăng nhập'); form.header_login_link.classList.add('is-invalid'); }
      ['header_logo', 'header_cta_link', 'header_login_link'].forEach((k) => {
        if (isUnsafeUrl(v[k]) && !(k === 'header_logo' && /^data:image\//i.test(v[k]))) errors.push('Liên kết hợp lệ');
      });
      if (errors.length) return H.toast('Vui lòng kiểm tra: ' + [...new Set(errors)].join(', '), 'error');
      try {
        await saveSettings(v, 'Đã lưu cấu hình Header. Website cập nhật ngay ở các tab đang mở.');
      } catch (err) {
        H.toast(friendlyError(err), 'error');
      }
    });

    $('#hd-reset').onclick = async () => {
      const ok = await confirmDialog({ title: 'Khôi phục Header mặc định?', message: 'Logo, tên thương hiệu và 2 nút trên Header sẽ về giá trị ban đầu (menu giữ nguyên).', okText: 'Khôi phục', danger: false });
      if (!ok) return;
      try {
        await saveSettings(defaultSettings('header_'), 'Đã khôi phục cấu hình Header mặc định.');
        renderHeaderConfig();
      } catch (err) {
        H.toast(friendlyError(err), 'error');
      }
    };

    // ----- Menu -----
    setupLinkTable(MENU_LINKS, updatePreview);
    syncIcons();
    updatePreview();
  }

  /* ----- Bảng liên kết dùng chung: Menu Header (menu_items) & Liên kết nhanh Footer (footer_links) ----- */
  const MENU_LINKS = {
    table: 'menu_items', bodySel: '#menu-body', addSel: '#add-menu', withType: true,
    noun: 'mục menu', where: 'Header', emptyIcon: 'fa-solid fa-bars'
  };
  const FOOTER_LINKS = {
    table: 'footer_links', bodySel: '#flink-body', addSel: '#add-flink', withType: false,
    noun: 'liên kết', where: 'Footer', emptyIcon: 'fa-solid fa-link'
  };

  /** Gắn CRUD + sắp xếp + bật/tắt cho một bảng liên kết. onChange chạy sau mỗi thay đổi (vd: vẽ lại xem trước). */
  function setupLinkTable(cfg, onChange = () => {}) {
    const rowsOf = () => DB.query(`SELECT * FROM ${cfg.table} ORDER BY sort_order, id`);
    const cols = cfg.withType ? 7 : 6;
    const update = () => {
      const rows = rowsOf();
      $(cfg.bodySel).innerHTML = rows.map((m, i) => `
        <tr data-id="${m.id}">
          <td><div class="actions" style="justify-content:flex-start">
            <button class="icon-btn" data-action="up" title="Lên" ${i === 0 ? 'disabled' : ''}><i class="fa-solid fa-arrow-up"></i></button>
            <button class="icon-btn" data-action="down" title="Xuống" ${i === rows.length - 1 ? 'disabled' : ''}><i class="fa-solid fa-arrow-down"></i></button>
          </div></td>
          <td><div class="cell-title">${esc(m.label)}</div></td>
          <td><code>${esc(m.url)}</code></td>
          ${cfg.withType ? `<td><span class="badge ${m.type === 'services' ? 'badge-contacted' : 'badge-cat'}">${esc(MENU_TYPES[m.type] || m.type)}</span></td>` : ''}
          <td>${m.open_new_tab ? '<i class="fa-solid fa-check" style="color:var(--color-success)"></i>' : '—'}</td>
          <td><label class="switch"><input type="checkbox" data-toggle ${m.is_active ? 'checked' : ''} aria-label="Bật/tắt ${esc(m.label)}"><span class="slider"></span></label></td>
          <td><div class="actions">
            <button class="icon-btn" data-action="edit" title="Sửa"><i class="fa-solid fa-pen"></i></button>
            <button class="icon-btn danger" data-action="delete" title="Xóa"><i class="fa-solid fa-trash"></i></button>
          </div></td>
        </tr>`).join('') || `<tr><td colspan="${cols}" class="table-empty"><i class="${cfg.emptyIcon}"></i>Chưa có ${cfg.noun} nào.</td></tr>`;
      onChange();
    };

    const move = async (id, dir) => {
      const rows = rowsOf();
      const idx = rows.findIndex((r) => r.id === id);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= rows.length) return;
      [rows[idx], rows[target]] = [rows[target], rows[idx]];
      try {
        await DB.runBatch(rows.map((r, i) => [`UPDATE ${cfg.table} SET sort_order = ? WHERE id = ?`, [i + 1, r.id]]));
        update();
      } catch (err) {
        H.toast(friendlyError(err), 'error');
      }
    };

    $(cfg.addSel).onclick = () => openLinkForm(cfg, null, update);
    $(cfg.bodySel).onclick = async (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const id = Number(btn.closest('tr').dataset.id);
      if (btn.dataset.action === 'up') move(id, -1);
      if (btn.dataset.action === 'down') move(id, 1);
      if (btn.dataset.action === 'edit') openLinkForm(cfg, id, update);
      if (btn.dataset.action === 'delete') {
        const m = DB.get(`SELECT label FROM ${cfg.table} WHERE id = ?`, [id]);
        const ok = await confirmDialog({ title: `Xóa ${cfg.noun}?`, message: `"${m.label}" sẽ bị gỡ khỏi ${cfg.where}.`, okText: 'Xóa' });
        if (!ok) return;
        try {
          await save(`DELETE FROM ${cfg.table} WHERE id = ?`, [id]);
          H.toast(`Đã xóa ${cfg.noun}.`, 'success');
          update();
        } catch (err) {
          H.toast(friendlyError(err), 'error');
        }
      }
    };
    $(cfg.bodySel).onchange = async (e) => {
      if (!e.target.matches('[data-toggle]')) return;
      e.stopPropagation();
      const id = Number(e.target.closest('tr').dataset.id);
      try {
        await save(`UPDATE ${cfg.table} SET is_active = ?, updated_at = ? WHERE id = ?`, [e.target.checked ? 1 : 0, DB.now(), id]);
        H.toast(e.target.checked ? `Đã hiện ${cfg.noun}.` : `Đã ẩn ${cfg.noun}.`, 'success');
        onChange();
      } catch (err) {
        e.target.checked = !e.target.checked;
        H.toast(friendlyError(err), 'error');
      }
    };
    update();
    return update;
  }

  function openLinkForm(cfg, id, onSaved) {
    const m = id ? DB.get(`SELECT * FROM ${cfg.table} WHERE id = ?`, [id]) : null;
    const nextOrder = DB.get(`SELECT COALESCE(MAX(sort_order), 0) + 1 AS n FROM ${cfg.table}`).n;
    openModal({
      title: `${m ? 'Sửa' : 'Thêm'} ${cfg.noun} (${cfg.where})`,
      size: 'modal-sm',
      body: `
        <form id="link-form" novalidate>
          <div class="modal-body">
            <div class="form-group" style="margin-bottom:1rem"><label for="lk-label">Nhãn hiển thị <span class="req">*</span></label>
              <input class="form-control" id="lk-label" name="label" value="${esc(m ? m.label : '')}" maxlength="60" required></div>
            <div class="form-group" style="margin-bottom:1rem"><label for="lk-url">Liên kết <span class="req">*</span></label>
              <input class="form-control" id="lk-url" name="url" list="link-page-suggestions" value="${esc(m ? m.url : '')}" placeholder="about.html hoặc https://..." required>
              <datalist id="link-page-suggestions">${PAGE_SUGGESTIONS.map((p) => `<option value="${p}">`).join('')}</datalist></div>
            ${cfg.withType ? `<div class="form-group" style="margin-bottom:1rem"><label for="lk-type">Loại</label>
              <select class="form-control" id="lk-type" name="type">
                ${Object.entries(MENU_TYPES).map(([k, v]) => `<option value="${k}" ${(m ? m.type : 'link') === k ? 'selected' : ''}>${v}</option>`).join('')}
              </select>
              <span class="form-help">"Xổ xuống" tự liệt kê các dịch vụ đang hiển thị trong module Dịch vụ.</span></div>` : ''}
            <div class="form-group" style="margin-bottom:1rem"><label for="lk-order">Thứ tự</label>
              <input class="form-control" id="lk-order" name="sort_order" type="number" min="0" value="${m ? m.sort_order : nextOrder}"></div>
            <div class="form-group" style="margin-bottom:.75rem"><label class="switch"><input type="checkbox" name="open_new_tab" ${m && m.open_new_tab ? 'checked' : ''}><span class="slider"></span><span class="switch-text">Mở trong tab mới</span></label></div>
            <div class="form-group"><label class="switch"><input type="checkbox" name="is_active" ${!m || m.is_active ? 'checked' : ''}><span class="slider"></span><span class="switch-text">Hiển thị trên ${cfg.where}</span></label></div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-outline" type="button" data-close-modal>Hủy</button>
            <button class="btn btn-primary" type="submit"><i class="fa-solid fa-floppy-disk"></i> ${m ? 'Lưu thay đổi' : 'Thêm'}</button>
          </div>
        </form>`,
      onMount(root) {
        $('#link-form', root).addEventListener('submit', async (e) => {
          e.preventDefault();
          const form = e.target;
          const data = {
            label: form.label.value.trim(),
            url: form.url.value.trim(),
            type: cfg.withType && MENU_TYPES[form.type.value] ? form.type.value : 'link',
            sort_order: parseInt(form.sort_order.value, 10) || 0,
            open_new_tab: form.open_new_tab.checked ? 1 : 0,
            is_active: form.is_active.checked ? 1 : 0
          };
          $$('.is-invalid', form).forEach((el) => el.classList.remove('is-invalid'));
          if (!data.label) { form.label.classList.add('is-invalid'); return H.toast('Vui lòng nhập nhãn hiển thị.', 'error'); }
          if (!data.url || isUnsafeUrl(data.url)) { form.url.classList.add('is-invalid'); return H.toast('Liên kết không hợp lệ.', 'error'); }
          const now = DB.now();
          try {
            if (cfg.withType) {
              if (m) {
                await save(`UPDATE ${cfg.table} SET label=?, url=?, type=?, sort_order=?, open_new_tab=?, is_active=?, updated_at=? WHERE id=?`,
                  [data.label, data.url, data.type, data.sort_order, data.open_new_tab, data.is_active, now, id]);
              } else {
                await save(`INSERT INTO ${cfg.table} (label, url, type, sort_order, open_new_tab, is_active, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)`,
                  [data.label, data.url, data.type, data.sort_order, data.open_new_tab, data.is_active, now, now]);
              }
            } else if (m) {
              await save(`UPDATE ${cfg.table} SET label=?, url=?, sort_order=?, open_new_tab=?, is_active=?, updated_at=? WHERE id=?`,
                [data.label, data.url, data.sort_order, data.open_new_tab, data.is_active, now, id]);
            } else {
              await save(`INSERT INTO ${cfg.table} (label, url, sort_order, open_new_tab, is_active, created_at, updated_at) VALUES (?,?,?,?,?,?,?)`,
                [data.label, data.url, data.sort_order, data.open_new_tab, data.is_active, now, now]);
            }
            H.toast(m ? `Đã cập nhật ${cfg.noun}.` : `Đã thêm ${cfg.noun}.`, 'success');
            closeModal();
            onSaved();
          } catch (err) {
            H.toast(friendlyError(err), 'error');
          }
        });
      }
    });
  }

  /** Lưu nhiều khóa cấu hình trong một giao dịch. */
  async function saveSettings(values, message) {
    const now = DB.now();
    setDbStatus('saving');
    try {
      await DB.runBatch(Object.entries(values).map(([key, value]) => [
        `INSERT INTO site_settings (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        [key, value, now]
      ]));
    } catch (err) {
      setDbStatus('error');
      throw err;
    }
    setDbStatus('ok', 'SQLite: Đã lưu');
    setTimeout(() => setDbStatus('ok'), 1500);
    H.toast(message, 'success', 4000);
  }

  /** Giá trị mặc định của các khóa có tiền tố (vd: 'header_' / 'footer_'). */
  function defaultSettings(prefix) {
    return Object.fromEntries(Object.entries(DB.SEED.settings).filter(([k]) => k.startsWith(prefix)));
  }

  /* =========================================================================
   * 5c. CẤU HÌNH FOOTER
   * ========================================================================= */
  const SOCIALS = [
    { key: 'youtube', label: 'YouTube', icon: 'fa-brands fa-youtube', placeholder: 'Để trống = dùng link kênh ở Cấu hình công ty' },
    { key: 'facebook', label: 'Facebook', icon: 'fa-brands fa-facebook-f', placeholder: 'https://facebook.com/...' },
    { key: 'linkedin', label: 'LinkedIn', icon: 'fa-brands fa-linkedin-in', placeholder: 'https://linkedin.com/company/...' },
    { key: 'zalo', label: 'Zalo', icon: 'fa-solid fa-comment-dots', placeholder: 'SĐT Zalo hoặc link. Trống = dùng hotline' }
  ];

  function footerPreviewHtml(s, links, services, company) {
    const cols = [`
      <div class="fp-col fp-brand">
        <div class="hp-brand"><img src="${esc(s.header_logo || 'Images/logo.webp')}" alt="" onerror="this.src='Images/logo.webp'">
          <div><strong>${esc(s.header_brand_prefix)}<span>${esc(s.header_brand_highlight)}</span></strong>${s.header_tagline ? `<small>${esc(s.header_tagline)}</small>` : ''}</div></div>
        <p>${esc(s.footer_about || company.about_short || '')}</p>
        <div class="fp-socials">${SOCIALS.filter((x) => s[`footer_social_${x.key}_show`] !== '0').map((x) => `<span><i class="${x.icon}"></i></span>`).join('')}</div>
      </div>`];
    if (s.footer_services_show !== '0') {
      cols.push(`<div class="fp-col"><h5>${esc(s.footer_services_title)}</h5>${services.map((x) => `<div>› ${esc(x.name)}</div>`).join('')}</div>`);
    }
    if (s.footer_links_show !== '0') {
      cols.push(`<div class="fp-col"><h5>${esc(s.footer_links_title)}</h5>${links.filter((l) => l.is_active).map((l) => `<div>› ${esc(l.label)}</div>`).join('') || '<div class="text-muted">(trống)</div>'}</div>`);
    }
    if (s.footer_map_show !== '0') {
      cols.push(`<div class="fp-col"><h5>${esc(s.footer_map_title)}</h5><div class="fp-map"><i class="fa-solid fa-map-location-dot"></i> Google Maps</div></div>`);
    }
    const bottom = [s.footer_copyright, s.footer_bottom_note].filter(Boolean);
    return `<div class="fp-grid" style="grid-template-columns:repeat(${cols.length}, minmax(0,1fr))">${cols.join('')}</div>
      ${bottom.length ? `<div class="fp-bottom">${bottom.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : ''}`;
  }

  function renderFooterConfig() {
    const s = getSiteSettings();
    const company = DB.get('SELECT * FROM company_info ORDER BY id LIMIT 1') || {};
    const sw = (name, label) => `<label class="switch"><input type="checkbox" name="${name}" ${s[name] !== '0' ? 'checked' : ''}><span class="slider"></span><span class="switch-text">${label}</span></label>`;
    $('#view-root').innerHTML = `
      <div class="card" style="margin-bottom:1.25rem">
        <div class="card-header"><h2><i class="fa-solid fa-eye"></i> Xem trước Footer</h2>
          <a class="btn btn-outline btn-sm" href="index.html#site-footer" target="_blank" rel="noopener"><i class="fa-solid fa-arrow-up-right-from-square"></i> Mở website</a></div>
        <div class="card-body"><div class="footer-preview" id="footer-preview"></div></div>
      </div>

      <form id="footer-form" novalidate>
        <div class="grid-2" style="align-items:start">
          <div class="stack">
            <div class="card">
              <div class="card-header"><h2><i class="fa-solid fa-1"></i> Cột 1 – Giới thiệu & Mạng xã hội</h2></div>
              <div class="card-body">
                <p class="form-help" style="margin-bottom:1rem"><i class="fa-solid fa-circle-info"></i> Logo và tên thương hiệu dùng chung với Header (sửa ở mục <a href="#header">Cấu Hình Header</a>).</p>
                <div class="form-group" style="margin-bottom:1rem"><label for="ft-about">Đoạn giới thiệu</label>
                  <textarea class="form-control" id="ft-about" name="footer_about" rows="3" placeholder="${esc(company.about_short || '')}">${esc(s.footer_about)}</textarea>
                  <span class="form-help">Để trống = dùng "Giới thiệu tóm tắt" ở Cấu hình công ty.</span></div>
                <span class="form-label">Nút mạng xã hội</span>
                <div class="social-rows">
                  ${SOCIALS.map((x) => `
                    <div class="social-row">
                      <label class="switch" title="Hiển thị ${x.label}"><input type="checkbox" name="footer_social_${x.key}_show" ${s[`footer_social_${x.key}_show`] !== '0' ? 'checked' : ''}><span class="slider"></span></label>
                      <span class="input-preview"><i class="${x.icon}"></i></span>
                      <input class="form-control" name="footer_social_${x.key}_url" value="${esc(s[`footer_social_${x.key}_url`])}" placeholder="${esc(x.placeholder)}" aria-label="Liên kết ${x.label}">
                    </div>`).join('')}
                </div>
              </div>
            </div>
            <div class="card">
              <div class="card-header"><h2><i class="fa-solid fa-copyright"></i> Dòng bản quyền & nút nổi</h2></div>
              <div class="card-body">
                <div class="form-group" style="margin-bottom:1rem"><label for="ft-copy">Dòng bản quyền (bên trái)</label>
                  <input class="form-control" id="ft-copy" name="footer_copyright" value="${esc(s.footer_copyright)}"></div>
                <div class="form-group" style="margin-bottom:1rem"><label for="ft-note">Ghi chú (bên phải)</label>
                  <input class="form-control" id="ft-note" name="footer_bottom_note" value="${esc(s.footer_bottom_note)}" placeholder="Để trống để ẩn"></div>
                ${sw('footer_show_fab', 'Hiện nút nổi góc phải (Zalo, Gọi điện, Lên đầu trang)')}
              </div>
            </div>
          </div>

          <div class="stack">
            <div class="card">
              <div class="card-header"><h2><i class="fa-solid fa-2"></i> Cột 2 – Dịch vụ</h2>${sw('footer_services_show', 'Hiển thị')}</div>
              <div class="card-body">
                <div class="form-group"><label for="ft-svc-title">Tiêu đề cột</label>
                  <input class="form-control" id="ft-svc-title" name="footer_services_title" value="${esc(s.footer_services_title)}" maxlength="40"></div>
                <p class="form-help" style="margin-top:.6rem">Danh sách tự lấy từ các dịch vụ đang hiển thị (module <a href="#services">Quản Lý Dịch Vụ</a>).</p>
              </div>
            </div>
            <div class="card">
              <div class="card-header"><h2><i class="fa-solid fa-3"></i> Cột 3 – Liên kết nhanh</h2>${sw('footer_links_show', 'Hiển thị')}</div>
              <div class="card-body">
                <div class="form-group"><label for="ft-links-title">Tiêu đề cột</label>
                  <input class="form-control" id="ft-links-title" name="footer_links_title" value="${esc(s.footer_links_title)}" maxlength="40"></div>
                <p class="form-help" style="margin-top:.6rem">Các liên kết quản lý ở bảng bên dưới.</p>
              </div>
            </div>
            <div class="card">
              <div class="card-header"><h2><i class="fa-solid fa-4"></i> Cột 4 – Bản đồ</h2>${sw('footer_map_show', 'Hiển thị')}</div>
              <div class="card-body">
                <div class="form-group"><label for="ft-map-title">Tiêu đề cột</label>
                  <input class="form-control" id="ft-map-title" name="footer_map_title" value="${esc(s.footer_map_title)}" maxlength="40"></div>
                <p class="form-help" style="margin-top:.6rem">Mã nhúng Google Maps sửa ở mục <a href="#company">Cấu Hình Cty</a>.</p>
              </div>
            </div>
          </div>
        </div>
        <div class="form-actions" style="margin-bottom:1.25rem">
          <button class="btn btn-outline" type="button" id="ft-reset"><i class="fa-solid fa-rotate-left"></i> Khôi phục mặc định</button>
          <button class="btn btn-primary btn-lg" type="submit"><i class="fa-solid fa-floppy-disk"></i> Lưu Cấu Hình Footer</button>
        </div>
      </form>

      <div class="card">
        <div class="card-header">
          <h2><i class="fa-solid fa-link"></i> Liên kết nhanh (Cột 3)</h2>
          <button class="btn btn-primary btn-sm" id="add-flink"><i class="fa-solid fa-plus"></i> Thêm liên kết</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Thứ tự</th><th>Nhãn hiển thị</th><th>Liên kết</th><th>Mở tab mới</th><th>Hiển thị</th><th style="text-align:right">Thao tác</th></tr></thead>
            <tbody id="flink-body"></tbody>
          </table>
        </div>
      </div>`;

    const form = $('#footer-form');
    const keys = Object.keys(defaultSettings('footer_'));
    const collect = () => Object.fromEntries(keys.map((k) => {
      const el = form.elements[k];
      if (!el) return [k, s[k]];
      return [k, el.type === 'checkbox' ? (el.checked ? '1' : '0') : el.value.trim()];
    }));
    const services = DB.query('SELECT name FROM services WHERE is_active = 1 ORDER BY sort_order, id');
    const updatePreview = () => {
      const box = $('#footer-preview');
      if (box) box.innerHTML = footerPreviewHtml({ ...s, ...collect() }, DB.query('SELECT * FROM footer_links ORDER BY sort_order, id'), services, company);
    };
    form.addEventListener('input', updatePreview);
    form.addEventListener('change', updatePreview);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = collect();
      $$('.is-invalid', form).forEach((el) => el.classList.remove('is-invalid'));
      const errors = [];
      SOCIALS.forEach((x) => {
        const k = `footer_social_${x.key}_url`;
        if (isUnsafeUrl(v[k])) { errors.push(`Liên kết ${x.label}`); form.elements[k].classList.add('is-invalid'); }
      });
      [['footer_services', 'Tiêu đề cột Dịch vụ'], ['footer_links', 'Tiêu đề cột Liên kết'], ['footer_map', 'Tiêu đề cột Bản đồ']].forEach(([p, label]) => {
        if (v[`${p}_show`] === '1' && !v[`${p}_title`]) { errors.push(label); form.elements[`${p}_title`].classList.add('is-invalid'); }
      });
      if (errors.length) return H.toast('Vui lòng kiểm tra: ' + errors.join(', '), 'error');
      try {
        await saveSettings(v, 'Đã lưu cấu hình Footer. Website cập nhật ngay ở các tab đang mở.');
      } catch (err) {
        H.toast(friendlyError(err), 'error');
      }
    });

    $('#ft-reset').onclick = async () => {
      const ok = await confirmDialog({ title: 'Khôi phục Footer mặc định?', message: 'Tiêu đề cột, mạng xã hội, dòng bản quyền sẽ về giá trị ban đầu (danh sách liên kết giữ nguyên).', okText: 'Khôi phục', danger: false });
      if (!ok) return;
      try {
        await saveSettings(defaultSettings('footer_'), 'Đã khôi phục cấu hình Footer mặc định.');
        renderFooterConfig();
      } catch (err) {
        H.toast(friendlyError(err), 'error');
      }
    };

    setupLinkTable(FOOTER_LINKS, updatePreview);
  }

  /* =========================================================================
   * 6. SAO LƯU & PHỤC HỒI
   * ========================================================================= */
  function exportDatabase() {
    try {
      DB.exportFile(`hkd_hiensoft_backup_${ymd()}.sqlite`);
      H.toast('Đã tạo file sao lưu SQLite.', 'success');
    } catch (err) {
      H.toast('Xuất file lỗi: ' + err.message, 'error');
    }
  }

  async function importDatabase(file) {
    if (!file) return;
    if (!/\.(sqlite3?|db)$/i.test(file.name)) return H.toast('Vui lòng chọn file .sqlite hoặc .db', 'error');
    const ok = await confirmDialog({
      title: 'Ghi đè CSDL hiện tại?',
      message: `Toàn bộ dữ liệu hiện tại sẽ được thay thế bằng nội dung file "${file.name}". Hãy tải bản sao lưu trước khi tiếp tục.`,
      okText: 'Nhập & ghi đè'
    });
    if (!ok) return;
    setDbStatus('saving', 'SQLite: Đang nạp...');
    try {
      await DB.importFile(file);
      setDbStatus('ok');
      H.toast('Đã khôi phục CSDL từ file thành công.', 'success');
      afterDatabaseReplaced();
    } catch (err) {
      setDbStatus('error');
      H.toast('Nhập file lỗi: ' + err.message, 'error', 6000);
    }
  }

  async function resetDatabase() {
    const ok = await confirmDialog({
      title: 'Khôi phục dữ liệu mẫu?',
      message: 'Mọi dịch vụ, bài viết, yêu cầu liên hệ, cấu hình và mật khẩu sẽ trở về trạng thái ban đầu (admin / admin123).',
      okText: 'Khôi phục mặc định'
    });
    if (!ok) return;
    try {
      await DB.resetDefaults();
      H.toast('Đã khôi phục dữ liệu mẫu ban đầu.', 'success');
      afterDatabaseReplaced();
    } catch (err) {
      H.toast('Khôi phục lỗi: ' + err.message, 'error');
    }
  }

  /** Sau khi thay CSDL: kiểm tra lại phiên đăng nhập và vẽ lại giao diện. */
  function afterDatabaseReplaced() {
    const user = getSession();
    if (!user) {
      H.toast('Tài khoản hiện tại không còn trong CSDL mới. Vui lòng đăng nhập lại.', 'warning', 5000);
      updateLoginHint();
      return logout();
    }
    state.user = user;
    renderView();
  }

  function renderBackup() {
    const counts = DB.REQUIRED_TABLES.map((t) => ({ table: t, n: DB.get(`SELECT COUNT(*) AS n FROM ${t}`).n }));
    const labels = { company_info: 'Thông tin công ty', services: 'Dịch vụ', articles: 'Bài viết', contacts: 'Yêu cầu liên hệ', admin_auth: 'Tài khoản quản trị', site_settings: 'Cấu hình Header/Footer', menu_items: 'Mục menu Header', footer_links: 'Liên kết Footer' };
    $('#view-root').innerHTML = `
      <div class="grid-2" style="align-items:start">
        <div class="stack">
          <div class="card">
            <div class="card-header"><h2><i class="fa-solid fa-download"></i> Xuất file CSDL (.sqlite)</h2></div>
            <div class="card-body">
              <p class="text-muted">Tải toàn bộ CSDL về máy dạng file SQLite chuẩn. Có thể mở bằng DB Browser for SQLite, DBeaver, VS Code SQLite Viewer...</p>
              <button class="btn btn-primary btn-lg" id="btn-export"><i class="fa-solid fa-file-arrow-down"></i> Tải Bản Sao Lưu SQLite (.sqlite)</button>
            </div>
          </div>
          <div class="card">
            <div class="card-header"><h2><i class="fa-solid fa-upload"></i> Nhập file CSDL (.sqlite / .db)</h2></div>
            <div class="card-body">
              <div class="dropzone" id="dropzone" tabindex="0" role="button" aria-label="Chọn file SQLite để nhập">
                <i class="fa-solid fa-cloud-arrow-up"></i>
                <strong>Kéo thả file SQLite vào đây</strong>
                <span class="text-muted">hoặc nhấn để chọn file từ máy tính</span>
              </div>
            </div>
          </div>
        </div>
        <div class="stack">
          <div class="card">
            <div class="card-header"><h2><i class="fa-solid fa-circle-info"></i> Thông tin CSDL</h2></div>
            <div class="card-body">
              <table class="info-table">
                <tr><td>Engine</td><td>SQLite (sql.js WebAssembly)</td></tr>
                <tr><td>Lưu trữ trình duyệt</td><td>IndexedDB · hkd_hiensoft_sqlite_db</td></tr>
                <tr><td>Dung lượng</td><td>${H.formatBytes(DB.getSize())}</td></tr>
                ${counts.map((c) => `<tr><td>${labels[c.table]} <code class="text-muted">(${c.table})</code></td><td>${c.n} bản ghi</td></tr>`).join('')}
              </table>
            </div>
          </div>
          <div class="card danger-zone">
            <div class="card-header"><h2><i class="fa-solid fa-triangle-exclamation"></i> Khôi phục dữ liệu ban đầu</h2></div>
            <div class="card-body">
              <p class="text-muted">Đưa website về trạng thái dữ liệu mẫu chuẩn của HKD-HIENSOFT. Nên tải bản sao lưu trước khi thực hiện.</p>
              <button class="btn btn-danger" id="btn-reset"><i class="fa-solid fa-rotate"></i> Khôi phục mặc định</button>
            </div>
          </div>
        </div>
      </div>`;

    $('#btn-export').onclick = exportDatabase;
    $('#btn-reset').onclick = resetDatabase;
    const dz = $('#dropzone');
    const input = $('#import-input');
    dz.onclick = () => input.click();
    dz.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } };
    dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('dragover'); };
    dz.ondragleave = () => dz.classList.remove('dragover');
    dz.ondrop = (e) => {
      e.preventDefault();
      dz.classList.remove('dragover');
      importDatabase(e.dataTransfer.files[0]);
    };
    input.onchange = () => {
      importDatabase(input.files[0]);
      input.value = '';
    };
  }

  /* =========================================================================
   * 7. TÀI KHOẢN
   * ========================================================================= */
  function renderAccount() {
    const u = DB.get('SELECT id, username, role, last_login FROM admin_auth WHERE id = ?', [state.user.id]);
    $('#view-root').innerHTML = `
      <div class="grid-2" style="align-items:start">
        <div class="card">
          <div class="card-header"><h2><i class="fa-regular fa-id-badge"></i> Thông tin tài khoản</h2></div>
          <div class="card-body">
            <table class="info-table">
              <tr><td>Tên đăng nhập</td><td>${esc(u.username)}</td></tr>
              <tr><td>Vai trò</td><td>${esc(u.role)}</td></tr>
              <tr><td>Đăng nhập gần nhất</td><td>${esc(H.formatDateTime(u.last_login) || '—')}</td></tr>
              <tr><td>Phiên làm việc</td><td>sessionStorage (tự hết khi đóng trình duyệt)</td></tr>
            </table>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><h2><i class="fa-solid fa-key"></i> Đổi mật khẩu</h2></div>
          <form class="card-body" id="password-form" novalidate>
            <div class="form-group" style="margin-bottom:1rem"><label for="pw-current">Mật khẩu hiện tại</label>
              <input class="form-control" id="pw-current" name="current" type="password" autocomplete="current-password" required></div>
            <div class="form-group" style="margin-bottom:1rem"><label for="pw-new">Mật khẩu mới (tối thiểu 6 ký tự)</label>
              <input class="form-control" id="pw-new" name="next" type="password" autocomplete="new-password" minlength="6" required></div>
            <div class="form-group" style="margin-bottom:1.25rem"><label for="pw-confirm">Nhập lại mật khẩu mới</label>
              <input class="form-control" id="pw-confirm" name="confirm" type="password" autocomplete="new-password" required></div>
            <button class="btn btn-primary" type="submit"><i class="fa-solid fa-floppy-disk"></i> Cập nhật mật khẩu</button>
            <p class="form-help" style="margin-top:1rem"><i class="fa-solid fa-circle-info"></i> Mật khẩu được băm SHA-256 trước khi lưu vào bảng admin_auth.</p>
          </form>
        </div>
      </div>`;

    $('#password-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target;
      const user = DB.get('SELECT * FROM admin_auth WHERE id = ?', [state.user.id]);
      if ((await H.sha256(form.current.value)) !== user.password_hash) {
        form.current.classList.add('is-invalid');
        return H.toast('Mật khẩu hiện tại không đúng.', 'error');
      }
      form.current.classList.remove('is-invalid');
      if (form.next.value.length < 6) return H.toast('Mật khẩu mới tối thiểu 6 ký tự.', 'error');
      if (form.next.value !== form.confirm.value) return H.toast('Mật khẩu nhập lại không khớp.', 'error');
      try {
        await save('UPDATE admin_auth SET password_hash = ? WHERE id = ?', [await H.sha256(form.next.value), user.id]);
        form.reset();
        updateLoginHint();
        H.toast('Đã đổi mật khẩu thành công.', 'success');
      } catch (err) {
        H.toast(friendlyError(err), 'error');
      }
    });
  }

  /* =========================================================================
   * KHỞI ĐỘNG
   * ========================================================================= */
  function bindGlobal() {
    $$('.side-link').forEach((btn) => btn.addEventListener('click', () => navigate(btn.dataset.view)));
    $('#logout-btn').addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Đăng xuất?', message: 'Bạn có muốn kết thúc phiên quản trị?', okText: 'Đăng xuất', danger: false });
      if (ok) { logout(); H.toast('Đã đăng xuất.', 'info'); }
    });
    $('#menu-toggle').addEventListener('click', openSidebar);
    $('#sidebar-overlay').addEventListener('click', closeSidebar);
    $('#modal').addEventListener('click', (e) => {
      if (e.target.id === 'modal' || e.target.closest('[data-close-modal]')) closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isModalOpen() && !$('#confirm-modal').classList.contains('show')) closeModal();
    });
    window.addEventListener('hashchange', () => {
      const view = window.location.hash.replace('#', '');
      if (state.user && VIEWS[view] && view !== state.view) navigate(view);
    });

    // Dữ liệu đổi từ tab khác (vd: khách gửi form liên hệ ở trang công khai)
    DB.onChange((source) => {
      if (!state.user) return;
      if (source === 'remote') {
        const user = getSession();
        if (!user) return logout();
        refreshBadge();
        const editingView = state.view === 'company' || state.view === 'account';
        if (isModalOpen()) state.pendingRender = true;
        else if (!editingView) renderView();
        const fresh = DB.get("SELECT COUNT(*) AS n FROM contacts WHERE status = 'NEW'").n;
        if (fresh > (bindGlobal.lastNew || 0)) H.toast('Có yêu cầu liên hệ mới từ website!', 'info', 5000);
        bindGlobal.lastNew = fresh;
      } else {
        bindGlobal.lastNew = DB.get("SELECT COUNT(*) AS n FROM contacts WHERE status = 'NEW'").n;
      }
    });
  }

  async function boot() {
    try {
      await DB.init();
    } catch (err) {
      console.error(err);
      $('#loading-text').innerHTML = `<strong style="color:#EF4444">Không thể khởi động SQLite.</strong><br>
        Vui lòng kiểm tra kết nối Internet (thư viện sql.js tải từ CDN) rồi tải lại trang.<br><small>${esc(err.message)}</small>`;
      return;
    }
    $('#loading-screen').hidden = true;
    bindGlobal.lastNew = DB.get("SELECT COUNT(*) AS n FROM contacts WHERE status = 'NEW'").n;
    initLogin();
    bindGlobal();
    updateLoginHint();
    const user = getSession();
    if (user) showApp(user);
    else {
      $('#login-screen').hidden = false;
      $('#login-user').focus();
    }
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
