import React from "react";
import { mockTeacher, mockCenterInfo, mockStats } from "@/data/mockData";
import { StatusPill } from "@/components/ui/StatusPill";
import { EditorialButton } from "@/components/ui/EditorialButton";
import { ExternalLink, CheckCircle2, Award, BookOpen, GraduationCap } from "lucide-react";

const teacherPillars = [
  "Chuyên đề bám sát cấu trúc đề thi TN THPT & ĐGNL mới nhất",
  "Luyện đề bấm giờ chuẩn thi thật, chấm chữa chỉ rõ từng bước",
  "Mô hình tích hợp Offline kỷ luật tại lớp & Online tương tác trực tiếp",
  "Đồng hành sát sao từng học sinh, cam kết không để hổng kiến thức",
];

export const TeacherIntro: React.FC = () => {
  return (
    <section id="teacher" className="py-16 sm:py-24 border-t border-ink/15 bg-paper-cream">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        {/* Section Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-pill bg-paper-white border border-ink/20 text-xs font-mono font-bold text-accent-orange mb-3 shadow-sm">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>GIÁO VIÊN CHỦ NHIỆM</span>
            </div>
            <h2 className="font-display font-black text-3xl sm:text-5xl text-ink tracking-tight">
              Thầy Tài
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="ui-chip px-3.5 py-1.5 rounded-pill bg-accent-orange text-paper-white text-xs font-mono font-bold border border-ink shadow-sm">
              Trực tiếp đứng lớp 100%
            </span>
            <span className="ui-chip px-3.5 py-1.5 rounded-pill bg-accent-lime text-ink text-xs font-mono font-bold border border-ink shadow-sm">
              {mockStats.totalStudents} người theo dõi
            </span>
          </div>
        </div>

        {/* 2-Column Bento Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Card Hồ sơ Giáo viên (5 Cột) */}
          <div className="lg:col-span-5 doppel-shell flex flex-col">
            <div className="doppel-core bg-gradient-to-br from-[#FA6705] via-[#F25F00] to-[#E05000] text-paper-white p-7 sm:p-9 flex flex-col justify-between h-full relative overflow-hidden group">
              <div className="absolute inset-0 bg-halftone-pattern opacity-15 pointer-events-none" />

              <div className="relative z-10 flex items-center justify-between mb-4">
                <span className="font-mono text-xs uppercase tracking-wider text-paper-cream/90 font-bold">
                  HỒ SƠ GIẢNG VIÊN
                </span>
                <StatusPill variant="lime">Chuyên Toán</StatusPill>
              </div>

              <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center py-6">
                {/* Machined portrait frame */}
                <div className="w-44 h-44 sm:w-52 sm:h-52 rounded-[24px] p-2 bg-paper-white/20 border-2 border-paper-white shadow-retro-offset transition-transform duration-300 group-hover:scale-105">
                  <div className="w-full h-full rounded-[16px] overflow-hidden bg-paper-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={mockTeacher.avatarUrl}
                      alt={mockTeacher.name}
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                </div>

                <h3 className="font-display font-black text-3xl text-paper-white tracking-tight mt-6">
                  {mockTeacher.name}
                </h3>
                <p className="font-mono text-xs text-accent-lime font-bold mt-1 tracking-wider uppercase">
                  Sáng lập Lớp Toán Thầy Tài
                </p>
                <p className="font-sans text-xs text-paper-cream/85 mt-2 max-w-[32ch] leading-relaxed">
                  Chuyên sâu bồi dưỡng Toán 10 · 11 · 12, Luyện thi TN THPT & Đánh Giá Năng Lực (ĐGNL).
                </p>
              </div>

              <div className="relative z-10 pt-4 border-t border-paper-white/20">
                <a
                  href={mockCenterInfo.fanpageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-between p-3 rounded-card-sm border border-paper-white/30 bg-ink/20 hover:bg-ink/35 transition-colors text-paper-white font-mono text-xs font-bold"
                >
                  <span className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-accent-lime" />
                    Fanpage chính thức ({mockStats.totalStudents})
                  </span>
                  <ExternalLink className="w-4 h-4 shrink-0" />
                </a>
              </div>
            </div>
          </div>

          {/* Card Triết lý & Thành tựu (7 Cột) */}
          <div className="lg:col-span-7 doppel-shell flex flex-col justify-between">
            <div className="doppel-core bg-paper-white p-7 sm:p-9 flex flex-col justify-between h-full">
              <div className="space-y-6">
                {/* Philosophy Callout */}
                <blockquote className="p-6 rounded-[18px] border-2 border-ink bg-paper-cream border-l-[8px] border-l-accent-orange shadow-sm">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-accent-orange font-bold mb-1">
                    TRIẾT LÝ GIẢNG DẠY
                  </p>
                  <p className="font-display font-black text-2xl sm:text-3xl text-ink tracking-tight leading-snug">
                    “{mockTeacher.philosophy}”
                  </p>
                </blockquote>

                <p className="font-sans text-base text-ink-secondary leading-relaxed">
                  Thầy trực tiếp giảng dạy và theo sát từng học sinh trong suốt quá trình ôn luyện. Triết lý đào tạo chú trọng hiểu sâu bản chất toán học, phát triển tư duy giải nhanh tối ưu, không học mẹo học vẹt.
                </p>

                {/* 4 Pillars */}
                <div className="space-y-3 pt-2">
                  <p className="font-mono text-xs font-bold text-ink uppercase tracking-wider">
                    ĐIỂM NỔI BẬT TRONG MỖI KHÓA HỌC:
                  </p>
                  <div className="grid grid-cols-1 gap-2.5">
                    {teacherPillars.map((item) => (
                      <div
                        key={item}
                        className="flex items-start gap-3 p-3.5 rounded-card-sm border border-border-subtle bg-paper-cream/60"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span className="font-sans text-xs sm:text-sm font-medium text-ink">
                          {item}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Bottom Actions */}
              <div className="pt-6 mt-8 border-t border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <span className="font-mono text-xs text-ink-muted">
                  Tư vấn trực tiếp: <strong className="text-ink font-bold">{mockCenterInfo.hotline}</strong>
                </span>
                <EditorialButton href="#classes" variant="dark" showArrow>
                  Xem các lớp đang mở
                </EditorialButton>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
