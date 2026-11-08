# BỘ NHỚ QUYẾT ĐỊNH KIẾN TRÚC (MEMORY.MD)

> **Mục tiêu:** Ghi lại toàn bộ các quyết định kỹ thuật và kiến trúc đã chốt cùng **LÝ DO NỀN TẢNG**.  
> **Nguyên tắc cho Agent:** Tuyệt đối không tự ý thay đổi các quyết định đã có trong tài liệu này khi chưa có yêu cầu rõ ràng từ người dùng. Cập nhật thêm mục mới mỗi khi có quyết định mới phát sinh trong quá trình thực hiện.

---

## 1. DANH SÁCH QUYẾT ĐỊNH ĐÃ CHỐT (ARCHITECTURE DECISION RECORDS - ADR)

### ADR-01: Bỏ backend Python/Render — Dùng thư viện JS (`xlsx`) trong Next.js API Route
- **Trạng thái:** Đã chốt (Accepted)
- **Quyết định:** Không dựng riêng backend Python trên Render để parse Excel. Dùng trực tiếp thư viện JavaScript (`xlsx` hoặc `exceljs`) ngay bên trong Next.js API route (`src/app/api/...`).
- **Lý do:**
  - Quy mô hệ thống: 7-8 lớp × ~50 học sinh, lượng file upload mỗi tuần ít (vài file đề/đáp án).
  - Giảm bớt số lượng dịch vụ từ 5 xuống 3 (Next.js, Supabase, Vercel).
  - Tránh gánh nặng cấu hình CORS, đồng bộ token xác thực (Auth JWT) giữa Next.js và backend ngoài.
  - Phù hợp tuyệt đối với năng lực vận hành của 1 lập trình viên solo, part-time. Nếu sau này logic chấm tự luận quá phức tạp mới cân nhắc tách service riêng.

---

### ADR-02: Điểm danh GPS bán kính 200m, thời hạn phiên 30 phút
- **Trạng thái:** Đã chốt (Accepted)
- **Quyết định:** Mỗi phiên điểm danh (`attendance_sessions`) có bán kính hợp lệ cố định $R = 200\text{m}$, tự động hết hạn sau 30 phút kể từ lúc mở.
- **Lý do:**
  - Bán kính 200m đủ rộng để triệt tiêu sai số GPS khi học sinh ngồi trong phòng học bê tông, nhà kính ở đô thị (vốn có sai số từ 20m - 80m).
  - Giới hạn 30 phút đủ cho toàn bộ học sinh đến lớp điểm danh, đồng thời ngăn chặn học sinh vắng mặt ở nhà điểm danh bù sau khi kết thúc buổi học.
  - **Chấp nhận rủi ro:** 200m không chống được việc học sinh ngồi gần nhau điểm danh hộ. Tuy nhiên với mô hình lớp học thêm quy mô nhỏ, ta ưu tiên trải nghiệm đơn giản, không cần áp dụng các giải pháp quá cồng kềnh như mã QR xoay động hay chụp ảnh selfie nhận diện khuôn mặt.

---

### ADR-03: Bảo vệ quyền riêng tư học sinh — Tuyệt đối không lưu tọa độ thô (lat/lng)
- **Trạng thái:** Đã chốt (Accepted)
- **Quyết định:** Khi học sinh gửi tọa độ từ trình duyệt lên API, server dùng công thức Haversine tính khoảng cách so với tọa độ phiên học. Bảng `attendance_records` **chỉ lưu `distance_m` (khoảng cách theo mét) và `status` (`present` / `out_of_range` / `expired`)**. Tuyệt đối không tạo cột lưu `lat`/`lng` của học sinh.
- **Lý do:**
  - Đối tượng sử dụng phần lớn là học sinh phổ thông (nhiều em dưới 18 tuổi).
  - Việc thu thập và lưu trữ lịch sử vị trí địa lý chính xác tiềm ẩn rủi ro rất lớn về quyền riêng tư và an toàn dữ liệu trẻ vị thành niên nếu hệ thống xảy ra sự cố rò rỉ.
  - Về mặt nghiệp vụ giáo viên, giáo viên chỉ cần biết "học sinh có mặt tại lớp hay không", không cần biết vị trí chính xác của học sinh.

---

### ADR-04: Quản lý thời gian làm bài thi hoàn toàn phía Server
- **Trạng thái:** Đã chốt (Accepted)
- **Quyết định:**
  - Khi học sinh bắt đầu làm bài kiểm tra, server ghi nhận `started_at = now()` và tự tính `deadline_at = started_at + duration_minutes`.
  - Phía client chỉ nhận `deadline_at` để hiển thị đồng hồ đếm ngược trực quan.
  - Khi nộp bài (`submit`), server so sánh thời gian hiện tại của server với `deadline_at` (cộng thêm 30 giây bù độ trễ mạng). Không chấp nhận bất kỳ mốc thời gian nào do client tự gửi lên.
  - Hỗ trợ Autosave liên tục vào trường `answers (jsonb)` để chống mất bài thi khi học sinh gặp sự cố mạng hoặc tắt nhầm tab.
- **Lý do:**
  - Giờ ở client hoàn toàn có thể bị can thiệp (chỉnh lùi đồng hồ máy tính/điện thoại để gian lận thời gian). Đây là lỗ hổng phổ biến nhất khi tự phát triển hệ thống thi online.

---

### ADR-05: Phân chia lớp theo Khối (10/11/12) × Trình độ (dễ/vừa/khó)
- **Trạng thái:** Đã chốt (Accepted)
- **Quyết định:** Hệ thống phân loại lớp dựa trên 2 thuộc tính: `grade` (10, 11, 12) và `level` ("dễ", "vừa", "khó"), không chia theo môn học.
- **Lý do:**
  - Dự án phục vụ cho trung tâm/thầy cô dạy chuyên một môn (hoặc dạy kèm chuyên sâu theo khối).
  - Mỗi lớp có lịch học cố định trong tuần (`schedule_day`, `schedule_time`), không đè lịch nhau.
  - Cho phép hệ thống tự động nhận diện và gợi ý lớp học đang diễn ra cho học sinh dựa trên thời gian thực tế.

---

### ADR-06: Tự động dọn dẹp file bài tập quá hạn 7 ngày
- **Trạng thái:** Đã chốt (Accepted)
- **Quyết định:** Thiết lập cron job (Vercel Cron hoặc Supabase Edge Function) chạy hàng ngày để xóa các file đề bài và bài nộp học sinh trên Supabase Storage nếu đã quá 7 ngày kể từ `deadline`.
- **Lý do:**
  - Giữ dung lượng Supabase Storage nằm trong giới hạn Free Tier.
  - Các bài tập về nhà sau khi đã chấm và hết hạn khiếu nại thì không cần lưu trữ file nhị phân dung lượng lớn lâu dài trong storage chính.

---

### ADR-07: Nhúng Video bài giảng từ YouTube (Unlisted) hoặc Google Drive
- **Trạng thái:** Đã chốt (Accepted) — **phạm vi theo lớp / Drive bị supersede một phần bởi ADR-34**
- **Quyết định:** Bảng `videos` chỉ lưu trữ URL (`video_url`) trỏ đến video ở chế độ Unlisted trên YouTube hoặc link chia sẻ trên Google Drive. Hệ thống không xây dựng chức năng upload/host video trực tiếp.
- **Cập nhật ADR-34:** Kho video **dùng chung** (không `class_id`); chỉ YouTube iframe trong Tuần 7; import Sheet/Excel.
- **Lý do:**
  - Video có dung lượng lớn và ngốn băng thông khủng khiếp. Tự host video sẽ làm phình chi phí hạ tầng (bandwidth, storage) vượt quá ngân sách của dự án solo.
  - Sử dụng hạ tầng CDN của YouTube/Drive cho chất lượng stream tối ưu và hoàn toàn miễn phí.

---

### ADR-08: Loại bỏ card nền đen than — Chuyển toàn bộ sang nền màu cam thương hiệu Thầy Tài (#FA6705)
- **Trạng thái:** Đã thay thế (Deprecated) — xem **ADR-33** (palette indigo editorial; không còn cam/lime làm brand)
- **Quyết định:** Không sử dụng card nền đen (`bg-ink` / `#111111`) trên giao diện. Toàn bộ các card từng có nền đen (Thẻ ảnh Thầy Tài, Thẻ thống kê cộng đồng Fanpage 3.1K, Khung ảnh chân dung, Nút chọn active) được chuyển sang nền màu cam đậm thương hiệu `#FA6705` (`bg-accent-orange`) với chữ trắng kem và viền đen mảnh 1px.
- **Lý do:**
  - Đồng bộ chuẩn xác với bộ nhận diện thực tế của Lớp Toán Thầy Tài (ảnh bìa Facebook và logo đều mang tone màu cam ấm áp `#FA6705`).
  - Giúp giao diện sáng sủa, thân thiện hơn với học sinh và phụ huynh, không bị cảm giác quá tối hoặc nặng nề của dark theme mà vẫn giữ trọn vẹn chất lượng in ấn nghệ thuật (Editorial Bento Grid).

---

### ADR-09: Chốt Style Design của Landing Page làm chuẩn mực cho toàn bộ hệ thống
- **Trạng thái:** Đã chốt (Accepted)
- **Quyết định:** Mọi màn hình và tính năng phát triển tiếp theo (Student Portal, Admin/TA Dashboard, Điểm danh GPS, Phòng thi trực tuyến, Bài tập Deadline, Video bài giảng) bắt buộc phải tuân theo 100% ngôn ngữ thiết kế đã chốt tại Landing Page demo này:
  - Hệ màu: Nền giấy kem (`#F4F1EA`), Card trắng kem (`#FAF8F5`/`#FFFFFF`), Card cam thương hiệu (`#FA6705`), Điểm nhấn Acid Lime (`#D4FF00`).
  - Đường nét: Viền đen mảnh `1px solid #111111`, bo góc vừa phải (`16px`/`20px`/`24px`), không dùng bóng mờ đổ bóng nặng (chỉ dùng flat border hoặc retro offset `2px 2px 0px #111111`).
  - Typography: Heading Display siêu đậm (`Bricolage Grotesque`), Body text dễ đọc (`Inter`), Micro-labels (`JetBrains Mono` uppercase cách chữ rộng phân cách dấu `·`).
  - Component: Nút bấm viên thuốc tích hợp mũi tên tròn `→`, nhãn `StatusPill` luôn có `whitespace-nowrap` chống bẻ dòng, thanh tiến trình sọc chéo kỹ thuật.
- **Lý do:** Người dùng và thầy đã chính thức phê duyệt mẫu giao diện Landing Page; việc đóng băng style này đảm bảo tính nhất quán thị giác xuyên suốt toàn bộ vòng đời phát triển dự án.

### ADR-10: Mô hình Cấp Tài Khoản Đóng (Closed Provisioning Auth Model)
- **Trạng thái:** Đã chốt (Accepted)
- **Quyết định:**
  - Tuyệt đối không mở tính năng Đăng ký tài khoản tự do (Sign-up / Register) cho người ngoài.
  - Xóa toàn bộ form/link đăng ký trên giao diện, trang `/login` chỉ phục vụ đăng nhập tài khoản được cấp nội bộ.
  - Tài khoản Admin (Thầy Tài) được cấp cố định từ đầu.
  - Phân cấp quản trị RBAC:
    - **Admin:** Toàn quyền tạo/quản lý tài khoản Trợ giảng (`ta`) và Học sinh (`student`).
    - **Trợ giảng (TA):** Chỉ được phép tạo/quản lý tài khoản Học sinh (`student`), tuyệt đối không được phép tạo Admin hoặc TA khác.
    - **Học sinh:** Không có quyền tạo tài khoản.
  - Cơ chế kỹ thuật: Cấp tài khoản qua Server API Route `/api/admin/users/create` bằng `adminClient.auth.admin.createUser` với `email_confirm: true` (học sinh không cần bấm link xác nhận email).
- **Lý do:** Đảm bảo sĩ số chuẩn 50 em/lớp, ngăn chặn spam/học sinh lạ vào hệ thống, tối ưu trải nghiệm học sinh cấp 3 (đăng nhập là học ngay không cần xác nhận mail).

---

### ADR-11: Quản lý Dữ liệu Mẫu (Placeholder Data) & Chiến lược Cập nhật Dữ liệu Thật từ Thầy Tài
- **Trạng thái:** Đã chốt (Accepted)
- **Quyết định:**
  - Toàn bộ dữ liệu lớp học hiện tại trong database (`public.classes`) và giao diện (`src/data/mockData.ts`) là dữ liệu mẫu giả định (Khối 10, 11, 12 × 3 trình độ dễ/vừa/khó).
  - Dữ liệu này chỉ phục vụ hoàn thiện cấu trúc schema, logic phân lớp và giao diện trực quan cho giai đoạn nền tảng (Tuần 1).
  - Khi Thầy Tài cung cấp thông tin thực tế chính thức (Tên lớp cụ thể, ca học trong tuần, tọa độ GPS phòng học thật, danh sách trợ giảng và học sinh thực tế), hệ thống sẽ cập nhật thông qua:
    1. Trang quản trị Admin (CRUD Classes & Enrollments ở Tuần 2).
    2. File script migration cập nhật hoặc seed data chính thức mà không làm xáo trộn kiến trúc hệ thống đã xây dựng.
- **Lý do:** Giúp tiến độ phát triển kỹ thuật và kiểm thử không bị nghẽn (unblock), hệ thống sẵn sàng đón nhận dữ liệu thật bất cứ lúc nào thầy gửi mà không cần đập đi xây lại.

---

### ADR-12: Định Danh Bằng Username Thuần Túy & Thuật Toán Mật Khẩu Chống Nhầm
- **Trạng thái:** Đã chốt (Accepted)
- **Quyết định:**
  - Loại bỏ hoàn toàn khái niệm email trên toàn bộ giao diện học sinh và quản trị. Người dùng chỉ biết và sử dụng duy nhất **Tên đăng nhập (Username)** và **Mật khẩu**.
  - Quy chuẩn Tên đăng nhập: Tự động chuyển đổi từ Họ và tên theo định dạng `[tên].[họ đệm]` viết thường không dấu (vd: `Nguyễn Đình Huy` $\rightarrow$ `huy.nguyendinh`).
  - Thuật toán giải quyết trùng lặp tên: Khi tạo học sinh mới trùng username với học sinh đã có trước đó, tự động nối thêm số thứ tự tăng dần bắt đầu từ 1 (`huy.nguyendinh` $\rightarrow$ `huy.nguyendinh1` $\rightarrow$ `huy.nguyendinh2`...).
  - Thuật toán sinh mật khẩu ngẫu nhiên: Áp dụng Phương án 1 (sinh 8 ký tự từ bảng chữ & số loại bỏ các ký tự dễ nhầm: bỏ `0, O, 1, l, I`, đảm bảo luôn có chữ hoa, chữ thường và chữ số).
  - Cơ chế kỹ thuật: Supabase Auth bên dưới sử dụng định danh ngầm `${username}@lophoc.internal` hoàn toàn vô hình với người dùng.
  - Hỗ trợ thao tác: Tích hợp nút sao chép thông tin tài khoản 1-click trên bảng quản trị để Thầy/TA gửi ngay cho học sinh/phụ huynh qua Zalo.
- **Lý do:** Tối ưu tối đa trải nghiệm của học sinh cấp 3, loại bỏ hoàn toàn phiền toái về email, tăng tốc độ cấp tài khoản cho trung tâm.

### ADR-13: Quy định Sĩ số Tham chiếu ~50 Học sinh (Soft Benchmark, Không Khóa Cứng)
- **Trạng thái:** Đã chốt (Accepted)
- **Quyết định:** Sĩ số 50 học sinh/lớp là con số định hướng và ước lượng tham chiếu về dung lượng phòng học. Hệ thống hiển thị thanh tiến độ trực quan tỷ lệ lấp đầy (`StripedGauge`, vd: `48/50 em`, `52/50 em`), nhưng tuyệt đối **không khóa cứng** chức năng ghi danh khi lớp đạt hoặc vượt mốc 50 học sinh. Admin và Trợ giảng vẫn có thể gán thêm học sinh vào lớp linh hoạt theo nhu cầu thực tế của trung tâm.
- **Lý do:** Đáp ứng yêu cầu nghiệp vụ thực tế của lớp học thêm (các lớp ôn thi trọng điểm có thể có thêm học sinh dự thính, học bù hoặc chuyển lớp đột xuất, tránh việc hệ thống chặn cứng gây ách tắc vận hành).

### ADR-14: Tọa độ Điểm danh Động theo Vị trí Người Mở Phiên (Thầy/TA), Không Cố Định ở Cấp Lớp
- **Trạng thái:** Đã chốt (Accepted)
- **Quyết định:**
  - Lớp học (`classes`) **không cần và không lưu trữ tọa độ cố định** (`location_lat`, `location_lng`).
  - Tọa độ phòng học chỉ xuất hiện khi Thầy Tài hoặc Trợ giảng bấm **"Mở điểm danh"** cho buổi học. Khi đó trình duyệt của Thầy/TA sẽ xin quyền Geolocation, lấy tọa độ GPS thực tế của người mở phiên tại phòng học hôm đó và lưu vào bảng `attendance_sessions (session_lat, session_lng, radius_m = 200, opened_at, expires_at = now() + 30m)`.
  - Học sinh khi điểm danh sẽ so khớp cự ly với tọa độ phiên học động này (trong bán kính 200m).
- **Lý do:**
  - Phù hợp với thực tế trung tâm dạy thêm: Lớp có thể chuyển phòng, đổi cơ sở, hoặc thầy dạy ở địa điểm linh hoạt mà không cần phải vào hệ thống sửa tọa độ tĩnh của lớp học trước đó.
  - Tối giản form tạo/sửa lớp học: Thầy và Trợ giảng chỉ cần tập trung vào Tên lớp, Khối, Trình độ, Lịch học và Phân công trợ giảng, không phải nhập số liệu vĩ độ/kinh độ GPS phức tạp.

### ADR-15: Phân Quyền Lớp Học (Admin vs TA), Kết Nối Landing Page & Tự Động Xếp Lớp Khi Cấp Tài Khoản
- **Trạng thái:** Đã chốt (Accepted)
- **Quyết định:**
  - **Phân định rõ thẩm quyền:**
    - **Admin (Thầy Tài):** Toàn quyền Tạo mới, Chỉnh sửa thông tin, Xóa lớp học; Xếp/gỡ học sinh vào lớp; Cấp tài khoản Trợ giảng & Học sinh.
    - **Trợ giảng (TA):** Chỉ có quyền Xếp/gỡ học sinh vào lớp đã có sẵn. Tuyệt đối **không** có quyền tạo mới, chỉnh sửa cấu hình hay xóa lớp học. Chỉ được cấp tài khoản Học sinh.
  - **Đồng bộ hóa Landing Page:** Bỏ hoàn toàn việc import `mockClasses` tĩnh trong `src/components/landing/ClassList.tsx`. Chuyển sang gọi trực tiếp API sống `GET /api/classes` (cùng nguồn dữ liệu với Admin Dashboard). Khi Admin tạo hoặc cập nhật lớp trong Admin Dashboard, lớp học và sĩ số sẽ lập tức hiển thị đồng bộ trên Landing Page. Nếu chưa có lớp nào, hiển thị Empty State trang nhã khuyến khích để lại liên hệ.
  - **Xếp lớp tức thì khi cấp tài khoản:** Tại modal "Cấp Tài Khoản Mới" của cả Admin và Trợ giảng, khi tạo tài khoản Học sinh sẽ có thêm mục chọn nhanh lớp học từ danh sách các lớp đang mở. Hệ thống tự động ghi danh học sinh vào bảng `class_enrollments` ngay sau khi tạo tài khoản thành công mà không cần phải thực hiện thêm bước xếp lớp riêng biệt.
- **Lý do:** Đáp ứng trực tiếp yêu cầu nghiệp vụ thực tế của Thầy Tài: giữ cho quy trình phân lớp tinh gọn, hạn chế tối đa thao tác thủ công nhiều bước, bảo vệ cấu trúc lớp học trung tâm khỏi bị chỉnh sửa ngoài ý muốn bởi trợ giảng, đồng thời đảm bảo thông tin lịch học trên Landing Page luôn chính xác 100% theo thời gian thực.

---

### ADR-16: Phân Hệ Giao Bài Tập & Nộp Bài Trắc Nghiệm Online (BTVN Form Độc Lập)
- **Trạng thái:** Đã thay thế bởi ADR-18 (Superseded by ADR-18)
- **Ghi chú:** Hướng tiếp cận cũ chỉ là phiếu khoanh A/B/C/D rỗng đối chiếu file PDF bên ngoài, đã bị thay thế hoàn toàn bởi mô hình đề bài tương tác trực tiếp (Azota/Quizizz) trong ADR-18.

---

### ADR-17: Chuẩn Hóa File Mẫu Excel (.xlsx) & Trình Import Đáp Án Trắc Nghiệm Thông Minh
- **Trạng thái:** Đã thay thế bởi ADR-18 (Superseded by ADR-18)
- **Ghi chú:** File template cũ chỉ có cột số câu và chữ cái đáp án, được nâng cấp thành template Excel đầy đủ: Mã câu, Loại câu (3 dạng), Nội dung câu hỏi, Lựa chọn, Đáp án và Điểm số trong ADR-18.

---

### ADR-18: Tái Thiết Toàn Diện Phân Hệ Bài Tập Về Nhà (BTVN) — Đề Bài Tương Tác Trực Tiếp 3 Loại Câu, Barem Đúng/Sai Chuẩn Bộ GD&ĐT, Lưu Lịch Sử Luyện Tập (Khóa Điểm Lần 1)
- **Trạng thái:** Đã chốt theo yêu cầu người dùng & Đã hoàn thành 100% (Accepted & Completed)
- **Quyết định:**
  1. **Quyền hạn:** Cả Admin (Thầy Tài) và Giảng viên / Trợ giảng (TA) đều có quyền tạo, giao bài tập về nhà và xem sổ điểm cho từng lớp.
  2. **Quy mô & 3 Loại câu hỏi linh hoạt (Không giới hạn số câu):**
     - **Loại 1: Trắc nghiệm 1 đáp án đúng (`trac_nghiem`):** Hiển thị câu hỏi + các lựa chọn dạng Radio Button card (A, B, C, D), chọn 1. Tính điểm nguyên câu.
     - **Loại 2: Trắc nghiệm Đúng/Sai 4 ý nhỏ (`dung_sai`):** 1 câu gồm 4 ý nhỏ (a, b, c, d), mỗi ý có nút toggle chọn `[ĐÚNG]` hoặc `[SAI]` riêng biệt. Chấm điểm theo **Barem chuẩn Bộ Giáo Dục & Đào Tạo**:
       - Đúng 1 ý: 10% điểm câu (0.1đ/1.0đ)
       - Đúng 2 ý: 25% điểm câu (0.25đ/1.0đ)
       - Đúng 3 ý: 50% điểm câu (0.50đ/1.0đ)
       - Đúng 4 ý: 100% điểm câu (1.00đ/1.0đ)
     - **Loại 3: Trả lời ngắn (`tra_loi_ngan`):** Học sinh nhập văn bản/số vào ô text input. Server so khớp với đáp án mẫu sau khi đã chuẩn hóa (trim + lowercase + hỗ trợ nhiều đáp án tương đương qua `|`, `/`, `,`) để triệt tiêu khác biệt khoảng trắng/hoa thường.
  3. **Lộ trình tạo đề tự động 2 giai đoạn:**
     - **Giai đoạn 1 (Đã hoàn thiện):** File Excel mẫu 9 cột cố định (`Mã câu`, `Loại câu`, `Nội dung`, `Ý a`, `Ý b`, `Ý c`, `Ý d`, `Đáp án`, `Điểm`). Parser đọc file, kiểm tra tính hợp lệ và báo chi tiết dòng/cột lỗi. Tải template trực tiếp từ `/api/assignments/template` (`mau-bai-tap-ve-nha-thay-tai.xlsx`).
     - **Giai đoạn 2 (Đã hoàn thiện — xem ADR-20 → ADR-25):** Import file Word/PDF đề bài gốc, Gemini structured output + AnswerBank, Human-in-the-Loop xem trước/chỉnh đáp án/cắt hình, Excel 9 cột làm fallback.
  4. **Giao diện làm bài trực tiếp cho Học sinh (`/portal`):**
     - Hiển thị toàn bộ nội dung câu hỏi và các lựa chọn/công tắc/ô nhập liệu trực tiếp trên giao diện tương tự Azota/Quizizz (bố cục rõ ràng, thanh tiến độ, dải nhảy câu nhanh, lọc câu chưa làm/đã làm).
     - Không dùng mô hình chỉ khoanh bubble rỗng phải nhìn qua PDF rời rạc như trước.
  5. **Chính sách Hạn nộp bài (Deadline):**
     - Sau khi hết hạn (quá deadline), học sinh VẪN làm bài và nộp bài được bình thường.
     - Hệ thống tự động đánh dấu cờ `is_late = true` và hiển thị cảnh báo màu đỏ nổi bật **"NỘP TRỄ"** trên giao diện bài làm và sổ điểm.
  6. **Quy Tắc Lưu Điểm & Lịch Sử Làm Lại (Multi-Attempt Policy):**
     - Học sinh được quyền bấm "Luyện tập lại ↺" làm lại bài nhiều lần để ôn tập thi cử.
     - **Quy tắc cốt lõi:** **Chỉ lưu điểm lần đầu tiên (Attempt 1) vào sổ điểm chính thức của lớp.** Điểm số chính thức này (`official_score` / `submissions.score`) được khóa vĩnh viễn, không bị ghi đè bởi các lần nộp sau.
     - Toàn bộ các lần làm bài (kèm đáp án và điểm từng lần) được lưu vào mảng `answers.history` trong cơ sở dữ liệu.
     - Admin và Học sinh có bộ chuyển đổi `Lần 1 (Chính thức)`, `Lần 2 (Luyện tập)`, ... để soi chi tiết từng lần làm.
  7. **Ranh giới an toàn (Scope Guard):**
     - Chỉ xóa và viết lại mã nguồn/schema liên quan đến `assignments` và `submissions`.
     - Tuyệt đối không thay đổi bất kỳ thành phần nào của Landing Page, Auth 3-role, Quản lý lớp học (`classes`, `class_enrollments`) đã hoàn thiện.
- **Trạng thái kiểm thử:** Đã kiểm thử tự động toàn diện qua `verify_homework.ts` (MoET barem, 3 loại câu, short answer normalization) và `verify_db_e2e.ts` (kết nối Supabase thật, tài khoản thật, insert bài tập, nộp lần 1, nộp lần 2 luyện tập, xác thực khóa điểm lần 1, dọn sạch dữ liệu test) đều đạt 100% PASS. `npm run build` đạt production ready.
- **Lý do:** Đáp ứng đúng 100% nghiệp vụ khảo sát và kiểm tra chất lượng thực tế của Thầy Tài, chuẩn hóa theo định dạng đề thi tốt nghiệp THPT mới.

---

### ADR-19: Chuẩn Hóa Hiển Thị Ký Hiệu & Công Thức Toán Học Bằng KaTeX / LaTeX
- **Trạng thái:** Đã hoàn thành 100% (Completed)
- **Quyết định:**
  1. Cài đặt thư viện `katex` và `@types/katex`, nhúng CSS `katex/dist/katex.min.css` vào `RootLayout` (`src/app/layout.tsx`).
  2. Xây dựng component dùng chung `src/components/ui/MathText.tsx` hỗ trợ:
     - Tokenize văn bản hỗn hợp (Tiếng Việt xen lẫn công thức toán).
     - Inline math `$ ... $` và `\( ... \)`.
     - Block math `$$ ... $$` và `\[ ... \]`.
     - Tự động nhận diện công thức toán thuần bắt đầu bằng lệnh LaTeX (`\frac`, `\sqrt`, `\int`...).
     - Chế độ an toàn `throwOnError: false` chống sập giao diện khi có cú pháp lỗi nhỏ.
  3. Áp dụng đồng bộ cho:
     - Đề bài và các phương án lựa chọn A/B/C/D (`trac_nghiem`).
     - Nội dung 4 ý nhỏ a, b, c, d của câu Đúng/Sai (`dung_sai`).
     - Câu hỏi và đáp án mẫu của câu Trả lời ngắn (`tra_loi_ngan`).
     - Giao diện làm bài trực tiếp của Học sinh (`/portal`) trong cả chế độ làm bài (Doing) và chế độ xem lại (Review).
     - Bản xem trước đề thi và Sổ điểm chi tiết của Admin/Trợ giảng (`/admin`).
  4. Cập nhật `src/data/sample-homework-12.ts` chuẩn hóa 10 câu hỏi mẫu sang LaTeX và tích hợp hướng dẫn cú pháp LaTeX vào Sheet 3 của file Excel mẫu `mau-bai-tap-ve-nha-thay-tai.xlsx`.
- **Trạng thái kiểm thử:** Vượt qua toàn bộ kiểm thử TypeScript `npx tsc --noEmit` (0 lỗi), kiểm thử tự động `verify_homework.ts`, `verify_db_e2e.ts` và production build `npm run build` thành công 100%.
- **Lý do:** Đáp ứng trực tiếp yêu cầu của Thầy Tài về việc hiển thị các công thức giải tích, hình học không gian, phân thức, căn thức, ma trận, vector... chuẩn chỉ, đẹp mắt và chuyên nghiệp hơn so với plain-text thuần.

---

### ADR-20: Tích Hợp Trực Tiếp Tính Năng Import Đề Thi Từ File Word (.docx) & PDF (.pdf) Vào Phân Hệ Bài Tập Về Nhà (BTVN)
- **Trạng thái:** Đã hoàn thành 100% (Completed)
- **Quyết định:**
  1. **Kiến trúc Dual-Engine (2 tầng xử lý):**
     - **Tầng 1 (Cốt lõi - Smart Rule-Based Engine):** Sử dụng `mammoth` (.docx) và `pdf-parse` (.pdf) để trích xuất cấu trúc văn bản. Bóc tách tự động:
       + Tiêu đề đề bài (`suggested_title`) từ phần đầu tài liệu.
       + Loại bỏ phần tóm tắt lý thuyết mở đầu để tập trung vào câu hỏi.
       + Nhận diện 3 dạng câu hỏi chuẩn Bộ GD&ĐT: Trắc nghiệm 4 lựa chọn (A/B/C/D), Trắc nghiệm Đúng/Sai 4 ý nhỏ (a/b/c/d kèm đáp án boolean), và Trả lời ngắn.
       + Bóc tách bảng đáp án ở cuối đề (`BẢNG ĐÁP ÁN: 1.A 2.B...`) và đáp án trong `Lời giải: Chọn [A-D]` / `[Đúng]`, `[Sai]`.
       + Chuẩn hóa ký hiệu toán học phổ biến ($\in, \notin, \mathbb{R}, \sqrt{}, \int, \le, \ge, \pm, \infty...$) sang KaTeX LaTeX.
       + Hoạt động offline 100%, chi phí 0đ, tốc độ tức thì (< 1 giây).
     - **Tầng 2 (Nâng cao - Gemini AI Engine):** Tự động kích hoạt khi có `GEMINI_API_KEY` trong môi trường server, hỗ trợ các đề thi có cấu trúc phức tạp và tối ưu định dạng công thức toán học chuyên sâu.
  2. **Quy trình Human-in-the-Loop tại Modal Giao Bài (`/admin`):**
     - Thêm thanh chuyển đổi nguồn đề thi: Tab "Nạp từ file Word (.docx) / PDF", Tab "Nạp từ file Excel (.xlsx)" và Nút nạp nhanh "Đề mẫu 12".
     - Khi tải tệp Word/PDF lên, hệ thống gọi `POST /api/assignments/parse-document` và đổ toàn bộ câu hỏi vào bảng xem trước.
     - Cho phép Thầy/Trợ giảng thao tác trực tiếp trên giao diện xem trước:
       + Click vào bất kỳ lựa chọn A/B/C/D nào để đổi đáp án đúng 1-click.
       + Click vào nhãn `[ĐÚNG]` / `[SAI]` của từng ý a, b, c, d để đổi tính đúng sai.
       + Sửa đáp án mẫu câu trả lời ngắn.
       + Chỉnh sửa điểm số từng câu hoặc xóa câu hỏi không cần thiết.
  3. **Ranh giới an toàn (Scope Guard):**
     - Tuyệt đối không thay đổi bất kỳ thành phần nào của Landing Page, Auth 3-role, Quản lý lớp học (`classes`, `class_enrollments`).
- **Trạng thái kiểm thử:** Vượt qua kiểm thử tự động `scripts/verify_import_feature.ts` trên tài liệu thực tế của Thầy Tài (`media_1790696781169.docx` bóc tách trọn vẹn 61 câu) và format đề hỗn hợp 2025. Production build `npm run build` thành công 100%.
- **Lý do:** Đáp ứng trực tiếp yêu cầu của Thầy Tài và Trợ giảng: cho phép đưa trực tiếp file Word/PDF giáo án có sẵn vào hệ thống làm bài tập trực tuyến mà không cần mất công gõ lại hoặc nhập trung gian qua file Excel.

---

### ADR-21: Chuẩn Hóa Cấu Trúc Đề Thi Bằng Gemini Structured Outputs (responseSchema)
- **Trạng thái:** Đã chốt (Accepted)
- **Quyết định:** Sử dụng tính năng `generationConfig.responseSchema` của Gemini API để khóa cứng ngữ pháp sinh token ở tầng mô hình. Toàn bộ đề thi (Word / PDF) bất kể nguồn gốc đều được ép vào một JSON Contract cố định gồm `suggested_title` và mảng `questions` (chứa `id`, `type`, `content`, `options`, `sub_questions`, `correct_answer`, `points`, `page_number`, `has_figure`). Khắc phục triệt để lỗi cú pháp JSON vặt từ LLM.
- **Lý do:** Đảm bảo 100% tính ổn định, parse được ngay bằng `JSON.parse` chuẩn, không bao giờ bị văng lỗi cú pháp làm sập luồng bóc tách.

---

### ADR-22: Giải Pháp Human-in-the-Loop Cố Định Cho Hình Vẽ & Đồ Thị Vector PDF
- **Trạng thái:** Đã chốt chính thức (Accepted - Permanent Solution) — cập nhật 2026-10-02
- **Quyết định:**
  1. **Human-in-the-Loop là đường chính thức & lâu dài** cho hình vẽ / đồ thị vector trong đề PDF:
     - **Cắt từ trang đề:** `PdfCropModal` — cuộn dọc lướt trang (không dùng nút trước/sau), kéo chuột khoanh vùng, zoom, Ctrl+V, tải file.
     - **Dán Clipboard / Upload ảnh** tại từng câu trên modal giao bài.
     - **Ảnh nhúng raster** (bitmap đủ lớn trong PDF/Word) vẫn được trích tự động khi có.
  2. **Soft auto-crop (best-effort, không thay HITL):** Khi Gemini trả `has_figure` + `box_2d` hợp lệ, server crop từ screenshot trang (nới margin ~12% + pad pixel). Nếu thiếu/sai box → không gán ảnh giả; giáo viên dùng HITL.
  3. **Không** quay lại nghiên cứu phát hiện vector TikZ thuần thị giác phức tạp; chỉ dùng metadata `box_2d` từ model đọc PDF.
- **Lý do:** HITL đảm bảo đúng hình 100%; soft crop giảm thao tác khi model ổn định; thất bại thì vẫn còn nút cắt thủ công.

---

### ADR-23: Khắc Phục Triệt Để Lỗi Render LaTeX (Triệt Tiêu MathML Duplication & Tự Động Cân Bằng Delimiter)
- **Trạng thái:** Đã chốt (Accepted)
- **Quyết định:**
  1. **Khóa chế độ render thuần HTML (`output: "html"`):** Tuyệt đối không dùng `output: "htmlAndMathml"` trong `katex.renderToString`. Cấu hình `output: "html"` giúp KaTeX chỉ tạo 1 cây DOM HTML duy nhất, không tạo thẻ `<math>` MathML. Đồng thời thêm rule `.katex-mathml { display: none !important; }` vào `globals.css`. Loại bỏ 100% hiện tượng nhân đôi ký tự, xếp dọc từng chữ cái và vỡ dòng công thức.
  2. **Tự động cân bằng và đóng dấu delimiters:**
     - Tự động đóng dấu `$` cho các chuỗi bắt đầu bằng 1 dấu `$` đơn (như phương án `$u_3=-4` -> `$u_3=-4$`).
     - Tự động cân bằng `\left` và `\right.` cho các hệ phương trình/bảng ma trận (như `\left\{\begin{array}...` -> `\left\{\begin{array}...\end{array}\right.`).
     - Tự động bóc tách và làm sạch các ký tự rác `$>`, `>`, `$`.
  3. **Cơ chế Fallback Resilient 3 lớp:** Đảm bảo không bao giờ sinh thẻ đỏ `katex-error` hay văng lỗi làm sập giao diện người dùng.
- **Lý do:** Khắc phục triệt để lỗi người dùng gặp phải khi import đề thi trắc nghiệm HSA / THPT Quốc Gia có công thức đặc thù.

---

### ADR-24: Hygiene LaTeX tập trung + Bảo vệ escape JSON (`\text` / `\frac` / `\ne`)
- **Trạng thái:** Đã chốt (Accepted) — 2026-10-02
- **Quyết định:**
  1. Module chung `src/lib/latex-hygiene.ts`: `protectLatexEscapesInJson` (trước `JSON.parse`), `repairLatexCorruption`, `cleanLatexField`, `sanitizeLatexArrayEnv`, `deepCleanLatexFields`.
  2. `MathText` và `docx-parser` dùng chung hygiene; **không** unescape `\t` (tránh vỡ `\text`).
  3. Prompt Gemini: bảng thống kê ưu tiên Markdown/`tabular`; escape `\\` trong JSON; test `npm run test:latex`.
- **Lý do:** JSON nuốt `\t`/`\f`/`\n` trong lệnh LaTeX là nguồn lỗi render cam/raw phổ biến nhất khi import PDF bằng AI.

---

### ADR-25: Pipeline Import BTVN ổn định (PDF+AI đáp án, Excel fallback, UI AI-first)
- **Trạng thái:** Đã chốt (Accepted) — 2026-10-02
- **Quyết định:**
  1. **Giữ gửi PDF** tới Gemini (vision layout/hình) + text supplement ưu tiên khối đáp án/HDG; **AnswerBank** local merge vào `correct_answer`.
  2. `needs_review` chỉ khi đáp án thật sự thiếu — không flag quá tay câu trả lời ngắn đã có giá trị.
  3. **Excel 9 cột** là đường phụ khi hết token / AI fail; map cột resilient (sheet Form, alias ngắn).
  4. UI modal giao bài: **AI (PDF/Word) trước**, Excel sau; bỏ preload đề mẫu test gây nhiễu.
  5. Schema Gemini bắt buộc `has_figure`, `page_number`, `box_2d`; `PDFParse({ data })` đúng API; crop nới rộng tránh cắt sát.
- **Lý do:** Đóng gói phân hệ BTVN đủ dùng vận hành thực tế trước khi sang Tuần 3 (GPS).

---

### ADR-26: Form đăng ký tư vấn Landing → Admin/TA (consultation_leads)
- **Trạng thái:** Đã chốt (Accepted) — 2026-10-02
- **Quyết định:**
  1. Bảng `public.consultation_leads` (migration `supabase/migrations/20261002_consultation_leads.sql`): `student_name`, `phone`, `grade`, `note`, `status` (`new`/`contacted`/`enrolled`/`closed`), `staff_note`, `handled_by`, timestamps.
  2. **Public** `POST /api/consultation-leads` (service role insert, validate SĐT/khối) — Landing form thật, không mock.
  3. **Staff** `GET /api/consultation-leads` + `PATCH /api/consultation-leads/[id]` — chỉ `admin` và `ta`.
  4. Tab **Đăng ký** trên `/admin` (Admin + TA): lọc trạng thái, đổi trạng thái, ghi chú nội bộ, link Zalo theo SĐT.
  5. RLS: staff SELECT/UPDATE; insert chỉ qua service role API (không mở insert anon).
- **Lý do:** Phụ huynh để lại thông tin trên Landing; thầy/trợ giảng xử lý tập trung trong dashboard.

---

### ADR-27: Landing Editorial Bento — Không card đen, không ảnh nền card, TA ngang hàng
- **Trạng thái:** Đã chốt (Accepted) — 2026-10-02
- **Quyết định:**
  1. **Không** dùng card nền đen (`bg-ink`) trên Landing; card accent: cam `#FA6705` (chữ trắng) hoặc lime `#D4FF00` (**chữ đen toàn bộ**, kể cả số liệu lớn).
  2. **Không** dùng ảnh photography làm nền trong card; chỉ dùng màu flat + lưới kỹ thuật/`halftone` nhẹ nếu cần.
  3. Hero: 2 card trên gọn (~260–280px), 3 card dưới `md:grid-cols-3` đều nhau, copy đủ để không trống trải.
  4. Section Trợ giảng: **3 card ngang hàng**, không “Trưởng nhóm / Lead TA”; role thống nhất “Trợ giảng”.
  5. Copy Landing ngắn tiếng Việt, `whitespace-nowrap` cho chip/CTA; motion CSS nhẹ + `prefers-reduced-motion`.
- **Lý do:** Duyệt UI thực tế với người dùng; giữ Editorial Bento nhưng tránh dark card và ảnh nền gây rối.

---

### ADR-28: Tách Bạch Tài Khoản Kiểm Thử, Gỡ Nút Tự Điền Khỏi UI & Bàn Giao Bảo Mật
- **Trạng thái:** Đã chốt (Accepted) — 2026-10-04
- **Quyết định:**
  1. Loại bỏ hoàn toàn 3 nút "Tự Điền" tài khoản test (`admin`, `ta`, `student`) trên màn hình đăng nhập (`/login`).
  2. Xuất toàn bộ thông tin đăng nhập, vai trò, mật khẩu và kịch bản kiểm thử ra tài liệu độc lập `TAI_KHOAN_TEST.md`.
  3. Redesign giao diện `/login` theo ngôn ngữ Neo-brutalist / Editorial Bento sạch sẽ, sang trọng, tập trung vào form đăng nhập chuẩn mực cho người dùng thật.
- **Lý do:** Ngăn chặn học sinh hoặc người ngoài bấm vào nút tự điền để truy cập trái phép quyền Admin/TA trên môi trường triển khai thực tế (Production), đồng thời đảm bảo UI đăng nhập nghiêm túc, an toàn.

---

### ADR-29: Điểm Danh Đa Kênh Tăng Cường (Multi-Channel Resilient Attendance)
- **Trạng thái:** Đã chốt (Accepted) — 2026-10-04
- **Quyết định:**
  1. **Duyệt tay trực tiếp (Manual Check-in Override):** Cung cấp API `POST /api/attendance/sessions/[id]/manual-checkin` và modal thao tác nhanh cho Admin/TA duyệt có mặt ngay trên báo cáo buổi học với lý do cụ thể (`quen_dien_thoai`, `het_pin`, `loi_gps`, `khac`), bảo lưu tính minh bạch.
  2. **Trình chiếu QR xoay động tại lớp (Classroom Dynamic QR Projector):** Máy chiếu tại lớp chiếu mã QR tự động đổi token bảo mật mỗi 20 giây (TOTP HMAC-SHA256) tích hợp deep-link. Học sinh quét camera trên điện thoại tự động chuyển tới `/portal` và check-in ngay mà không thể chụp ảnh gửi về nhà điểm danh hộ.
  3. **Mã PIN khẩn cấp 4 số (Emergency 4-Digit PIN):** Mỗi phiên tự sinh một mã PIN 4 số ngẫu nhiên duy nhất (`session_pin`). Thầy có thể ghi 4 số này lên bảng; học sinh gặp trục trặc định vị hoặc thiết bị yếu chỉ cần nhập 4 số trên Portal để xác nhận có mặt tại lớp.
- **Lý do:** Khắc phục triệt để các góc chết thực tế trong lớp học (học sinh quên điện thoại, điện thoại hết pin, máy không bắt được sóng GPS trong phòng kín, máy học sinh khóa quyền vị trí) mà vẫn duy trì tính trung thực và tốc độ điểm danh dưới 1 phút cho cả lớp 50 em.

---

### ADR-30: Nhận Diện Thương Hiệu Độc Bản — Monogram $\sum$ - T & Favicon Vector Đồng Bộ
- **Trạng thái:** Đã chốt (Accepted) — 2026-10-05
- **Quyết định:**
  1. Thiết kế biểu trưng độc bản (Bespoke Monogram): Kết hợp ký hiệu Tổng Toán Học Hy Lạp ($\sum$) và chữ cái "T" (Tài / Toán), cùng điểm toạ độ vàng neon (`#CEFF1A`) trên huy hiệu cam Neo-brutalist (`#FA6705`).
  2. Tạo component dùng chung `src/components/ui/BrandLogo.tsx` hỗ trợ hiển thị vector linh hoạt với các biến thể kích thước (`sm`, `md`, `lg`) và nhãn phụ ngữ cảnh.
  3. Đồng bộ hóa thương hiệu trên: Favicon tab trình duyệt (`src/app/icon.svg`), Navbar, Footer, Trang đăng nhập `/login`, Trang quản trị `/admin`, và Cổng học sinh `/portal`.
- **Lý do:** Định vị hình ảnh chuyên nghiệp, cao cấp cho trung tâm Toán Thầy Tài, tăng độ tin cậy đối với phụ huynh và học sinh khi truy cập website trên mọi thiết bị.

---

### ADR-31: Studio đề dùng chung + Xóa cứng tài khoản / phiên điểm danh
- **Trạng thái:** Đã chốt (Accepted) — 2026-10-07
- **Quyết định:**
  1. **QuestionStudio** (`src/components/admin/QuestionStudio.tsx`) là UI HITL duy nhất cho giao BTVN và tạo đề thi: thêm/xóa/đổi loại/↑↓/nhân bản/lọc review, sửa LaTeX, đáp án, cắt hình PDF.
  2. **Xóa user:** `DELETE /api/admin/users/[id]` → `auth.admin.deleteUser` (+ cascade `public.users`); không tự xóa; TA chỉ xóa student; reassign `attendance_sessions.opened_by` trước khi xóa.
  3. **Xóa phiên điểm danh:** `DELETE /api/attendance/sessions/[id]` xóa session; `attendance_records` cascade theo schema.
- **Lý do:** Tránh hai editor lệch nhau; vận hành Admin cần dọn tài khoản test / phiên điểm danh sai mà không chỉ ẩn UI.

---

### ADR-32: Dashboard Phân tích học lực & Leo Rank theo cohort Khối × Mức (Tuần 8)
- **Trạng thái:** Đã chốt (Accepted) — 2026-10-08 · **Chưa code** (chỉ plan)
- **Quyết định:**
  1. **Trọng tâm Tuần 8:** Tab Admin **«Phân tích»** — KPI lớp/HS, nhãn mạnh/yếu, tiến bộ/sa sút, bảng xếp hạng. Không ưu tiên Zalo/SMS / xuất PDF phức tạp trong tuần này (để Pilot sau).
  2. **Cohort leo rank:** Học sinh cùng `classes.grade` + `classes.level` thi đua chung (vd. mọi lớp Khối 12 · mức `khó` như 12T1 & 12T2). Không xếp chéo khối hoặc mức.
  3. **Điểm tổng hợp (thang 10):**  
     `composite = 0.2 × attendance_score + 0.4 × btvn_avg + 0.4 × exam_avg`  
     - `attendance_score`: tỷ lệ `present` / tổng phiên điểm danh các lớp đang ghi danh → ×10.  
     - `btvn_avg`: TB `submissions.score` (điểm lần 1 — ADR-18).  
     - `exam_avg`: TB `exam_attempts.score` (chỉ bài đã nộp).  
     - Thiếu một mảng dữ liệu → normalize trọng số phần còn lại.
  4. **Nhãn:** Mạnh = top 25% cohort hoặc composite ≥ 8.0; Yếu = bottom 25% hoặc composite < 5.0; còn lại Trung bình.
  5. **Trend:** So TB BTVN+thi 4 tuần gần vs 4 tuần trước; Δ ≥ +0.5 → Tiến bộ; Δ ≤ −0.5 → Sa sút; else Ổn định.
  6. **API (staff only):** `GET /api/analytics/overview` · `.../cohort?grade=&level=` · `.../students?class_id=` — dùng bảng hiện có, không migration mới. Helper: `src/lib/analytics-helpers.ts`. UI: `AnalyticsDashboard.tsx`.
- **Lý do:** Thầy cần nhìn nhanh ai mạnh/yếu/tiến bộ trong cùng trình độ để can thiệp; xếp hạng cùng khối×mức công bằng hơn xếp toàn trung tâm.

---

### ADR-33: Design System Premium Editorial (Indigo) + Copy Landing “Xuất phát sớm”
- **Trạng thái:** Đã chốt (Accepted) — 2026-10-11
- **Quyết định:**
  1. **Nguồn sự thật UI:** `.agent/DESIGN.md` viết lại — Premium Editorial / Swiss / Geometric Minimalism; palette `ink` `#19182C`, `indigo` `#4826B8`, `royal` `#2F167D`, `halo` `#8B70F0`, `veil` `#EEE9FA`, `paper` `#FAF9FC`.
  2. **Triển khai token:** `tailwind.config.ts` + `globals.css`; alias `accent-orange`→indigo, `accent-lime`→halo để migrate hàng loạt. CTA primary = indigo→royal; không còn cam `#FA6705` / lime `#D4FF00` làm brand.
  3. **Monogram Σ-T (ADR-30):** giữ hình dạng; màu logo/favicon = indigo–royal + halo (không lime trên cam).
  4. **Hero Landing:** composition editorial (không card đôi); khung kép quanh ảnh thầy; typography một dòng tiêu đề.
  5. **Copy Landing:** thông điệp *Xuất phát sớm – nắm chắc lợi thế để dẫn đầu*; khối 12 chuyên sâu HSA; địa chỉ Đồng Sậy - Đan Phượng; hotline `096 122 36 80`; 4 lý do tin chọn (HUST, thực chiến+Casio, trợ giảng, cơ sở) trong `mockData` + sections.
  6. **Font production (2026-10-11):** Bỏ `next/font/google` — HTML class hash lệch CSS trên Vercel khiến `--font-*` không gắn → fallback system. Dùng `@fontsource/inter` + `bricolage-grotesque` + `jetbrains-mono` (`src/styles/fonts.css`); Tailwind `fontFamily` tên cố định (`Inter`, `Bricolage Grotesque`, `JetBrains Mono`).
- **Lý do:** Chuẩn hóa nhận diện cao cấp, nhất quán Admin/Portal/Landing; nội dung tuyển sinh bám chiến dịch thực tế của trung tâm. Thay thế ADR-08 (cam brand).

---

### ADR-34: Kho Video bài giảng dùng chung (YouTube iframe + import Sheet) — Tuần 7
- **Trạng thái:** Đã chốt (Accepted) — 2026-10-16 · **Form Sheet 2026-11-08** · **UX + comment 2026-11-09** · **Supersede phạm vi theo lớp của ADR-07**
- **Quyết định:**
  1. **Dùng chung toàn trung tâm:** Bảng `videos` **không** gắn `class_id`. Mọi user đã đăng nhập xem video `is_published=true`; Admin/TA CRUD.
  2. **RECORD = YouTube only:** Lưu `video_url` + `youtube_id`; phát iframe. Không self-host video. Thumbnail `i.ytimg.com`.
  3. **Khớp Sheet thầy «BỘ RECORD»:** mỗi dòng RECORD → 1 row `videos`. Cột: `chapter` (CHƯƠNG HỌC), `title` (TIÊU ĐỀ BÀI HỌC), `de_bai_url` / `dap_an_url` / `handout_url` (Drive/PDF…), `record_part` (P1/P2/P3), `program` (tên tab Sheet, vd `LỚP 12T1-2`). `topic` ≈ `chapter` để lọc. `grade` suy từ tên tab.
  4. **Import:** Excel hyperlink; parser CHƯƠNG/TIÊU ĐỀ/ĐỀ/ĐÁP ÁN/RECORD/HANDOUT + forward-fill; **reset forward-fill khi sang bài mới** (không kế thừa link trống). Sheet **ÔN TẬP** → 1 chương, luôn xếp cuối khối. Dedupe theo `youtube_id` (thêm mới + đồng bộ tài liệu). Bỏ cảnh báo thiếu RECORD. Mẫu `/api/videos/template`.
  5. **Portal / Admin UX:** mục lục theo **khối 10/11/12** + accordion chương (ôn tập cuối); header HS «XEM RECORD BÀI GIẢNG»; tab Soon khác vẫn hiện (Coming soon) nhưng **không** sticky header (tránh đè nội dung). Player: video bên phải; cột trái Đề/Đáp án/Handout (+ Soon nếu thiếu link); **bình luận** dưới tài liệu.
  6. **Comments:** bảng `video_comments` + API `GET/POST /api/videos/[id]/comments` (migration `20261109_video_comments.sql`).
  7. **Migration:** `20261016_videos_shared_library.sql` + `20261108_videos_sheet_lessons.sql` + `20261109_video_comments.sql`.
- **Lý do:** Sheet vận hành thật + trải nghiệm xem record/tài liệu/hỏi đáp trên Portal.
- **Giữ từ ADR-07:** Không upload/host video trên Supabase Storage.

### ADR-35: Bàn điều khiển ca (Class Command Board) + mã HS `student_code`
- **Trạng thái:** Đã chốt (Accepted) — 2026-10-16 · Phase 2 2026-10-17
- **Quyết định:**
  1. **Tab Lớp mặc định = Bảng ca:** nhiều cột lớp cạnh nhau (roster `MÃ HS` + họ tên), không clone Google Sheets thuần — mỗi cột có ops: điểm danh / BTVN / thi / xuất CSV.
  2. **Tiện ích:** tìm mã HS xuyên cột; drawer hồ sơ nhanh (các ca đang học + xếp thêm ca); toggle «Chỉ ca hôm nay»; cảnh báo sĩ số &gt;50 và phiên điểm danh sắp hết.
  3. **`users.student_code`:** unique nullable (vd `K18-002`) — mã vận hành lớp; **không** thay `username` đăng nhập (ADR-12).
  4. **API:** `GET /api/classes/roster-board`; deep-link `?tab=attendance|assignments|exams&class_id=`.
  5. **Chế độ Thẻ lớp** giữ CRUD/modal xếp cũ làm fallback.
  6. **Migration:** `supabase/migrations/20261016_class_command_board.sql`.
  7. **Phase 1 đóng đủ:** drawer tải snapshot (`/api/admin/students/[id]/snapshot` — điểm danh gần đây + BTVN chưa nộp/quá hạn); banner cảnh báo bảng; lọc khối trên Bảng ca; Admin sửa lớp từ header cột.
  8. **Phase 2 — Import danh sách HS (🟢 đóng 2026-10-17):** form **wide nhiều lớp 1 file** (giống Sheet thầy): hàng tên ca (`ĐẠI D1 • T4, T7…`) → hàng **Lịch:** nhiều thứ + giờ → hàng khối/trình độ (tuỳ chọn) → sĩ số (tuỳ chọn) → `MÃ HS|HỌ VÀ TÊN` × N ca; `class_meta` → `schedule_day`/`schedule_time`/khối khi tự tạo lớp; mẫu `/api/classes/roster-template`. **Identity = `student_code`** (không theo tên): 1 mã = 1 TK, cùng mã xếp nhiều lớp. Long-format phụ vẫn hỗ trợ. `POST /api/classes/roster-import`; nút **Import danh sách HS**. **Luồng:** import roster → Đ.danh trên Bảng ca → tick ✓. Không import checkbox điểm danh Sheet.
  9. **Phase 3 (chưa làm):** kéo-thả HS giữa cột ca; lead/tư vấn gắn ca nhanh — không chặn Tuần 8.
- **Lý do:** Sheet thầy (Đại D1/D2, Hình H1/H2) là workflow thật; app cần trung tâm thao tác theo ca, không chỉ card + modal một lớp.

---

## 2. HƯỚNG DẪN CẬP NHẬT FILE NÀY

Khi phát sinh một quyết định kiến trúc mới trong quá trình trao đổi hoặc lập trình, agent/developer cần bổ sung theo mẫu sau vào cuối tài liệu:

```markdown
### ADR-XX: [Tiêu đề quyết định ngắn gọn]
- **Trạng thái:** Đã chốt (Accepted) / Đang thảo luận (Proposed) / Đã thay thế (Deprecated)
- **Quyết định:** [Mô tả chi tiết nội dung đã quyết định làm như thế nào]
- **Lý do:** [Giải thích tại sao chọn phương án này, đã cân nhắc và loại bỏ phương án nào khác]
```
