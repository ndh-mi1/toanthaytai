# DESIGN SYSTEM — Lớp Toán Thầy Tài

> **Nguồn tham chiếu bắt buộc** cho mọi coding agent khi xây dựng hoặc chỉnh sửa giao diện.
> Phong cách: **Premium Editorial / Contemporary Swiss Editorial / Geometric Minimalism**.
> Cảm hứng thị giác từ hệ editorial tím–indigo (không sao chép thương hiệu, logo hay copy mẫu bên ngoài).
> Bản sắc sản phẩm: nền tảng quản lý lớp học toán (admin / TA / học sinh) — rõ ràng, tin cậy, có nhịp ấn phẩm.

**Trạng thái tài liệu:** Đây là đặc tả thiết kế mục tiêu. Code hiện tại (`tailwind.config.ts`, `globals.css`) vẫn có thể mang token cũ (cam / lime); khi chỉnh UI, agent **phải** migrate theo token trong tài liệu này, không mở rộng palette cũ.

---

## 1. Design philosophy & visual direction

### 1.1 Triết lý

Giao diện đọc như **ấn phẩm thiết kế cao cấp** (brand handbook / tạp chí chuyên ngành), không như dashboard SaaS generic:

- **Editorial-first** — phân cấp thông tin rõ: eyebrow → tiêu đề lớn → thân bài → metadata.
- **Typography-driven** — chữ là yếu tố nhận diện chính; hình ảnh và icon hỗ trợ, không lấn át.
- **Geometric language** — hình tròn, sọc chéo 45°, khối màu đặc, đường kẻ mảnh tạo nhịp nhận diện.
- **Restrained but distinctive** — cá tính mạnh nhờ màu indigo/violet và scale chữ, không nhờ hiệu ứng.
- **Structured layouts** — grid chặt, khoảng trắng có chủ đích, section có nhịp sáng / khối nhấn / nghỉ.
- **Premium finish** — căn chỉnh pixel-aware, border mảnh, contrast rõ, trạng thái tương tác nhất quán.

### 1.2 Cảm giác thương hiệu (Brand personality)

| Thuộc tính | Biểu hiện UI |
|---|---|
| **Uy tín** | Ink trên Paper, tiêu đề chắc, số liệu lớn |
| **Rõ ràng** | Label uppercase tracking rộng, bảng sạch |
| **Năng động có kiểm soát** | Indigo / Halo cho CTA; không rainbow |
| **Ấm nhưng chuyên nghiệp** | Paper hơi tím nhạt, Veil cho bề mặt phụ — không cream cam cũ |

**Monogram sản phẩm:** giữ ký hiệu **Σ-T** (Sigma + T) trong `BrandLogo`. Khi triển khai lại màu: vòng ngoài `Ink` hoặc `Indigo`, chữ Σ `Halo`/`Indigo`, chữ T `Ink` trên nền sáng — **không** dùng lime `#D4FF00` làm accent chính nữa.

### 1.3 Design principles (bắt buộc)

1. **Một việc / một section** — mỗi khối có một tiêu đề và một mục đích.
2. **Tương phản scale** — display lớn cạnh label 11–12px; tránh mọi thứ cùng cỡ.
3. **Card có lý do** — chỉ dùng card khi chứa tương tác hoặc nhóm dữ liệu rời; không bọc mọi thứ trong card giống nhau.
4. **Accent có chọn lọc** — khối `Royal Violet` / `Indigo` dùng cho CTA, hero band, highlight — không phủ tím toàn app.
5. **Usability trước thẩm mỹ** — focus-visible, contrast, nhãn form, bàn phím luôn đủ chuẩn.
6. **Không đổi kiến trúc** — design system không được kéo theo đổi framework, API, auth, DB.

### 1.4 Nguyên tắc bắt buộc vs gợi ý

| Bắt buộc | Gợi ý (tùy chọn) |
|---|---|
| Semantic tokens màu / type / spacing dưới đây | Bento bất đối xứng trên landing marketing |
| Focus ring, reduced-motion, contrast chữ | Pattern sọc trong vòng tròn trang trí |
| Migrate khỏi orange/lime khi đụng file UI | Ảnh minh họa trừu tượng organic |
| Giữ Lucide + `src/components/ui/*` | Numeric display khổ lớn trên analytics |

---

## 2. Color system

### 2.1 Brand palette (tham chiếu — có thể tinh chỉnh ± nhẹ vì contrast)

| Token | Hex | Vai trò |
|---|---|---|
| `ink` | `#19182C` | Chữ chính, nền tối, khối tương phản cao |
| `indigo` | `#4826B8` | Thương hiệu chủ đạo, CTA primary, link mạnh |
| `royal` | `#2F167D` | Khối nhấn sâu, header band tối-tím |
| `halo` | `#8B70F0` | Accent sáng, focus ring, chip highlight |
| `veil` | `#EEE9FA` | Nền phụ, hàng zebra nhẹ, panel mềm |
| `paper` | `#FAF9FC` | Nền trang chính |
| `muted` | `#77738B` | Chữ phụ, placeholder, meta |
| `border` | `#E4E0ED` | Divider, viền input/card |

**Màu trạng thái (semantic — bắt buộc có trong hệ thống):**

| Token | Hex gợi ý | Dùng cho |
|---|---|---|
| `success` | `#1F7A4D` | Có mặt, đạt, lưu thành công |
| `success-soft` | `#E6F5EE` | Nền badge success |
| `warning` | `#B86A00` | Trễ hạn, sắp hết giờ |
| `warning-soft` | `#FFF4E5` | Nền badge warning |
| `danger` | `#C0392B` | Lỗi, vắng, xóa nguy hiểm |
| `danger-soft` | `#FDECEA` | Nền badge / alert lỗi |
| `info` | `#3564C8` | Thông tin trung lập |
| `info-soft` | `#E8EEFA` | Nền info |

Trắng thuần `#FFFFFF` chỉ cho surface nổi trên `veil`/`paper` khi cần tách lớp (modal, popover).

### 2.2 Semantic mapping (bắt buộc)

| Vai trò | Token |
|---|---|
| Page background | `paper` |
| Surface / card | `#FFFFFF` hoặc `veil` |
| Primary text | `ink` |
| Secondary text | `muted` |
| Inverse text trên nền tối | `#FFFFFF` hoặc `veil` |
| Primary button bg | `indigo` → hover `royal` |
| Primary button text | `#FFFFFF` |
| Secondary button | viền `border`/`ink`, chữ `ink`, hover bg `veil` |
| Ghost / text button | chữ `indigo`, hover `veil` |
| Link | `indigo`, hover `royal`, underline on hover (optional) |
| Border default | `border` |
| Divider mạnh | `ink` @ 12–20% opacity hoặc `border` |
| Focus ring | `halo` (2px) + offset 2px trên `paper` |
| Selection / selected row | `veil` + border-left `indigo` 3px |
| Dark band / footer accent | `ink` hoặc `royal` |
| Striped geometry fill | xen kẽ `indigo` / `halo` hoặc `ink` / `veil` — mật độ thấp |

**Quy tắc nền:** ưu tiên sáng (`paper` + `veil`). Khối tối (`ink` / `royal`) chỉ cho section nhấn, sidebar brand strip, hoặc empty-state hero — **không** dark-mode toàn app trừ khi có yêu cầu riêng sau này.

**Cấm:** gradient tím phủ mọi section; rainbow status; dùng lại `#FA6705` / `#D4FF00` làm brand sau khi migrate file.

### 2.3 CSS variables (ví dụ triển khai — chưa giả định đã có trong repo)

Khi cập nhật `src/app/globals.css` và `tailwind.config.ts`, dùng dạng:

```css
:root {
  --color-ink: #19182c;
  --color-indigo: #4826b8;
  --color-royal: #2f167d;
  --color-halo: #8b70f0;
  --color-veil: #eee9fa;
  --color-paper: #faf9fc;
  --color-muted: #77738b;
  --color-border: #e4e0ed;
  --color-success: #1f7a4d;
  --color-warning: #b86a00;
  --color-danger: #c0392b;
  --color-surface: #ffffff;
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 16px;
  --radius-pill: 999px;
  --shadow-sm: 0 1px 2px rgb(25 24 44 / 6%);
  --shadow-md: 0 8px 24px rgb(25 24 44 / 8%);
  --focus-ring: 0 0 0 2px var(--color-paper), 0 0 0 4px var(--color-halo);
}
```

Tailwind extend (ví dụ):

```ts
colors: {
  ink: "var(--color-ink)",
  indigo: { DEFAULT: "var(--color-indigo)", soft: "var(--color-veil)" },
  royal: "var(--color-royal)",
  halo: "var(--color-halo)",
  veil: "var(--color-veil)",
  paper: "var(--color-paper)",
  muted: "var(--color-muted)",
  border: "var(--color-border)",
  // giữ alias tương thích tạm: map brand/ink cũ → token mới khi migrate
}
```

---

## 3. Typography system

Typography là trụ cột nhận diện. Font **self-host qua `@fontsource`** (`src/styles/fonts.css`) — không dùng `next/font/google` trên production (tránh lỗi class hash lệch CSS trên Vercel).

| Vai trò | Font | Tailwind class |
|---|---|---|
| Display / heading | **Bricolage Grotesque** | `font-display` |
| Body / UI | **Inter** | `font-sans` (trên `body`) |
| Meta / code / tabular | **JetBrains Mono** | `font-mono` |

**Fallback (bắt buộc trong Tailwind `fontFamily`):**

```txt
Display: "Bricolage Grotesque", "Segoe UI", "Helvetica Neue", Arial, sans-serif
Sans:    Inter, "Segoe UI", system-ui, sans-serif
Mono:    "JetBrains Mono", ui-monospace, "Cascadia Code", Consolas, monospace
```

Hỗ trợ tiếng Việt / Unicode: các gói `@fontsource/*` đã kèm subset vietnamese.

### 3.1 Type scale

| Token | Size / line-height | Weight | Tracking | Dùng |
|---|---|---|---|---|
| `display-xl` | clamp(2.5rem, 5vw, 4rem) / 1.05 | 800 | -0.03em | Hero marketing / empty editorial |
| `display` | clamp(2rem, 3.5vw, 3rem) / 1.1 | 800 | -0.025em | Tiêu đề trang lớn |
| `h1` | 1.75rem–2rem / 1.15 | 700–800 | -0.02em | Tiêu đề trang app |
| `h2` | 1.375rem–1.5rem / 1.2 | 700 | -0.015em | Section |
| `h3` | 1.125rem–1.25rem / 1.25 | 650–700 | -0.01em | Card / panel title |
| `body` | 0.9375rem–1rem / 1.55 | 400–500 | 0 | Đoạn văn, mô tả |
| `body-sm` | 0.875rem / 1.5 | 400–500 | 0 | Phụ, bảng dense |
| `label` | 0.6875rem–0.75rem / 1.3 | 600 | 0.08em–0.12em | Eyebrow, uppercase |
| `numeric` | clamp(1.75rem, 3vw, 2.75rem) / 1 | 800 | -0.02em | Thống kê, điểm số |
| `mono-meta` | 0.6875rem–0.75rem / 1.4 | 500 | 0.06em | ID lớp, mã phiên, timestamp kỹ thuật |

**Quy tắc:**

- Tiêu đề ngắn, chắc; tránh wrap 5–6 dòng trên desktop.
- Body không dùng weight ≥700 trừ nhấn inline.
- `label` / eyebrow: `uppercase` + `font-mono` hoặc `font-sans` semibold — chọn **một** convention trong cùng màn hình.
- Số liệu điểm / %: `font-variant-numeric: tabular-nums` (Tailwind `tabular-nums`).
- Không chuyển lại sang `next/font/google` trừ khi đã xác minh class hash HTML khớp CSS trên production.

---

## 4. Spacing, layout, grid, breakpoints

### 4.1 Spacing scale (bắt buộc)

Dùng bội số 4px; ưu tiên các bậc:

`4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 · 64 · 80 · 96`

| Ngữ cảnh | Giá trị |
|---|---|
| Gap trong control group | 8–12 |
| Padding card / panel | 20–24 (mobile 16) |
| Section padding Y | 48–80 desktop, 32–48 mobile |
| Stack field trong form | 16–20 |
| Page gutter | 16 mobile · 24 tablet · 32–40 desktop |

### 4.2 Content width & grid

| Token | Max width |
|---|---|
| `content-narrow` | 640px (form, reading) |
| `content-default` | 960–1040px |
| `content-wide` | 1200–1280px (admin tables, analytics) |
| `content-full` | 100% với padding gutter |

- **Grid app:** 12 cột desktop, gutter 24px; tablet 8 cột; mobile 4 cột / single stack.
- **Editorial asymmetry (gợi ý):** trang portal / marketing có thể 7+5 hoặc 8+4; màn form/ densetable giữ đối xứng để usability.
- **Sidebar admin (nếu có):** cố định ~240–280px, nền `paper` hoặc dải `ink` mỏng cho brand; content area `paper`.

### 4.3 Breakpoints

Khớp Tailwind mặc định dự án:

| Name | Min width | Hành vi chính |
|---|---|---|
| `sm` | 640px | Form 2 cột nhẹ |
| `md` | 768px | Nav chuyển hàng; card grid 2 |
| `lg` | 1024px | Sidebar / 12-col; bảng đủ cột |
| `xl` | 1280px | content-wide, analytics bento |

**Mobile-first bắt buộc:** không scale-down máy móc — gộp cột, đưa action vào sheet/stack, bảng → card list hoặc scroll ngang có shadow cạnh.

### 4.4 Section rhythm

Luân phiên có chủ đích:

1. **Paper band** — nội dung chính  
2. **Veil band** — nhóm thứ cấp / filters  
3. **Indigo/Royal band** — CTA hoặc KPI highlight (ngắn)  
4. **Hairline divider** (`border`) — nghỉ thị giác thay vì thêm card  

---

## 5. Borders, radii, shadows, surfaces

| Token | Giá trị | Dùng |
|---|---|---|
| Border width | 1px | Default mọi viền |
| Border strong | 1.5–2px `ink` | Ít dùng: focus panel, selected |
| `radius-sm` | 6px | Input, badge, chip |
| `radius-md` | 10px | Card, panel, dropdown |
| `radius-lg` | 16px | Modal, hero media (nếu có) |
| `radius-pill` | 999px | Button primary/secondary, tag |

**Shadows (hạn chế):**

- Default card: **không shadow** — dùng border `border` hoặc nền `veil`.
- Dropdown / popover / modal: `shadow-md` nhẹ ở trên.
- Cấm shadow nhiều lớp, glow tím, ring gradient.

**Surfaces:**

| Surface | Công thức |
|---|---|
| Page | `bg-paper` |
| Raised | `bg-white border-border rounded-md` |
| Soft | `bg-veil rounded-md` |
| Inverted | `bg-ink text-white` hoặc `bg-royal text-white` |
| Overlay | `bg-ink/40` backdrop |

---

## 6. Geometric motifs, imagery, iconography

### 6.1 Motifs nhận diện (dùng có tiết chế)

- **Circle** — avatar frame, progress ring, nút icon tròn trong CTA group.
- **Diagonal hatch 45°** — progress fill, decorative disc nhỏ cạnh tiêu đề section (opacity thấp, không full-bleed).
- **Solid color block** — dải `indigo`/`royal` cho KPI hoặc CTA band.
- **Hairline rules** — phân tách editorial giữa meta và title.

Motif phải neo vào hierarchy (gần label/title/KPI), không rải ngẫu nhiên.

### 6.2 Imagery

- Sản phẩm là **tool vận hành lớp học** → ưu tiên typography + geometry hơn illustration cloud.
- Ảnh chỉ khi có nội dung thật (avatar, tài liệu). Không stock “AI purple gradient blob” làm hero.
- Không dùng emoji thay icon UI.

### 6.3 Iconography

- Thư viện hiện có: **Lucide React** — giữ nét mỏng (stroke 1.5–2), size 16/20/24.
- Màu icon: `ink` hoặc `muted`; trên nền indigo: trắng; trạng thái: theo semantic.
- Cặp icon + text label cho action chính (a11y).

---

## 7. Component specifications

Ánh xạ vào primitives hiện có: `src/components/ui/{button,input,label,card,badge,dialog,dropdown-menu,select,tabs,table,textarea,checkbox,progress,separator,...}`.  
Chỉnh **className / CVA variants / tokens**, không đổi API component trừ khi cần variant mới tối thiểu.

### 7.1 Buttons

| Variant | Style |
|---|---|
| `default` (primary) | `bg-indigo text-white rounded-full h-10 px-5`; hover `bg-royal`; active scale 0.98 |
| `secondary` | `bg-white border border-border text-ink`; hover `bg-veil` |
| `outline` | border `ink`/`border`, transparent bg |
| `ghost` | transparent, hover `veil`, text `ink`/`indigo` |
| `destructive` | `bg-danger text-white`; hover tối hơn 8% |
| `link` | text `indigo`, underline-offset 4 |

Kích thước: `sm` h-8 · `default` h-10 · `lg` h-11. Icon-only: square cùng height, `rounded-full` hoặc `rounded-md`.

Primary có thể kèm **disc mũi tên** (vòng tròn `ink` hoặc trắng trên nền indigo) — pattern editorial; không bắt buộc mọi nút.

Disabled: opacity 50%, `pointer-events-none`.

### 7.2 Inputs & controls

- Height 40px; `rounded-sm`/`md`; border `border`; bg white.
- Placeholder `muted`.
- Focus: `outline-none` + ring `halo` (xem `--focus-ring`).
- Error: border `danger` + message text `danger` dưới field.
- Checkbox / radio: checked `indigo`; focus ring `halo`.
- Select / textarea: cùng ngôn ngữ border; textarea min-height 96px, line-height body.

### 7.3 Navigation

- **Top / sidebar:** chữ `body-sm` medium; item active = chữ `indigo` + nền `veil` hoặc hairline trái `indigo`.
- **Tabs:** list hairline dưới; trigger active = `ink` + border-bottom 2px `indigo` (không pill rainbow).
- **Breadcrumb:** `muted` / separator `/` hoặc Lucide Chevron; trang hiện tại `ink`.
- **Menus / dropdown:** surface white + shadow-md + border; item hover `veil`.

### 7.4 Cards, panels, tables, lists

- **Card:** border `border`, radius-md, padding 20–24; header eyebrow mono + title `h3`. Tránh shadow.
- **Panel soft:** `bg-veil` không bắt buộc border.
- **Table:** header `label` uppercase `muted`; row border-b `border`; row hover `veil/80`; numeric `tabular-nums`.
- **List:** tương tự table nhưng stack mobile-friendly.

### 7.5 Overlays

- Dialog: max-w-lg/md, radius-lg, title `h2`, overlay `ink/40`.
- Popover / dropdown: radius-md, padding 4–8 cho item list.

### 7.6 Badges, tags, status

| Status | Style |
|---|---|
| Neutral | `bg-veil text-ink` |
| Brand | `bg-indigo text-white` hoặc `bg-veil text-indigo` |
| Success / Warning / Danger | soft bg + semantic text |
| Outline | border `border` text `muted` |

Pill nhỏ (`rounded-full`), text 11–12px semibold — có thể kèm chấm màu (không chỉ dựa vào màu).

### 7.7 Feedback states

| State | Pattern |
|---|---|
| Empty | Eyebrow + `display`/`h1` ngắn + 1 câu body + 1 primary CTA; có thể disc hatch nhỏ |
| Loading | Skeleton `veil` pulse **hoặc** spinner `indigo` — không full-page purple wash |
| Error | Alert `danger-soft` + border `danger` + icon + hành động thử lại |
| Success | Toast / inline `success-soft` |

### 7.8 Product-specific patterns

- **Điểm danh:** trạng thái present / late / absent / out_of_range / expired → semantic badges; khoảng cách `tabular-nums`.
- **BTVN / Exam studio:** editor denser OK; giữ focus ring và sticky action bar `paper` + border-top.
- **Analytics (Tuần 8):** KPI = `numeric` + eyebrow; cohort table sạch; accent indigo cho “mạnh”, muted/warning cho “yếu” theo ADR-32 — không heatmap cầu vồng.

---

## 8. Interaction states & motion

### 8.1 States (mọi control tương tác)

| State | Hành vi |
|---|---|
| Hover | Đổi nền/border ≤150ms; primary → `royal` |
| Focus-visible | Ring `halo` 2px + offset; không bỏ outline nếu không có ring thay thế |
| Active | brightness/scale nhẹ (0.98) |
| Disabled | opacity 50%, không hover |
| Selected | `veil` + chỉ báo `indigo` |

### 8.2 Motion

| Token | Giá trị |
|---|---|
| `duration-fast` | 120–150ms |
| `duration-normal` | 200–250ms |
| `easing-standard` | `cubic-bezier(0.2, 0.8, 0.2, 1)` hoặc `ease-out` |

Áp dụng: hover màu, mở dropdown/dialog (fade+slide 4–8px), tab indicator.

**Cấm:** parallax nặng, loop infinite trang trí, bounce phô trương.

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

---

## 9. Responsive & accessibility

### 9.1 Responsive rules

- Display type: dùng `clamp` — mobile tối đa ~2.5rem trừ landing.
- Nav: collapse thành sheet / stacked buttons trước khi chữ đè nhau.
- Tables: horizontal scroll trong container có `border` **hoặc** chuyển card list &lt; `md`.
- Button groups: full-width stack trên mobile cho CTA chính.
- Sticky bars (nộp bài / chấm điểm): safe-area padding đáy.

### 9.2 Accessibility (bắt buộc)

- Contrast chữ `ink`/`muted` trên `paper`/`veil` đạt tối thiểu WCAG AA cho text UI.
- Không truyền đạt trạng thái chỉ bằng màu — kèm icon / text.
- Mọi input có `Label`; button có tên truy cập.
- Focus không bị `outline-none` trần.
- Hit target ≥ 40px cho control chính.
- Ngôn ngữ UI: tiếng Việt; giữ dấu đầy đủ.

---

## 10. Áp dụng vào codebase hiện tại

### 10.1 Stack (không đổi)

- **Next.js 14** App Router · **React** · **Tailwind CSS** · **Supabase**
- UI primitives: `src/components/ui/*` (CVA / Radix-style)
- Icons: `lucide-react`
- Fonts: `@fontsource/*` qua `src/styles/fonts.css` (Inter, Bricolage Grotesque, JetBrains Mono)
- Brand mark: component logo Σ-T hiện có

### 10.2 File cần đụng khi migrate UI (theo task riêng — không nằm trong task viết tài liệu này)

| File | Việc |
|---|---|
| `tailwind.config.ts` | Map color/fontRadius shadow tokens mới |
| `src/app/globals.css` | `:root` CSS variables; base `body` bg `paper` text `ink` |
| `src/components/ui/*` | Variants button/badge/input/card theo §7 |
| `BrandLogo` / layout shells | Đổi accent lime/cam → indigo/halo |
| Page-level (`src/app/**`, feature components) | Thay class hardcode hex cũ khi chỉnh từng màn |

### 10.3 Quy tắc agent khi code UI

1. Đọc token §2–5 trước khi thêm class.
2. Ưu tiên utility Tailwind đã map token (`bg-paper`, `text-ink`, `bg-indigo`…) sau khi config được cập nhật; trước đó có thể dùng hex đúng bảng §2.1 một lần, tránh invent màu mới.
3. Không cài thư viện UI/animation mới nếu Tailwind + CSS đủ.
4. Không đổi API routes, schema, RLS, auth để “phù hợp màu”.
5. Giữ copy tiếng Việt; eyebrow có thể tiếng Việt hoa hoặc `LỚP · 10 · NÂNG CAO` dạng mono.
6. Màn admin mật độ cao: vẫn editorial (label + hierarchy) nhưng **không** ép bento marketing vào bảng điểm danh.

### 10.4 Luồng màn hình chính (giữ hành vi — chỉ đổi skin)

| Khu vực | Ghi chú UI |
|---|---|
| Login / onboarding TK | Form hẹp, brand Σ-T, primary indigo |
| `/portal` học sinh | Danh sách lớp / BTVN / điểm danh — card có lý do, CTA rõ |
| Điểm danh GPS/QR/PIN | Status semantic; không gamify quá mức |
| `/admin` | Tabs (lớp, điểm danh, BTVN, thi, phân tích…) — tabs hairline indigo |
| Question studio / exam | Tool denser; sticky actions |
| Analytics | KPI numeric + bảng cohort grade×level |

---

## 11. Screen blueprints (wireframe chữ — áp token mới)

### 11.1 Admin — tổng quan lớp

```
┌ Paper ─────────────────────────────────────────────────┐
│ [Σ-T]  Lớp Toán Thầy Tài          Admin ▾   Đăng xuất │
│─────────────────────────────────────────────────────────│
│ Eyebrow: QUẢN TRỊ · LỚP HỌC                            │
│ Display/h1: Các lớp đang chạy                          │
│                                                          │
│ ┌ Veil panel: filters ───────────────────────────────┐  │
│ │ Khối · Trình độ · Lịch                    [+ Tạo]  │  │
│ └────────────────────────────────────────────────────┘  │
│                                                          │
│ ┌ Raised card ──────────┐  ┌ Raised card ──────────┐   │
│ │ LỚP · 10 · NÂNG CAO   │  │ LỚP · 11 · CƠ BẢN     │   │
│ │ Toán Hình học         │  │ Đại số                │   │
│ │ T3 · 19:00            │  │ T5 · 18:30            │   │
│ │ [Mở điểm danh]        │  │ [Mở điểm danh]        │   │
│ └───────────────────────┘  └───────────────────────┘   │
└──────────────────────────────────────────────────────────┘
```

### 11.2 Học sinh — điểm danh

```
┌ Paper ─────────────────────────┐
│ Eyebrow: PHIÊN · CÒN 12 PHÚT   │
│ h1: Điểm danh buổi học         │
│ body: Lớp 10 Nâng cao · GPS    │
│                                │
│ ┌ Soft veil ─────────────────┐ │
│ │  Vòng tròn progress / hatch│ │
│ │  numeric: 120m             │ │
│ │  badge: TRONG PHẠM VI      │ │
│ └────────────────────────────┘ │
│ [ Primary pill: Xác nhận ]     │
└────────────────────────────────┘
```

### 11.3 BTVN / Exam

```
┌──────────────────────────────────────────────┐
│ h2 Đề · meta mono deadline                   │
│ ┌ câu hỏi ──────┐ ┌ đáp án / làm bài ─────┐ │
│ │                │ │                       │ │
│ └────────────────┘ └───────────────────────┘ │
│ sticky: Lưu nháp · Nộp bài (indigo)          │
└──────────────────────────────────────────────┘
```

---

## 12. Những điều cần tránh (anti-patterns)

1. **Palette cũ:** mở rộng `#FA6705`, `#FF4D15`, `#D4FF00`, cream `#FAF8F5` như brand chính.
2. **SaaS tím generic:** gradient purple-indigo full background, glow, glassmorphism nặng.
3. **Card spam:** mọi khối đều `rounded-2xl shadow-xl`.
4. **Shadow / blur** để tạo “premium” thay cho spacing và type.
5. **Emoji** làm icon chức năng.
6. **Marque / tên thương hiệu tham chiếu** trong UI hoặc copy.
7. **Dark mode toàn app** tự ý.
8. **Animation** liên tục hoặc parallax trang trí.
9. **Đổi stack** (đưa shadcn mới, MUI, Chakra…) chỉ vì redesign.
10. **Hy sinh contrast** (chữ `muted` trên `veil` quá nhẹ, primary chữ trắng trên `halo` nhạt).

---

## 13. Data model & luồng nghiệp vụ (bất biến chức năng)

> Phần này **không phải** skin UI. Schema canonical: `supabase/schema.sql` (+ migrations). Agent UI không được “đơn giản hóa” model.

### 13.1 Thực thể chính

- `users` (roles: admin / ta / student) · `classes` · `class_enrollments`
- Điểm danh: `attendance_sessions` · `attendance_records` (+ QR/PIN theo ADR liên quan)
- BTVN: `assignments` · `submissions` (questions/answers jsonb)
- Thi: `exams` · `exam_attempts`
- Video dùng chung: `videos` + `video_views` (ADR-34 — YouTube iframe, không theo lớp)
- Analytics (Tuần 8): tính từ điểm danh + BTVN + thi — composite trọng số **20% / 40% / 40%**, cohort theo **grade × level** (ADR-32)

### 13.2 ERD (rút gọn)

```mermaid
erDiagram
    users ||--o{ classes : "TA phụ trách"
    users ||--o{ class_enrollments : "Học sinh"
    classes ||--o{ class_enrollments : "chứa"
    classes ||--o{ attendance_sessions : "có"
    attendance_sessions ||--o{ attendance_records : "ghi"
    classes ||--o{ assignments : "có"
    assignments ||--o{ submissions : "nộp"
    classes ||--o{ exams : "có"
    exams ||--o{ exam_attempts : "làm"
    videos }o--o{ users : "xem"
```

### 13.3 Luồng cốt lõi (giữ nguyên hành vi)

**A. Điểm danh GPS**

1. Staff mở phiên → `session_lat/lng`, `radius_m` (mặc định 200), `expires_at`.
2. Học sinh gửi tọa độ qua `/api/attendance/check-in` (không lưu raw lat/lng vào record dài hạn theo policy hiện có).
3. Server Haversine → `present` | `out_of_range` | `expired` (+ các trạng thái QR/PIN nếu có).

**B. BTVN**

1. Staff tạo assignment + questions jsonb.
2. Học sinh nộp submission (attempt, late flag).
3. Chấm điểm / xem lại theo role.

**C. Thi**

1. Staff tạo exam (duration, opens_at, answer_key).
2. Attempt gắn `deadline_at`; nộp và chấm theo API exams hiện có.

**D. Tạo tài khoản học sinh**

1. Staff tạo user → credentials để gửi Zalo.
2. Học sinh login username + password (email internal theo convention dự án).

Chi tiết sequence dài và SQL đầy đủ: xem `supabase/schema.sql`, `.agent/MEMORY.md` (ADR), và các route trong `src/app/api/**`.

---

## 14. Developer cheatsheet (mẫu class mục tiêu)

### 14.1 Card editorial

```html
<div class="bg-white border border-border rounded-[10px] p-6 shadow-none">
  <div class="flex justify-between items-center mb-4">
    <span class="font-mono text-[11px] tracking-[0.12em] text-muted uppercase">Lớp · 10 · Nâng cao</span>
    <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-veil text-indigo">Đang chạy</span>
  </div>
  <h2 class="font-display font-extrabold text-2xl tracking-tight text-ink mb-2">Toán Hình Không Gian</h2>
  <p class="font-sans text-sm text-muted leading-relaxed">T3 · 19:00 · TA phụ trách</p>
</div>
```

### 14.2 Primary CTA

```html
<button class="inline-flex items-center gap-3 bg-indigo hover:bg-royal text-white font-sans font-semibold text-sm pl-5 pr-2 py-2 rounded-full transition-colors duration-150">
  <span>Điểm danh ngay</span>
  <span class="w-8 h-8 rounded-full bg-ink text-white flex items-center justify-center">→</span>
</button>
```

### 14.3 Progress có hatch (tiết chế)

```html
<div class="w-full bg-veil border border-border rounded-full h-3 p-0.5 overflow-hidden">
  <div class="h-full rounded-full bg-indigo"
       style="width: 64%; background-image: repeating-linear-gradient(45deg, #4826B8, #4826B8 6px, #8B70F0 6px, #8B70F0 8px);">
  </div>
</div>
```

### 14.4 Eyebrow mono

```html
<p class="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
  Phiên · Điểm danh · <span class="text-indigo">GPS</span>
</p>
```

### 14.5 KPI numeric

```html
<div class="space-y-1">
  <p class="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">Điểm chuyên cần</p>
  <p class="font-display text-4xl font-extrabold tabular-nums text-ink tracking-tight">8.6</p>
</div>
```

---

## 15. Checklist nhanh trước khi merge UI

- [ ] Dùng `paper` / `ink` / `indigo` — không introduce hex lạ
- [ ] Primary = indigo/royal; không lime
- [ ] Có focus-visible; respect `prefers-reduced-motion`
- [ ] Mobile: không tràn chữ display; bảng/list đã xử lý
- [ ] Card / shadow / gradient có lý do
- [ ] Không đụng schema/API trừ khi task chức năng yêu cầu
- [ ] Copy và hierarchy tiếng Việt rõ (eyebrow → title → body)

---

*Tài liệu này là nguồn sự thật cho hướng thị giác và quy tắc triển khai UI trong repository Lớp Toán Thầy Tài. Coding agent phải bám token, component rules và anti-patterns ở trên; đồng thời tôn trọng model dữ liệu cùng ADR trong `.agent/MEMORY.md`.*
