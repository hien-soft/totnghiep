# PHẦN 4: THIẾT KẾ GIAO DIỆN NGƯỜI DÙNG (FRONTEND)

> **Công nghệ**: HTML5 ngữ nghĩa, CSS3 Custom Properties (Modern Grid & Flexbox), Vanilla JavaScript (ES6+)  
> **Mục tiêu**: Giao diện tông màu sáng, tốc độ tải tức thì, tương thích hoàn hảo mọi thiết bị di động (Mobile-First Responsive)  
> **Bộ mã nguồn**: `css/style.css`, `index.html`, `about.html`, `news.html`, `news-detail.html`, `service-detail.html`, `contact.html`

---

## 1. HỆ THỐNG THIẾT KẾ (DESIGN SYSTEM)

### 1.1. Bảng màu chuẩn mực (Color Palette)
Hệ thống sử dụng các biến CSS toàn cục (`:root`) định nghĩa tại `css/style.css`, đảm bảo tính đồng bộ và dễ bảo trì:

```css
:root {
  /* Màu thương hiệu trích xuất từ logo.webp */
  --color-primary: #F46627;          /* Cam thương hiệu chính */
  --color-primary-hover: #E05315;    /* Cam đậm khi di chuột */
  --color-primary-dark: #D35400;     /* Cam nhấn tối */
  --color-primary-light: #FFF3EC;    /* Nền cam nhạt cho icon/badge */
  --color-secondary: #E5A823;        /* Vàng kim bổ trợ */
  --gradient-brand: linear-gradient(135deg, #F46627 0%, #E5A823 100%);

  /* Hệ màu trung tính (Tông sáng - Light Theme) */
  --color-bg-body: #F8FAFC;          /* Nền chính trang web */
  --color-bg-surface: #FFFFFF;       /* Nền các thẻ Card / Box trắng */
  --color-bg-soft: #F1F5F9;          /* Nền phân đoạn xám nhẹ */
  --color-text-main: #0F172A;        /* Chữ tiêu đề đậm */
  --color-text-body: #334155;        /* Chữ văn bản thân bài */
  --color-text-muted: #64748B;       /* Chữ ghi chú phụ */
  --color-border: #E2E8F0;           /* Đường viền phân cách mỏng */

  /* Hệ màu trạng thái (Status Colors) */
  --color-success: #10B981;          /* Xanh lá - Thành công / Đã giải quyết */
  --color-warning: #F59E0B;          /* Vàng cam - Cảnh báo / Đang xử lý */
  --color-danger: #EF4444;           /* Đỏ - Lỗi / Yêu cầu bắt buộc */
  --color-info: #3B82F6;             /* Xanh dương - Thông tin / Bài mới */
}
```

### 1.2. Kiểu chữ & Typography
- **Tiêu đề (`Heading`)**: `Be Vietnam Pro`, font chữ hình học hiện đại, hiển thị sắc nét các dấu tiếng Việt phức tạp.
- **Thân bài (`Body`)**: `Inter`, hỗ trợ đọc lâu không mỏi mắt, hiển thị tối ưu trên màn hình Retina/High-DPI.
- **Tỷ lệ hiển thị chữ**:
  - H1 Hero: `2.75rem` (44px) - `3.25rem` (52px)
  - H2 Mục lớn: `2rem` (32px) - `2.25rem` (36px)
  - H3 Thẻ dịch vụ / tin tức: `1.25rem` (20px)
  - Đoạn văn bản chính: `1rem` (16px), line-height: `1.65`

### 1.3. Khoảng cách & Đổ bóng (Spacing & Shadows)
- Bán kính góc bo (`border-radius`):
  - Nút bấm: `8px` (`--radius-btn`)
  - Thẻ card: `16px` (`--radius-lg`)
  - Viên thuốc danh mục (Pill): `9999px` (`--radius-full`)
- Đổ bóng tầng (Elevation):
  - Card thường: `0 1px 3px rgba(0,0,0,0.06)`
  - Card khi hover: `0 12px 28px -4px rgba(244,102,39,0.14)` (Ánh sáng cam nhẹ nổi bật)

---

## 2. CẤU TRÚC HEADER VÀ FOOTER DỰNG ĐỘNG

Điểm ưu việt của dự án là **Header** và **Footer** không viết cứng (hardcode) trong file HTML, mà được hàm `renderHeader()` và `renderFooter()` trong `js/main.js` vẽ động từ bảng `site_settings`, `menu_items`, `footer_links` và `company_info`. Nhờ đó, quản trị viên có thể đổi số điện thoại, đổi logo, bật/tắt menu, thêm bớt liên kết ngay trong trang quản trị mà không cần sửa mã nguồn.

### 2.1. Cấu trúc Header:
1. **Topbar**:
   - Bên trái: Số điện thoại hotline, email công ty, giờ mở cửa.
   - Bên phải: Các icon mạng xã hội (YouTube, Facebook, LinkedIn).
   - Tự động ẩn trên màn hình di động nhỏ để tiết kiệm không gian.
2. **Main Navbar**:
   - **Logo & Thương hiệu**: `Images/logo.webp` + tiền tố `HKD-` + chữ nổi bật `HIENSOFT` + tagline `IT Solutions`.
   - **Menu điều hướng chính**: Tự động sinh từ `menu_items`. Hỗ trợ mục `Dịch Vụ` dạng Menu xổ xuống (Dropdown Menu) chứa đầy đủ danh sách 4 dịch vụ cốt lõi.
   - **Nút Đăng Nhập (`btn-login`)**: Hiển thị nút "Đăng nhập" dẫn về `admin.html`. Khi quản trị viên đã đăng nhập thành công trong phiên làm việc (`sessionStorage`), nút sẽ tự động đổi nhãn thành **"Trang quản trị"** kèm icon biểu đồ.
   - **Nút Nhận Báo Giá (`btn-quote`)**: Nút CTA màu cam nổi bật. Mặc định bấm vào sẽ kích hoạt Modal gửi yêu cầu báo giá nhanh.

### 2.2. Cấu trúc Footer (4 cột thông minh):
- **Cột 1 (Thương hiệu & Mạng xã hội)**: Logo, đoạn giới thiệu ngắn về sứ mệnh của công ty và hàng nút biểu tượng mạng xã hội (Kênh YouTube, Zalo, Facebook, LinkedIn).
- **Cột 2 (Dịch vụ)**: Danh sách liên kết nhanh dẫn đến 4 trang chi tiết dịch vụ.
- **Cột 3 (Liên kết nhanh)**: Các trang giới thiệu, tin tức, chính sách bảo mật, quy định bảo hành và đường dẫn vào trang quản trị.
- **Cột 4 (Bản đồ Google Maps)**: Iframe Google Maps tương tác hiển thị chính xác vị trí trụ sở văn phòng của công ty, cho phép phóng to/thu nhỏ trực tiếp.
- **Thanh bản quyền chân trang (Footer Bottom)**: Thông tin sở hữu trí tuệ và ghi chú công nghệ chạy 100% trên trình duyệt bằng SQLite WebAssembly.
- **Cụm nút nổi (Floating Action Buttons - FAB)**: Nằm cố định ở góc dưới bên phải gồm:
  - Nút Chat Zalo nhanh
  - Nút gọi Hotline khẩn cấp
  - Nút cuộn mượt về đầu trang (Back to Top) khi cuộn chuột qua 500px

---

## 3. CHI TIẾT CÁC TRANG HIỂN THỊ CÔNG KHAI

### 3.1. Trang Chủ (`index.html`)
- **Khối Hero**:
  - Dòng tiêu đề lớn: *"Giải Pháp Hạ Tầng Vững Chắc, Phần Mềm Đột Phá Doanh Nghiệp"*.
  - Đoạn mô tả cam kết thời gian hoạt động Uptime 99.9%.
  - 2 nút hành động chính: Khám phá dịch vụ & Gọi hotline.
  - 3 huy hiệu cam kết: Khảo sát miễn phí, Cam kết SLA 99.9%, Hỗ trợ 24/7.
  - Khối đồ họa động bên phải: Quả cầu logo phát sáng kèm các thẻ nổi lơ lửng (Floating Cards): *"Uptime 99.9%"*, *"Inbox 99%"*, *"500+ dự án"*.
- **Khối Thống Kê Số Liệu (Stats Counter)**:
  - Tự động đếm số từ 0 lên 10+ (Năm kinh nghiệm), 500+ (Dự án hoàn thành), 99.9% (Uptime), 98% (Hài lòng) bằng thuật toán Easing mượt mà khi người dùng cuộn đến vị trí đó.
- **Khối Lưới Dịch Vụ (`#services-grid`)**:
  - Hiển thị 4 thẻ dịch vụ với icon chuyên dụng, tóm tắt và nút xem chi tiết.
- **Khối Khám Phá Năng Lực (About Preview)**:
  - Bố cục chia đôi (Split layout): hình ảnh logo trích dẫn câu châm ngôn doanh nghiệp đối chiếu với danh sách cam kết chất lượng mã nguồn sạch và bảo mật NDA.
- **Khối Video YouTube Giới Thiệu**:
  - Tích hợp khung nhúng video 16:9 responsive (`#home-video`) lấy ID từ bảng `company_info`.
- **Khối Tin Tức Mới Nhất (`#latest-news`)**:
  - Lấy 3 bài viết công nghệ mới nhất từ CSDL kèm ảnh đại diện, danh mục và ngày đăng.
- **Khối Kêu Gọi Hành Động (CTA Band)**:
  - Dải banner màu cam gradient ấn tượng ở cuối trang giúp tăng tỷ lệ chuyển đổi khách hàng tiềm năng.

---

### 3.2. Trang Về Chúng Tôi (`about.html`)
- **Breadcrumb**: Thanh điều hướng nguồn gốc bài viết.
- **Câu chuyện thương hiệu (`#about-story`)**: Tự động liên kết dữ liệu từ trường `company_info.about_story`.
- **Sứ mệnh & Tầm nhìn (Mission & Vision)**: Trình bày dạng 2 khối thẻ đối xứng có biểu tượng tên lửa và con mắt chiến lược.
- **4 Giá trị cốt lõi (Core Values)**: Tận Tâm, Chính Xác, Đột Phá, Minh Bạch.
- **Năng lực công nghệ (Technology Stack)**:
  - Thẻ Hạ tầng: Linux (Ubuntu, CentOS, Rocky), Windows Server, Docker, Nginx, Proxmox, AWS, Cloudflare.
  - Thẻ Phần mềm: JavaScript, Python, PHP, C#, SQLite / MySQL / PostgreSQL, RESTful API.
- **Cam kết & Chính sách**: Cam kết SLA 99.9%, Thỏa thuận bảo mật thông tin NDA, Quy định bảo hành mã nguồn 12 tháng.

---

### 3.3. Trang Tin Tức (`news.html`)
- **Bộ lọc danh mục (Filter Chips)**: Các nút lọc bấm nhanh: *Tất cả*, *Kiến thức Hạ tầng*, *Bảo mật Mail Server*, *Xu hướng Phần mềm*, *Kinh nghiệm Outsource*, *Tin doanh nghiệp*.
- **Ô tìm kiếm thời gian thực (`#news-search`)**: Cho phép người dùng gõ từ khóa, tự động chuẩn hóa tiếng Việt qua hàm `vn_norm()` để lọc danh sách ngay lập tức.
- **Lưới bài viết phân trang**: Tự động hiển thị 6 bài viết mỗi trang kèm nút "Tải thêm bài viết" nếu còn dữ liệu.

---

### 3.4. Trang Chi Tiết Bài Viết (`news-detail.html`)
- Nhận diện bài viết qua tham số URL `?id=X`.
- Tự động cập nhật tiêu đề trang `document.title` theo tên bài viết.
- Tăng lượt xem bài viết tự động trong CSDL (sử dụng `sessionStorage` để không đếm trùng khi người dùng F5).
- Hiển thị bài viết chuẩn bài bản: Tiêu đề lớn, thông tin tác giả, ngày đăng, lượt xem, ảnh đại diện lớn và nội dung bài viết HTML.
- Khối bài viết liên quan (Related Articles) bên cột phải, ưu tiên lấy các bài cùng chuyên mục.

---

### 3.5. Trang Chi Tiết Dịch Vụ (`service-detail.html`)
- Nhận diện dịch vụ qua tham số URL `?slug=X` (ví dụ: `ha-tang`, `mail-server`, `phat-trien-phan-mem`, `outsource`).
- Hiển thị bài viết giới thiệu giải pháp toàn diện.
- Khối "Tính năng nổi bật": Tự động phân tích trường `features_json` từ CSDL và render thành danh sách các điểm mạnh kèm dấu tích xanh.
- Khung "Yêu cầu báo giá nhanh" tích hợp sẵn ở cột phải, tự động chọn sẵn dịch vụ hiện tại trong dropdown.

---

### 3.6. Trang Liên Hệ & Báo Giá (`contact.html`)
- Thẻ thông tin địa chỉ, hotline, email và giờ làm việc.
- Khung bản đồ Google Maps tương tác và nút liên kết chỉ đường thông minh mở ứng dụng Google Maps.
- Biểu mẫu gửi yêu cầu tư vấn (`#contact-form`):
  - Kiểm tra tính hợp lệ dữ liệu ngay khi nhập (Real-time Validation) cho Họ tên, Số điện thoại (chuẩn định dạng Việt Nam), Email hợp lệ, Nội dung tối thiểu 10 ký tự.
  - Ngăn chặn bot spam tự động bằng trường bẫy ẩn (Honeypot field).
  - Khi gửi thành công: Lưu bản ghi vào bảng `contacts` trong SQLite với trạng thái `NEW`, hiện thông báo Toast chúc mừng và chuyển biểu mẫu sang màn hình thành công (`#form-success`).
