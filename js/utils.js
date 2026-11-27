/**
 * HKD-HIENSOFT - Tiện ích dùng chung (trang công khai + trang quản trị)
 */
(function () {
  'use strict';

  const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  /** Thoát ký tự HTML để chèn an toàn dữ liệu người dùng nhập vào DOM. */
  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
  }

  /** Bỏ dấu tiếng Việt + chữ thường: "Hạ Tầng" -> "ha tang". */
  function removeDiacritics(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase();
  }

  /** Tạo slug URL từ tiêu đề tiếng Việt. */
  function slugify(value) {
    return removeDiacritics(value)
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/[\s-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  /** Chuỗi ngày SQLite "YYYY-MM-DD HH:MM:SS" -> Date (giờ địa phương). */
  function parseDate(value) {
    if (!value) return null;
    const d = new Date(String(value).replace(' ', 'T'));
    return isNaN(d.getTime()) ? null : d;
  }

  function pad(n) { return String(n).padStart(2, '0'); }

  function formatDate(value) {
    const d = parseDate(value);
    if (!d) return '';
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  }

  function formatDateTime(value) {
    const d = parseDate(value);
    if (!d) return '';
    return `${pad(d.getHours())}:${pad(d.getMinutes())} ${formatDate(value)}`;
  }

  function formatBytes(bytes) {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    let n = bytes;
    while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
    return `${n.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
  }

  /** Nhận link xem / youtu.be / embed / mã iframe -> link embed chuẩn. */
  function toYouTubeEmbed(value) {
    if (!value) return '';
    const src = extractIframeSrc(value);
    const patterns = [
      /youtube\.com\/embed\/([\w-]{6,})/,
      /youtube\.com\/watch\?(?:.*&)?v=([\w-]{6,})/,
      /youtu\.be\/([\w-]{6,})/,
      /youtube\.com\/shorts\/([\w-]{6,})/,
      /youtube\.com\/live\/([\w-]{6,})/
    ];
    for (const re of patterns) {
      const m = src.match(re);
      if (m) return `https://www.youtube.com/embed/${m[1]}`;
    }
    return '';
  }

  /** Nhận mã nhúng <iframe src="..."> hoặc URL -> URL. */
  function extractIframeSrc(value) {
    if (!value) return '';
    const str = String(value).trim();
    const m = str.match(/src\s*=\s*["']([^"']+)["']/i);
    return (m ? m[1] : str).replace(/&amp;/g, '&');
  }

  /** Chỉ cho phép URL Google Maps làm nguồn iframe bản đồ. */
  function toMapEmbed(value) {
    const src = extractIframeSrc(value);
    if (/^https:\/\/(www\.)?google\.[a-z.]+\/maps/i.test(src) || /^https:\/\/maps\.google\.[a-z.]+\//i.test(src)) {
      return src;
    }
    return '';
  }

  /** Link chỉ đường Google Maps theo địa chỉ. */
  function directionsUrl(address) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address || '')}`;
  }

  function parseJsonArray(value) {
    if (!value) return [];
    try {
      const arr = JSON.parse(value);
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  /** Lọc HTML tối thiểu: bỏ script/iframe/style, thuộc tính on*, javascript: URL. */
  function sanitizeHtml(html) {
    const tpl = document.createElement('template');
    tpl.innerHTML = String(html || '');
    tpl.content.querySelectorAll('script, style, iframe, object, embed, link, meta').forEach((el) => el.remove());
    tpl.content.querySelectorAll('*').forEach((el) => {
      [...el.attributes].forEach((attr) => {
        const name = attr.name.toLowerCase();
        const val = attr.value.trim().toLowerCase();
        if (name.startsWith('on')) el.removeAttribute(attr.name);
        if ((name === 'href' || name === 'src') && val.startsWith('javascript:')) el.removeAttribute(attr.name);
      });
    });
    return tpl.innerHTML;
  }

  /** Thông báo dạng Toast góc màn hình. type: success | error | info | warning */
  function toast(message, type = 'success', timeout = 3500) {
    let wrap = document.querySelector('.toast-container');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'toast-container';
      wrap.setAttribute('role', 'status');
      wrap.setAttribute('aria-live', 'polite');
      document.body.appendChild(wrap);
    }
    const icons = {
      success: 'fa-circle-check',
      error: 'fa-circle-exclamation',
      info: 'fa-circle-info',
      warning: 'fa-triangle-exclamation'
    };
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.innerHTML = `<i class="fa-solid ${icons[type] || icons.info}"></i><span>${escapeHtml(message)}</span>`;
    wrap.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => el.remove(), 300);
    }, timeout);
  }

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const PHONE_RE = /^(\+?84|0)[\d\s.-]{8,13}$/;

  function isValidEmail(v) { return EMAIL_RE.test(String(v || '').trim()); }
  function isValidPhone(v) { return PHONE_RE.test(String(v || '').trim()); }

  /** SHA-256 hex. Dùng crypto.subtle; dự phòng bản JS thuần khi trang chạy ngoài secure context. */
  async function sha256(text) {
    const data = new TextEncoder().encode(text);
    if (window.crypto && crypto.subtle) {
      const hash = await crypto.subtle.digest('SHA-256', data);
      return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    return sha256Fallback(data);
  }

  function sha256Fallback(bytes) {
    const K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const bitLen = bytes.length * 8;
    const padded = new Uint8Array(((bytes.length + 9 + 63) >> 6) << 6);
    padded.set(bytes);
    padded[bytes.length] = 0x80;
    const view = new DataView(padded.buffer);
    view.setUint32(padded.length - 4, bitLen >>> 0);
    view.setUint32(padded.length - 8, Math.floor(bitLen / 0x100000000));
    const W = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let off = 0; off < padded.length; off += 64) {
      for (let i = 0; i < 16; i++) W[i] = view.getUint32(off + i * 4);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
        const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    return H.map((x) => x.toString(16).padStart(8, '0')).join('');
  }

  function getParam(name) {
    return new URLSearchParams(window.location.search).get(name);
  }

  window.HKD = {
    escapeHtml,
    removeDiacritics,
    slugify,
    parseDate,
    formatDate,
    formatDateTime,
    formatBytes,
    toYouTubeEmbed,
    extractIframeSrc,
    toMapEmbed,
    directionsUrl,
    parseJsonArray,
    sanitizeHtml,
    toast,
    isValidEmail,
    isValidPhone,
    sha256,
    getParam
  };
})();
