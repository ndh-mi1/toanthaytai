import React from "react";
import { mockTeacher, mockCenterInfo, mockStats } from "@/data/mockData";
import { StatusPill } from "@/components/ui/StatusPill";
import { EditorialButton } from "@/components/ui/EditorialButton";
import { ExternalLink } from "lucide-react";

const highlights = [
  "Toán 10 · 11 · 12 bám sát đề mới",
  "Luyện TN THPT và ĐGNL",
  "Online linh hoạt, offline kỷ luật",
];

export const TeacherIntro: React.FC = () => {
  return (
    <section id="teacher" className="py-14 sm:py-20 border-t border-ink bg-paper">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10">
          <h2 className="font-display font-extrabold text-3xl sm:text-5xl text-ink tracking-tight">
            Thầy Tài
          </h2>
          <div className="flex items-center gap-2 shrink-0">
            <span className="ui-chip px-3 py-1 rounded-pill bg-accent-orange text-paper-white text-xs font-mono font-bold border border-ink">
              Online · Offline
            </span>
            <span className="ui-chip px-3 py-1 rounded-pill bg-accent-lime text-ink text-xs font-mono font-bold border border-ink">
              {mockStats.totalStudents} theo dõi
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[14px]">
          <div className="lg:col-span-5 land-card group relative overflow-hidden rounded-card-lg border border-ink bg-accent-orange min-h-[420px]">
            <div className="absolute inset-0 bg-halftone-pattern opacity-15 pointer-events-none" />
            <div className="relative z-10 h-full flex flex-col p-6 sm:p-8">
              <div className="flex items-center justify-between mb-6">
                <span className="font-mono text-xs text-paper-cream/80 whitespace-nowrap">
                  Hồ sơ
                </span>
                <StatusPill variant="lime">Giáo viên</StatusPill>
              </div>

              <div className="flex-1 flex flex-col items-center justify-center text-center">
                <div className="w-48 h-48 sm:w-56 sm:h-56 rounded-card-md overflow-hidden border-2 border-paper-white shadow-retro-offset bg-paper-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={mockTeacher.avatarUrl}
                    alt={mockTeacher.name}
                    className="land-image-zoom w-full h-full object-cover object-center"
                  />
                </div>
                <h3 className="font-display font-extrabold text-3xl text-paper-white tracking-tight mt-5">
                  {mockTeacher.name}
                </h3>
                <p className="font-mono text-xs text-accent-lime font-bold mt-1">
                  Sáng lập · Trực tiếp đứng lớp
                </p>
              </div>

              <a
                href={mockCenterInfo.fanpageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 flex items-center justify-between p-3 rounded-card-sm border border-paper-white/30 bg-ink/20 hover:bg-ink/35 transition-colors text-paper-white"
              >
                <span className="font-mono text-xs font-bold whitespace-nowrap">
                  Fanpage chính thức
                </span>
                <ExternalLink className="w-4 h-4 shrink-0" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-7 land-card rounded-card-lg border border-ink bg-paper-white p-6 sm:p-8 flex flex-col justify-between">
            <div className="space-y-6">
              <blockquote className="p-5 rounded-card-md border border-ink bg-paper-cream border-l-[6px] border-l-accent-orange">
                <p className="font-display font-extrabold text-xl sm:text-2xl text-ink tracking-tight leading-[1.2]">
                  {mockTeacher.philosophy}
                </p>
              </blockquote>

              <p className="font-sans text-base text-ink-secondary leading-relaxed max-w-[55ch]">
                Thầy trực tiếp dạy và theo sát từng em. Mục tiêu rõ: vững kiến thức,
                phản xạ phòng thi, tự tin trước TN THPT và ĐGNL.
              </p>

              <ul className="space-y-2.5">
                {highlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-3 p-3 rounded-card-sm border border-border-subtle bg-paper-cream/70"
                  >
                    <span className="w-5 h-5 rounded-full bg-accent-lime text-ink flex items-center justify-center font-mono text-[11px] font-bold border border-ink shrink-0">
                      ✓
                    </span>
                    <span className="font-sans text-sm text-ink whitespace-nowrap sm:whitespace-normal">
                      {item}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-6 mt-8 border-t border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="font-mono text-xs text-ink-muted whitespace-nowrap">
                Hotline {mockCenterInfo.hotline}
              </span>
              <EditorialButton href="#classes" variant="dark" showArrow>
                Xem lịch lớp
              </EditorialButton>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
