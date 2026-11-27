# PHẦN 2: KIẾN TRÚC KỸ THUẬT & CÔNG NGHỆ

> **Kiến trúc**: Client-Side Serverless Web Application  
> **Điểm đột phá**: Nhúng SQLite trực tiếp vào trình duyệt qua WebAssembly (sql.js) + Lưu trữ nhị phân vào IndexedDB + Đồng bộ đa tab bằng BroadcastChannel  
> **Ngôn ngữ**: Pure JavaScript (ES6+), HTML5 Semantic, CSS3 Custom Properties  

---

## 1. MÔ HÌNH KIẾN TRÚC TỔNG THỂ

Hầu hết các hệ thống web truyền thống đều yêu cầu một máy chủ ứng dụng Backend (Node.js, PHP, Python, Java...) kết hợp với một máy chủ CSDL tập trung (MySQL, PostgreSQL...). Tuy nhiên, với mục tiêu xây dựng một ứng dụng web gọn nhẹ, an toàn tuyệt đối, chi phí triển khai bằng 0 (Zero-Host Serverless) và có thể chạy trực tiếp trên bất kỳ dịch vụ lưu trữ web tĩnh nào (GitHub Pages, Cloudflare Pages, Netlify, Vercel), dự án HKD-HIENSOFT áp dụng mô hình **Client-Side Embedded Relational Database Architecture**:

```mermaid
graph TB
    subgraph Browser["Môi Trường Trình Duyệt Web (Client-Side)"]
        subgraph UI["Tầng Giao Diện Người Dùng (UI/Presentation)"]
            PublicPages["Trang Công Khai<br>(index, about, news, contact...)"]
            AdminPortal["Trang Quản Trị CSM<br>(admin.html)"]
        end

        subgraph Logic["Tầng Xử Lý Nghiệp Vụ & Tiện Ích"]
            MainJS["main.js<br>(Render UI, Event, Forms)"]
            AdminJS["admin.js<br>(CSM Controller, CRUD, Auth)"]
            UtilsJS["utils.js<br>(XSS Sanitizer, Toast, Slug, Crypto)"]
        end

        subgraph DataLayer["Tầng Dữ Liệu & Lưu Trữ (Data Layer)"]
            AppDB["Lớp Điều Khiển AppDB (db.js)"]
            WasmEngine["SQLite Engine (sql.js WebAssembly)"]
            WriteQueue["Hàng Đợi Tuần Tự (Write Queue & Sync)"]
            Broadcast["BroadcastChannel<br>(Đồng bộ đa Tab theo thời gian thực)"]
            IDB["IndexedDB Storage<br>(Key: hkd_hiensoft_sqlite_db)"]
        end
    end

    subgraph External["Tài Nguyên Phụ Trợ Bên Ngoài (CDN)"]
        SqlWasmCDN["CDN sql.js Wasm<br>(cdnjs / jsDelivr)"]
        GoogleFonts["Google Fonts<br>(Be Vietnam Pro, Inter)"]
        FontAwesome["FontAwesome Icons 6.5.1"]
    end

    PublicPages --> MainJS
    AdminPortal --> AdminJS
    MainJS --> UtilsJS
    AdminJS --> UtilsJS
    MainJS --> AppDB
    AdminJS --> AppDB

    AppDB --> WasmEngine
    AppDB --> WriteQueue
    WriteQueue --> IDB
    AppDB <--> Broadcast

    WasmEngine -.Nạp qua CDN.-> SqlWasmCDN
    UI -.CSS / Fonts.-> GoogleFonts
    UI -.Icon SVG.-> FontAwesome
```

---

## 2. CƠ CHẾ SQLITE TRONG TRÌNH DUYỆT (SQL.JS WEBASSEMBLY)

### 2.1. sql.js là gì?
`sql.js` là bản biên dịch WebAssembly (Wasm) chính thức từ mã nguồn C của hệ quản trị cơ sở dữ liệu quan hệ **SQLite**. Nó cho phép thực thi toàn bộ cú pháp SQL chuẩn (DDL, DML, Transaction, Prepared Statements, Indexes, Triggers, Views) trực tiếp bên trong tiến trình JavaScript của trình duyệt mà không cần bất kỳ máy chủ nào.

### 2.2. Vòng đời khởi tạo CSDL (`AppDB.init()`):
1. **Tìm kiếm thư viện Wasm**: `db.js` tự động tải `sql-wasm.js` từ các mạng phân phối CDN uy tín (`cdnjs.cloudflare.com`, dự phòng bằng `cdn.jsdelivr.net`).
2. **Kiểm tra bộ nhớ IndexedDB**:
   - Truy vấn IndexedDB (`database: hkd_hiensoft`, `store: sqlite_store`, `key: hkd_hiensoft_sqlite_db`).
   - **Trường hợp đã có dữ liệu**: Khởi tạo phiên bản SQLite từ mảng nhị phân `Uint8Array(record.bytes)`. Kiểm tra và tự động cập nhật cấu trúc bảng (`ensureSchema`).
   - **Trường hợp lần đầu truy cập**: Tạo CSDL SQLite mới trong bộ nhớ, thực thi `SCHEMA_SQL` để tạo 8 bảng, nạp dữ liệu mẫu ban đầu (`SEED DATA`), sau đó xuất nhị phân và lưu vào IndexedDB.

---

## 3. CƠ CHẾ LƯU TRỮ BỀN VỮNG VÀ HÀNG ĐỢI GHI (WRITE QUEUE)

### 3.1. Thách thức:
SQLite WebAssembly chỉ tồn tại trên RAM trong phiên duyệt web. Nếu người dùng F5 hoặc tắt trình duyệt, toàn bộ dữ liệu trên RAM sẽ biến mất. Ngoài ra, việc ghi dữ liệu đồng thời từ nhiều thao tác có thể dẫn đến xung đột trạng thái (race conditions).

### 3.2. Giải pháp kỹ thuật:
1. **Chuyển đổi nhị phân sang IndexedDB**:
   - Khi có thao tác thêm/sửa/xóa, phương thức `db.export()` trích xuất toàn bộ cấu trúc CSDL thành một mảng nhị phân `Uint8Array`.
   - Mảng nhị phân này được ghi vào IndexedDB cùng với nhãn thời gian phiên bản (`rev: Date.now()`).
2. **Hàng đợi tuần tự (Write Queue Promise Chaining)**:
   - Tất cả các lệnh `AppDB.run()` và `AppDB.runBatch()` đều được xâu chuỗi thông qua một Promise toàn cục (`writeQueue`).
   - Mọi thao tác ghi phải chờ thao tác trước hoàn tất thành công mới được thực thi, đảm bảo tính toàn vẹn dữ liệu (ACID).
3. **Giao dịch theo lô (Batch Transactions)**:
   - Hỗ trợ câu lệnh `BEGIN TRANSACTION` / `COMMIT` / `ROLLBACK`. Nếu bất kỳ thao tác nào trong lô phát sinh lỗi, toàn bộ giao dịch sẽ tự động phục hồi về trạng thái cũ.

---

## 4. ĐỒNG BỘ ĐA TAB TỨC THỜI (BROADCASTCHANNEL API)

Khi quản trị viên chỉnh sửa nội dung dịch vụ, cấu hình Header hoặc duyệt liên hệ ở tab `admin.html`, khách hàng đang xem ở tab `index.html` hoặc `news.html` sẽ thấy dữ liệu thay đổi **ngay lập tức mà không cần phải tải lại trang**.

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Quản Trị Viên (Tab Admin)
    participant AdminDB as AppDB (Tab Admin)
    participant IDB as IndexedDB (Trình Duyệt)
    participant BC as BroadcastChannel (hkd_hiensoft_db_channel)
    participant PublicDB as AppDB (Tab Khách)
    actor Client as Khách Hàng (Tab Trang Chủ)

    Admin->>AdminDB: Cập nhật dịch vụ / bài viết
    AdminDB->>IDB: Ghi mảng byte nhị phân mới & rev: 171800001
    AdminDB->>BC: Gửi tin nhắn { type: 'db-changed', rev: 171800001 }
    BC->>PublicDB: Nhận thông báo db-changed
    PublicDB->>IDB: Đọc byte mới nhất & nạp vào SQLite instance
    PublicDB->>Client: Kích hoạt listeners -> Render lại giao diện tự động!
```

---

## 5. CƠ CHẾ AN TOÀN VÀ BẢO MẬT (SECURITY & SANITIZATION)

Mặc dù chạy ở phía Client, hệ thống thiết lập các lớp bảo vệ nghiêm ngặt:

1. **Chống tấn công XSS (Cross-Site Scripting)**:
   - Hàm `escapeHtml()` trong `utils.js` tự động chuyển đổi các ký tự nguy hiểm (`&`, `<`, `>`, `"`, `'`) thành mã thực thể HTML an toàn trước khi in vào DOM.
   - Hàm `sanitizeHtml()` sử dụng `<template>` parser nội tại của trình duyệt để tước bỏ toàn bộ các thẻ độc hại (`<script>`, `<style>`, `<iframe>`, `<object>`, `<embed>`) và các thuộc tính thực thi mã (như `onload`, `onclick`, `href="javascript:..."`).
2. **Lọc URL nhúng an toàn**:
   - Hàm `toMapEmbed()` chỉ chấp nhận domain bắt đầu bằng `https://www.google.com/maps` hoặc `https://maps.google.com/`. Mọi đường dẫn giả mạo khác sẽ bị loại bỏ.
   - Hàm `toYouTubeEmbed()` chuẩn hóa tất cả các định dạng link YouTube (watch, embed, short, live) thành link embed chuẩn bảo mật.
3. **Mã hóa băm mật khẩu quản trị (SHA-256)**:
   - Mật khẩu đăng nhập quản trị không bao giờ lưu dưới dạng văn bản thuần (plain text).
   - Hệ thống dùng `crypto.subtle.digest('SHA-256')` (kèm thuật toán JS SHA-256 fallback khi chạy ngoài ngữ cảnh HTTPS) để băm mật khẩu trước khi so sánh với CSDL.
4. **Cơ chế chống mất kết nối (Offline Static Fallback)**:
   - Nếu người dùng truy cập trong điều kiện mất kết nối Internet khiến CDN sql.js không thể tải về, hệ thống tự động kích hoạt chế độ **Dữ liệu tĩnh dự phòng (Seed Fallback)**, giúp website vẫn hiển thị giao diện và thông tin hoàn chỉnh mà không bị lỗi giao diện trắng.
