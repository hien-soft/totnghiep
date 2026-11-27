# HKD-HIENSOFT - BỘ HỒ SƠ TÀI LIỆU KỸ THUẬT DỰ ÁN TỐT NGHIỆP

> **Dự án**: Website Doanh nghiệp & Hệ thống Quản trị Nội dung (CSM) HKD-HIENSOFT  
> **Kiến trúc**: Client-side Serverless Web Architecture  
> **Công nghệ**: HTML5, CSS3, Pure JavaScript (ES6+), SQLite (WebAssembly sql.js), IndexedDB  
> **Lĩnh vực hoạt động**: Hạ tầng mạng máy chủ, Mail Server doanh nghiệp, Phát triển phần mềm theo yêu cầu, IT Outsource.

---

## 📌 GIỚI THIỆU TỔNG QUAN

Dự án **HKD-HIENSOFT** là một hệ thống web portal hoàn chỉnh dành cho doanh nghiệp cung cấp giải pháp công nghệ thông tin. Điểm đột phá kỹ thuật cốt lõi của dự án là **kiến trúc hoàn toàn không phụ thuộc backend server (Zero-Backend / Serverless Web)**: toàn bộ cơ sở dữ liệu quan hệ **SQLite** được nhúng trực tiếp và vận hành ngay trong trình duyệt người dùng thông qua công nghệ **WebAssembly (sql.js)**, được lưu trữ bền vững nhị phân vào **IndexedDB**, và đồng bộ tức thời đa tab qua **BroadcastChannel API**.

Dự án đi kèm hệ thống quản trị nội dung **CSM (Content System Management)** trực quan, hỗ trợ đầy đủ các chức năng CRUD, quản lý cấu hình động Header/Footer, quản lý liên hệ khách hàng, và công cụ sao lưu/phục hồi file nhị phân `.sqlite`.

---

## 📂 MỤC LỤC TÀI LIỆU TỪNG PHẦN

Toàn bộ tài liệu kỹ thuật được phân chia thành các file Markdown chuyên sâu tương ứng với từng cấu phần của dự án:

| STT | File Tài Liệu | Nội Dung Chính |
|:---:|:---|:---|
| **01** | [01_TONG_QUAN_DU_AN.md](file:///d:/Dev/tot-nghiep/01_TONG_QUAN_DU_AN.md) | Bối cảnh doanh nghiệp, mục tiêu đề tài, 4 sản phẩm dịch vụ cốt lõi, yêu cầu chức năng & phi chức năng, nhận diện thương hiệu. |
| **02** | [02_KIEN_TRUC_VA_CONG_NGHE.md](file:///d:/Dev/tot-nghiep/02_KIEN_TRUC_VA_CONG_NGHE.md) | Kiến trúc tổng thể hệ thống, cơ chế SQLite Wasm + IndexedDB, luồng ghi đồng bộ Write Queue, BroadcastChannel đa tab, chính sách bảo mật XSS. |
| **03** | [03_THIET_KE_CO_SO_DU_LIEU.md](file:///d:/Dev/tot-nghiep/03_THIET_KE_CO_SO_DU_LIEU.md) | Thiết kế chi tiết 8 bảng SQLite (DDL, Data Dictionary, ràng buộc), hàm tìm kiếm tiếng Việt `vn_norm`, Seed Data ban đầu, quy trình Migration & Backup. |
| **04** | [04_GIAO_DIEN_NGUOI_DUNG_FRONTEND.md](file:///d:/Dev/tot-nghiep/04_GIAO_DIEN_NGUOI_DUNG_FRONTEND.md) | Thiết kế UI/UX, Design System (bảng màu, typography, responsive), cấu hình động Header & Footer, chi tiết 6 trang public (Home, About, News, Service, Contact...). |
| **05** | [05_HE_THONG_QUAN_TRI_CSM.md](file:///d:/Dev/tot-nghiep/05_HE_THONG_QUAN_TRI_CSM.md) | Đặc tả cổng quản trị CSM (`admin.html`), xác thực bảo mật SHA-256, 9 phân hệ quản trị (Dashboard, Dịch vụ, Tin tức, Liên hệ, Header, Footer, Cty/Map, Backup, Tài khoản). |
| **06** | [06_CHI_TIET_LOGIC_JAVASCRIPT.md](file:///d:/Dev/tot-nghiep/06_CHI_TIET_LOGIC_JAVASCRIPT.md) | Phân tích chi tiết mã nguồn: module tiện ích `utils.js`, lớp quản trị CSDL `db.js` (`window.AppDB`), logic tương tác `main.js` và logic quản trị `admin.js`. |
| **07** | [07_HUONG_DAN_CAI_DAT_VA_VAN_HANH.md](file:///d:/Dev/tot-nghiep/07_HUONG_DAN_CAI_DAT_VA_VAN_HANH.md) | Hướng dẫn khởi chạy dự án cục bộ (Live Server, Python HTTP), tài khoản quản trị mặc định, kịch bản kiểm thử (Test Cases), quy trình sao lưu và nghiệm thu. |

---

## 🏗️ CẤU TRÚC THƯ MỤC SOURCE CODE

```text
tot-nghiep/
│
├── 01_TONG_QUAN_DU_AN.md             # Tài liệu: Tổng quan dự án & nghiệp vụ
├── 02_KIEN_TRUC_VA_CONG_NGHE.md       # Tài liệu: Kiến trúc kỹ thuật & giải pháp
├── 03_THIET_KE_CO_SO_DU_LIEU.md       # Tài liệu: Lược đồ CSDL SQLite & Seed Data
├── 04_GIAO_DIEN_NGUOI_DUNG_FRONTEND.md # Tài liệu: Thiết kế giao diện Frontend
├── 05_HE_THONG_QUAN_TRI_CSM.md        # Tài liệu: Đặc tả phân hệ quản trị CSM
├── 06_CHI_TIET_LOGIC_JAVASCRIPT.md    # Tài liệu: Đặc tả mã nguồn JS & API
├── 07_HUONG_DAN_CAI_DAT_VA_VAN_HANH.md # Tài liệu: Hướng dẫn cài đặt & test cases
├── README.md                          # Tài liệu: Mục lục & giới thiệu hồ sơ
│
├── about.html                         # Trang Giới thiệu (Về Chúng Tôi)
├── admin.html                         # Cổng quản trị CSM (Content System Management)
├── contact.html                       # Trang Liên hệ & Form gửi yêu cầu tư vấn/báo giá
├── index.html                         # Trang chủ (Hero, Dịch vụ, Nổi bật, Video, Tin tức)
├── news.html                          # Trang danh sách Tin tức & Bộ lọc danh mục, tìm kiếm
├── news-detail.html                   # Trang chi tiết bài viết tin tức & bài liên quan
├── service-detail.html                # Trang chi tiết dịch vụ & danh sách tính năng
├── Các bước.docx                     # Nhật ký yêu cầu và tiến trình phát triển dự án
│
├── css/
│   ├── admin.css                      # Bộ CSS giao diện quản trị CSM Dashboard
│   └── style.css                      # Bộ CSS toàn bộ trang công khai (Design System)
│
├── js/
│   ├── admin.js                       # Logic xử lý giao diện quản trị CSM (CRUD, Modal, Auth)
│   ├── db.js                          # Quản lý SQLite WebAssembly (sql.js) & IndexedDB
│   ├── main.js                        # Logic trang công khai (Render dữ liệu, Form, Menu)
│   └── utils.js                       # Tiện ích dùng chung (XSS, Toast, Slug, Date, SHA-256)
│
└── Images/
    ├── logo.webp                      # Logo thương hiệu HKD-HIENSOFT
    └── news/                          # Thư mục ảnh đại diện bài viết tin tức
        ├── doanh-nghiep.svg           # Minh họa tin tức doanh nghiệp
        ├── ha-tang.svg                # Minh họa giải pháp hạ tầng mạng
        ├── mail-server.svg            # Minh họa hệ thống mail server
        ├── outsource.svg              # Minh họa dịch vụ outsource IT
        └── phan-mem.svg               # Minh họa phát triển phần mềm may đo
```

---

## ⚡ HƯỚNG DẪN KHỞI CHẠY NHANH

1. **Khởi chạy máy chủ Web tĩnh cục bộ** (yêu cầu để nạp file `.wasm` từ CDN và tránh chính sách chặn tệp cục bộ `file://`):
   ```bash
   # Cách 1: Sử dụng Python
   python -m http.server 8080

   # Cách 2: Sử dụng tiện ích Live Server trong VS Code / Antigravity IDE
   # Chuột phải vào index.html -> Open with Live Server
   ```
2. **Truy cập trang công khai**: `http://localhost:8080/index.html`
3. **Truy cập trang quản trị**: `http://localhost:8080/admin.html`
   - **Tài khoản**: `admin`
   - **Mật khẩu**: `admin123`
