# PHẦN 1: TỔNG QUAN DỰ ÁN & ĐẶC TẢ NGHIỆP VỤ

> **Đề tài**: Xây dựng Website Doanh nghiệp và Hệ thống Quản trị Nội dung (CSM) HKD-HIENSOFT  
> **Mục tiêu**: Đồ án tốt nghiệp / Giải pháp phần mềm ứng dụng web hiện đại  
> **Thương hiệu**: HKD-HIENSOFT (IT Solutions & Software Development)

---

## 1. BỐI CẢNH VÀ LÝ DO CHỌN ĐỀ TÀI

Trong thời đại chuyển đổi số, các doanh nghiệp vừa và nhỏ (SME) đối mặt với nhu cầu cấp thiết về:
1. **Hạ tầng CNTT vững chắc**: Đảm bảo hệ thống máy chủ, lưu trữ và mạng nội bộ hoạt động ổn định 24/7 với cam kết SLA cao.
2. **Hệ thống Email chuyên nghiệp**: Sử dụng email theo tên miền riêng (`tenban@tencongty.com`), bảo mật danh tính doanh nghiệp và đạt tỷ lệ vào Inbox 99%.
3. **Phần mềm may đo theo quy trình riêng**: Khắc phục nhược điểm của các phần mềm đóng gói sẵn không đáp ứng được nghiệp vụ đặc thù.
4. **Đội ngũ nhân lực IT Outsource**: Linh hoạt bổ sung kỹ sư phần mềm chuyên môn cao mà không mất chi phí tuyển dụng và đào tạo cồng kềnh.

Dự án **HKD-HIENSOFT** được xây dựng nhằm mục tiêu giới thiệu toàn diện năng lực công nghệ, cung cấp kênh tiếp nhận yêu cầu báo giá/tư vấn tự động, đồng thời trang bị hệ thống quản trị nội dung CSM mạnh mẽ để chủ doanh nghiệp dễ dàng cập nhật dữ liệu.

---

## 2. CÁC SẢN PHẨM & DỊCH VỤ CỐT LÕI

Hệ thống tập trung giới thiệu và cung cấp 4 trụ cột dịch vụ công nghệ chính:

```mermaid
mindmap
  root((HKD-HIENSOFT))
    Hạ Tầng Doanh Nghiệp
      Máy chủ vật lý Dedicated Server
      Ảo hóa Proxmox VMware KVM
      Mạng nội bộ LAN WAN VPN
      Sao lưu tự động Disaster Recovery
    Mail Server Doanh Nghiệp
      Tên miền riêng doanh nghiệp
      Chuẩn hóa SPF DKIM DMARC PTR
      Bộ lọc Antispam & Antivirus đa tầng
      Webmail hiện đại & đồng bộ Outlook Mobile
    Phát Triển Phần Mềm
      Web App quản trị Mini ERP CRM HRM
      Ứng dụng di động iOS Android
      Tích hợp cổng thanh toán hóa đơn
      Mã nguồn may đo bảo hành 12 tháng
    Outsource & Gia Công IT
      Dự án trọn gói Fixed-Price
      Đội ngũ chuyên trách Dedicated Team
      Bảo trì tối ưu hệ thống hiện hữu
      Bảo mật thỏa thuận NDA & quy trình Agile
```

### Chi tiết 4 dịch vụ cốt lõi:
1. **Giải Pháp Hạ Tầng Doanh Nghiệp (`ha-tang`)**:
   - Tư vấn, thiết kế, triển khai máy chủ vật lý, cụm máy chủ ảo hóa Proxmox/VMware giúp tiết kiệm 40% chi phí phần cứng.
   - Thiết lập tường lửa bảo mật, giám sát mạng và hệ thống sao lưu dự phòng tự động.
2. **Hệ Thống Mail Server Doanh Nghiệp (`mail-server`)**:
   - Triển khai email theo tên miền riêng, cấu hình chuẩn hóa 100% các bản ghi xác thực quốc tế (SPF, DKIM, DMARC, PTR) chống rơi vào spam.
   - Di chuyển dữ liệu mượt mà từ Google Workspace, Microsoft 365, cPanel mà không gián đoạn liên lạc.
3. **Phát Triển Phần Mềm Theo Yêu Cầu (`phat-trien-phan-mem`)**:
   - Thiết kế và phát triển các phần mềm quản trị (ERP mini, CRM, HRM, kho vận) tối ưu theo đúng quy trình thực tế của từng khách hàng.
   - Bàn giao trọn gói mã nguồn, bảo hành kỹ thuật 12 tháng.
4. **Gia Công Phần Mềm & Outsource IT (`outsource`)**:
   - Cung cấp đội ngũ lập trình viên Frontend, Backend, DevOps, QA/QC theo mô hình dự án hoặc cho thuê nhân sự chuyên trách, giảm 50% chi phí vận hành cho đối tác.

---

## 3. NHẬN DIỆN THƯƠNG HIỆU & HỆ THỐNG MÀU SẮC

Dựa trên logo thương hiệu tại thư mục `Images/logo.webp`, hệ thống được thiết kế theo phong cách hiện đại, tông màu sáng (Light Theme), tạo cảm giác tin cậy, năng động và chuyên nghiệp:

| Yếu Tố | Mã Màu / Giá Trị | Ý Nghĩa Ứng Dụng |
|:---|:---|:---|
| **Màu chủ đạo (Primary)** | `#F46627` (Cam ánh lửa) | Đại diện cho sự nhiệt huyết, sáng tạo và năng động của đội ngũ kỹ sư. Dùng cho nút bấm chính, icon nổi bật, border active. |
| **Màu nhấn (Secondary)** | `#E5A823` (Vàng kim) | Tượng trưng cho chất lượng và giá trị gia tăng. Kết hợp tạo dải chuyển màu (`linear-gradient(135deg, #F46627, #E5A823)`). |
| **Nền trang chính (Body)** | `#F8FAFC` (Slate siêu nhẹ) | Mang lại cảm giác thanh thoát, dễ chịu cho mắt khi đọc tài liệu dài. |
| **Mặt phẳng bề mặt (Surface)**| `#FFFFFF` (Trắng tinh) | Dùng cho thẻ dịch vụ, bài viết, form biểu mẫu và modal hộp thoại. |
| **Chữ tiêu đề (Heading)** | `#0F172A` (Slate đậm) | Độ tương phản cao, sắc nét, dễ đọc trên màn hình độ phân giải cao. |
| **Chữ nội dung (Body text)** | `#334155` (Slate trung tính) | Tối ưu trải nghiệm đọc sách báo, tài liệu kỹ thuật. |
| **Font chữ tiêu đề** | `Be Vietnam Pro` | Font chữ chuẩn quốc tế tối ưu hóa xuất sắc cho hiển thị dấu tiếng Việt. |
| **Font chữ nội dung** | `Inter` | Font chữ công nghệ tiêu chuẩn, dễ đọc, cấu trúc hình học hiện đại. |

---

## 4. CÁC TRANG CÔNG KHAI CỦA WEBSITE

Hệ thống website bao gồm 6 trang hiển thị công khai dành cho khách hàng:

1. **Trang Chủ (`index.html`)**:
   - Thanh thông tin liên hệ đầu trang (Topbar: Hotline, Email, Giờ làm việc, Mạng xã hội).
   - Thanh điều hướng Header thông minh (Sticky Navbar, Logo, Menu đa cấp, Nút CTA Báo Giá, Nút Đăng Nhập).
   - Khối Banner Hero ấn tượng giới thiệu thông điệp cốt lõi cùng các chỉ số SLA 99.9%.
   - Khối thống kê thành tựu ấn tượng với hiệu ứng nhảy số tự động (Counter Animation).
   - Danh sách 4 dịch vụ cốt lõi dạng thẻ tương tác (Card Grid).
   - Phần giới thiệu ngắn câu chuyện thương hiệu và cam kết chất lượng.
   - Khối nhúng video YouTube giới thiệu năng lực công nghệ.
   - Tin tức công nghệ mới nhất.
   - Khối Banner Kêu gọi hành động (CTA Band) và Chân trang (Footer) 4 cột.
2. **Trang Về Chúng Tôi (`about.html`)**:
   - Câu chuyện hình thành và phát triển của HKD-HIENSOFT.
   - Sứ mệnh và Tầm nhìn chiến lược.
   - 4 Giá trị cốt lõi: Tận tâm (Dedication) - Chính xác (Precision) - Đột phá (Innovation) - Minh bạch (Transparency).
   - Năng lực công nghệ (Technology Stack) về hạ tầng mạng và phần mềm.
   - Cam kết chất lượng, thỏa thuận bảo mật NDA và chính sách bảo hành 12 tháng.
3. **Trang Tin Tức & Kiến Thức (`news.html`)**:
   - Thanh công cụ lọc bài viết theo danh mục (Filter Chips).
   - Ô tìm kiếm thời gian thực (Search Input) hỗ trợ gõ tiếng Việt có dấu hoặc không dấu.
   - Lưới danh sách bài viết phân trang tải thêm (Load More).
4. **Trang Chi Tiết Bài Viết (`news-detail.html`)**:
   - Nội dung bài viết chi tiết, định dạng văn bản chuẩn SEO, thông tin tác giả, ngày đăng, lượt xem.
   - Khối bài viết liên quan (Related Articles) cùng danh mục.
   - Khối kêu gọi liên hệ nhận tư vấn.
5. **Trang Chi Tiết Dịch Vụ (`service-detail.html`)**:
   - Giới thiệu chi tiết giải pháp, danh sách tính năng nổi bật (Features List).
   - Khung gửi yêu cầu nhận báo giá nhanh cho đúng dịch vụ đang xem.
6. **Trang Liên Hệ & Yêu Cầu Báo Giá (`contact.html`)**:
   - Thẻ thông tin địa chỉ văn phòng, hotline, email, thời gian làm việc.
   - Bản đồ Google Maps nhúng trực quan và nút dẫn đường thông minh.
   - Form gửi yêu cầu tư vấn/báo giá có tính năng kiểm tra dữ liệu nghiêm ngặt (Validation).

---

## 5. HỆ THỐNG QUẢN TRỊ NỘI DUNG (CSM PORTAL)

Trang quản trị **`admin.html`** cung cấp giải pháp quản trị toàn diện:
- Màn hình đăng nhập bảo mật với mật mã băm SHA-256.
- Bảng điều khiển Tổng quan (Dashboard) trực quan hóa dữ liệu thống kê.
- Phân hệ CRUD quản lý 4 dịch vụ cốt lõi.
- Phân hệ CRUD quản lý bài viết tin tức và kiến thức.
- Phân hệ quản lý và xử lý yêu cầu liên hệ từ khách hàng (chuyển đổi trạng thái Mới -> Đang xử lý -> Đã giải quyết).
- Phân hệ cấu hình giao diện động: Header, Menu điều hướng, Footer, Bản đồ Google Maps, Kênh YouTube.
- Phân hệ sao lưu (Export) và phục hồi (Import) cơ sở dữ liệu SQLite dạng file `.sqlite` tải về máy tính.
- Phân hệ quản trị tài khoản và đổi mật khẩu quản trị viên.
