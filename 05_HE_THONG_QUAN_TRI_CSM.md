# PHẦN 5: HỆ THỐNG QUẢN TRỊ NỘI DUNG (CSM PORTAL)

> **Cổng truy cập**: `admin.html`  
> **Logic điều khiển**: `js/admin.js`  
> **Giao diện**: `css/admin.css`  
> **Kiến trúc quản trị**: Single Page Application (SPA) trên trình duyệt, không cần tải lại trang khi chuyển phân hệ  
> **Cơ chế xác thực**: Mật mã băm bảo mật SHA-256 lưu trong bảng `admin_auth`, phiên làm việc `sessionStorage`

---

## 1. MÀN HÌNH ĐĂNG NHẬP & BẢO MẬT XÁC THỰC

### 1.1. Luồng đăng nhập an toàn:
1. Người dùng truy cập `admin.html`. Hệ thống hiển thị màn hình nạp SQLite WebAssembly (`#loading-screen`).
2. Kiểm tra token phiên làm việc `sessionStorage.getItem('hkd_admin_token')`.
   - **Nếu hợp lệ**: Tự động chuyển thẳng vào giao diện quản trị (`#admin-app`).
   - **Nếu chưa đăng nhập**: Hiển thị thẻ đăng nhập trung tâm (`#login-screen`).
3. Khi người dùng nhập tên đăng nhập và mật khẩu:
   - Hệ thống lấy chuỗi mật khẩu người dùng nhập và băm bằng thuật toán **SHA-256**:
     ```javascript
     const hash = await window.HKD.sha256(password);
     ```
   - Thực hiện câu lệnh truy vấn có tham số hóa chống SQL Injection:
     ```sql
     SELECT id, username, role FROM admin_auth 
     WHERE username = ? AND password_hash = ?
     ```
   - **Nếu trùng khớp**: Cập nhật thời gian `last_login`, tạo token phiên lưu vào `sessionStorage`, đóng màn hình đăng nhập và tải giao diện quản trị viên.
   - **Nếu sai**: Báo lỗi và làm nổi bật trường nhập liệu.

### 1.2. Tài khoản quản trị mặc định:
- **Tên đăng nhập**: `admin`
- **Mật khẩu ban đầu**: `admin123`  
  *(Mã băm SHA-256 lưu trong CSDL: `240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9`)*

---

## 2. KIẾN TRÚC ĐIỀU HƯỚNG SPA (SINGLE PAGE APPLICATION)

Bên trong giao diện quản trị, thanh bên trái (Sidebar) chứa danh sách 9 phân hệ chức năng. Khi người dùng bấm vào các mục, hàm `navigate(viewName)` sẽ thay đổi trạng thái URL hash (ví dụ: `#services`, `#articles`), cập nhật tiêu đề thanh trên cùng (`#view-title`) và kích hoạt hàm render tương ứng mà không hề tải lại trang:

```mermaid
graph LR
    Nav[Sidebar Navigation] --> Dashboard[1. Tổng Quan]
    Nav --> Services[2. Quản Lý Dịch Vụ]
    Nav --> Articles[3. Quản Lý Tin Tức]
    Nav --> Contacts[4. Yêu Cầu Liên Hệ]
    Nav --> HeaderConfig[5. Cấu Hình Header & Menu]
    Nav --> FooterConfig[6. Cấu Hình Footer]
    Nav --> CompanyConfig[7. Cấu Hình Cty, Map & YouTube]
    Nav --> BackupDB[8. Sao Lưu & Phục Hồi CSDL]
    Nav --> Account[9. Tài Khoản Quản Trị]
```

---

## 3. CHI TIẾT 9 PHÂN HỆ QUẢN TRỊ NỘI DUNG

### 3.1. Phân hệ 1: Tổng Quan (`dashboard`)
- **4 Thẻ số liệu thống kê (KPI Cards)**:
  - Tổng số dịch vụ đang hoạt động.
  - Tổng số bài viết tin tức đã xuất bản.
  - Tổng số yêu cầu liên hệ từ khách hàng (làm nổi bật số liên hệ Mới chưa xử lý bằng huy hiệu màu đỏ).
  - Dung lượng file SQLite hiện tại trong IndexedDB (tính theo KB/MB).
- **Phím tắt thao tác nhanh (Quick Actions)**:
  - Thêm dịch vụ mới
  - Viết bài tin tức mới
  - Xem danh sách liên hệ cần xử lý
  - Tải file sao lưu CSDL về máy
- **Bảng liên hệ gần đây**: Hiển thị 5 liên hệ mới nhất kèm menu đổi trạng thái xử lý nhanh.
- **Khối thông tin hệ thống**: Hiển thị trạng thái SQLite WebAssembly, engine lưu trữ IndexedDB, kênh đồng bộ BroadcastChannel và thời điểm cập nhật mới nhất.

---

### 3.2. Phân hệ 2: Quản Lý Dịch Vụ (`services`)
- **Chức năng**: Quản trị danh mục 4 dịch vụ cốt lõi của công ty.
- **Danh sách bảng**:
  - Cột: Thứ tự, Biểu tượng icon, Tên dịch vụ, Đường dẫn Slug, Trạng thái (Bật/Tắt), Thao tác (Sửa, Xóa).
- **Hộp thoại Modal Thêm / Chỉnh sửa dịch vụ**:
  - *Tên dịch vụ*: Nhập tên dịch vụ. Nút "Tạo slug tự động" hỗ trợ chuyển đổi tiếng Việt có dấu sang slug chuẩn (ví dụ: `"Mail Server Doanh Nghiệp"` -> `"mail-server-doanh-nghiep"`).
  - *Icon FontAwesome*: Cho phép nhập tên icon (vd: `fa-solid fa-server`).
  - *Tóm tắt ngắn*: Mô tả cô đọng hiển thị ngoài trang chủ.
  - *Nội dung chi tiết*: Soạn thảo bài viết giới thiệu giải pháp (hỗ trợ các thẻ HTML `<h3>`, `<p>`, `<ul>`, `<li>`).
  - *Danh sách tính năng nổi bật (Features)*: Cho phép thêm/xóa động từng dòng tính năng, hệ thống tự động đóng gói thành mảng JSON lưu vào cột `features_json`.
  - *Thứ tự sắp xếp* và *Trạng thái kích hoạt*.

---

### 3.3. Phân hệ 3: Quản Lý Bài Viết Tin Tức (`articles`)
- **Chức năng**: Soạn thảo, biên tập và phân loại tin tức, kiến thức công nghệ.
- **Bộ lọc & Tìm kiếm**:
  - Lọc theo danh mục: *Hạ tầng*, *Mail Server*, *Phần mềm*, *Outsource*, *Tin doanh nghiệp*.
  - Ô tìm kiếm tiêu đề bài viết thời gian thực.
- **Danh sách bảng**:
  - Ảnh đại diện thu nhỏ (Thumbnail preview).
  - Tiêu đề bài viết và chuyên mục.
  - Tác giả, số lượt xem, ngày đăng.
  - Nút chuyển nhanh trạng thái Đã xuất bản (Published) / Bản nháp (Draft).
- **Hộp thoại Modal Soạn thảo**:
  - Tiêu đề và Slug URL.
  - Lựa chọn danh mục chuyên môn.
  - Đường dẫn ảnh đại diện (chấp nhận ảnh trong thư mục `Images/news/` hoặc URL ngoài).
  - Tóm tắt và Nội dung bài viết chi tiết.
  - Người viết bài và số lượt xem tùy chỉnh.

---

### 3.4. Phân hệ 4: Quản Lý Yêu Cầu Liên Hệ (`contacts`)
- **Chức năng**: Theo dõi khách hàng tiềm năng gửi form báo giá/tư vấn từ website.
- **Bộ lọc trạng thái**:
  - *Tất cả*, *Chưa xử lý (NEW)*, *Đang liên hệ (PROCESSING)*, *Đã giải quyết (RESOLVED)*, *Đã hủy (CANCELLED)*.
- **Danh sách bảng**:
  - Ngày giờ gửi, Họ tên khách hàng, Số điện thoại, Email, Tên công ty, Dịch vụ quan tâm, Trạng thái xử lý dạng huy hiệu màu sắc.
- **Hộp thoại Chi tiết Yêu cầu (Detail Modal)**:
  - Xem toàn văn nội dung yêu cầu của khách hàng.
  - Tự động tra cứu tên dịch vụ tương ứng từ bảng `services`.
  - Dropdown cập nhật trạng thái xử lý đơn hàng.
  - Khung nhập **Ghi chú nội bộ (`notes`)** để chuyên viên ghi lại lịch sử gọi điện trao đổi với khách.
  - Nút xuất dữ liệu ra file Excel/CSV hoặc xóa liên hệ rác.

---

### 3.5. Phân hệ 5: Cấu Hình Header & Menu Điều Hướng (`header`)
- **Cấu hình thương hiệu Header**:
  - Đường dẫn ảnh logo công ty (`header_logo`).
  - Tiền tố thương hiệu (`header_brand_prefix`: mặc định `HKD-`).
  - Tên nổi bật thương hiệu (`header_brand_highlight`: mặc định `HIENSOFT`).
  - Tagline ngắn gọn (`header_tagline`: `IT Solutions`).
  - Bật/Tắt thanh Topbar trên cùng (`header_show_topbar`).
  - Bật/Tắt chế độ Header dính khi cuộn trang (`header_sticky`).
- **Cấu hình nút Báo Giá (CTA Button)**:
  - Bật/Tắt nút Báo Giá (`header_cta_show`).
  - Nhãn nút (`header_cta_text`: mặc định `Nhận Báo Giá`).
  - Icon nút (`header_cta_icon`).
  - Liên kết tùy chỉnh (để trống sẽ mở Modal gửi form liên hệ).
- **Cấu hình nút Đăng Nhập (`header_login_show`)**:
  - Bật/Tắt nút Đăng nhập hiển thị trên Header.
  - Nhãn chữ và Icon nút Đăng nhập.
- **Quản lý Menu điều hướng chính (`menu_items`)**:
  - Bảng danh sách các mục menu hiển thị trên Header.
  - Hỗ trợ Thêm, Sửa, Xóa, Sắp xếp thứ tự (`sort_order`).
  - Kiểu menu: `link` (liên kết thông thường) hoặc `services` (tự động biến thành menu xổ xuống chứa 4 dịch vụ cốt lõi).

---

### 3.6. Phân hệ 6: Cấu Hình Footer (`footer`)
- **Cấu hình nội dung cột 1**:
  - Đoạn giới thiệu ngắn về công ty ở chân trang (nếu để trống sẽ tự lấy từ thông tin công ty).
  - Tùy chọn Bật/Tắt và nhập link riêng cho 4 nút mạng xã hội: YouTube, Facebook, LinkedIn, Zalo.
- **Tùy biến hiển thị các cột**:
  - Bật/Tắt và đổi tiêu đề cột Dịch Vụ (`footer_services_show`, `footer_services_title`).
  - Bật/Tắt và đổi tiêu đề cột Liên Kết Nhanh (`footer_links_show`, `footer_links_title`).
  - Bật/Tắt và đổi tiêu đề cột Bản Đồ (`footer_map_show`, `footer_map_title`).
- **Quản lý các liên kết trong cột Liên Kết Nhanh (`footer_links`)**:
  - Thêm, Sửa, Xóa các liên kết (Về Chúng Tôi, Tin Tức, Chính Sách Bảo Mật, Quy Định Bảo Hành...).
- **Cấu hình Bản quyền & Nút nổi FAB**:
  - Dòng bản quyền (`footer_copyright`).
  - Ghi chú chân trang (`footer_bottom_note`).
  - Bật/Tắt cụm nút tròn nổi liên hệ Zalo, Gọi hotline và Lên đầu trang (`footer_show_fab`).

---

### 3.7. Phân hệ 7: Cấu Hình Công Ty, Bản Đồ & YouTube (`company`)
- **Biểu mẫu chỉnh sửa bảng `company_info`**:
  - Tên công ty, Slogan hoạt động.
  - Số điện thoại kinh doanh, Hotline kỹ thuật 24/7.
  - Email tiếp nhận thư liên hệ và báo giá.
  - Địa chỉ trụ sở văn phòng.
- **Cấu hình Bản đồ Google Maps**:
  - Cho phép dán mã nhúng `<iframe src="...">` hoặc dán thẳng đường dẫn URL Google Maps. Hệ thống tự động trích xuất link nhúng chuẩn qua hàm `toMapEmbed()`.
- **Cấu hình Kênh YouTube & Video năng lực**:
  - URL kênh YouTube chính thức.
  - Link video YouTube giới thiệu công ty (chấp nhận mọi định dạng: link thường `watch?v=...`, link rút gọn `youtu.be/...`, link nhúng `embed/...` hoặc link YouTube Shorts). Hệ thống tự động chuyển thành định dạng embed chuẩn an toàn.
- **Giới thiệu công ty**:
  - Đoạn tóm tắt ngắn (`about_short`).
  - Bài viết câu chuyện thương hiệu đầy đủ (`about_story`).

---

### 3.8. Phân hệ 8: Sao Lưu & Phục Hồi CSDL (`backup`)
- **Thống kê dung lượng & bản ghi**:
  - Hiển thị dung lượng file CSDL SQLite hiện tại (byte / KB).
  - Thống kê chi tiết số lượng dòng dữ liệu trong từng bảng (`company_info`, `services`, `articles`, `contacts`, `site_settings`, `menu_items`, `footer_links`, `admin_auth`).
- **Xuất file CSDL (Export Database)**:
  - Bấm nút "Tải file CSDL (.sqlite)" để tải trực tiếp file nhị phân `hkd_hiensoft.sqlite` về ổ cứng máy tính. File này có thể mở được bằng các công cụ chuẩn như **DB Browser for SQLite**, **DBeaver** hoặc dòng lệnh `sqlite3`.
- **Nhập file CSDL (Import Database)**:
  - Chọn một file `.sqlite`, `.db` từ máy tính để nạp đè vào hệ thống.
  - Hệ thống kiểm tra chữ ký định dạng đầu file (`SQLite format 3`) và chạy hàm `ensureSchema()` để đảm bảo tương thích cấu trúc trước khi ghi đè vào IndexedDB.
- **Khôi phục dữ liệu gốc (Reset to Defaults)**:
  - Cho phép quản trị viên hoàn tác toàn bộ hệ thống về trạng thái ban đầu của nhà phát triển (Seed Data) sau khi xác nhận qua hộp thoại an toàn.

---

### 3.9. Phân hệ 9: Tài Khoản Quản Trị (`account`)
- Xem thông tin tài khoản hiện tại (Tên đăng nhập, Quyền hạn vai trò).
- **Đổi tên đăng nhập**: Kiểm tra tính duy nhất trong bảng `admin_auth`.
- **Đổi mật khẩu**:
  - Bắt buộc nhập mật khẩu hiện tại (được băm SHA-256 để kiểm tra tính chính xác).
  - Nhập mật khẩu mới (tối thiểu 6 ký tự) và xác nhận lại mật khẩu mới.
  - Khi đổi thành công, hệ thống băm mật khẩu mới và cập nhật vào bảng `admin_auth`.
