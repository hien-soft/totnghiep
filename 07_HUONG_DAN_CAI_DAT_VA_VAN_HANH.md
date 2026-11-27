# PHẦN 7: HƯỚNG DẪN CÀI ĐẶT, VẬN HÀNH & KỊCH BẢN KIỂM THỬ

> **Dành cho**: Giảng viên hướng dẫn, Hội đồng chấm tốt nghiệp, Kỹ sư triển khai và Quản trị viên hệ thống  
> **Dự án**: Website Doanh nghiệp & Hệ thống Quản trị Nội dung (CSM) HKD-HIENSOFT  

---

## 1. YÊU CẦU MÔI TRƯỜNG VÀ CÀI ĐẶT

### 1.1. Yêu cầu hệ thống:
- **Hệ điều hành**: Windows 10/11, macOS hoặc Linux.
- **Trình duyệt khuyến nghị**: Google Chrome, Microsoft Edge, Mozilla Firefox hoặc Safari phiên bản mới (hỗ trợ WebAssembly và IndexedDB).
- **Môi trường chạy**: Cần một máy chủ web tĩnh cục bộ để nạp các module WebAssembly (`.wasm`) từ CDN mà không bị chặn bởi chính sách CORS của giao thức `file:///`.

### 1.2. Các cách khởi chạy dự án:

#### Cách 1: Sử dụng Python (Đơn giản & Phổ biến nhất)
Mở cửa sổ dòng lệnh (Terminal / PowerShell), chuyển đến thư mục dự án và chạy:
```bash
cd d:\Dev\tot-nghiep
python -m http.server 8080
```
Sau đó mở trình duyệt truy cập:
- Trang công khai: `http://localhost:8080/index.html`
- Trang quản trị CSM: `http://localhost:8080/admin.html`

#### Cách 2: Sử dụng tiện ích Live Server (VS Code / Antigravity IDE)
1. Cài đặt tiện ích mở rộng **Live Server** (của tác giả Ritwick Dey).
2. Chuột phải vào tệp `index.html` trong cây thư mục và chọn **"Open with Live Server"**.
3. Hệ thống sẽ tự động mở trang web trên cổng mặc định `http://127.0.0.1:5500/index.html`.

#### Cách 3: Sử dụng Node.js `http-server` hoặc `serve`
```bash
npx serve .
# Hoặc
npx http-server -p 8080
```

---

## 2. THÔNG TIN ĐĂNG NHẬP & TÀI KHOẢN MẶC ĐỊNH

Khi truy cập vào cổng quản trị CSM (`admin.html`), sử dụng thông tin đăng nhập ban đầu:

| Thông Tin | Giá Trị Mặc Định | Ghi Chú |
|:---|:---|:---|
| **Đường dẫn quản trị** | `admin.html` | Có nút truy cập nhanh trên Header website |
| **Tên đăng nhập** | `admin` | Lưu trong bảng `admin_auth` |
| **Mật khẩu ban đầu** | `admin123` | Mã băm SHA-256 an toàn trong SQLite |
| **Quyền hạn vai trò** | `superadmin` | Toàn quyền cấu hình và quản trị dữ liệu |

> [!TIP]
> Ngay sau khi đăng nhập thành công lần đầu tiên, quản trị viên nên truy cập vào phân hệ **"Tài Khoản"** trên thanh menu bên trái để đổi mật khẩu quản trị nhằm đảm bảo an toàn tuyệt đối.

---

## 3. KỊCH BẢN KIỂM THỬ CHỨC NĂNG (TEST CASES)

Dưới đây là bảng kịch bản kiểm thử nghiệm thu chi tiết các tính năng của hệ thống:

| Mã TC | Phân Hệ Kiểm Thử | Các Bước Thực Hiện | Kết Quả Mong Đợi (Pass) |
|:---:|:---|:---|:---|
| **TC-01** | Khởi động & Nạp CSDL | Mở `index.html` lần đầu trên trình duyệt mới. | Trình duyệt nạp sql.js Wasm, tạo 8 bảng và nạp Seed Data vào IndexedDB. Hiển thị banner sẵn sàng. |
| **TC-02** | Hiệu ứng đếm số (Stats) | Cuộn trang chủ xuống khu vực Thống kê (Stats). | Số 10+, 500+, 99.9%, 98% tự động chạy hiệu ứng đếm số mượt mà từ 0 đến đích. |
| **TC-03** | Tìm kiếm tin tức không dấu | Mở `news.html`, gõ từ khóa `"ha tang"` vào ô tìm kiếm. | Hệ thống sử dụng hàm `vn_norm()` lọc và hiển thị bài viết *"Tầm Quan Trọng Của Việc Quy Hoạch Hạ Tầng Mạng"*. |
| **TC-04** | Gửi form tư vấn / báo giá | Mở `contact.html`, điền tên, số điện thoại, email và nội dung, nhấn "Gửi Yêu Cầu". | Form được kiểm tra hợp lệ, thông báo Toast hiện lên, dữ liệu được ghi vào bảng `contacts` với trạng thái `NEW`. |
| **TC-05** | Đăng nhập cổng CSM | Truy cập `admin.html`, nhập `admin` / `admin123`. | Hệ thống băm SHA-256, so khớp chính xác, lưu token vào `sessionStorage` và mở giao diện Dashboard. |
| **TC-06** | Thêm dịch vụ mới | Vào phân hệ `Quản Lý Dịch Vụ`, bấm `Thêm dịch vụ`, nhập tên, bấm `Tạo slug`, nhập tóm tắt và lưu. | Bảng danh sách dịch vụ cập nhật thêm dòng mới; mở tab `index.html` thấy dịch vụ mới xuất hiện ngay lập tức. |
| **TC-07** | Đồng bộ đa tab (Broadcast) | Mở song song 2 tab: Tab 1 `admin.html`, Tab 2 `index.html`. Ở Tab 1 sửa số hotline công ty rồi lưu. | Tab 2 lập tức đổi số hotline trên Header/Footer mà không cần bấm F5 tải lại trang. |
| **TC-08** | Xuất & Nhập file CSDL | Vào phân hệ `Sao Lưu CSDL`, bấm `Tải file CSDL (.sqlite)`. | Trình duyệt tải về file `hkd_hiensoft.sqlite`. File có thể mở và đọc dữ liệu bình thường bằng phần mềm DB Browser for SQLite. |
| **TC-09** | Cấu hình Header & Menu | Vào phân hệ `Cấu Hình Header`, đổi tiền tố thương hiệu thành `HKD-TECH` và lưu. | Thanh điều hướng Header trên toàn bộ website lập tức đổi thành thương hiệu mới. |
| **TC-10** | Xử lý yêu cầu liên hệ | Vào phân hệ `Yêu Cầu Liên Hệ`, bấm xem chi tiết khách hàng gửi ở TC-04, đổi trạng thái sang `RESOLVED` và lưu ghi chú. | Trạng thái chuyển sang huy hiệu màu xanh lá `Đã giải quyết`, số đếm liên hệ mới trên thanh sidebar tự động giảm đi 1. |

---

## 4. XỬ LÝ SỰ CỐ THƯỜNG GẶP (TROUBLESHOOTING)

### 4.1. Mở file HTML trực tiếp bị báo lỗi kết nối CSDL:
- **Hiện tượng**: Bấm đúp trực tiếp vào file `index.html` (đường dẫn bắt đầu bằng `file:///...`) thì thấy thanh thông báo vàng *"CSDL hoạt động ở chế độ dữ liệu mẫu"*.
- **Nguyên nhân**: Chính sách bảo mật của các trình duyệt hiện đại (Chrome/Edge/Firefox) chặn các yêu cầu nạp file nhị phân WebAssembly thông qua giao thức tệp `file://`.
- **Khắc phục**: Khởi chạy bằng máy chủ web tĩnh cục bộ như đã hướng dẫn ở Mục 1 (sử dụng Python `http.server` hoặc tiện ích Live Server).

### 4.2. Quên mật khẩu quản trị viên CSM:
- **Cách khắc phục**:
  1. Vào trang `admin.html`.
  2. Bấm vào liên kết chân trang hoặc mở công cụ nhà phát triển (F12 -> tab Console) và gõ lệnh:
     ```javascript
     window.AppDB.resetDefaults().then(() => location.reload());
     ```
  3. Thao tác này sẽ đặt lại toàn bộ hệ thống về dữ liệu mẫu chuẩn ban đầu với tài khoản `admin` và mật khẩu `admin123`.

### 4.3. Dữ liệu giữa các tab không tự đồng bộ:
- **Nguyên nhân**: Người dùng đang mở website ở chế độ duyệt web ẩn danh (Incognito Mode) của một số trình duyệt chặn `BroadcastChannel API`.
- **Khắc phục**: Chạy website ở chế độ trình duyệt tiêu chuẩn.

---

## 5. HƯỚNG PHÁT TRIỂN & MỞ RỘNG (FUTURE ENHANCEMENTS)

Hệ thống sở hữu nền tảng kiến trúc vững chắc, có thể dễ dàng mở rộng trong tương lai:
1. **Đồng bộ hóa đám mây (Cloud Sync)**: Bổ sung module đồng bộ định kỳ tệp nhị phân SQLite lên các kho lưu trữ đám mây như Cloudflare R2, AWS S3 hoặc Google Drive API.
2. **Trình soạn thảo văn bản phong phú (WYSIWYG Rich Editor)**: Tích hợp thư viện soạn thảo bài viết trực quan (như TinyMCE hoặc Quill.js) vào modal viết bài tin tức của trang CSM.
3. **Tích hợp cổng thanh toán trực tuyến**: Kết nối API quét mã QR động VNPay / VietQR tự động tạo hóa đơn tạm tính cho khách hàng đặt mua gói dịch vụ Mail Server hoặc Hạ tầng.
4. **Hệ thống PWA (Progressive Web App)**: Cung cấp file `manifest.json` và `service-worker.js` để người dùng có thể cài đặt website HKD-HIENSOFT như một ứng dụng độc lập trên điện thoại thông minh Android và iOS.
