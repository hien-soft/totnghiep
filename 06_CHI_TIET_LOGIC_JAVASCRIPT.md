# PHẦN 6: CHI TIẾT LOGIC MÃ NGUỒN JAVASCRIPT

> **Môi trường**: Trình duyệt hiện đại hỗ trợ ES6+, WebAssembly, IndexedDB, BroadcastChannel, Web Cryptography API  
> **Nguyên tắc tác quyền**: Vanilla JavaScript thuần túy, không sử dụng framework nặng (No React/Vue/Angular), tối đa hóa hiệu năng và khả năng bảo trì  
> **Các tệp mã nguồn chính**: `js/utils.js`, `js/db.js`, `js/main.js`, `js/admin.js`

---

## 1. MODULE TIỆN ÍCH DÙNG CHUNG: `js/utils.js`

File `utils.js` được bọc trong một IIFE (Immediately Invoked Function Expression) và cung cấp đối tượng toàn cục `window.HKD`:

```javascript
window.HKD = {
  escapeHtml, removeDiacritics, slugify,
  parseDate, formatDate, formatDateTime, formatBytes,
  toYouTubeEmbed, extractIframeSrc, toMapEmbed, directionsUrl,
  parseJsonArray, sanitizeHtml, toast,
  isValidEmail, isValidPhone, sha256
};
```

### Các hàm cốt lõi và thuật toán:

1. **`escapeHtml(value)`**:
   - Thay thế các ký tự HTML nguy hiểm (`&`, `<`, `>`, `"`, `'`) thành các thực thể tương ứng (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&#39;`).
   - Sử dụng cho toàn bộ dữ liệu người dùng nhập trước khi chèn vào chuỗi template literal.

2. **`removeDiacritics(value)` & `slugify(value)`**:
   - Sử dụng `String.prototype.normalize('NFD')` kết hợp biểu thức chính quy `replace(/[̀-ͯ]/g, '')` và thay thế chữ `đ/Đ` thành `d/D` để loại bỏ toàn bộ dấu tiếng Việt.
   - Hàm `slugify()` chuyển chuỗi tiếng Việt thành chuỗi slug thân thiện trên thanh địa chỉ URL (ví dụ: `"Mail Server Doanh Nghiệp"` -> `"mail-server-doanh-nghiep"`).

3. **`toYouTubeEmbed(value)`**:
   - Tự động nhận diện và trích xuất video ID từ 5 dạng URL YouTube phổ biến:
     - `youtube.com/watch?v=ID`
     - `youtu.be/ID`
     - `youtube.com/embed/ID`
     - `youtube.com/shorts/ID`
     - `youtube.com/live/ID`
   - Trả về đường dẫn nhúng chuẩn an toàn: `https://www.youtube.com/embed/ID`.

4. **`toMapEmbed(value)`**:
   - Kiểm tra domain của URL iframe. Chỉ cho phép các domain chính thức của Google Maps (`google.com/maps`, `maps.google.com`). Loại bỏ mọi iframe từ các nguồn lạ khác nhằm ngăn ngừa tấn công Clickjacking.

5. **`sanitizeHtml(html)`**:
   - Sử dụng phần tử `<template>` cô lập của trình duyệt để duyệt cây DOM ảo, tự động gỡ bỏ các thẻ có nguy cơ bảo mật (`script`, `style`, `iframe`, `object`, `embed`) và loại bỏ tất cả các thuộc tính sự kiện nội tuyến (`onload`, `onclick`, `onerror`...) cùng các giao thức `javascript:`.

6. **`toast(message, type, timeout)`**:
   - Hiển thị thông báo Toast góc màn hình không làm gián đoạn trải nghiệm người dùng với 4 trạng thái: `success`, `error`, `info`, `warning`.
   - Tự động sinh container `.toast-container`, hỗ trợ hoạt ảnh trượt mượt mà (slide-in/slide-out).

7. **`sha256(text)`**:
   - Sử dụng API chuẩn của trình duyệt `window.crypto.subtle.digest('SHA-256', data)` cho tốc độ tính toán phần cứng cực nhanh.
   - Tích hợp sẵn hàm băm **`sha256Fallback(bytes)`** viết bằng JavaScript thuần để dự phòng trong trường hợp trang web được mở trên các môi trường HTTP không bảo mật (Non-Secure Contexts) nơi `crypto.subtle` bị trình duyệt vô hiệu hóa.

---

## 2. LỚP QUẢN TRỊ CƠ SỞ DỮ LIỆU: `js/db.js` (`window.AppDB`)

File `db.js` là trái tim dữ liệu của toàn bộ dự án, đóng gói toàn bộ tương tác giữa WebAssembly SQLite, IndexedDB và BroadcastChannel.

### 2.1. Đối tượng `window.AppDB`:
```javascript
const AppDB = {
  SEED, REQUIRED_TABLES,
  get isReady(),
  init(),
  query(sql, params),
  get(sql, params),
  run(sql, params),
  runBatch(statements),
  getSize(),
  exportFile(filename),
  importFile(file),
  resetDefaults(),
  onChange(cb),
  now()
};
```

### 2.2. Chi tiết các phương thức quan trọng:

1. **`AppDB.init()`**:
   - Nạp thư viện `sql.js` qua CDN.
   - Mở cơ sở dữ liệu IndexedDB `hkd_hiensoft`.
   - Nếu đã có file SQLite: khởi tạo từ mảng bytes lưu trước đó, gọi hàm `ensureSchema(db)` để bổ sung các cột/bảng mới nếu là phiên bản cập nhật.
   - Nếu chưa có: tạo cơ sở dữ liệu mới, chạy `SCHEMA_SQL` tạo 8 bảng, nạp dữ liệu `SEED DATA` và ghi vào IndexedDB.
   - Đăng ký hàm tìm kiếm tiếng Việt `instance.create_function('vn_norm', ...)`.

2. **`AppDB.query(sql, params)` & `AppDB.get(sql, params)`**:
   - Thực thi câu lệnh `SELECT`. Sử dụng Prepared Statements (`db.prepare()`) và tự động giải phóng bộ nhớ (`stmt.free()`).
   - `query()`: Trả về một mảng chứa danh sách các đối tượng dữ liệu.
   - `get()`: Trả về dòng đầu tiên hoặc `null`.

3. **`AppDB.run(sql, params)`**:
   - Thực thi các câu lệnh `INSERT`, `UPDATE`, `DELETE`.
   - Được bảo vệ bởi hàng đợi `writeQueue` để tránh xung đột ghi đồng thời.
   - Tự động đồng bộ từ IndexedDB nếu tab khác vừa thay đổi dữ liệu trước khi ghi (`syncFromStorage()`).
   - Thực thi câu lệnh, lấy số dòng ảnh hưởng (`getRowsModified()`) và ID dòng vừa chèn (`last_insert_rowid()`).
   - Tự động xuất file nhị phân ghi đè vào IndexedDB và bắn tín hiệu sang các tab khác qua `BroadcastChannel`.

4. **`AppDB.runBatch(statements)`**:
   - Nhận một mảng các câu lệnh `[[sql1, params1], [sql2, params2], ...]`.
   - Bọc toàn bộ các câu lệnh trong một giao dịch duy nhất (`BEGIN` ... `COMMIT`).
   - Nếu có bất kỳ câu lệnh nào thất bại, kích hoạt `ROLLBACK` và ném lỗi, đảm bảo tính toàn vẹn tuyệt đối.

5. **`AppDB.exportFile(filename)` & `AppDB.importFile(file)`**:
   - `exportFile()`: Lấy mảng byte từ `db.export()`, đóng gói thành `Blob` kiểu MIME `application/vnd.sqlite3` và kích hoạt tải về file `.sqlite`.
   - `importFile()`: Đọc `ArrayBuffer` từ file người dùng tải lên, kiểm tra 15 byte đầu tiên xem có đúng chuỗi `SQLite format 3`, kiểm tra cấu trúc bảng và ghi đè vào IndexedDB.

---

## 3. LOGIC TRANG CÔNG KHAI: `js/main.js`

File `main.js` chịu trách nhiệm điều khiển toàn bộ tương tác và hiển thị của các trang public:

### 3.1. Phân tầng truy xuất dữ liệu (`Data` object):
Để tăng tính độc lập, `main.js` định nghĩa đối tượng `Data` bao bọc các lời gọi đến `AppDB`. Nếu mất kết nối Internet khiến `AppDB` không sẵn sàng, đối tượng `Data` tự động trả về dữ liệu mẫu tĩnh (`seedServices()`, `seedArticles()`), giúp trang web không bao giờ bị sập giao diện.

### 3.2. Quản lý Header & Footer động:
- **`renderHeader()`**:
  - Đọc cấu hình từ `site_settings`. Kiểm tra cờ bật/tắt Topbar, nút CTA, nút Đăng nhập.
  - Kiểm tra trạng thái đăng nhập qua `sessionStorage.getItem('hkd_admin_token')` để tự động đổi nút "Đăng nhập" thành "Trang quản trị".
  - Vẽ menu chính từ bảng `menu_items`. Nếu có mục loại `services`, tự động tạo menu con xổ xuống từ bảng `services`.
- **`renderFooter()`**:
  - Dựng lưới chân trang co giãn theo tỉ lệ `--footer-cols` tương ứng với số lượng cột được bật.
  - Nhúng bản đồ Google Maps và các nút mạng xã hội.
  - Tự động gắn cụm nút nổi FAB (Zalo, Hotline, Lên đầu trang).

### 3.3. Hiệu ứng giao diện hiện đại:
- **Cuộn xuất hiện (`IntersectionObserver`)**:
  - Theo dõi tất cả các phần tử có lớp `.reveal`. Khi người dùng cuộn đến cách 40px, tự động thêm lớp `.visible` kích hoạt hiệu ứng mờ dần và trượt lên tinh tế.
- **Hiệu ứng đếm số mượt mà (`initCounters`)**:
  - Sử dụng thuật toán Cubic Easing (`1 - Math.pow(1 - p, 3)`) kết hợp `requestAnimationFrame` để tăng dần số liệu từ 0 đến giá trị mục tiêu (vd: 10+, 500+, 99.9%) trong vòng 1.6 giây khi người dùng cuộn tới khối Stats.

### 3.4. Xử lý biểu mẫu gửi yêu cầu báo giá:
- Lắng nghe sự kiện `blur` và `input` trên các trường.
- Kiểm tra số điện thoại hợp lệ theo định dạng Việt Nam (`/^(\+?84|0)[\d\s.-]{8,13}$/`).
- Bắt lỗi email hợp lệ.
- Bẫy chống spam: kiểm tra trường ẩn `website`. Nếu có bot tự động điền giá trị vào trường này, yêu cầu sẽ bị hủy bỏ ngầm.
- Lưu dữ liệu vào bảng `contacts` qua `Data.addContact()`.

---

## 4. LOGIC TRANG QUẢN TRỊ: `js/admin.js`

File `admin.js` có dung lượng hơn 2000 dòng mã lệnh, xây dựng một hệ thống SPA hoàn chỉnh điều khiển toàn bộ hoạt động của CSM Portal:

### 4.1. Quản lý trạng thái trung tâm (`state` object):
```javascript
const state = {
  user: null,          // Thông tin phiên người dùng đăng nhập
  view: 'dashboard',   // Phân hệ màn hình hiện tại
  cache: {},           // Bộ nhớ đệm dữ liệu tạm thời
  activeModal: null    // Tham chiếu đến hộp thoại Modal đang mở
};
```

### 4.2. Bộ điều phối hiển thị (`RENDERERS`):
Mỗi phân hệ quản trị được phụ trách bởi một hàm render chuyên biệt:
```javascript
const RENDERERS = {
  dashboard: renderDashboard,
  services: renderServices,
  articles: renderArticles,
  contacts: renderContacts,
  header: renderHeaderConfig,
  footer: renderFooterConfig,
  company: renderCompanyConfig,
  backup: renderBackup,
  account: renderAccount
};
```

### 4.3. Hệ thống hộp thoại Modal và Xác nhận dùng chung:
- **`openModal(title, htmlContent, onSave)`**: Mở khung modal lớn phục vụ việc thêm/sửa dịch vụ, viết bài tin tức, xem chi tiết liên hệ. Tự động xử lý sự kiện lưu và đóng hộp thoại.
- **`confirmDialog(title, message, onConfirm)`**: Hộp thoại cảnh báo màu đỏ yêu cầu người dùng xác nhận lại trước khi xóa dịch vụ, xóa bài viết hoặc khôi phục dữ liệu gốc. Ngăn chặn triệt để nguy cơ vô tình làm mất dữ liệu quan trọng.
