# PHẦN 3: THIẾT KẾ CƠ SỞ DỮ LIỆU SQLITE

> **Hệ quản trị CSDL**: SQLite 3 (Chạy trong trình duyệt qua WebAssembly sql.js)  
> **Lưu trữ nhị phân**: IndexedDB (`hkd_hiensoft` -> `sqlite_store` -> `hkd_hiensoft_sqlite_db`)  
> **Số lượng bảng**: 8 bảng quan hệ chuẩn hóa  

---

## 1. SƠ ĐỒ THỰC THỂ QUAN HỆ (ERD)

```mermaid
erDiagram
    company_info {
        INTEGER id PK
        TEXT company_name
        TEXT slogan
        TEXT phone
        TEXT hotline
        TEXT email
        TEXT address
        TEXT google_map_embed
        TEXT youtube_channel_url
        TEXT youtube_video_embed
        TEXT about_short
        TEXT about_story
        DATETIME updated_at
    }

    services {
        INTEGER id PK
        TEXT slug UK
        TEXT name
        TEXT icon
        TEXT summary
        TEXT content
        TEXT features_json
        INTEGER sort_order
        INTEGER is_active
        DATETIME created_at
        DATETIME updated_at
    }

    articles {
        INTEGER id PK
        TEXT slug UK
        TEXT title
        TEXT category
        TEXT thumbnail
        TEXT summary
        TEXT content
        TEXT author
        INTEGER views
        INTEGER is_published
        DATETIME created_at
        DATETIME updated_at
    }

    contacts {
        INTEGER id PK
        TEXT full_name
        TEXT phone
        TEXT email
        TEXT company_name
        INTEGER service_id FK
        TEXT message
        TEXT status
        TEXT notes
        DATETIME created_at
    }

    admin_auth {
        INTEGER id PK
        TEXT username UK
        TEXT password_hash
        TEXT role
        DATETIME last_login
    }

    site_settings {
        TEXT key PK
        TEXT value
        DATETIME updated_at
    }

    menu_items {
        INTEGER id PK
        TEXT label
        TEXT url
        TEXT type
        INTEGER sort_order
        INTEGER is_active
        INTEGER open_new_tab
        DATETIME created_at
        DATETIME updated_at
    }

    footer_links {
        INTEGER id PK
        TEXT label
        TEXT url
        INTEGER sort_order
        INTEGER is_active
        INTEGER open_new_tab
        DATETIME created_at
        DATETIME updated_at
    }

    services ||--o{ contacts : "được chọn trong"
```

---

## 2. ĐẶC TẢ CHI TIẾT CÁC BẢNG DỮ LIỆU (DATA DICTIONARY)

### 2.1. Bảng `company_info` (Thông tin công ty)
Lưu trữ thông tin doanh nghiệp hiển thị xuyên suốt trên website, các liên kết Google Maps và video YouTube.

| Tên Cột | Kiểu Dữ Liệu | Ràng Buộc | Ý Nghĩa / Mô Tả |
|:---|:---|:---|:---|
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Khóa chính tự tăng |
| `company_name` | `TEXT` | `NOT NULL DEFAULT 'HKD-HIENSOFT'` | Tên thương hiệu công ty |
| `slogan` | `TEXT` | `NULL` | Khẩu hiệu hoạt động |
| `phone` | `TEXT` | `NOT NULL` | Số điện thoại bàn / kinh doanh |
| `hotline` | `TEXT` | `NULL` | Số đường dây nóng kỹ thuật 24/7 |
| `email` | `TEXT` | `NOT NULL` | Địa chỉ email tiếp nhận thư |
| `address` | `TEXT` | `NOT NULL` | Địa chỉ trụ sở văn phòng |
| `google_map_embed` | `TEXT` | `NOT NULL` | URL mã nhúng bản đồ Google Maps iframe |
| `youtube_channel_url` | `TEXT` | `NULL` | Đường dẫn đến kênh YouTube chính thức |
| `youtube_video_embed` | `TEXT` | `NULL` | URL nhúng video giới thiệu năng lực (YouTube embed) |
| `about_short` | `TEXT` | `NULL` | Tóm tắt giới thiệu ngắn (dùng ở trang chủ & footer) |
| `about_story` | `TEXT` | `NULL` | Bài viết câu chuyện thương hiệu đầy đủ |
| `updated_at` | `DATETIME`| `DEFAULT (datetime('now','localtime'))` | Thời gian cập nhật sau cùng |

---

### 2.2. Bảng `services` (Dịch vụ cốt lõi)
Quản lý 4 dịch vụ cốt lõi của công ty: Hạ tầng, Mail server, Phát triển phần mềm theo yêu cầu, Outsource.

| Tên Cột | Kiểu Dữ Liệu | Ràng Buộc | Ý Nghĩa / Mô Tả |
|:---|:---|:---|:---|
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Khóa chính |
| `slug` | `TEXT` | `UNIQUE NOT NULL` | Đường dẫn tĩnh thân thiện (URL Slug) |
| `name` | `TEXT` | `NOT NULL` | Tên dịch vụ |
| `icon` | `TEXT` | `NOT NULL` | Lớp icon FontAwesome (vd: `fa-solid fa-server`) |
| `summary` | `TEXT` | `NOT NULL` | Tóm tắt ngắn gọn dịch vụ |
| `content` | `TEXT` | `NOT NULL` | Bài viết chi tiết (chấp nhận định dạng HTML) |
| `features_json` | `TEXT` | `NULL` | Chuỗi mảng JSON chứa các tính năng nổi bật |
| `sort_order` | `INTEGER` | `DEFAULT 0` | Thứ tự hiển thị ưu tiên |
| `is_active` | `INTEGER` | `DEFAULT 1` | Trạng thái hiển thị (1: Hiện, 0: Ẩn) |
| `created_at` | `DATETIME`| `DEFAULT (datetime('now','localtime'))` | Thời gian tạo |
| `updated_at` | `DATETIME`| `DEFAULT (datetime('now','localtime'))` | Thời gian cập nhật |

---

### 2.3. Bảng `articles` (Tin tức & Kiến thức công nghệ)
Quản lý các bài viết tin tức chia sẻ kiến thức công nghệ và hoạt động công ty.

| Tên Cột | Kiểu Dữ Liệu | Ràng Buộc | Ý Nghĩa / Mô Tả |
|:---|:---|:---|:---|
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Khóa chính |
| `slug` | `TEXT` | `UNIQUE NOT NULL` | URL Slug bài viết |
| `title` | `TEXT` | `NOT NULL` | Tiêu đề bài viết |
| `category` | `TEXT` | `NOT NULL` | Danh mục (`Hạ tầng`, `Mail Server`, `Phần mềm`, `Outsource`, `Tin doanh nghiệp`) |
| `thumbnail` | `TEXT` | `NOT NULL` | Đường dẫn ảnh đại diện (file SVG/WebP hoặc URL) |
| `summary` | `TEXT` | `NOT NULL` | Đoạn trích tóm tắt bài viết |
| `content` | `TEXT` | `NOT NULL` | Nội dung chi tiết bài viết (HTML) |
| `author` | `TEXT` | `DEFAULT 'HKD-HIENSOFT Tech Team'` | Tên tác giả |
| `views` | `INTEGER` | `DEFAULT 0` | Số lượt xem bài viết |
| `is_published` | `INTEGER` | `DEFAULT 1` | Trạng thái phát hành (1: Xuất bản, 0: Nháp) |
| `created_at` | `DATETIME`| `DEFAULT (datetime('now','localtime'))` | Ngày đăng bài |
| `updated_at` | `DATETIME`| `DEFAULT (datetime('now','localtime'))` | Ngày chỉnh sửa |

---

### 2.4. Bảng `contacts` (Yêu cầu tư vấn & Báo giá)
Lưu lại toàn bộ thông tin khách hàng điền vào biểu mẫu trên website.

| Tên Cột | Kiểu Dữ Liệu | Ràng Buộc | Ý Nghĩa / Mô Tả |
|:---|:---|:---|:---|
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Khóa chính |
| `full_name` | `TEXT` | `NOT NULL` | Họ và tên khách hàng |
| `phone` | `TEXT` | `NOT NULL` | Số điện thoại / Zalo liên hệ |
| `email` | `TEXT` | `NOT NULL` | Địa chỉ email khách hàng |
| `company_name` | `TEXT` | `NULL` | Tên công ty/tổ chức của khách hàng |
| `service_id` | `INTEGER` | `NULL` | Mã dịch vụ quan tâm (Khóa ngoại tham chiếu `services.id`) |
| `message` | `TEXT` | `NOT NULL` | Nội dung yêu cầu chi tiết của khách hàng |
| `status` | `TEXT` | `DEFAULT 'NEW'` | Trạng thái xử lý (`NEW`: Mới, `PROCESSING`: Đang liên hệ, `RESOLVED`: Đã xử lý xong, `CANCELLED`: Đã hủy) |
| `notes` | `TEXT` | `NULL` | Ghi chú nội bộ của quản trị viên |
| `created_at` | `DATETIME`| `DEFAULT (datetime('now','localtime'))` | Thời điểm gửi form |

---

### 2.5. Bảng `admin_auth` (Tài khoản quản trị)
Lưu trữ thông tin xác thực quản trị viên cổng CSM.

| Tên Cột | Kiểu Dữ Liệu | Ràng Buộc | Ý Nghĩa / Mô Tả |
|:---|:---|:---|:---|
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Khóa chính |
| `username` | `TEXT` | `UNIQUE NOT NULL` | Tên đăng nhập (Mặc định: `admin`) |
| `password_hash` | `TEXT` | `NOT NULL` | Chuỗi băm SHA-256 của mật khẩu (Mặc định: hash của `admin123`) |
| `role` | `TEXT` | `DEFAULT 'admin'` | Phân quyền vai trò (`admin`, `superadmin`) |
| `last_login` | `DATETIME`| `NULL` | Lần đăng nhập thành công gần nhất |

---

### 2.6. Bảng `site_settings` (Cấu hình tổng thể dạng Key-Value)
Lưu trữ linh hoạt các tham số cấu hình giao diện Header, Footer, mạng xã hội, nút bấm.

| Nhóm Cấu Hình | Khóa (`key`) | Giá Trị Mẫu (`value`) | Mô Tả Ý Nghĩa |
|:---|:---|:---|:---|
| **Header** | `header_logo` | `Images/logo.webp` | Đường dẫn ảnh logo công ty |
| | `header_brand_prefix` | `HKD-` | Tiền tố tên thương hiệu |
| | `header_brand_highlight` | `HIENSOFT` | Phần tên thương hiệu đổi màu nổi bật |
| | `header_tagline` | `IT Solutions` | Dòng chữ giới thiệu ngắn dưới logo |
| | `header_show_topbar` | `1` (Bật) / `0` (Tắt) | Ẩn/hiện thanh liên hệ trên cùng |
| | `header_sticky` | `1` (Bật) / `0` (Tắt) | Cố định header khi cuộn trang |
| | `header_cta_show` | `1` (Bật) / `0` (Tắt) | Ẩn/hiện nút Báo Giá |
| | `header_cta_text` | `Nhận Báo Giá` | Nhãn chữ trên nút CTA |
| | `header_cta_icon` | `fa-solid fa-file-invoice-dollar`| Icon trên nút CTA |
| | `header_login_show` | `1` (Bật) / `0` (Tắt) | Ẩn/hiện nút Đăng nhập CSM |
| | `header_login_text` | `Đăng nhập` | Nhãn chữ nút Đăng nhập |
| **Footer** | `footer_about` | (Trống -> lấy từ company_info) | Lời tự giới thiệu ngắn ở chân trang |
| | `footer_social_youtube_show`| `1` / `0` | Ẩn/hiện nút mạng xã hội YouTube |
| | `footer_social_facebook_show`| `1` / `0` | Ẩn/hiện nút mạng xã hội Facebook |
| | `footer_social_linkedin_show`| `1` / `0` | Ẩn/hiện nút mạng xã hội LinkedIn |
| | `footer_social_zalo_show` | `1` / `0` | Ẩn/hiện nút liên hệ Zalo |
| | `footer_services_show` | `1` / `0` | Ẩn/hiện cột Dịch Vụ ở chân trang |
| | `footer_links_show` | `1` / `0` | Ẩn/hiện cột Liên Kết Nhanh ở chân trang |
| | `footer_map_show` | `1` / `0` | Ẩn/hiện cột Bản Đồ ở chân trang |
| | `footer_copyright` | `© 2026 HKD-HIENSOFT...` | Bản quyền chân trang |
| | `footer_show_fab` | `1` / `0` | Ẩn/hiện cụm nút nổi Zalo, Hotline, Lên đầu trang |

---

### 2.7. Bảng `menu_items` (Menu điều hướng Header)
Quản lý các mục liên kết trên thanh điều hướng chính.

| Tên Cột | Kiểu Dữ Liệu | Ràng Buộc | Ý Nghĩa / Mô Tả |
|:---|:---|:---|:---|
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Khóa chính |
| `label` | `TEXT` | `NOT NULL` | Nhãn hiển thị menu (vd: `Trang Chủ`, `Dịch Vụ`) |
| `url` | `TEXT` | `NOT NULL` | Đường dẫn liên kết |
| `type` | `TEXT` | `DEFAULT 'link'` | `link`: liên kết thường; `services`: menu xổ xuống danh sách 4 dịch vụ tự động |
| `sort_order` | `INTEGER` | `DEFAULT 0` | Thứ tự sắp xếp từ trái qua phải |
| `is_active` | `INTEGER` | `DEFAULT 1` | 1: Hiển thị; 0: Tạm ẩn |
| `open_new_tab` | `INTEGER` | `DEFAULT 0` | 1: Mở tab mới (`target="_blank"`); 0: Cùng tab |

---

### 2.8. Bảng `footer_links` (Liên kết nhanh Footer)
Quản lý các liên kết hiển thị trong cột "Liên kết nhanh" ở chân trang.

| Tên Cột | Kiểu Dữ Liệu | Ràng Buộc | Ý Nghĩa / Mô Tả |
|:---|:---|:---|:---|
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Khóa chính |
| `label` | `TEXT` | `NOT NULL` | Tên liên kết (vd: `Chính Sách Bảo Mật`, `Quy Định Bảo Hành`) |
| `url` | `TEXT` | `NOT NULL` | Đường dẫn |
| `sort_order` | `INTEGER` | `DEFAULT 0` | Thứ tự sắp xếp từ trên xuống dưới |
| `is_active` | `INTEGER` | `DEFAULT 1` | 1: Hiển thị; 0: Tạm ẩn |
| `open_new_tab` | `INTEGER` | `DEFAULT 0` | 1: Mở tab mới; 0: Cùng tab |

---

## 3. HÀM TÙY BIẾN TRONG SQLITE: `vn_norm()`

SQLite mặc định không hỗ trợ tìm kiếm không phân biệt dấu tiếng Việt (`collation`). Do đó, trong file `js/db.js`, hệ thống đã đăng ký một hàm người dùng tùy biến (User-Defined Function) thông qua API của `sql.js`:

```javascript
instance.create_function('vn_norm', (value) => removeDiacritics(value));
```

Nhờ có hàm `vn_norm()`, hệ thống có thể thực thi các câu lệnh truy vấn tìm kiếm tiếng Việt cực kỳ linh hoạt ngay trong câu lệnh SQL:

```sql
SELECT * FROM articles 
WHERE is_published = 1 
  AND (vn_norm(title) LIKE '%ha tang%' 
       OR vn_norm(summary) LIKE '%ha tang%' 
       OR vn_norm(content) LIKE '%ha tang%');
```

Khi người dùng tìm kiếm chữ `"ha tang"` (không dấu), hệ thống vẫn so khớp chính xác các bài viết có tiêu đề `"Hạ Tầng"`.
