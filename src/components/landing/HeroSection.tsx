import React from "react";
import { mockCenterInfo, mockStats, mockTeacher } from "@/data/mockData";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { StatusPill } from "@/components/ui/StatusPill";
import { EditorialButton } from "@/components/ui/EditorialButton";
import { ArrowRight, CheckCircle2, Sparkles, Target, Users } from "lucide-react";

export const HeroSection: React.FC = () => {
  return (
    <section className="pt-5 sm:pt-8 pb-10 sm:pb-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        {/* HÀNG 1: ASYMMETRIC BENTO (7 cols + 5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-[18px]">
          {/* Card chính (7 cột) - Double Bezel Architecture */}
          <div className="lg:col-span-7 land-reveal doppel-shell flex flex-col justify-between">
            <div className="doppel-core bg-paper-cream p-7 sm:p-10 flex flex-col justify-between h-full relative overflow-hidden">
              <div className="absolute inset-0 bg-grid-technical opacity-50 pointer-events-none" />

              <div className="relative z-10">
                <div className="flex items-center justify-between gap-3 mb-6">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-pill bg-paper-white border border-ink/20 text-xs font-mono font-bold text-ink">
                    <span className="w-2 h-2 rounded-full bg-accent-orange animate-pulse shrink-0"></span>
                    <span>NIÊN KHÓA 2026 - 2027</span>
                  </div>
                  <StatusPill variant="live">Tuyển sinh đợt 1</StatusPill>
                </div>

                <h1 className="font-display font-black text-4xl sm:text-6xl lg:text-[4rem] tracking-tight text-ink leading-[1.05] max-w-[14ch]">
                  Lớp Toán
                  <span className="text-accent-orange font-light mx-2 italic">/</span>
                  Thầy Tài
                </h1>

                <p className="font-sans text-base sm:text-lg text-ink-secondary mt-5 max-w-[44ch] leading-relaxed">
                  Chuyên bồi dưỡng Toán 10 · 11 · 12, luyện thi TN THPT & Đánh Giá Năng Lực (ĐGNL). Học đúng sức, luyện đề thật, chấm chữa từng bước.
                </p>

                {/* Micro feature pills */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-6 pt-5 border-t border-ink/10">
                  <div className="flex items-center gap-2 text-xs font-mono font-semibold text-ink">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Sĩ số ~50 em / lớp</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-mono font-semibold text-ink">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Trợ giảng kèm 1:1</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-mono font-semibold text-ink">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Điểm danh GPS chuẩn</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons Row */}
              <div className="relative z-10 pt-8 mt-6 border-t border-ink/10 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <EditorialButton href="#classes" variant="primary">
                    Khám phá lịch lớp
                  </EditorialButton>
                  <EditorialButton href="#contact" variant="outline">
                    Đăng ký tư vấn
                  </EditorialButton>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="ui-chip px-3 py-1 rounded-pill bg-paper-white border border-ink text-xs font-mono font-bold text-ink shadow-sm">
                    Online & Offline
                  </span>
                  <span className="ui-chip px-3 py-1 rounded-pill bg-accent-orange text-paper-white border border-ink text-xs font-mono font-bold shadow-sm">
                    TN · ĐGNL 9+
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Card Thầy Tài (5 cột) - Editorial Spotlight */}
          <div className="lg:col-span-5 land-reveal land-reveal-delay-1 doppel-shell flex flex-col">
            <div className="doppel-core bg-gradient-to-br from-[#FA6705] via-[#F25F00] to-[#E05000] text-paper-white p-7 sm:p-9 flex flex-col justify-between h-full relative overflow-hidden group">
              <div className="absolute inset-0 bg-halftone-pattern opacity-15 pointer-events-none" />

              <div className="relative z-10 flex items-center justify-between text-xs font-mono uppercase tracking-wider text-paper-cream/90">
                <span className="font-bold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Giáo viên chuyên trách
                </span>
                <span className="px-2.5 py-0.5 rounded-pill bg-paper-white/20 border border-paper-white/30 text-[10px] font-bold">
                  Chủ nhiệm
                </span>
              </div>

              <div className="relative z-10 my-auto py-6 flex flex-col items-center justify-center text-center">
                {/* Double-bezel portrait frame */}
                <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-[22px] p-1.5 bg-paper-white/25 border-2 border-paper-white shadow-retro-offset transition-transform duration-300 group-hover:scale-105">
                  <div className="w-full h-full rounded-[16px] overflow-hidden bg-paper-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={mockTeacher.avatarUrl}
                      alt={mockTeacher.name}
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                </div>

                <h2 className="font-display font-black text-2xl sm:text-3xl text-paper-white tracking-tight mt-5">
                  {mockTeacher.name}
                </h2>
                <p className="font-mono text-xs text-accent-lime font-bold mt-1 uppercase tracking-wider">
                  Trực tiếp đứng lớp & Đồng hành
                </p>
                <p className="font-sans text-xs text-paper-cream/80 mt-2 max-w-[28ch] leading-relaxed">
                  Hơn 3.100+ học sinh và phụ huynh tin tưởng đồng hành cùng Thầy.
                </p>
              </div>

              <div className="relative z-10 pt-4 border-t border-paper-white/20 flex items-center justify-between">
                <span className="ui-chip px-3 py-1 rounded-pill bg-paper-white text-ink font-mono text-xs font-bold border border-ink shadow-sm">
                  {mockStats.totalStudents} theo dõi
                </span>
                <a
                  href="#teacher"
                  className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-paper-white hover:text-accent-lime transition-colors group/link"
                >
                  <span>Xem hồ sơ</span>
                  <span className="w-6 h-6 rounded-full bg-paper-white/20 flex items-center justify-center group-hover/link:translate-x-1 transition-transform">
                    <ArrowRight className="w-3 h-3 text-paper-white" />
                  </span>
                </a>
              </div>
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
                    Lộ trình phân hóa
                  </span>
                  <span className="ui-chip px-2.5 py-0.5 rounded-pill bg-paper-cream border border-ink/20 text-[10px] font-mono font-bold text-ink">
                    3 Cấp độ
                  </span>
                </div>

                <h3 className="font-display font-extrabold text-xl text-ink tracking-tight mb-3">
                  Học đúng sức, tiến bộ đều
                </h3>

                <div className="grid grid-cols-3 gap-2 mb-4">
                  {[
                    { label: "Dễ", hint: "Nền tảng", color: "bg-emerald-50 border-emerald-400 text-emerald-900" },
                    { label: "Vừa", hint: "Luyện đề", color: "bg-amber-50 border-amber-400 text-amber-900" },
                    { label: "Khó", hint: "Mục tiêu 9+", color: "bg-orange-50 border-orange-400 text-orange-900" },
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
                  Kiểm tra đầu vào phân lớp chuẩn xác. Có bài tập về nhà và đề thi bấm giờ hàng tuần để củng cố phản xạ.
                </p>
              </div>

              <div className="pt-4 mt-5 border-t border-border-subtle flex items-center justify-between text-[11px] font-mono text-ink-muted">
                <span>Toán 10 · 11 · 12</span>
                <span className="text-accent-orange font-bold">Phân hóa rõ rệt</span>
              </div>
            </div>
          </div>

          {/* Card 2: Phương pháp & Kỷ luật (Dark Tech Contrast) */}
          <div className="land-reveal land-reveal-delay-2 doppel-shell flex flex-col justify-between">
            <div className="doppel-core bg-[#141414] text-paper-white p-6 sm:p-7 flex flex-col justify-between h-full relative overflow-hidden">
              <div className="absolute inset-0 bg-grid-technical opacity-10 pointer-events-none" />

              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-accent-lime font-bold">
                    Kỷ luật phòng thi
                  </span>
                  <span className="ui-chip px-2.5 py-0.5 rounded-pill bg-white/10 border border-white/20 text-[10px] font-mono font-bold text-paper-cream">
                    Kèm 1:1
                  </span>
                </div>

                <h3 className="font-display font-extrabold text-xl text-paper-white tracking-tight mb-3">
                  Không học vẹt, luyện phản xạ thật
                </h3>

                <p className="font-sans text-xs text-paper-cream/80 leading-relaxed space-y-2">
                  Luyện đề có đồng hồ bấm giờ chuẩn như thi thật. Hệ thống chấm trắc nghiệm & tự luận hiển thị ngay barem điểm MoET chi tiết, chữa rõ từng bẫy đề thi.
                </p>
              </div>

              <div className="relative z-10 pt-4 mt-5 border-t border-white/15 flex items-center justify-between text-[11px] font-mono text-paper-cream/70">
                <span>Trực tiếp & Online Live</span>
                <span className="text-accent-lime font-bold">Theo sát từng em</span>
              </div>
            </div>
          </div>

          {/* Card 3: Cộng đồng & Hotline trực tiếp */}
          <div className="land-reveal land-reveal-delay-3 doppel-shell flex flex-col justify-between">
            <div className="doppel-core bg-paper-white p-6 sm:p-7 flex flex-col justify-between h-full">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted font-bold">
                    Cộng đồng tin cậy
                  </span>
                  <span className="ui-chip px-2.5 py-0.5 rounded-pill bg-accent-lime text-ink border border-ink text-[10px] font-mono font-bold">
                    Hà Nội & Toàn quốc
                  </span>
                </div>

                <div className="flex items-baseline gap-2 mt-1">
                  <span className="font-display font-black text-4xl sm:text-5xl text-ink tracking-tighter">
                    {mockStats.totalStudents}
                  </span>
                  <span className="font-mono text-xs font-bold text-accent-orange uppercase">
                    Thành viên
                  </span>
                </div>

                <p className="font-sans text-xs text-ink-secondary mt-3 leading-relaxed">
                  Phụ huynh và học sinh luôn tin tưởng nhận lịch học, tài liệu giải nhanh và cập nhật phương án thi mới nhất.
                </p>
              </div>

              <a
                href={mockCenterInfo.zaloUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="pt-4 mt-5 border-t border-border-subtle flex items-center justify-between text-xs font-mono text-ink hover:text-accent-orange transition-colors group"
              >
                <span className="font-bold">Hotline / Zalo Thầy Tài:</span>
                <span className="font-mono font-bold text-accent-orange group-hover:underline">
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
                  "Toán Khối 10",
                  "Toán Khối 11",
                  "Toán Khối 12",
                  "Luyện thi TN THPT",
                  "Đánh Giá Năng Lực (ĐGNL)",
                  "Điểm danh GPS chuẩn",
                  "Trợ giảng kèm 1:1",
                  "Barem Điểm MoET Chuẩn",
                  "Rèn Đức - Luyện Tài",
                ].map((item) => (
                  <span key={`${dup}-${item}`} className="inline-flex items-center gap-8">
                    <span>{item}</span>
                    <span className="text-accent-orange font-bold text-sm" aria-hidden>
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
