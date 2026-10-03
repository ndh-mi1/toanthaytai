# TÀI LIỆU THIẾT KẾ HỆ THỐNG & ĐỊNH HƯỚNG GIAO DIỆN (DESIGN.MD)
> **Dự án:** Hệ thống Quản lý Lớp học Thêm Multi-Class (7-8 lớp × ~50 học sinh)  
> **Ngôn ngữ thiết kế:** Editorial Bento Grid / Art-Direction Magazine Spread  
> **Source of Truth:** Lấy cảm hứng trực tiếp từ hệ thống Typography đậm nét, Bento Grid bất đối xứng, bảng màu giấy in báo (Paper/Near-black/Acid Lime/Vivid Orange) và chi tiết in ấn kỹ thuật (Halftone, Micro-labels, Striped Gauges).  
> **Mục tiêu tài liệu:** Cung cấp thông số thiết kế chi tiết tuyệt đối về visual tokens, layout, component primitives và giữ trọn vẹn 100% logic nghiệp vụ, database schema cùng luồng dữ liệu của hệ thống.

---

## 1. ĐỊNH HƯỚNG NGHỆ THUẬT TỔNG THỂ (OVERALL ART DIRECTION)

### 1.1. Tinh thần chủ đạo: "Printed Academic Spread"
Khác biệt hoàn toàn với các giao diện SaaS dashboard truyền thống (vốn phẳng, xám nhạt, viền mờ, dùng glassmorphism và gradient bóng bẩy), hệ thống được định hình như một **tạp chí giáo dục độc lập (Independent Academic Magazine)** hoặc một **hồ sơ lưu trữ thiết kế (Creative Studio Archive)**:
- **Cảm giác vật lý (Tangible Physicality):** Bề mặt nền tựa chất liệu giấy in ấm áp (`paper off-white`), tương phản mạnh mẽ với mực in đen tuyền (`near-black ink`), các khối card đóng khung viền đen mảnh dứt khoát và các mảng màu điểm xuyết bùng nổ (`acid lime`, `vivid orange`).
- **Bố cục Bento bất đối xứng (Asymmetric Bento Grid):** Sử dụng hệ thống lưới 12 cột linh hoạt. Các khối nội dung không bắt buộc phải đều nhau chằn chặn mà kết hợp giữa *Large Hero Card*, *Stat Metric Card*, *Action Card*, và *Halftone Image Card* tạo nhịp điệu thị giác (visual rhythm) mạnh mẽ.
- **Tính chất in ấn kỹ thuật (Editorial Annotations):** Ứng dụng dầy đặc các nhãn siêu nhỏ (micro-labels) viết hoa chuẩn font monospace, dấu chấm ngăn cách `·`, mã số hồ sơ (`CLASS · 10A · HARD`), số phát hành (`ISSUE · 2026`), và thanh tiến trình sọc chéo kỹ thuật.
- **Nguyên tắc "One Pop Per Spread":** Trên mỗi màn hình hoặc cụm bento spread, chỉ cho phép **tối đa một bề mặt khối lớn mang màu sắc accent chính (Acid Lime)** để tạo tâm điểm thị giác. Các khối còn lại giữ nền giấy kem hoặc đen than để cân bằng thị giác.
- **Tôn chỉ cấu trúc:** `Border + Contrast + Spacing` thay thế hoàn toàn cho `Shadow + Blur + Gradient`.

---

## 2. HỆ THỐNG DESIGN TOKENS CHUẨN XÁC (SYSTEM TOKENS)

Mọi coding agent khi triển khai UI (Tailwind CSS config / CSS variables) bắt buộc phải sử dụng chính xác các giá trị token sau:

### 2.1. Color Tokens

```css
:root {
  /* Bề mặt nền (Paper & Surfaces) */
  --color-bg-paper: #F4F1EA;          /* Nền tổng thể trang, màu giấy in ngà ấm */
  --color-surface-white: #FFFFFF;     /* Nền card trắng chuẩn in */
  --color-surface-cream: #FAF8F5;     /* Nền card phụ, kem sáng nhạt */
  --color-surface-dark: #111111;      /* Nền card đen than / dark card */
  --color-surface-muted: #EAE6DC;     /* Bề mặt phân cách, container lõm */

  /* Màu chữ & Mực in (Inks) */
  --color-text-primary: #111111;      /* Chữ chính, đen tuyền mực in */
  --color-text-secondary: #525250;    /* Chữ phụ, xám than đậm dễ đọc */
  --color-text-muted: #85837E;        /* Nhãn kỹ thuật phụ, xám giấy */
  --color-text-inverse: #FAF8F5;      /* Chữ tương phản trên nền tối */

  /* Đường viền & Phân cách (Borders & Dividers) */
  --color-border-dark: #111111;       /* Viền đen 1px định hình card & button */
  --color-border-subtle: #D6D1C4;     /* Viền phân cách nội bộ bên trong card */
  --color-border-dashed: #85837E;     /* Viền nét đứt cho khu vực dropzone / upload */

  /* Màu điểm nhấn (Controlled Accents) */
  --color-accent-lime: #D4FF00;       /* Neon / Acid Lime - Điểm nhấn chính (CTA, Live pill, Hero bento) */
  --color-accent-orange: #FA6705;     /* Warm Vivid Orange - Màu thương hiệu Thầy Tài (Card cam, Slash `/`, Stat badge) */
  --color-accent-lavender: #C4B5FD;   /* Pale Purple / Lilac - Điểm nhấn rất hạn chế (Tag phân loại đặc biệt) */

  /* Trạng thái nghiệp vụ (Functional Semantics) */
  --color-status-live: #FA6705;       /* Huy hiệu * LIVE, bài thi đang diễn ra */
  --color-status-present: #D4FF00;    /* Điểm danh thành công (Có mặt trong 200m) */
  --color-status-absent: #111111;     /* Vắng mặt / Quá cự ly */
  --color-status-warning: #FFB800;    /* Sắp hết giờ / Quá hạn */
}
```

### 2.2. Typography Tokens

Hệ thống typography kết hợp 3 trường phái tạo sự tương phản tối đa:
1. **Display Heading:** Bold Grotesk siêu đậm, tỉ lệ compact, nén ký tự chặt (khuyên dùng `Bricolage Grotesque`, `Cabinet Grotesk` hoặc `Syne`).
2. **Body Text:** Clean Sans-serif hiện đại, độ dễ đọc cao trên màn hình (`Inter` hoặc `Plus Jakarta Sans`).
3. **Metadata & Labels:** Technical Monospace với tracking mở rộng (`JetBrains Mono` hoặc `Space Mono`).

| Cấp bậc | Font Family | Size (px/rem) | Line Height | Weight | Letter Spacing | Casing & Style |
|---|---|---|---|---|---|---|
| **Display Mega** | Bricolage Grotesque | 56px / 3.5rem | 1.05 | 800 (ExtraBold) | -0.04em | Chữ thường/Hoa kết hợp, chặt chẽ |
| **Heading 1** | Bricolage Grotesque | 36px / 2.25rem | 1.15 | 800 (ExtraBold) | -0.03em | Tiêu đề khối card lớn |
| **Heading 2** | Bricolage Grotesque | 24px / 1.5rem | 1.25 | 700 (Bold) | -0.02em | Tiêu đề card thường |
| **Heading 3** | Bricolage Grotesque | 18px / 1.125rem| 1.3 | 700 (Bold) | -0.01em | Phân mục nhỏ |
| **Stat Giant** | Bricolage Grotesque | 64px - 72px | 0.95 | 800 (ExtraBold) | -0.05em | Số liệu điểm số / số câu thi |
| **Body Large** | Inter | 16px / 1.0rem | 1.5 | 400 (Regular) | 0 | Giới thiệu, mô tả đề bài |
| **Body Small** | Inter | 14px / 0.875rem| 1.45 | 400 / 500 | 0 | Chữ hướng dẫn, câu hỏi |
| **Micro Label** | JetBrains Mono | 11px / 0.6875rem| 1.2 | 500 (Medium) | +0.08em | UPPERCASE, `DOT · SEPARATED` |
| **Pill Tag** | JetBrains Mono | 12px / 0.75rem | 1.0 | 700 (Bold) | +0.05em | UPPERCASE |
| **Button CTA** | Inter | 14px / 0.875rem| 1.0 | 600 (SemiBold) | -0.01em | Sentence case + Mũi tên `→` |

### 2.3. Spacing, Borders & Shapes Tokens

```css
:root {
  /* Khoảng cách Bento Grid (Gap & Margins) */
  --bento-gap: 14px;                  /* Khoảng cách tiêu chuẩn giữa các card (chuẩn 14px như reference) */
  --bento-padding-outer: 24px;        /* Padding viền ngoài trang */
  --card-padding-lg: 24px;            /* Padding bên trong card lớn */
  --card-padding-md: 18px;            /* Padding bên trong card tiêu chuẩn */
  --card-padding-sm: 12px;            /* Padding bên trong card phụ / widget nhỏ */

  /* Bo góc (Border Radii) */
  --radius-card-lg: 24px;             /* Bo góc card lớn (24px mềm mại vừa phải) */
  --radius-card-md: 16px;             /* Bo góc card vừa & modal */
  --radius-card-sm: 12px;             /* Bo góc ô chọn định dạng / checkbox */
  --radius-pill: 9999px;              /* Bo tròn hoàn toàn cho button & badge */

  /* Viền (Outlines) */
  --border-width-card: 1px;           /* Viền mảnh 1px đồng nhất */
  --border-width-thick: 2px;          /* Viền nhấn khi active / focus */
  --border-style: solid #111111;      /* Màu mực đen đồng nhất */

  /* Quy tắc Shadow: Tuyệt đối không dùng blur shadow */
  --shadow-none: none;
  --shadow-retro-offset: 2px 2px 0px #111111; /* Đổ bóng sắc nét 2px dạng print stamp (nếu cần tương tác hover) */
}
```

### 2.4. Animation & Motion Tokens

Chuyển động trong phong cách Editorial phải dứt khoát, cơ học (mechanical), không dùng hiệu ứng lửng lơ hoặc rung rơ kéo dài:
- **Duration:** Nhanh, từ `120ms` đến `180ms`.
- **Easing:** `cubic-bezier(0.16, 1, 0.3, 1)` (snappy ease-out).
- **Hover behavior:** 
  - Card: Nâng nhẹ `transform: translateY(-2px)` kèm viền đen đục rõ ràng.
  - Button circular arrow: Mũi tên `→` dịch chuyển sang phải `translateX(3px)`.
  - Checkbox / Toggle: Đổi màu ngay lập tức với 150ms transition.

---

## 3. THƯ VIỆN COMPONENT ĐẶC TRƯNG (EDITORIAL UI PRIMITIVES)

Mọi màn hình trong hệ thống đều được lắp ráp từ các khối component sau:

### 3.1. Thẻ Card Bento (Editorial Containers)

Mỗi card đại diện cho một "bản in" (printed sheet):
1. **White Paper Card (Mặc định):**
   - Nền `#FFFFFF` hoặc `#FAF8F5`, viền `1px solid #111111`, bo góc `20px`.
   - Cấu trúc 3 tầng: 
     - *Tầng 1 (Header):* Micro-label bên trái (`CLASS · 10 · HARD`), Badge trạng thái bên phải (`LIGHT · ACTIVE`).
     - *Tầng 2 (Body):* Tiêu đề Bold Grotesk lớn, nội dung ngắn gọn.
     - *Tầng 3 (Footer/Action):* Pill tag hoặc nút bấm CTA dạng viên thuốc.
2. **Signature Acid Lime Card (Khối nhấn bùng nổ):**
   - Nền màu vàng chanh acid `#D4FF00`, viền `1px solid #111111`.
   - Dùng cho: Nút điểm danh nhanh GPS, Thông báo quan trọng của lớp, Trạng thái bài thi đang mở.
   - Luôn đi kèm nút điều hướng hình tròn màu đen có mũi tên chanh `→`.
3. **Near-Black Ink Card (Khối đen than huyền bí):**
   - Nền `#111111`, viền `1px solid #111111`, chữ trắng `#FAF8F5`.
   - Dùng cho: Bảng đếm ngược phòng thi, Card thống kê số lượng học sinh (`Stat Giant 24`), Terminal báo lỗi upload Excel.
4. **Halftone Photography Card (Khối ảnh chân dung / tư liệu):**
   - Khối chứa hình ảnh học sinh / giáo viên / lớp học được xử lý hiệu ứng **đồ họa chấm bán sắc (halftone/grain raster)** màu đen trắng.
   - Phía trên đè các nhãn Monospace kỹ thuật (`ROOM · LAB 02`, `PLATE · 01`).
   - Góc dưới có pill badge xanh chanh (`IN SESSION`) và nút tròn chuyển ảnh.

### 3.2. Nhãn vi mô & Định danh (Micro-Labels & Annotations)

Khai thác tối đa phong cách chú thích kỹ thuật in ấn:
- **Cú pháp quy ước:** `[DANH MỤC] · [MÃ SỐ] · [CHI TIẾT]`
  - Ví dụ:
    - `ATTENDANCE · 200M RADIUS · 30M WINDOW`
    - `EXAM ATTEMPT · SERVER SYNC · 45 MIN`
    - `DEADLINE · 23:59 SUN · AUTO-GRADE`
    - `STUDIO ARCHIVE · VOL. 2026`
- **Cách dùng:** Đặt tại góc trên cùng của card, font `JetBrains Mono`, 11px, màu `#525250`, uppercase, cách chữ rộng.

### 3.3. Nút bấm & Điều hướng (Editorial Buttons & CTAs)

```text
[  View the case  ( → )  ]   -->  Nút chính: Nền Lime #D4FF00, viền đen 1px, 
                                  chữ đen đậm, tích hợp hình tròn đen chứa mũi tên lime.

( BRICOLAGE 800 ) ( INTER · MONO ) --> Pill filter: Bo tròn 9999px, viền 1px đen.

( Go → )                     --> Nút submit compact: Nền lime, bo tròn, 
                                  gắn trực tiếp bên trong ô tìm kiếm.
```

- **Primary Action Pill:**
  - Nền Acid Lime `#D4FF00`, viền `1px solid #111111`, chiều cao `44px`, bo tròn `9999px`.
  - Phía bên phải gắn chặt một nút tròn màu đen đường kính `32px` với mũi tên lime `→`.
  - Hover: Mũi tên trượt nhẹ sang phải 2px.
- **Dark Action Pill:**
  - Nền đen `#111111`, chữ trắng kem `#FAF8F5`, viền đen, nút tròn màu lime chứa mũi tên đen.
- **Micro Pill Badges:**
  - Kích thước nhỏ (chiều cao 22px), đính kèm ký hiệu chấm tròn hoặc dấu sao:
    - `• LIVE` (Nền cam `#FF4D15`, chữ trắng)
    - `IN RESIDENCE` (Nền lime `#D4FF00`, chữ đen)
    - `FMT · 01` (Nền kem, chữ đen)

### 3.4. Thanh đo kỹ thuật & Tiến trình (Striped Hazard Gauges)

Dùng cho thanh thời gian làm bài thi, tiến độ điểm danh của lớp, hoặc tiến độ tải file:
- **Khung chứa (Track):** Viền đen `1px solid #111111`, bo tròn `9999px` hoặc `8px`, nền trắng kem `#FAF8F5`, chiều cao `14px - 18px`.
- **Dải tiến độ (Fill):** Nền Acid Lime kết hợp **họa tiết sọc chéo đen 45 độ** dạng in ấn cơ khí (`repeating-linear-gradient(45deg, #D4FF00, #D4FF00 6px, #111111 6px, #111111 8px)`).
- **Chỉ số số liệu:** Đặt góc trên bên phải với font Bold Grotesk lớn (`64%`, `18/45 MIN`).

### 3.5. Hộp kiểm & Lựa chọn định dạng (Segmented Issue Selectors)

Lấy cảm hứng từ khối chọn định dạng in `ISSUE FORMAT`:
- Khối các thẻ nằm kề nhau, viền chung `1px solid #111111`:
  - Thẻ chưa chọn: Nền trắng `#FFFFFF`, hình tròn radio rỗng, nhãn `FMT · 01`, tên lựa chọn.
  - Thẻ đang chọn: **Nền đen than `#111111`**, điểm chấm tròn màu lime `•`, nhãn màu lime, chữ tiêu đề màu trắng kem đậm nét.
- Ứng dụng: Chọn câu hỏi trắc nghiệm A/B/C/D, chọn trình độ lớp (Dễ / Vừa / Khó), hoặc chọn hình thức thi.

### 3.6. Bảng thông báo dạng Studio Log (Toast / Log Banner)

- Khung nền trắng kem, bo góc `16px`, viền đen `1px`.
- **Dải viền cam nổi bật (Orange Accent Bar):** Cạnh trái của card có một dải màu cam đậm `4px` (`border-left: 5px solid #FF4D15`).
- Icon bên trái: Đóng trong hình vuông bo góc màu vàng chanh acid viền đen, chứa biểu tượng chuông hoặc radar.
- Header: Nhãn mono `STUDIO LOG · 14:02` kèm badge `* LIVE`.
- Nút đóng: Nút tròn `×` viền đen thanh thoát.

---

## 4. HỆ THỐNG BENTO GRID & QUY TẮC BỐ CỤC (GRID SYSTEM)

### 4.1. Lưới chuẩn 12 Cột (12-Column Master Grid)
- **Container Max Width:** `1280px` căn giữa màn hình.
- **Outer Padding:** `16px` (Mobile), `24px` (Tablet), `32px` (Desktop).
- **Gutter / Gap:** Cố định `14px` (chuẩn mực tham chiếu từ bản thiết kế gốc).

```text
+-----------------------------------------------------------------------------------+
|  COL 1 | COL 2 | COL 3 | COL 4 | COL 5 | COL 6 | COL 7 | COL 8 | COL 9 | COL 10 | COL 11 | COL 12 |
+-----------------------------------------------------------------------------------+
| [=========== HERO FEATURE CARD (SPAN 8) ===========] | [=== STAT / PHOTO CARD (SPAN 4) ===] |
+------------------------------------------------------+------------------------------------+
| [= CARD (SPAN 4) =] | [= ACID LIME CARD (SPAN 4) =]  | [=== DARK METRIC CARD (SPAN 4) ===] |
+-----------------------------------------------------------------------------------+
```

### 4.2. Quy tắc sắp xếp Module bất đối xứng
1. **Dòng tiêu điểm (Hero Spread):** Kết hợp 1 card lớn (span 8) chứa tiêu đề to bản và thông tin cốt lõi + 1 card ảnh halftone hoặc thống kê nhanh (span 4).
2. **Dòng tính năng (Triple Spread):** 3 card đồng span 4 nhưng mang 3 sắc thái đối lập: 1 Card Nền Giấy Kem + 1 Card Nền Acid Lime (One Pop) + 1 Card Nền Đen Than.
3. **Dòng tác vụ chi tiết (Asymmetric Detail):** 1 Card danh sách bài tập/lịch học (span 7 hoặc 8) + 1 Card hành động điểm danh/nộp bài nhanh (span 5 hoặc 4).

### 4.3. Thích ứng Responsive (Mobile & Tablet)
- **Desktop (>= 1024px):** Lưới 12 cột đầy đủ, hiển thị bố cục spread ngang như trang tạp chí mở.
- **Tablet (768px - 1023px):** Lưới chuyển thành 6 cột hoặc 2 cột đối xứng; các card span 8 chuyển thành span 6; card span 4 xếp đôi cạnh nhau.
- **Mobile (< 768px):** 
  - Hệ thống sụp về 1 cột dọc (Single Column Stack).
  - Từng card giữ nguyên viền đen 1px, bo góc giảm còn `16px`.
  - Typography: Heading lớn giảm từ `56px` xuống `32px - 36px` nhưng vẫn giữ font weight 800 cực đậm.
  - Các nhãn micro-label giữ nguyên font monospace 11px để bảo tồn vẻ đẹp kỹ thuật.
  - Các nút bấm CTA kéo dài toàn chiều rộng (`w-full`) nhưng giữ nguyên nút tròn mũi tên bên phải.

---

## 5. THIẾT KẾ CHI TIẾT CÁC MÀN HÌNH CHÍNH (PAGE BENTO BLUEPRINTS)

Dưới đây là thiết kế chi tiết từng màn hình theo đúng phong cách Editorial Bento, phục vụ chính xác các luồng nghiệp vụ của hệ thống:

---

### 5.1. Màn hình Landing Page (Academic Editorial Spread)

Trang chủ công khai giới thiệu lớp học, phong cách như một tờ báo số phát hành:

```text
+---------------------------------------------------------------------------------------------------+
| TOP BAR: [ ACADEMY · SPREAD 01 ]                [ AUTH · LOGIN ]  [ CONTACT: ZALO / FANPAGE ↗ ]   |
+-----------------------------------------------------------------+---------------------------------+
| CARD 1: HERO DISPLAY CARD (Span 8, Row Span 2, Nền Giấy Kem)   | CARD 2: PHOTO CARD (Span 4)     |
| - Micro: ISSUE · 2026 / MULTI-CLASS SYSTEM                      | - Ảnh Halftone Thầy/Cô & Lớp học|
| - Mega Heading:                                                 | - Micro: ARCHIVE · PLATE 01     |
|   Chuyên/Toán                                                   | - Pill: IN RESIDENCE            |
|   Luyện thi Đại học                                             | - Circular Arrow Button ( → )   |
|   Khối 10 · 11 · 12                                             +---------------------------------+
| - Body: Hệ thống phân hóa theo trình độ Dễ - Vừa - Khó.        | CARD 3: STAT OVERVIEW (Span 4)  |
|   Mỗi lớp 50 học sinh, phòng học cố định, điểm danh GPS chuẩn.  | - Nền Đen Than #111111          |
| - Pill Badges: [ KHỐI 10 ] [ KHỐI 11 ] [ KHỐI 12 ]              | - Micro: ACTIVE ENROLLMENT      |
| - Action: [ Xem danh sách lớp học  ( → ) ]                      | - Stat Giant: 380+ (Lime)       |
|                                                                 | - Sub: Học sinh đang theo học   |
+-----------------------------------------------------------------+---------------------------------+
| CARD 4: MATRIX PHÂN LỚP (Span 4)  | CARD 5: POP LIME (Span 4)   | CARD 6: KÊNH LIÊN HỆ (Span 4)   |
| - Nền Trắng, Viền 1px             | - Nền Acid Lime #D4FF00     | - Nền Trắng, Viền 1px           |
| - Micro: CURRICULUM · 03 LEVELS   | - Micro: SIGNATURE · PEDAGOGY- Micro: CONNECT · DIRECT        |
| - 3 Tabs: [ Dễ ] [ Vừa ] [ Khó ]  | - Bold Heading:             | - Zalo: 09xx xxx xxx            |
| - Lịch học cố định không trùng giờ|   Học đúng sức,             | - Fanpage chính thức            |
| - Giáo trình biên soạn riêng      |   tiến bộ từng buổi.        | - [ Nhắn tin ngay  ( → ) ]      |
+-----------------------------------------------------------------+---------------------------------+
```

---

### 5.2. Màn hình Cổng Học Sinh (Student Bento Portal)

Sau khi đăng nhập, học sinh nhìn thấy toàn bộ tình trạng học tập của mình dưới dạng bảng điều khiển in ấn:

```text
+---------------------------------------------------------------------------------------------------+
| TOP BAR: [ STUDENT PORTAL · ID: HS-8842 ]    [ LỚP HIỆN TẠI: 11 - NÂNG CAO ]    [ ĐĂNG XUẤT ]     |
+-----------------------------------------------------------------+---------------------------------+
| CARD 1: QUICK GPS CHECK-IN (Span 7, Nền Acid Lime #D4FF00)      | CARD 2: PHIÊN HỌC HIỆN TẠI (5)  |
| - Micro: ATTENDANCE · RADIUS 200M · 30M WINDOW                  | - Nền Trắng Kem #FAF8F5         |
| - Heading: Điểm danh buổi học hôm nay.                         | - Micro: SCHEDULE · ROOM B204   |
| - Status Pill: [ • PHIÊN ĐANG MỞ ]                              | - Giờ học: 19:00 - 21:00        |
| - Thanh đo khoảng cách (Striped Gauge):                         | - TA phụ trách: Thầy Đức        |
|   [ /////////////////////// 48m / 200m ] (Hợp lệ)               | - Trạng thái vị trí: Đã khớp    |
| - Ghi chú riêng tư: "Không lưu tọa độ thô, chỉ lưu khoảng cách" |                                 |
| - CTA: [ Bấm điểm danh ngay  ( → ) ]                            |                                 |
+-----------------------------------------------------------------+---------------------------------+
| CARD 3: BÀI TẬP VỀ NHÀ & DEADLINE (Span 8)                      | CARD 4: BÀI THI SẮP TỚI (Span 4)|
| - Nền Trắng #FFFFFF, Viền 1px                                   | - Nền Đen Than #111111          |
| - Micro: ASSIGNMENTS · ACTIVE 02                                | - Micro: UPCOMING EXAM          |
| - Danh sách dạng bảng in (Print List):                          | - Tiêu đề: Đề thi Khảo sát 04   |
|   * BT-05: Phương trình lượng giác                              | - Thời gian: 45 PHÚT            |
|     Hạn nộp: 23:59 Chủ Nhật · [ Tải đề PDF ] · [ Nộp bài → ]    | - Mở lúc: 19:30 Tối nay         |
|   * BT-04: Đã nộp · Điểm: 9.5 · Đúng hạn [ ✓ ]                  | - CTA: [ Vào phòng chờ  ( → ) ] |
+-----------------------------------------------------------------+---------------------------------+
| CARD 5: KHO RECORD BÀI GIẢNG (Span 12, Bento Full-Width)                                          |
| - Micro: LECTURE ARCHIVE · UNLISTED REPOSITORY · ORDERED BY LESSON                              |
| - Grid 4 video bài học dạng thẻ bài in:                                                           |
|   [ Thẻ Video 01: Bài mở đầu ]  [ Thẻ Video 02: Hình không gian ]  [ Thẻ Video 03 ]  [ Thẻ 04 ]   |
+---------------------------------------------------------------------------------------------------+
```

---

### 5.3. Màn hình Phòng Thi Trực Tuyến (Distraction-Free Exam Spread)

Giao diện làm bài thi loại bỏ toàn bộ thanh điều hướng thừa, tối ưu cho sự tập trung tuyệt đối nhưng vẫn giữ vững ngôn ngữ Typography siêu đậm và đồng hồ đếm ngược server-side:

```text
+---------------------------------------------------------------------------------------------------+
| BANNER KỸ THUẬT: [ EXAM · TOÁN 11 NÂNG CAO ]  [ ID: ATTEMPT-992 ]  [ AUTOSAVE: SYNCED ✓ ] [ NỘP ]|
+-------------------------------------------------------------+-------------------------------------+
| CỘT TRÁI: KHU VỰC CÂU HỎI CHÍNH (Span 8)                    | CỘT PHẢI: ĐỒNG HỒ & BẢNG CÂU HỎI (4)|
| CARD 1: NỘI DUNG CÂU HỎI (Nền Trắng Giấy, Viền 1px)         | CARD 2: SERVER COUNTDOWN (Nền Đen)  |
| - Micro: QUESTION 04 OF 25 · 0.4 POINTS                     | - Micro: SERVER TIME · STRICT CLOCK |
| - Câu hỏi Display Bold:                                     | - Giant Stat: 34:12                 |
|   "Cho hình chóp S.ABCD có đáy là hình vuông cạnh a..."     | - Subtext: Tự động khóa khi về 00:00|
| - Vùng trả lời (Segmented Selector):                        | - Thanh đo thời gian sọc chéo:      |
|   [ (A) Đáp án A: a√3/2        ]                            |   [ /////////////////------- 72% ]  |
|   [ (B) Đáp án B: a√2/3 (ĐÃ CHỌN - Nền Đen, Chấm Lime •) ]  +-------------------------------------+
|   [ (C) Đáp án C: 2a           ]                            | CARD 3: MA TRẬN 25 CÂU HỎI          |
|   [ (D) Đáp án D: a/2          ]                            | - Lưới 5x5 các ô vuông viền đen:    |
| - Hoặc ô điền ngắn (Short text):                            |   [01✓] [02✓] [03✓] [04●] [05 ]     |
|   Input viền đen đậm, font mono: [ 12.5       ]             |   [06 ] [07 ] [08 ] [09 ] [10 ]     |
| - Nút chuyển câu: [ ← Câu trước ] [ Câu kế tiếp → ]         | - Chú thích: ● Đang làm | ✓ Đã lưu  |
|                                                             +-------------------------------------+
|                                                             | CARD 4: NỘP BÀI THI CHÍNH THỨC      |
|                                                             | - Nền Acid Lime #D4FF00             |
|                                                             | - CTA: [ NỘP BÀI THI NGAY  ( → ) ]  |
+-------------------------------------------------------------+-------------------------------------+
```

---

### 5.4. Màn hình Quản Trị Admin / Trợ Giảng (Control Room Spread)

Dành cho Thầy/Cô và TA quản lý lớp, mở phiên điểm danh và tải lên file Excel đáp án:

```text
+---------------------------------------------------------------------------------------------------+
| TOP BAR: [ ADMIN DESK · MULTI-CLASS ]   [ BỘ LỌC KHỐI: 10 | 11 | 12 ]   [ XUẤT DỮ LIỆU EXCEL ↗ ]  |
+-----------------------------------------------------------------+---------------------------------+
| CARD 1: BỘ ĐIỀU KHIỂN PHIÊN ĐIỂM DANH (Span 7, Nền Kem #FAF8F5) | CARD 2: RADAR TỔNG QUAN (Span 5)|
| - Micro: ATTENDANCE SESSION CONTROLLER                          | - Nền Đen Than #111111          |
| - Dropdown chọn lớp: [ Khối 10 - Nâng Cao (Thứ 3, 19:00) ▼ ]    | - Micro: REALTIME ATTENDANCE    |
| - Tọa độ phòng học: Lat 21.0285, Lng 105.8542                   | - Giant Stat: 46/50 (Lime)      |
| - Bán kính: Cố định 200m · Hạn phiên: 30 phút                   | - Tỉ lệ chuyên cần: 92%         |
| - Action: [ MỞ PHIÊN ĐIỂM DANH CHO LỚP NÀY  ( → ) ]             | - Danh sách vắng mặt gần nhất   |
+-----------------------------------------------------------------+---------------------------------+
| CARD 3: TẢI LÊN ĐỀ BÀI & FILE ĐÁP ÁN EXCEL (Span 7)             | CARD 4: BÁO CÁO NHẬP LIỆU (5)   |
| - Nền Trắng, Viền 1px nét đứt (Dashed Border)                   | - Nền Trắng, Viền 1px           |
| - Micro: ASSIGNMENT CREATOR · XLSX PARSER                       | - Micro: PARSER TERMINAL LOG    |
| - Dropzone kéo thả file PDF đề thi                              | - Trạng thái: 25/25 câu hợp lệ  |
| - Dropzone kéo thả file Excel đáp án (`.xlsx` template)         | - Báo lỗi dòng chi tiết (nếu có)|
| - [ Tải file mẫu template đáp án .xlsx ]                        |   `Row 4: Thiếu điểm số`        |
| - Button: [ Kiểm tra & Xuất bản bài tập  ( → ) ]                |   `Row 7: Đáp án sai format`    |
+-----------------------------------------------------------------+---------------------------------+
```

---

### 5.5. Màn hình Cấp Tài Khoản & Quản Trị Người Dùng (Closed Provisioning Spread)

Dành cho Thầy Tài (Admin) và Trợ Giảng (TA) cấp tài khoản nội bộ và bàn giao thông tin đăng nhập cho học sinh:

```text
+---------------------------------------------------------------------------------------------------+
| TOP BAR: [ ADMIN DESK · PROVISIONING ]       [ @username · ROLE BADGE ]            [ ĐĂNG XUẤT ]  |
+-----------------------------------------------------------------+---------------------------------+
| CARD 1: DANH SÁCH TÀI KHOẢN (Span 8, Nền Trắng, Viền 1px)       | CARD 2: CẤP NHANH (Span 4, Cam) |
| - Micro: PROVISIONED USERS · RBAC ACTIVE                        | - Nền Cam Thầy Tài #FA6705      |
| - Header: Tổng số tài khoản & Bộ lọc (Admin / TA / Học sinh)    | - Micro: PROVISIONING GATEWAY   |
| - Table: Họ tên · @Username · Vai trò · Ngày tạo                | - Heading: Cấp tài khoản mới    |
| - Action: [ Xem chi tiết ] [ Đổi mật khẩu ]                     | - Action: [ Cấp tài khoản ( → )]|
+-----------------------------------------------------------------+---------------------------------+
| MODAL CẤP TÀI KHOẢN (Pinned Header, Scrollable Content, Generous Bottom Padding):                  |
| - Tự động sinh @username từ Họ tên theo chuẩn [tên].[họ đệm] (vd: huy.nguyendinh)                 |
| - Tự động nối số thứ tự nếu trùng (huy.nguyendinh1, huy.nguyendinh2...)                           |
| - Nút random mật khẩu 8 ký tự rõ ràng (Option 1: không 0/O/1/l/I)                                 |
| - Nút 1-click "Sao chép gửi Zalo cho học sinh" sau khi tạo thành công                              |
+---------------------------------------------------------------------------------------------------+
```

---

## 6. KIẾN TRÚC DỮ LIỆU & LOGIC NGHIỆP VỤ (PRESERVED SPECIFICATION)

Để đảm bảo toàn bộ logic sản phẩm không bị thay đổi, phần này lưu giữ nguyên vẹn 100% đặc tả kỹ thuật của cơ sở dữ liệu, quan hệ bảng và các luồng dữ liệu nghiệp vụ:

### 6.1. PostgreSQL Database Schema (Supabase)

```sql
-- 1. Người dùng hệ thống (Admin, TA, Học sinh)
create table users (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'ta', 'student')),
  full_name text not null,
  phone text,
  created_at timestamptz default now()
);

-- 2. Lớp học (Phân theo Khối x Trình độ)
create table classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,              -- vd: "Khối 10 - Nâng cao"
  grade smallint not null check (grade in (10, 11, 12)),
  level text not null check (level in ('dễ', 'vừa', 'khó')),
  schedule_day text,               -- vd: "Thứ 3, Thứ 5"
  schedule_time text,              -- vd: "19:00 - 21:00"
  location_lat double precision,   -- Tọa độ phòng học cố định
  location_lng double precision,
  ta_id uuid references users(id),
  created_at timestamptz default now()
);

-- 3. Quan hệ Ghi danh Học sinh - Lớp
create table class_enrollments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid references classes(id) on delete cascade not null,
  student_id uuid references users(id) on delete cascade not null,
  created_at timestamptz default now(),
  unique(class_id, student_id)
);

-- 4. Phiên điểm danh theo buổi
create table attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid references classes(id) on delete cascade not null,
  opened_by uuid references users(id) not null,
  session_lat double precision not null,
  session_lng double precision not null,
  radius_m int default 200,
  opened_at timestamptz default now(),
  expires_at timestamptz not null   -- opened_at + 30 phút
);

-- 5. Kết quả điểm danh (TUYỆT ĐỐI KHÔNG LƯU TỌA ĐỘ THÔ CỦA HỌC SINH)
create table attendance_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references attendance_sessions(id) on delete cascade not null,
  student_id uuid references users(id) on delete cascade not null,
  distance_m int,                   -- Khoảng cách mét tính từ phòng học
  status text not null check (status in ('present', 'out_of_range', 'expired')),
  checked_at timestamptz default now(),
  unique(session_id, student_id)
);

-- 6. Bài tập về nhà / Đề bài tương tác (ADR-18: 3 loại câu, không giới hạn câu)
create table assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid references classes(id) on delete cascade not null,
  title text not null,
  description text,
  deadline timestamptz not null,
  questions jsonb not null,          -- Mảng câu hỏi: [{id, type, content, options, sub_questions, correct_answer, points}]
  created_by uuid references users(id),
  created_at timestamptz default now()
);

-- 7. Bài nộp bài tập (Lưu lịch sử từng lần làm bài - Multi-Attempt History)
create table submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid references assignments(id) on delete cascade not null,
  student_id uuid references users(id) on delete cascade not null,
  attempt_number int not null default 1,  -- Lần nộp thứ 1, 2, 3...
  answers jsonb not null,                 -- [{question_id, student_answer, sub_answers}]
  score numeric not null,
  is_late boolean default false,          -- true nếu nộp sau deadline (cảnh báo đỏ)
  submitted_at timestamptz default now()
  -- Không dùng unique(assignment_id, student_id) để cho phép làm lại nhiều lần
);

-- 8. Bài kiểm tra trên lớp
create table exams (
  id uuid primary key default gen_random_uuid(),
  class_id uuid references classes(id) on delete cascade not null,
  title text not null,
  duration_minutes int not null,
  opens_at timestamptz not null,
  answer_key jsonb,
  created_at timestamptz default now()
);

-- 9. Phiên làm bài thi của học sinh
create table exam_attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid references exams(id) on delete cascade not null,
  student_id uuid references users(id) on delete cascade not null,
  started_at timestamptz not null,       -- Giờ do SERVER chốt
  deadline_at timestamptz not null,      -- started_at + duration_minutes (SERVER tính)
  answers jsonb default '{}',            -- Autosave debounce từng câu
  score numeric,
  submitted_at timestamptz,
  unique(exam_id, student_id)
);

-- 10. Kho Video bài giảng
create table videos (
  id uuid primary key default gen_random_uuid(),
  class_id uuid references classes(id) on delete cascade not null,
  lesson_name text not null,
  video_url text not null,               -- YouTube unlisted / Google Drive
  order_index int default 0,
  created_at timestamptz default now()
);

-- 11. Đăng ký tư vấn Landing (ADR-26) — migration riêng:
-- supabase/migrations/20261002_consultation_leads.sql
-- consultation_leads (student_name, phone, grade, note, status, staff_note, handled_by, ...)
-- Insert qua POST /api/consultation-leads (service role); staff GET/PATCH trên /admin tab Đăng ký.
```

> **Landing UI (ADR-27, 2026-10-02):** Không dùng card nền đen trên Landing; lime `#D4FF00` = chữ đen; không ảnh photography làm nền card; TA ngang hàng (không Lead); form Contact gửi thật vào `consultation_leads`.

### 6.2. Sơ đồ Thực thể Quan hệ (Mermaid ERD)

```mermaid
erDiagram
    users ||--o{ classes : "TA phụ trách"
    users ||--o{ class_enrollments : "Học sinh tham gia"
    classes ||--o{ class_enrollments : "Chứa học sinh"
    
    classes ||--o{ attendance_sessions : "Có phiên điểm danh"
    users ||--o{ attendance_sessions : "Mở bởi Admin/TA"
    attendance_sessions ||--o{ attendance_records : "Chứa bản ghi"
    users ||--o{ attendance_records : "Thuộc học sinh"
    
    classes ||--o{ assignments : "Có bài tập"
    assignments ||--o{ submissions : "Nhận bài nộp"
    users ||--o{ submissions : "Nộp bởi học sinh"
    
    classes ||--o{ exams : "Có bài thi"
    exams ||--o{ exam_attempts : "Có lượt thi"
    users ||--o{ exam_attempts : "Thực hiện bởi học sinh"
    
    classes ||--o{ videos : "Có video bài giảng"

    users {
        uuid id PK
        text role
        text full_name
        text phone
    }
    classes {
        uuid id PK
        text name
        smallint grade
        text level
        text schedule_day
        text schedule_time
        double location_lat
        double location_lng
        uuid ta_id FK
    }
    class_enrollments {
        uuid id PK
        uuid class_id FK
        uuid student_id FK
    }
    attendance_sessions {
        uuid id PK
        uuid class_id FK
        uuid opened_by FK
        double session_lat
        double session_lng
        int radius_m
        timestamptz opened_at
        timestamptz expires_at
    }
    attendance_records {
        uuid id PK
        uuid session_id FK
        uuid student_id FK
        int distance_m
        text status
        timestamptz checked_at
    }
    assignments {
        uuid id PK
        uuid class_id FK
        text title
        text description
        jsonb questions
        timestamptz deadline
    }
    submissions {
        uuid id PK
        uuid assignment_id FK
        uuid student_id FK
        int attempt_number
        jsonb answers
        numeric score
        boolean is_late
        timestamptz submitted_at
    }
    exams {
        uuid id PK
        uuid class_id FK
        text title
        int duration_minutes
        timestamptz opens_at
        jsonb answer_key
    }
    exam_attempts {
        uuid id PK
        uuid exam_id FK
        uuid student_id FK
        timestamptz started_at
        timestamptz deadline_at
        jsonb answers
        numeric score
        timestamptz submitted_at
    }
    videos {
        uuid id PK
        uuid class_id FK
        text lesson_name
        text video_url
        int order_index
    }
```

### 6.3. Sơ đồ Luồng Nghiệp vụ Cốt lõi (Sequence Diagrams)

#### A. Luồng Điểm danh GPS (Bảo vệ thông tin học sinh dưới 18 tuổi)
1. Admin mở phiên điểm danh cho lớp -> Lưu `session_lat`, `session_lng`, `radius_m = 200`, `expires_at = now() + 30m`.
2. Học sinh vào trang điểm danh -> Trình duyệt yêu cầu quyền Geolocation (kèm thông báo minh bạch).
3. Client gửi tọa độ tạm thời lên API route `/api/attendance/check-in`.
4. API Route tính khoảng cách bằng công thức **Haversine**:
   - Nếu thời gian hiện tại $> \text{expires\_at} \rightarrow \text{status} = \text{'expired'}$.
   - Nếu khoảng cách $\le 200\text{m} \rightarrow \text{status} = \text{'present'}$.
   - Nếu khoảng cách $> 200\text{m} \rightarrow \text{status} = \text{'out\_of\_range'}$.
5. API ghi nhận vào `attendance_records` gồm `distance_m` và `status`. **Không ghi nhận tọa độ thô vào bất kỳ bảng nào**.

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Admin / TA
    actor Student as Học sinh
    participant Client as Web App (Học sinh)
    participant API as Next.js API Route
    participant DB as Supabase DB

    Admin->>API: POST /api/attendance/open (class_id, coords)
    API->>DB: Tạo attendance_sessions (radius=200m, expires_at=now()+30m)
    DB-->>Admin: Phiên điểm danh đã mở thành công

    Student->>Client: Mở trang điểm danh của lớp
    Client->>Client: Xin quyền Geolocation & lấy lat, lng tức thời
    Client->>API: POST /api/attendance/check-in (session_id, lat, lng)
    API->>DB: Kiểm tra: Còn hạn? Học sinh có trong lớp? Đã điểm danh chưa?
    alt Phiên đã hết hạn (> 30 phút)
        API->>DB: Lưu attendance_records (status: 'expired')
        API-->>Client: Báo lỗi: Phiên điểm danh đã kết thúc
    else Còn trong hạn phiên
        API->>API: Tính khoảng cách Haversine (session_coords, student_coords)
        alt Khoảng cách <= 200m
            API->>DB: Lưu attendance_records (distance_m, status: 'present')
            API-->>Client: Điểm danh thành công (Có mặt)
        else Khoảng cách > 200m
            API->>DB: Lưu attendance_records (distance_m, status: 'out_of_range')
            API-->>Client: Cảnh báo: Vị trí quá xa lớp học
        end
    end
    Note over API,DB: DB KHÔNG lưu lat/lng của học sinh!
```

#### B. Luồng Bài tập Deadline & Chấm điểm tự động
1. Admin tải file đề lên Supabase Storage và tải file Excel đáp án (`.xlsx`).
2. API Route dùng thư viện JS (`xlsx`) parse file, kiểm tra tính hợp lệ từng dòng (`cau_so`, `loai_cau`, `dap_an_dung`, `diem`).
3. Nếu có lỗi, trả về danh sách chi tiết lỗi dòng/cột. Nếu hợp lệ, lưu vào `assignments.answer_key (jsonb)`.
4. Học sinh nộp bài -> API Route so khớp đáp án, chấm điểm, kiểm tra nếu `now() > deadline` thì gán `is_late = true`.
5. Cron job hàng ngày tự động quét và xóa file bài nộp trên Storage sau 7 ngày kể từ deadline.

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Admin / Giáo viên
    actor Student as Học sinh
    participant API as Next.js API Route
    participant Storage as Supabase Storage
    participant DB as Supabase DB

    Admin->>Storage: Upload file đề bài (PDF/Word)
    Admin->>API: POST /api/assignments/create (file Excel đáp án, title, deadline)
    API->>API: Parse Excel (xlsx), validate từng dòng câu hỏi/đáp án/điểm
    API->>DB: Lưu assignments (question_file_url, answer_key jsonb, deadline)
    DB-->>Admin: Tạo bài tập thành công

    Student->>DB: Xem danh sách bài tập & tải đề bài
    Student->>API: POST /api/assignments/[id]/submit (answers jsonb)
    API->>DB: Lấy deadline & answer_key của bài tập
    API->>API: So sánh answers với answer_key -> Tính tổng score
    API->>API: So sánh now() với deadline -> is_late = (now() > deadline)
    API->>DB: INSERT INTO submissions (answers, score, is_late, submitted_at)
    API-->>Student: Nộp bài thành công (Hiển thị điểm & trạng thái đúng hạn/muộn)
```

#### C. Luồng Bài thi Trực tiếp trên lớp (Khóa giờ Server & Autosave)
1. Học sinh bấm "Bắt đầu làm bài thi" -> API tạo `exam_attempts` với `started_at = now()` và `deadline_at = started_at + duration_minutes`.
2. Trả danh sách câu hỏi về client (tuyệt đối không gửi kèm `answer_key`). Client nhận `deadline_at` để chạy đồng hồ đếm ngược.
3. Trong suốt thời gian làm bài, mỗi lần học sinh chọn đáp án, client debounce 1.5s gửi `answers (jsonb)` để autosave.
4. Khi học sinh nộp hoặc đồng hồ về 0, API kiểm tra `now() <= deadline_at + 30s` (gia hạn 30s độ trễ mạng). Chấm điểm trắc nghiệm chính xác và chuẩn hóa chuỗi trả lời ngắn (trim, lowercase, bỏ dấu câu thừa) rồi cập nhật `score` và `submitted_at`.

```mermaid
sequenceDiagram
    autonumber
    actor Student as Học sinh
    participant Client as Giao diện Phòng thi
    participant API as Next.js API Route
    participant DB as Supabase DB

    Student->>Client: Bấm "Bắt đầu làm bài thi"
    Client->>API: POST /api/exams/[id]/start
    API->>DB: Kiểm tra: Đã có exam_attempts chưa?
    API->>DB: INSERT INTO exam_attempts (started_at: now(), deadline_at: now() + duration)
    API-->>Client: Trả về danh sách câu hỏi (KHÔNG gửi answer_key) + deadline_at
    Client->>Client: Khởi chạy đồng hồ đếm ngược dựa theo deadline_at

    loop Trong quá trình làm bài
        Student->>Client: Chọn đáp án câu hỏi
        Client->>API: PATCH /api/exams/[id]/autosave (answers jsonb - debounce 1.5s)
        API->>DB: UPDATE exam_attempts SET answers = ... WHERE id = attempt_id
    end

    alt Học sinh chủ động nộp bài hoặc Hết giờ (đồng hồ = 0)
        Client->>API: POST /api/exams/[id]/submit (answers cuối cùng)
        API->>API: Kiểm tra: now() <= deadline_at + 30s ?
        API->>DB: Lấy exam.answer_key
        API->>API: Chấm trắc nghiệm chính xác + Chuẩn hóa trả lời ngắn (trim, lowercase)
        API->>DB: UPDATE exam_attempts SET score = calculated_score, submitted_at = now()
        API-->>Client: Trả về kết quả điểm thi chính thức
    end
```

#### D. Luồng Cấp Tài Khoản Đóng & Đăng Nhập Username (ADR-10 & ADR-12)
1. Thầy Tài (Admin) hoặc Trợ Giảng (TA) nhập Họ và tên học sinh trong modal Quản trị.
2. Client tự động sinh username đề xuất theo định dạng `[tên].[họ đệm]` (vd: `huy.nguyendinh`) và mật khẩu 8 ký tự rõ ràng không trùng lặp thị giác.
3. Khi bấm "Cấp tài khoản", client gọi API `POST /api/admin/users/create`:
   - Kiểm tra quyền: Admin được tạo TA & Học sinh; TA chỉ được tạo Học sinh.
   - Kiểm tra trùng lặp: Nếu `huy.nguyendinh` đã có, tự động chuyển thành `huy.nguyendinh1`, `huy.nguyendinh2`...
   - Gọi Supabase Admin Auth tạo user với email nội bộ ẩn `${username}@lophoc.internal` và `email_confirm: true`.
   - Trigger database tự động ghi bản ghi vào bảng `public.users`.
4. Người cấp bấm nút 1-click "Sao chép gửi Zalo cho học sinh".
5. Học sinh truy cập `/login`, chỉ cần nhập Username và Mật khẩu để bắt đầu học ngay.

```mermaid
sequenceDiagram
    autonumber
    actor Staff as Thầy Tài / Trợ Giảng
    actor Student as Học sinh
    participant WebAdmin as Giao diện /admin
    participant API as API /api/admin/users/create
    participant SupaAuth as Supabase Auth (Admin API)
    participant DB as Supabase DB (public.users)
    participant WebLogin as Giao diện /login

    Staff->>WebAdmin: Nhập "Nguyễn Đình Huy", chọn Role "Học sinh"
    WebAdmin->>WebAdmin: Auto-generate username "huy.nguyendinh" + password 8 chars
    Staff->>WebAdmin: Bấm "Cấp tài khoản"
    WebAdmin->>API: POST /api/admin/users/create (full_name, username, role, password)
    API->>API: Xác thực RBAC caller + giải quyết trùng lặp (nếu có: huy.nguyendinh1)
    API->>SupaAuth: auth.admin.createUser(email: username@lophoc.internal, email_confirm: true)
    SupaAuth->>DB: Trigger handle_new_user -> INSERT INTO public.users
    API-->>WebAdmin: Thành công + trả về thông tin tài khoản
    Staff->>WebAdmin: Bấm "Sao chép gửi Zalo" -> Gửi cho học sinh
    Student->>WebLogin: Nhập username "huy.nguyendinh" + Mật khẩu
    WebLogin->>SupaAuth: auth.signInWithPassword(email: huy.nguyendinh@lophoc.internal, password)
    SupaAuth-->>WebLogin: Đăng nhập thành công -> Điều hướng /portal
```

---

## 7. HƯỚNG DẪN THỰC THI CHO CODING AGENT (DEVELOPER CHEATSHEET)

Khi bắt tay vào code các component giao diện bằng Tailwind CSS, coding agent hãy tuân theo bộ utility class mẫu sau:

1. **Card nền giấy in tiêu chuẩn:**
   ```html
   <div class="bg-[#FAF8F5] border border-[#111111] rounded-[20px] p-6 shadow-none">
     <div class="flex justify-between items-center mb-4">
       <span class="font-mono text-[11px] tracking-widest text-[#525250] uppercase">CLASS · 10 · HARD</span>
       <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#111111] text-[#FAF8F5]">ACTIVE</span>
     </div>
     <h2 class="font-display font-extrabold text-2xl tracking-tight text-[#111111] mb-2">Toán Hình Không Gian</h2>
     <p class="font-sans text-sm text-[#525250] leading-relaxed">...</p>
   </div>
   ```

2. **Nút bấm Primary Action Pill có mũi tên chanh trong vòng tròn đen:**
   ```html
   <button class="group inline-flex items-center gap-3 bg-[#D4FF00] hover:bg-[#cbf500] text-[#111111] border border-[#111111] font-sans font-semibold text-sm pl-5 pr-2 py-2 rounded-full transition-all duration-150">
     <span>Điểm danh ngay</span>
     <span class="w-8 h-8 rounded-full bg-[#111111] text-[#D4FF00] flex items-center justify-center transition-transform duration-150 group-hover:translate-x-0.5">
       →
     </span>
   </button>
   ```

3. **Thanh tiến độ sọc chéo kỹ thuật (Striped Gauge):**
   ```html
   <div class="w-full bg-[#FAF8F5] border border-[#111111] rounded-full h-4 p-0.5 overflow-hidden">
     <div class="h-full rounded-full bg-[#D4FF00]" 
          style="width: 64%; background-image: repeating-linear-gradient(45deg, #D4FF00, #D4FF00 6px, #111111 6px, #111111 8px);">
     </div>
   </div>
   ```

4. **Nhãn vi mô Mono Annotation:**
   ```html
   <p class="font-mono text-[11px] uppercase tracking-wider text-[#525250]">
     CASE · 005 · 26 / <span class="text-[#FF4D15]">EDITORIAL BENTO</span>
   </p>
   ```

---
*Tài liệu này là kim chỉ nam thị giác và kiến trúc bất biến của dự án. Mọi coding agent khi triển khai UI phải đọc kỹ và bám sát từng token, spacing và phong cách thiết kế được định nghĩa tại đây.*
