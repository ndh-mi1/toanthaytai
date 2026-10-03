import React from "react";
import { mockCenterInfo, mockStats, mockTeacher } from "@/data/mockData";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { StatusPill } from "@/components/ui/StatusPill";
import { EditorialButton } from "@/components/ui/EditorialButton";
import { ArrowRight } from "lucide-react";

export const HeroSection: React.FC = () => {
  return (
    <section className="pt-4 sm:pt-6 pb-8 sm:pb-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        {/* Hàng 1: 2 card nhỏ hơn */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[14px]">
          <div className="lg:col-span-7 land-reveal relative overflow-hidden rounded-card-lg border border-ink bg-paper-cream flex flex-col justify-between min-h-[320px] sm:min-h-[360px]">
            <div className="absolute inset-0 bg-grid-technical opacity-40 pointer-events-none" />

            <div className="relative z-10 p-6 sm:p-8">
              <div className="flex items-center justify-between gap-3 mb-5">
                <MicroLabel dotColor="orange">Niên khóa 2026</MicroLabel>
                <StatusPill variant="live">Tuyển sinh</StatusPill>
              </div>

              <h1 className="font-display font-extrabold text-3xl sm:text-5xl lg:text-[3.25rem] tracking-tight text-ink leading-[1.08] max-w-[14ch]">
                Lớp Toán
                <span className="text-accent-orange font-normal italic">/</span>
                Thầy Tài
              </h1>
              <p className="font-sans text-sm sm:text-base text-ink-secondary mt-4 max-w-[42ch] leading-relaxed">
                Ôn Toán 10 · 11 · 12. Học đúng sức, luyện đề thật, thi tự tin.
                Mỗi lớp khoảng 50 em, có trợ giảng kèm bài.
              </p>
            </div>

            <div className="relative z-10 px-6 sm:px-8 pb-6 sm:pb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-ink/10 mx-6 sm:mx-8 pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <EditorialButton href="#classes" variant="primary">
                  Xem lớp
                </EditorialButton>
                <EditorialButton href="#contact" variant="outline">
                  Tư vấn
                </EditorialButton>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="ui-chip px-3 py-1 rounded-pill bg-paper-white border border-ink text-xs font-mono font-semibold">
                  Online · Offline
                </span>
                <span className="ui-chip px-3 py-1 rounded-pill bg-accent-orange text-paper-white border border-ink text-xs font-mono font-semibold">
                  TN · ĐGNL
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 land-reveal land-reveal-delay-1 group relative overflow-hidden rounded-card-lg border border-ink bg-accent-orange min-h-[320px] sm:min-h-[360px] flex flex-col">
            <div className="absolute inset-0 bg-halftone-pattern opacity-20 pointer-events-none" />
            <div className="relative z-10 flex-1 flex flex-col p-5 sm:p-6">
              <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-paper-cream/80">
                <span className="whitespace-nowrap">Giáo viên</span>
                <span className="whitespace-nowrap">Chuyên Toán</span>
              </div>

              <div className="flex-1 flex flex-col items-center justify-center py-5">
                <div className="w-36 h-36 sm:w-40 sm:h-40 rounded-card-md overflow-hidden border-2 border-paper-white shadow-retro-offset bg-paper-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={mockTeacher.avatarUrl}
                    alt="Thầy Tài"
                    className="land-image-zoom w-full h-full object-cover object-center"
                  />
                </div>
                <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-paper-white tracking-tight mt-4 whitespace-nowrap">
                  {mockTeacher.name}
                </h2>
                <p className="font-mono text-xs text-accent-lime font-bold mt-1 whitespace-nowrap">
                  Trực tiếp đứng lớp
                </p>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-paper-white/20">
                <span className="ui-chip px-3 py-1 rounded-pill bg-paper-white text-ink font-mono text-[11px] font-bold border border-ink">
                  {mockStats.totalStudents} theo dõi
                </span>
                <a
                  href="#teacher"
                  className="w-8 h-8 rounded-full bg-paper-white text-ink flex items-center justify-center border border-ink hover:bg-accent-lime transition-colors shrink-0"
                  title="Giới thiệu thầy"
                >
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Hàng 2: 3 card căn đều */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-[14px] mt-[14px]">
          <div className="land-reveal land-reveal-delay-1 land-card rounded-card-lg border border-ink bg-paper-white p-5 sm:p-6 flex flex-col justify-between min-h-[240px]">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted whitespace-nowrap">
                Chương trình
              </span>
              <h3 className="font-display font-extrabold text-xl text-ink mt-2 mb-3">
                Ba mức học
              </h3>
              <div className="grid grid-cols-3 gap-2 mb-4">
                {[
                  { label: "Dễ", hint: "Nền tảng" },
                  { label: "Vừa", hint: "Luyện đề" },
                  { label: "Khó", hint: "Mục tiêu 9+" },
                ].map((lv) => (
                  <div
                    key={lv.label}
                    className="border border-ink rounded-card-sm p-2 text-center bg-paper-cream"
                  >
                    <span className="block font-display font-bold text-sm text-ink whitespace-nowrap">
                      {lv.label}
                    </span>
                    <span className="block font-mono text-[10px] text-ink-muted whitespace-nowrap">
                      {lv.hint}
                    </span>
                  </div>
                ))}
              </div>
              <p className="font-sans text-sm text-ink-secondary leading-relaxed">
                Xếp lớp theo năng lực hiện tại. Có bài tập về nhà và đề thi thử
                mỗi tuần, chấm điểm nhanh.
              </p>
            </div>
            <p className="font-mono text-[11px] text-ink-muted mt-5 pt-4 border-t border-border-subtle whitespace-nowrap">
              Khối 10 · 11 · 12
            </p>
          </div>

          <div className="land-reveal land-reveal-delay-2 land-card rounded-card-lg border border-ink bg-accent-orange text-paper-white p-5 sm:p-6 flex flex-col justify-between min-h-[240px]">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-wider text-paper-cream/80 whitespace-nowrap">
                Cách học
              </span>
              <h3 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight leading-[1.2] mt-2 mb-3 pb-0.5">
                Học đúng sức, tiến đều mỗi buổi.
              </h3>
              <p className="font-sans text-sm text-paper-cream/90 leading-relaxed">
                Không học vẹt. Luyện đề có giờ thật như phòng thi. Chấm nhanh,
                chữa rõ từng lỗi để lần sau không lặp lại.
              </p>
            </div>
            <p className="font-mono text-[11px] text-paper-cream/70 mt-5 pt-4 border-t border-paper-white/20 whitespace-nowrap">
              Online live · Offline tại lớp
            </p>
          </div>

          <div className="land-reveal land-reveal-delay-3 land-card rounded-card-lg border border-ink bg-accent-lime text-ink p-5 sm:p-6 flex flex-col justify-between min-h-[240px]">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-wider text-ink/70 whitespace-nowrap">
                Fanpage
              </span>
              <p className="font-display font-extrabold text-5xl sm:text-6xl text-ink tracking-tighter leading-none mt-2">
                {mockStats.totalStudents}
              </p>
              <p className="font-display font-bold text-base mt-2 text-ink whitespace-nowrap">
                Người theo dõi
              </p>
              <p className="font-sans text-sm text-ink/80 leading-relaxed mt-3">
                Học sinh và phụ huynh đồng hành. Nhận lịch lớp, tip ôn thi và
                thông báo tuyển sinh mới.
              </p>
            </div>
            <a
              href={mockCenterInfo.zaloUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 pt-4 border-t border-ink/20 flex items-center justify-between text-[11px] font-mono text-ink gap-2 hover:opacity-80"
            >
              <span className="whitespace-nowrap">Zalo tư vấn</span>
              <span className="font-bold whitespace-nowrap">{mockCenterInfo.hotline}</span>
            </a>
          </div>
        </div>

        <div className="mt-8 overflow-hidden border-y border-ink bg-paper-white">
          <div className="land-marquee-track flex w-max whitespace-nowrap py-3 font-mono text-xs font-bold uppercase tracking-wider text-ink">
            {[0, 1].map((dup) => (
              <div key={dup} className="flex items-center gap-8 px-4">
                {[
                  "Khối 10",
                  "Khối 11",
                  "Khối 12",
                  "TN THPT",
                  "ĐGNL",
                  "Online",
                  "Offline",
                  "Rèn Đức",
                  "Luyện Tài",
                ].map((item) => (
                  <span key={`${dup}-${item}`} className="inline-flex items-center gap-8">
                    {item}
                    <span className="text-accent-orange" aria-hidden>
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
