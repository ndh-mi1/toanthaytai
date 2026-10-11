import React from "react";
import { mockCenterInfo, mockStats, mockTeacher } from "@/data/mockData";
import { EditorialButton } from "@/components/ui/EditorialButton";
import { ArrowRight } from "lucide-react";

export const HeroSection: React.FC = () => {
  return (
    <section className="pt-5 sm:pt-8 pb-10 sm:pb-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        {/* ── Hero composition: một mặt phẳng editorial (không card đôi) ── */}
        <div className="land-reveal relative grid grid-cols-1 lg:grid-cols-12 lg:min-h-[560px] lg:items-stretch gap-6 lg:gap-8">
          {/* Motif hình học — neo hierarchy, không trang trí rải */}
          <div
            className="pointer-events-none absolute left-0 top-4 hidden h-36 w-36 rounded-full border border-border lg:block"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute left-10 top-14 hidden h-20 w-20 rounded-full bg-striped-indigo opacity-[0.12] lg:block"
            aria-hidden
          />

          {/* Copy — brand + CTA (giãn để lấp khoảng giữa) */}
          <div className="relative z-10 flex flex-col justify-center lg:col-span-7 py-4 sm:py-8 lg:py-10 lg:pr-2">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-muted">
              Niên khóa 2026 – 2027
              <span className="mx-2.5 text-halo" aria-hidden>
                /
              </span>
              <span className="text-indigo font-bold">Tuyển sinh đợt 1</span>
            </p>

            <h1 className="mt-5 font-display font-black tracking-[-0.035em] text-ink leading-none text-[clamp(2.4rem,5.4vw,4.25rem)] whitespace-nowrap">
              Lớp Toán
              <span className="mx-2 font-light italic text-indigo" aria-hidden>
                /
              </span>
              Thầy Tài
            </h1>

            <p className="mt-5 font-display font-extrabold text-xl sm:text-2xl text-ink tracking-tight leading-snug max-w-[28ch]">
              Xuất phát sớm – nắm chắc lợi thế để dẫn đầu
            </p>

            <p className="mt-4 max-w-none lg:max-w-[52ch] font-sans text-base sm:text-lg text-muted leading-[1.55]">
              Kỳ thi chuyển cấp đã qua — đây là lúc 2K11 tận hưởng mùa hè và chuẩn bị chặng 3 năm THPT. Chương trình GDPT mới đòi hỏi đổi mới tư duy Toán; bắt nhịp sớm giúp các em không bị ngợp và tự tin bứt phá ngay từ đầu.
            </p>

            <p className="mt-7 font-mono text-[11px] sm:text-xs font-semibold uppercase tracking-[0.07em] text-ink/80 whitespace-nowrap overflow-x-auto">
              Thạc sĩ HUST
              <span className="mx-2.5 text-border" aria-hidden>
                ·
              </span>
              Giải nhanh + Casio
              <span className="mx-2.5 text-border" aria-hidden>
                ·
              </span>
              Trợ giảng ngoài giờ
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <EditorialButton href="#classes" variant="primary">
                Khám phá lịch lớp
              </EditorialButton>
              <EditorialButton href="#contact" variant="outline">
                Đăng ký giữ chỗ
              </EditorialButton>
            </div>

            <div className="mt-9 h-px w-20 bg-border" aria-hidden />
            <p className="mt-4 font-mono text-xs uppercase tracking-[0.12em] text-muted whitespace-nowrap">
              Khối 12 chuyên sâu HSA
              <span className="mx-2 text-border" aria-hidden>
                ·
              </span>
              <span className="text-indigo font-bold">ĐGNL · TN THPT</span>
            </p>
          </div>

          {/* Ảnh — khung kép: viền ngoài + viền trong */}
          <div className="relative z-10 lg:col-span-5">
            <div className="h-full rounded-[20px] border-2 border-ink bg-paper p-1.5 shadow-editorial">
              <figure className="group relative m-0 h-full min-h-[440px] sm:min-h-[520px] lg:min-h-[calc(100%-0px)] overflow-hidden bg-ink rounded-[14px] border border-ink">
                {/* Vòng halo + hatch — neo góc ảnh */}
                <div
                  className="pointer-events-none absolute -right-12 top-8 z-[1] h-44 w-44 rounded-full border-[14px] border-halo/20"
                  aria-hidden
                />
                <div
                  className="pointer-events-none absolute left-4 top-6 z-[1] h-16 w-16 rounded-full bg-striped-indigo opacity-40 mix-blend-soft-light"
                  aria-hidden
                />

                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={mockTeacher.avatarUrl}
                  alt={mockTeacher.name}
                  className="absolute inset-0 h-full w-full object-cover object-[center_18%] land-image-zoom"
                />

                {/* Dải đọc chữ đáy — royal đặc, không phủ cả ảnh */}
                <figcaption className="absolute inset-x-0 bottom-0 z-[2] bg-gradient-to-t from-ink via-ink/90 to-transparent pt-28 px-6 pb-6 sm:px-8 sm:pb-8 text-white">
                  <div className="flex items-end justify-between gap-5 border-t border-white/20 pt-5">
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-halo">
                        Giáo viên chuyên trách · Chủ nhiệm
                      </p>
                      <h2 className="mt-1.5 font-display font-black text-2xl sm:text-3xl tracking-tight leading-none">
                        {mockTeacher.name}
                      </h2>
                    <p className="mt-2 max-w-[28ch] font-sans text-sm text-white/80 leading-relaxed">
                      Thạc sĩ Toán Tin · HUST. Trực tiếp đứng lớp &amp; đồng hành sát sao.
                    </p>
                      <a
                        href="#teacher"
                        className="mt-4 inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-white hover:text-halo transition-colors group/link"
                      >
                        <span>Xem hồ sơ</span>
                        <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/30 group-hover/link:border-halo group-hover/link:translate-x-0.5 transition-all">
                          <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </a>
                    </div>

                    <div className="shrink-0 text-right pb-0.5">
                      <p className="font-display font-black text-[2.5rem] sm:text-5xl tabular-nums tracking-tight leading-none">
                        {mockStats.totalStudents}
                      </p>
                      <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-white/65">
                        Theo dõi
                      </p>
                    </div>
                  </div>
                </figcaption>
              </figure>
            </div>
          </div>
        </div>

        {/* HÀNG 2: 3 CARD BENTO BỔ TRỢ (3 Cột cân đối, đa dạng sắc thái) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-[18px] mt-4 sm:mt-[18px]">
          {/* Card 1: Ba Mức Học (Dễ · Vừa · Khó) */}
          <div className="land-reveal land-reveal-delay-1 doppel-shell flex flex-col justify-between">
            <div className="doppel-core bg-paper-white p-6 sm:p-7 flex flex-col justify-between h-full">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted font-bold">
                    Dành cho 2K11
                  </span>
                  <span className="ui-chip px-2.5 py-0.5 rounded-pill bg-paper-cream border border-ink/20 text-[10px] font-mono font-bold text-ink">
                    GDPT mới
                  </span>
                </div>

                <h3 className="font-display font-extrabold text-xl text-ink tracking-tight mb-3">
                  Bắt nhịp sớm, không bị ngợp
                </h3>

                <div className="grid grid-cols-3 gap-2 mb-4">
                  {[
                    { label: "10", hint: "Nền tảng", color: "bg-success-soft border-success/40 text-success" },
                    { label: "11", hint: "Củng cố", color: "bg-veil border-halo/50 text-indigo" },
                    { label: "12", hint: "HSA · TN", color: "bg-indigo/10 border-indigo/40 text-royal" },
                  ].map((lv) => (
                    <div
                      key={lv.label}
                      className={`border rounded-card-sm p-2 text-center transition-all ${lv.color}`}
                    >
                      <span className="block font-display font-black text-sm whitespace-nowrap">
                        {lv.label}
                      </span>
                      <span className="block font-mono text-[10px] opacity-80 whitespace-nowrap">
                        {lv.hint}
                      </span>
                    </div>
                  ))}
                </div>

                <p className="font-sans text-xs text-ink-secondary leading-relaxed">
                  Ba năm THPT phía trước cần tư duy Toán mới. Xuất phát sớm giúp các em giữ lợi thế và dẫn đầu ngay từ những buổi học đầu tiên.
                </p>
              </div>

              <div className="pt-4 mt-5 border-t border-border-subtle flex items-center justify-between text-[11px] font-mono text-ink-muted">
                <span>Toán 10 · 11 · 12</span>
                <span className="text-indigo font-bold">Xuất phát sớm</span>
              </div>
            </div>
          </div>

          {/* Card 2: Phương pháp & Kỷ luật (Dark Tech Contrast) */}
          <div className="land-reveal land-reveal-delay-2 doppel-shell flex flex-col justify-between">
            <div className="doppel-core bg-ink text-paper p-6 sm:p-7 flex flex-col justify-between h-full relative overflow-hidden">
              <div className="absolute inset-0 bg-grid-technical opacity-10 pointer-events-none" />

              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-halo font-bold">
                    Phương pháp thực chiến
                  </span>
                  <span className="ui-chip px-2.5 py-0.5 rounded-pill bg-white/10 border border-white/20 text-[10px] font-mono font-bold text-paper">
                    Casio
                  </span>
                </div>

                <h3 className="font-display font-extrabold text-xl text-white tracking-tight mb-3">
                  Hiểu bản chất, giải nhanh bứt tốc
                </h3>

                <p className="font-sans text-xs text-white/75 leading-relaxed space-y-2">
                  Dạy sâu để nắm chắc nền tảng, kết hợp kỹ năng giải nhanh và thủ thuật Casio. Khối 12 có lớp chuyên sâu HSA đồng hành kỳ thi ĐGNL.
                </p>
              </div>

              <div className="relative z-10 pt-4 mt-5 border-t border-white/15 flex items-center justify-between text-[11px] font-mono text-white/60">
                <span>TN THPT &amp; ĐGNL</span>
                <span className="text-halo font-bold">Chuyên sâu HSA</span>
              </div>
            </div>
          </div>

          {/* Card 3: Cộng đồng & Hotline trực tiếp */}
          <div className="land-reveal land-reveal-delay-3 doppel-shell flex flex-col justify-between">
            <div className="doppel-core bg-paper-white p-6 sm:p-7 flex flex-col justify-between h-full">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted font-bold">
                    Vì sao tin chọn
                  </span>
                  <span className="ui-chip px-2.5 py-0.5 rounded-pill bg-veil text-indigo border border-border text-[10px] font-mono font-bold">
                    Đồng Sậy · Đan Phượng
                  </span>
                </div>

                <div className="flex items-baseline gap-2 mt-1">
                  <span className="font-display font-black text-4xl sm:text-5xl text-ink tracking-tighter">
                    {mockStats.totalStudents}
                  </span>
                  <span className="font-mono text-xs font-bold text-indigo uppercase">
                    Theo dõi
                  </span>
                </div>

                <p className="font-sans text-xs text-ink-secondary mt-3 leading-relaxed">
                  Trợ giảng hỗ trợ ngoài giờ, livestream chữa đề, cập nhật học tập tới phụ huynh. Cơ sở khang trang, điều hòa, thiết bị hiện đại.
                </p>
              </div>

              <a
                href={mockCenterInfo.zaloUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="pt-4 mt-5 border-t border-border flex items-center justify-between text-xs font-mono text-ink hover:text-indigo transition-colors group"
              >
                <span className="font-bold">Zalo Thầy Tài:</span>
                <span className="font-mono font-bold text-indigo group-hover:underline">
                  {mockCenterInfo.hotline} ↗
                </span>
              </a>
            </div>
          </div>
        </div>

        {/* MARQUEE TECHNICAL RIBBON */}
        <div className="mt-8 overflow-hidden rounded-[18px] border border-ink/20 bg-paper-white shadow-sm">
          <div className="land-marquee-track flex w-max whitespace-nowrap py-3 font-mono text-xs font-bold uppercase tracking-wider text-ink">
            {[0, 1].map((dup) => (
              <div key={dup} className="flex items-center gap-8 px-4">
                {[
                  "Xuất phát sớm",
                  "Toán Khối 10 · 11 · 12",
                  "Chuyên sâu HSA",
                  "Luyện thi TN THPT",
                  "Đánh Giá Năng Lực",
                  "Giải nhanh + Casio",
                  "Trợ giảng ngoài giờ",
                  "Đồng Sậy · Đan Phượng",
                  "Nắm chắc lợi thế để dẫn đầu",
                ].map((item) => (
                  <span key={`${dup}-${item}`} className="inline-flex items-center gap-8">
                    <span>{item}</span>
                    <span className="text-indigo font-bold text-sm" aria-hidden>
                      /
                    </span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
