/**
 * HKD-HIENSOFT - Module CSDL SQLite chạy trong trình duyệt (sql.js / WebAssembly)
 *
 * - Nạp sql.js từ CDN (cdnjs, dự phòng jsDelivr).
 * - Lưu file SQLite nhị phân (Uint8Array) vào IndexedDB, khóa "hkd_hiensoft_sqlite_db".
 * - Lần đầu chạy: tạo bảng + nạp Seed Data.
 * - Đồng bộ giữa nhiều tab (trang công khai & trang quản trị) qua số phiên bản + BroadcastChannel.
 *
 * API toàn cục: window.AppDB
 *   init(), query(sql, params), get(sql, params), run(sql, params),
 *   exportFile(filename), importFile(file), resetDefaults(), getSize(), onChange(cb)
 */
(function () {
  'use strict';

  const SQLJS_VERSION = '1.10.3';
  const SQLJS_SOURCES = [
    `https://cdnjs.cloudflare.com/ajax/libs/sql.js/${SQLJS_VERSION}/`,
    `https://cdn.jsdelivr.net/npm/sql.js@${SQLJS_VERSION}/dist/`
  ];

  const IDB_NAME = 'hkd_hiensoft';
  const IDB_STORE = 'sqlite_store';
  const IDB_KEY = 'hkd_hiensoft_sqlite_db';
  const CHANNEL_NAME = 'hkd_hiensoft_db_channel';
  const REQUIRED_TABLES = ['company_info', 'services', 'articles', 'contacts', 'admin_auth', 'site_settings', 'menu_items', 'footer_links'];

  /* =========================================================================
   * 1. LƯỢC ĐỒ CSDL (DDL)
   * ========================================================================= */
  const SCHEMA_SQL = `
    CREATE TABLE IF NOT EXISTS company_info (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_name TEXT NOT NULL DEFAULT 'HKD-HIENSOFT',
      slogan TEXT,
      phone TEXT NOT NULL,
      hotline TEXT,
      email TEXT NOT NULL,
      address TEXT NOT NULL,
      google_map_embed TEXT NOT NULL,
      youtube_channel_url TEXT,
      youtube_video_embed TEXT,
      about_short TEXT,
      about_story TEXT,
      updated_at DATETIME DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      icon TEXT NOT NULL,
      summary TEXT NOT NULL,
      content TEXT NOT NULL,
      features_json TEXT,
      sort_order INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT (datetime('now','localtime')),
      updated_at DATETIME DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      thumbnail TEXT NOT NULL,
      summary TEXT NOT NULL,
      content TEXT NOT NULL,
      author TEXT DEFAULT 'HKD-HIENSOFT Tech Team',
      views INTEGER DEFAULT 0,
      is_published INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT (datetime('now','localtime')),
      updated_at DATETIME DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      company_name TEXT,
      service_id INTEGER,
      message TEXT NOT NULL,
      status TEXT DEFAULT 'NEW',
      notes TEXT,
      created_at DATETIME DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS admin_auth (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT DEFAULT 'admin',
      last_login DATETIME
    );

    -- Cấu hình chung dạng khóa/giá trị (Header: logo, tên thương hiệu, nút CTA, nút Đăng nhập...)
    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at DATETIME DEFAULT (datetime('now','localtime'))
    );

    -- Menu điều hướng trên Header
    CREATE TABLE IF NOT EXISTS menu_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      label TEXT NOT NULL,
      url TEXT NOT NULL,
      type TEXT DEFAULT 'link',        -- link: liên kết thường, services: menu xổ xuống danh sách dịch vụ
      sort_order INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      open_new_tab INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT (datetime('now','localtime')),
      updated_at DATETIME DEFAULT (datetime('now','localtime'))
    );

    -- Cột "Liên kết nhanh" trên Footer
    CREATE TABLE IF NOT EXISTS footer_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      label TEXT NOT NULL,
      url TEXT NOT NULL,
      sort_order INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      open_new_tab INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT (datetime('now','localtime')),
      updated_at DATETIME DEFAULT (datetime('now','localtime'))
    );
  `;

  /* =========================================================================
   * 2. DỮ LIỆU MẪU BAN ĐẦU (SEED DATA)
   * ========================================================================= */
  const SEED = {
    company: {
      company_name: 'HKD-HIENSOFT',
      slogan: 'Giải Pháp Hạ Tầng Toàn Diện - Phần Mềm Đột Phá Doanh Nghiệp',
      phone: '0909 123 456',
      hotline: '0988 888 999',
      email: 'contact@hiensoft.vn',
      address: 'Tầng 5, Tòa Nhà Công Nghệ Số, TP. Hồ Chí Minh, Việt Nam',
      google_map_embed: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3919.424167419717!2d106.69834731533415!3d10.77878436210041!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x31752f385570472f%3A0x1187c14f8beeb688!2zQuG6v24gVGjDoG5oLCBRdeG6rW4gMSwgSOG7kyBDaMOtIE1pbmgsIFZp4buHdCBOYW0!5e0!3m2!1svi!2s!4v1680000000000!5m2!1svi!2s',
      youtube_channel_url: 'https://www.youtube.com/@HKD-HIENSOFT',
      youtube_video_embed: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      about_short: 'HKD-HIENSOFT là đối tác tin cậy cung cấp giải pháp hạ tầng máy chủ vững chắc, hệ thống mail server bảo mật cao và phát triển phần mềm theo yêu cầu chất lượng cao.',
      about_story: 'Được thành lập với sứ mệnh đồng hành cùng sự phát triển của doanh nghiệp thời kỳ số hóa, HKD-HIENSOFT quy tụ đội ngũ chuyên gia hạ tầng mạng và kỹ sư phần mềm dày dặn kinh nghiệm. Chúng tôi cam kết đem lại những hệ thống vận hành ổn định 99.9%, an toàn dữ liệu và tối ưu chi phí đầu tư.'
    },

    services: [
      {
        slug: 'ha-tang',
        name: 'Giải Pháp Hạ Tầng Doanh Nghiệp',
        icon: 'fa-solid fa-server',
        summary: 'Tư vấn, thiết kế, triển khai hệ thống máy chủ vật lý, ảo hóa, mạng LAN/WAN và sao lưu dữ liệu tự động.',
        content: '<p>HKD-HIENSOFT cung cấp giải pháp hạ tầng CNTT toàn diện giúp doanh nghiệp xây dựng nền tảng phần cứng và mạng ổn định, an toàn tuyệt đối. Chúng tôi đảm nhận từ khâu khảo sát, thiết kế kiến trúc, lắp đặt máy chủ chuyên dụng đến thiết lập hệ thống tường lửa phòng chống tấn công mạng.</p><h3>Giải pháp chi tiết</h3><ul><li>Máy chủ vật lý (Dedicated Server), Máy chủ ảo (VPS/Cloud Server).</li><li>Thiết kế và thi công hệ thống mạng nội bộ LAN/WAN/VPN bảo mật cao.</li><li>Ảo hóa hệ thống (VMware, Proxmox, KVM) tối ưu chi phí phần cứng.</li><li>Hệ thống sao lưu dự phòng dữ liệu tự động (Disaster Recovery &amp; Backup).</li><li>Tường lửa và an ninh mạng phòng chống tấn công DDoS, mã độc Ransomware.</li></ul>',
        features: [
          'Triển khai máy chủ Dedicated Server, Cloud VPS hiệu năng cao',
          'Quy hoạch mạng nội bộ LAN, VPN kết nối liên chi nhánh an toàn',
          'Ảo hóa hệ thống VMware, Proxmox tiết kiệm 40% chi phí phần cứng',
          'Hệ thống sao lưu dự phòng tự động (Automated Backup & Disaster Recovery)',
          'Bảo trì định kỳ và hỗ trợ xử lý sự cố 24/7 SLA 99.9%'
        ],
        sort_order: 1
      },
      {
        slug: 'mail-server',
        name: 'Hệ Thống Mail Server Doanh Nghiệp',
        icon: 'fa-solid fa-envelope-open-text',
        summary: 'Xây dựng hệ thống email theo tên miền riêng bảo mật cao, tỉ lệ vào Inbox 99%, chống spam và virus hiệu quả.',
        content: '<p>Dịch vụ Email Server chuyên nghiệp của HKD-HIENSOFT giúp doanh nghiệp khẳng định thương hiệu, bảo mật tài liệu nội bộ và gửi thư vào hộp thư đến (Inbox) của đối tác một cách chuẩn xác, không bị đánh giá spam.</p><h3>Tính năng nổi bật</h3><ul><li>Email theo tên miền riêng dạng <code>tenban@tencongty.com</code>.</li><li>Cấu hình chuẩn xác các bản ghi SPF, DKIM, DMARC, PTR.</li><li>Bộ lọc Antispam &amp; Antivirus nhiều lớp theo thời gian thực.</li><li>Webmail hiện đại, đồng bộ Outlook, iOS, Android.</li><li>Chuyển đổi dữ liệu từ Google Workspace, Microsoft 365, cPanel.</li></ul>',
        features: [
          'Cấu hình chuẩn hóa 100% bản ghi xác thực SPF, DKIM, DMARC, PTR',
          'Hệ thống lọc Antispam và diệt virus thư điện tử nhiều lớp',
          'Webmail hiện đại, đồng bộ danh bạ và lịch trên Outlook, Mobile',
          'Phân quyền quản trị dung lượng từng tài khoản linh hoạt',
          'Hỗ trợ di chuyển toàn bộ dữ liệu email cũ không gián đoạn liên lạc'
        ],
        sort_order: 2
      },
      {
        slug: 'phat-trien-phan-mem',
        name: 'Phát Triển Phần Mềm Theo Yêu Cầu',
        icon: 'fa-solid fa-code',
        summary: 'Thiết kế và lập trình phần mềm quản lý, ứng dụng Web/App may đo chuẩn xác theo quy trình kinh doanh của khách hàng.',
        content: '<p>Chúng tôi phát triển phần mềm theo yêu cầu nhằm giải quyết những bài toán đặc thù mà các phần mềm đóng gói sẵn trên thị trường không đáp ứng được. Mỗi dòng mã nguồn được tối ưu về tốc độ, bảo mật và khả năng mở rộng.</p><h3>Năng lực triển khai</h3><ul><li>Web Application quản trị nội bộ: ERP mini, CRM, HRM, Quản lý kho vận.</li><li>Phần mềm bán hàng đa kênh, cổng thông tin khách hàng (Customer Portal).</li><li>Ứng dụng di động (Mobile App) trên iOS và Android.</li><li>Tích hợp cổng thanh toán VNPay, MoMo, ZaloPay, hóa đơn điện tử, đơn vị vận chuyển.</li></ul>',
        features: [
          'Phần mềm quản trị nội bộ: Mini ERP, CRM, HRM, Quản lý kho',
          'Ứng dụng Web App và Mobile App trên iOS và Android',
          'Tích hợp cổng thanh toán trực tuyến, hóa đơn điện tử, đơn vị vận chuyển',
          'Bàn giao toàn bộ mã nguồn và tài liệu hướng dẫn chi tiết',
          'Bảo hành miễn phí 12 tháng và hỗ trợ nâng cấp liên tục'
        ],
        sort_order: 3
      },
      {
        slug: 'outsource',
        name: 'Gia Công Phần Mềm & Outsource IT',
        icon: 'fa-solid fa-users-gear',
        summary: 'Cung cấp đội ngũ kỹ sư phần mềm chuyên nghiệp, linh hoạt theo dự án, tối ưu đến 50% chi phí vận hành cho đối tác.',
        content: '<p>Dịch vụ Outsource của HKD-HIENSOFT mang đến nguồn nhân lực công nghệ thông tin chất lượng cao, giúp đối tác rút ngắn thời gian đưa sản phẩm ra thị trường (Time-to-Market) với chi phí hợp lý nhất.</p><h3>Hình thức hợp tác</h3><ul><li><strong>Dự án trọn gói (Fixed-Price):</strong> cam kết đúng tiến độ, chất lượng và ngân sách.</li><li><strong>Nhân sự chuyên trách (Dedicated Team):</strong> Frontend, Backend, Tester, DevOps làm việc theo chỉ đạo của đối tác.</li><li><strong>Bảo trì &amp; Nâng cấp:</strong> tiếp nhận, tối ưu hiệu năng và phát triển tính năng mới cho hệ thống cũ.</li></ul>',
        features: [
          'Mô hình hợp tác linh hoạt: Dự án trọn gói hoặc Cho thuê nhân sự chuyên trách',
          'Đội ngũ lập trình viên thông thạo các công nghệ mới nhất',
          'Quy trình kiểm thử chất lượng phần mềm (QA/QC) nghiêm ngặt',
          'Ký kết thỏa thuận bảo mật thông tin (NDA) chặt chẽ',
          'Báo cáo tiến độ minh bạch theo phương pháp Agile/Scrum'
        ],
        sort_order: 4
      }
    ],

    articles: [
      {
        slug: 'tam-quan-trong-cua-ha-tang-mang-on-dinh',
        title: 'Tầm Quan Trọng Của Việc Quy Hoạch Hạ Tầng Mạng Ổn Định Cho Doanh Nghiệp',
        category: 'Hạ tầng',
        thumbnail: 'Images/news/ha-tang.svg',
        summary: 'Hạ tầng mạng giống như mạch máu của doanh nghiệp số. Một sự cố gián đoạn nhỏ cũng có thể gây thiệt hại hàng trăm triệu đồng...',
        content: '<p>Trong kỷ nguyên số hóa, toàn bộ hoạt động giao tiếp, gửi nhận hóa đơn, quản trị kho và làm việc từ xa đều phụ thuộc vào đường truyền mạng. Do đó, việc xây dựng một hệ thống mạng ổn định, có đường truyền dự phòng (Failover) và bảo mật tường lửa là ưu tiên sống còn của mọi doanh nghiệp hiện đại.</p><h2>Những rủi ro khi hạ tầng thiếu quy hoạch</h2><ul><li>Mạng chập chờn khi số lượng nhân viên tăng nhanh.</li><li>Không có đường truyền dự phòng, mất kết nối là ngừng kinh doanh.</li><li>Thiết bị không được phân vùng (VLAN), dễ bị lây lan mã độc.</li></ul><h2>Giải pháp từ HKD-HIENSOFT</h2><p>Chúng tôi khảo sát hiện trạng, thiết kế sơ đồ mạng phân lớp, triển khai tường lửa thế hệ mới, cân bằng tải đa đường truyền và giám sát 24/7 để đảm bảo uptime 99.9%.</p>',
        author: 'HKD-HIENSOFT Network Specialist',
        views: 128,
        created_at: '2026-11-02 09:00:00'
      },
      {
        slug: 'giai-phap-chong-roi-vao-spam-khi-gui-email-doanh-nghiep',
        title: 'Làm Thế Nào Để Email Doanh Nghiệp Không Bị Rơi Vào Hộp Thư Rác (Spam)?',
        category: 'Mail Server',
        thumbnail: 'Images/news/mail-server.svg',
        summary: 'Tại sao email gửi cho khách hàng lại bị báo Spam? Tìm hiểu cách cấu hình SPF, DKIM và DMARC chuẩn chỉ nhất.',
        content: '<p>Để email của bạn được các nhà cung cấp như Google, Microsoft tin cậy, tên miền phải được cấu hình đầy đủ 3 bản ghi: SPF (xác minh IP gửi), DKIM (chữ ký số) và DMARC (chính sách xử lý khi giả mạo). HKD-HIENSOFT hỗ trợ chuẩn hóa 100% các tiêu chuẩn này.</p><h2>Ba bản ghi bắt buộc</h2><ol><li><strong>SPF</strong> – khai báo máy chủ nào được phép gửi thư thay tên miền.</li><li><strong>DKIM</strong> – ký số từng email để chứng minh nội dung không bị sửa đổi.</li><li><strong>DMARC</strong> – hướng dẫn máy chủ nhận xử lý thư giả mạo và gửi báo cáo.</li></ol><h2>Đừng quên bản ghi PTR</h2><p>Reverse DNS (PTR) khớp với tên máy chủ gửi thư giúp tăng điểm uy tín đáng kể, đặc biệt khi gửi tới các hệ thống doanh nghiệp lớn.</p>',
        author: 'HKD-HIENSOFT Mail Admin',
        views: 214,
        created_at: '2026-11-08 14:30:00'
      },
      {
        slug: 'khi-nao-doanh-nghiep-nen-may-do-phan-mem-rieng',
        title: 'Khi Nào Doanh Nghiệp Nên Lập Trình Phần Mềm May Đo Thay Vì Mua Sẵn?',
        category: 'Phần mềm',
        thumbnail: 'Images/news/phan-mem.svg',
        summary: 'Phân tích chi phí và hiệu quả giữa việc mua phần mềm đóng gói hàng tháng so với việc đầu tư một phần mềm tùy biến theo quy trình...',
        content: '<p>Khi quy trình kinh doanh của doanh nghiệp có những bước đặc thù mà các phần mềm có sẵn trên thị trường bắt bạn phải thay đổi cách làm việc, đó là lúc phần mềm may đo thể hiện ưu thế vượt trội: Không mất phí thuê bao hàng tháng, toàn quyền sở hữu dữ liệu và tùy biến không giới hạn.</p><h2>Dấu hiệu nên đầu tư phần mềm riêng</h2><ul><li>Nhân viên phải dùng song song nhiều công cụ và Excel để bù chỗ thiếu.</li><li>Chi phí thuê bao tăng theo số người dùng, vượt ngân sách dài hạn.</li><li>Cần tích hợp sâu với hệ thống kế toán, kho, vận chuyển hiện có.</li></ul><p>HKD-HIENSOFT phân tích quy trình thực tế, đề xuất lộ trình triển khai từng giai đoạn để doanh nghiệp thấy hiệu quả ngay từ phiên bản đầu tiên.</p>',
        author: 'HKD-HIENSOFT Lead Developer',
        views: 176,
        created_at: '2026-11-14 10:15:00'
      },
      {
        slug: 'outsource-hay-tuyen-dung-noi-bo',
        title: 'Outsource Hay Tuyển Dụng Nội Bộ: Bài Toán Chi Phí Cho Đội Ngũ IT',
        category: 'Outsource',
        thumbnail: 'Images/news/outsource.svg',
        summary: 'So sánh chi phí tuyển dụng, đào tạo và giữ chân kỹ sư IT với mô hình thuê đội ngũ chuyên trách từ đối tác outsource.',
        content: '<p>Tuyển một kỹ sư phần mềm giỏi có thể mất từ 2 đến 3 tháng, chưa kể chi phí đào tạo và rủi ro nghỉ việc. Mô hình outsource giúp doanh nghiệp có ngay đội ngũ đã được kiểm chứng.</p><h2>Khi nào nên chọn outsource?</h2><ul><li>Dự án có thời hạn rõ ràng, cần mở rộng nhân sự nhanh.</li><li>Cần chuyên môn hiếm (DevOps, bảo mật, mobile) trong thời gian ngắn.</li><li>Muốn tập trung nguồn lực nội bộ vào nghiệp vụ cốt lõi.</li></ul><p>HKD-HIENSOFT cam kết NDA, báo cáo tiến độ hàng tuần theo Scrum và cho phép thay thế nhân sự nhanh khi cần.</p>',
        author: 'HKD-HIENSOFT Delivery Manager',
        views: 95,
        created_at: '2026-11-18 08:45:00'
      },
      {
        slug: 'ao-hoa-proxmox-tiet-kiem-chi-phi',
        title: 'Ảo Hóa Với Proxmox: Tiết Kiệm 40% Chi Phí Phần Cứng Máy Chủ',
        category: 'Hạ tầng',
        thumbnail: 'Images/news/ha-tang.svg',
        summary: 'Hợp nhất nhiều máy chủ vật lý thành một cụm ảo hóa giúp giảm điện năng, không gian và chi phí bảo trì.',
        content: '<p>Proxmox VE là nền tảng ảo hóa mã nguồn mở mạnh mẽ, hỗ trợ cả máy ảo KVM lẫn container LXC, đi kèm giao diện quản trị web trực quan.</p><h2>Lợi ích chính</h2><ul><li>Hợp nhất máy chủ, giảm điện năng tiêu thụ và chi phí bản quyền.</li><li>Sao lưu, snapshot và di chuyển máy ảo nhanh chóng.</li><li>Cụm High Availability tự động khởi động lại dịch vụ khi một node gặp sự cố.</li></ul>',
        author: 'HKD-HIENSOFT Network Specialist',
        views: 63,
        created_at: '2026-11-21 16:00:00'
      },
      {
        slug: 'hkd-hiensoft-ra-mat-goi-dich-vu-mail-server-sme',
        title: 'HKD-HIENSOFT Ra Mắt Gói Mail Server Dành Riêng Cho Doanh Nghiệp SME',
        category: 'Tin doanh nghiệp',
        thumbnail: 'Images/news/doanh-nghiep.svg',
        summary: 'Gói dịch vụ mới với chi phí tối ưu, triển khai trong 48 giờ, hỗ trợ chuyển dữ liệu miễn phí từ hệ thống cũ.',
        content: '<p>Nhằm giúp các doanh nghiệp vừa và nhỏ sở hữu hệ thống email chuyên nghiệp với chi phí hợp lý, HKD-HIENSOFT chính thức ra mắt gói Mail Server SME.</p><h2>Điểm nổi bật của gói</h2><ul><li>Triển khai và cấu hình SPF/DKIM/DMARC trong vòng 48 giờ.</li><li>Miễn phí chuyển dữ liệu từ Google Workspace, Microsoft 365, cPanel.</li><li>Hỗ trợ kỹ thuật 24/7 qua hotline và Zalo.</li></ul><p>Liên hệ ngay với HKD-HIENSOFT để nhận khảo sát và báo giá miễn phí.</p>',
        author: 'HKD-HIENSOFT Tech Team',
        views: 41,
        created_at: '2026-11-24 09:30:00'
      }
    ],

    settings: {
      header_logo: 'Images/logo.webp',
      header_brand_prefix: 'HKD-',
      header_brand_highlight: 'HIENSOFT',
      header_tagline: 'IT Solutions',
      header_show_topbar: '1',
      header_sticky: '1',
      header_cta_show: '1',
      header_cta_text: 'Nhận Báo Giá',
      header_cta_icon: 'fa-solid fa-file-invoice-dollar',
      header_cta_link: '',
      header_login_show: '1',
      header_login_text: 'Đăng nhập',
      header_login_icon: 'fa-regular fa-circle-user',
      header_login_link: 'admin.html',

      // Footer. Giá trị rỗng ở about / youtube / zalo = lấy từ "Cấu hình công ty".
      footer_about: '',
      footer_social_youtube_show: '1',
      footer_social_youtube_url: '',
      footer_social_facebook_show: '1',
      footer_social_facebook_url: '',
      footer_social_linkedin_show: '1',
      footer_social_linkedin_url: '',
      footer_social_zalo_show: '1',
      footer_social_zalo_url: '',
      footer_services_show: '1',
      footer_services_title: 'Dịch Vụ',
      footer_links_show: '1',
      footer_links_title: 'Liên Kết Nhanh',
      footer_map_show: '1',
      footer_map_title: 'Bản Đồ Văn Phòng',
      footer_copyright: '© 2026 HKD-HIENSOFT. Tất cả quyền được bảo lưu.',
      footer_bottom_note: 'Thiết kế bởi HKD-HIENSOFT · Chạy 100% trên trình duyệt với SQLite WebAssembly',
      footer_show_fab: '1'
    },

    footerLinks: [
      { label: 'Về Chúng Tôi', url: 'about.html', sort_order: 1 },
      { label: 'Tin Tức Công Nghệ', url: 'news.html', sort_order: 2 },
      { label: 'Liên Hệ - Báo Giá', url: 'contact.html', sort_order: 3 },
      { label: 'Chính Sách Bảo Mật', url: 'about.html#cam-ket', sort_order: 4 },
      { label: 'Quy Định Bảo Hành', url: 'about.html#cam-ket', sort_order: 5 },
      { label: 'Trang Quản Trị', url: 'admin.html', sort_order: 6 }
    ],

    menu: [
      { label: 'Trang Chủ', url: 'index.html', type: 'link', sort_order: 1 },
      { label: 'Về Chúng Tôi', url: 'about.html', type: 'link', sort_order: 2 },
      { label: 'Dịch Vụ', url: 'index.html#services', type: 'services', sort_order: 3 },
      { label: 'Tin Tức', url: 'news.html', type: 'link', sort_order: 4 },
      { label: 'Liên Hệ', url: 'contact.html', type: 'link', sort_order: 5 }
    ],

    admin: {
      username: 'admin',
      // SHA-256 của 'admin123'
      password_hash: '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9',
      role: 'superadmin'
    }
  };

  /* =========================================================================
   * 3. INDEXEDDB
   * ========================================================================= */
  function openIdb() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        reject(new Error('Trình duyệt không hỗ trợ IndexedDB'));
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbGet() {
    const idb = await openIdb();
    return new Promise((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => idb.close();
    });
  }

  async function idbPut(record) {
    const idb = await openIdb();
    return new Promise((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(record, IDB_KEY);
      tx.oncomplete = () => { idb.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    });
  }

  /* =========================================================================
   * 4. NẠP sql.js
   * ========================================================================= */
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = resolve;
      s.onerror = () => { s.remove(); reject(new Error('Không tải được ' + src)); };
      document.head.appendChild(s);
    });
  }

  async function loadSqlJs() {
    let lastError;
    for (const base of SQLJS_SOURCES) {
      try {
        if (typeof window.initSqlJs !== 'function') {
          await loadScript(base + 'sql-wasm.js');
        }
        return await window.initSqlJs({ locateFile: (file) => base + file });
      } catch (err) {
        lastError = err;
        console.warn('[AppDB] Nguồn sql.js lỗi, thử nguồn khác:', base, err);
      }
    }
    throw lastError || new Error('Không tải được thư viện sql.js');
  }

  /* =========================================================================
   * 5. ENGINE
   * ========================================================================= */
  let SQL = null;
  let db = null;
  let localRev = 0;
  let initPromise = null;
  let writeQueue = Promise.resolve();
  const listeners = new Set();
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel(CHANNEL_NAME) : null;

  function removeDiacritics(value) {
    if (value === null || value === undefined) return '';
    return String(value).normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  }

  /** Mở DB từ bytes (hoặc DB rỗng) và đăng ký hàm tùy biến. */
  function openDatabase(bytes) {
    const instance = bytes ? new SQL.Database(bytes) : new SQL.Database();
    // vn_norm(text): chuẩn hóa không dấu để tìm kiếm tiếng Việt ngay trong SQL
    instance.create_function('vn_norm', (value) => removeDiacritics(value));
    return instance;
  }

  function nowLocal() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  }

  function seedDatabase(target) {
    target.exec(SCHEMA_SQL);
    const c = SEED.company;
    target.run(
      `INSERT INTO company_info (company_name, slogan, phone, hotline, email, address,
        google_map_embed, youtube_channel_url, youtube_video_embed, about_short, about_story)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [c.company_name, c.slogan, c.phone, c.hotline, c.email, c.address,
        c.google_map_embed, c.youtube_channel_url, c.youtube_video_embed, c.about_short, c.about_story]
    );

    const svcStmt = target.prepare(
      `INSERT INTO services (slug, name, icon, summary, content, features_json, sort_order, is_active)
       VALUES (?,?,?,?,?,?,?,1)`
    );
    SEED.services.forEach((s) => {
      svcStmt.run([s.slug, s.name, s.icon, s.summary, s.content, JSON.stringify(s.features), s.sort_order]);
    });
    svcStmt.free();

    const artStmt = target.prepare(
      `INSERT INTO articles (slug, title, category, thumbnail, summary, content, author, views, is_published, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,1,?,?)`
    );
    SEED.articles.forEach((a) => {
      artStmt.run([a.slug, a.title, a.category, a.thumbnail, a.summary, a.content, a.author, a.views, a.created_at, a.created_at]);
    });
    artStmt.free();

    target.run(
      `INSERT INTO contacts (full_name, phone, email, company_name, service_id, message, status, notes, created_at)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      ['Nguyễn Văn An', '0912 345 678', 'an.nguyen@example.com', 'Công ty TNHH Minh Phát', 2,
        'Chúng tôi cần triển khai mail server cho 50 nhân viên, chuyển dữ liệu từ Google Workspace. Nhờ tư vấn và báo giá.',
        'NEW', '', nowLocal()]
    );

    target.run(
      'INSERT INTO admin_auth (username, password_hash, role) VALUES (?,?,?)',
      [SEED.admin.username, SEED.admin.password_hash, SEED.admin.role]
    );

    seedSiteDefaults(target);
  }

  /**
   * Nạp dữ liệu mẫu cho một bảng liên kết đúng MỘT lần (đánh dấu bằng cờ trong site_settings),
   * để khi quản trị viên xóa hết thì không bị tự sinh lại.
   */
  function seedLinksOnce(target, flag, table, insertSql, rows, toParams) {
    const done = target.exec('SELECT 1 FROM site_settings WHERE key = ?', [flag]);
    if (done.length) return false;
    const count = target.exec(`SELECT COUNT(*) FROM ${table}`)[0].values[0][0];
    if (!count) {
      const stmt = target.prepare(insertSql);
      rows.forEach((r) => stmt.run(toParams(r)));
      stmt.free();
    }
    target.run('INSERT INTO site_settings (key, value) VALUES (?, ?)', [flag, '1']);
    return true;
  }

  /** Bổ sung cấu hình Header/Footer, menu & liên kết mặc định còn thiếu. Trả về true nếu có thay đổi. */
  function seedSiteDefaults(target) {
    let changed = false;
    const setStmt = target.prepare('INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)');
    Object.entries(SEED.settings).forEach(([key, value]) => {
      setStmt.run([key, value]);
      if (target.getRowsModified()) changed = true;
    });
    setStmt.free();

    if (seedLinksOnce(target, '_seeded_menu_items', 'menu_items',
      'INSERT INTO menu_items (label, url, type, sort_order, is_active) VALUES (?,?,?,?,1)',
      SEED.menu, (m) => [m.label, m.url, m.type, m.sort_order])) changed = true;

    if (seedLinksOnce(target, '_seeded_footer_links', 'footer_links',
      'INSERT INTO footer_links (label, url, sort_order, is_active) VALUES (?,?,?,1)',
      SEED.footerLinks, (l) => [l.label, l.url, l.sort_order])) changed = true;

    return changed;
  }

  /** Bảo đảm DB nhập từ ngoài / DB phiên bản cũ có đủ bảng, cấu hình & tài khoản quản trị. */
  function ensureSchema(target) {
    let changed = false;
    target.exec(SCHEMA_SQL);
    const companyCount = target.exec('SELECT COUNT(*) FROM company_info')[0].values[0][0];
    if (!companyCount) {
      const c = SEED.company;
      target.run(
        `INSERT INTO company_info (company_name, slogan, phone, hotline, email, address,
          google_map_embed, youtube_channel_url, youtube_video_embed, about_short, about_story)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        [c.company_name, c.slogan, c.phone, c.hotline, c.email, c.address,
          c.google_map_embed, c.youtube_channel_url, c.youtube_video_embed, c.about_short, c.about_story]
      );
      changed = true;
    }
    const adminCount = target.exec('SELECT COUNT(*) FROM admin_auth')[0].values[0][0];
    if (!adminCount) {
      target.run('INSERT INTO admin_auth (username, password_hash, role) VALUES (?,?,?)',
        [SEED.admin.username, SEED.admin.password_hash, SEED.admin.role]);
      changed = true;
    }
    if (seedSiteDefaults(target)) changed = true;
    return changed;
  }

  async function persist() {
    const bytes = db.export();
    localRev = Date.now();
    await idbPut({ bytes, rev: localRev, updated_at: new Date().toISOString() });
    if (channel) channel.postMessage({ type: 'db-changed', rev: localRev });
    return bytes;
  }

  /** Nếu tab khác đã ghi phiên bản mới hơn thì nạp lại trước khi ghi. */
  async function syncFromStorage() {
    const record = await idbGet();
    if (record && record.bytes && record.rev !== localRev) {
      if (db) db.close();
      db = openDatabase(new Uint8Array(record.bytes));
      localRev = record.rev;
      ensureSchema(db);
      return true;
    }
    return false;
  }

  function notify(source) {
    listeners.forEach((cb) => {
      try { cb(source); } catch (e) { console.error('[AppDB] listener error', e); }
    });
  }

  if (channel) {
    channel.onmessage = async (event) => {
      if (!event.data || event.data.type !== 'db-changed' || !db) return;
      if (event.data.rev === localRev) return;
      try {
        const changed = await syncFromStorage();
        if (changed) notify('remote');
      } catch (e) {
        console.error('[AppDB] Đồng bộ tab lỗi', e);
      }
    };
  }

  function rowsFromStatement(stmt) {
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    return rows;
  }

  function assertReady() {
    if (!db) throw new Error('CSDL chưa được khởi tạo. Hãy gọi AppDB.init() trước.');
  }

  const AppDB = {
    SEED,
    REQUIRED_TABLES,

    get isReady() { return !!db; },

    /** Khởi động engine và nạp CSDL (an toàn khi gọi nhiều lần). */
    init() {
      if (initPromise) return initPromise;
      initPromise = (async () => {
        SQL = await loadSqlJs();
        let record = null;
        try {
          record = await idbGet();
        } catch (e) {
          console.warn('[AppDB] Không đọc được IndexedDB, dùng CSDL tạm trong bộ nhớ.', e);
        }
        if (record && record.bytes) {
          db = openDatabase(new Uint8Array(record.bytes));
          localRev = record.rev || 0;
          // CSDL tạo từ phiên bản cũ: bổ sung bảng/cấu hình mới rồi lưu lại
          if (ensureSchema(db)) {
            try { await persist(); } catch (e) { console.warn('[AppDB] Không lưu được IndexedDB', e); }
          }
        } else {
          db = openDatabase();
          seedDatabase(db);
          try { await persist(); } catch (e) { console.warn('[AppDB] Không lưu được IndexedDB', e); }
        }
        return AppDB;
      })().catch((err) => {
        initPromise = null;
        throw err;
      });
      return initPromise;
    },

    /** SELECT -> mảng object. */
    query(sql, params = []) {
      assertReady();
      const stmt = db.prepare(sql);
      try {
        stmt.bind(params);
        return rowsFromStatement(stmt);
      } finally {
        stmt.free();
      }
    },

    /** SELECT -> dòng đầu tiên hoặc null. */
    get(sql, params = []) {
      const rows = AppDB.query(sql, params);
      return rows.length ? rows[0] : null;
    },

    /** INSERT/UPDATE/DELETE -> tự động lưu IndexedDB. Trả về { changes, lastId }. */
    run(sql, params = []) {
      const task = writeQueue.then(async () => {
        assertReady();
        await syncFromStorage();
        db.run(sql, params);
        const changes = db.getRowsModified();
        const lastId = db.exec('SELECT last_insert_rowid()')[0].values[0][0];
        await persist();
        notify('local');
        return { changes, lastId };
      });
      writeQueue = task.catch(() => {});
      return task;
    },

    /**
     * Thực thi nhiều câu lệnh ghi trong MỘT giao dịch, lưu IndexedDB một lần.
     * statements: [[sql, params], ...]. Lỗi bất kỳ -> ROLLBACK toàn bộ.
     */
    runBatch(statements) {
      const task = writeQueue.then(async () => {
        assertReady();
        await syncFromStorage();
        let changes = 0;
        db.exec('BEGIN');
        try {
          statements.forEach(([sql, params]) => {
            db.run(sql, params || []);
            changes += db.getRowsModified();
          });
          db.exec('COMMIT');
        } catch (err) {
          db.exec('ROLLBACK');
          throw err;
        }
        await persist();
        notify('local');
        return { changes };
      });
      writeQueue = task.catch(() => {});
      return task;
    },

    /** Dung lượng file SQLite hiện tại (byte). */
    getSize() {
      assertReady();
      return db.export().length;
    },

    /** Tải file .sqlite về máy. */
    exportFile(filename) {
      assertReady();
      const bytes = db.export();
      const blob = new Blob([bytes], { type: 'application/vnd.sqlite3' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || 'hkd_hiensoft.sqlite';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },

    /** Nạp file .sqlite/.db từ máy, ghi đè IndexedDB. */
    importFile(file) {
      const task = writeQueue.then(async () => {
        if (!file) throw new Error('Chưa chọn file');
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const header = new TextDecoder().decode(bytes.slice(0, 15));
        if (header !== 'SQLite format 3') {
          throw new Error('File không phải định dạng SQLite hợp lệ');
        }
        const incoming = openDatabase(bytes);
        try {
          ensureSchema(incoming);
        } catch (e) {
          incoming.close();
          throw new Error('Cấu trúc CSDL không tương thích: ' + e.message);
        }
        if (db) db.close();
        db = incoming;
        await persist();
        notify('import');
        return true;
      });
      writeQueue = task.catch(() => {});
      return task;
    },

    /** Khôi phục dữ liệu mẫu ban đầu. */
    resetDefaults() {
      const task = writeQueue.then(async () => {
        assertReady();
        const fresh = openDatabase();
        seedDatabase(fresh);
        db.close();
        db = fresh;
        await persist();
        notify('reset');
        return true;
      });
      writeQueue = task.catch(() => {});
      return task;
    },

    /** Đăng ký nhận thông báo khi dữ liệu thay đổi (cùng tab hoặc tab khác). */
    onChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },

    now: nowLocal
  };

  window.AppDB = AppDB;
})();
