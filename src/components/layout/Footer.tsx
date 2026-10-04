import React from "react";
import { mockCenterInfo } from "@/data/mockData";
import { ArrowUpRight } from "lucide-react";

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-ink/15 bg-paper-cream mt-12 sm:mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-14 sm:py-20">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-14">
          {/* Brand info (6 Cột) */}
          <div className="md:col-span-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[12px] bg-accent-orange text-paper-white flex items-center justify-center font-display font-black text-xl border-2 border-ink shrink-0 shadow-sm">
                ∑
              </div>
              <div>
                <span className="font-display font-black text-2xl tracking-tight text-ink block leading-none">
                  {mockCenterInfo.brandName}
                </span>
                <span className="font-mono text-[10px] text-accent-orange font-bold uppercase tracking-wider block mt-1">
                  Trung tâm bồi dưỡng Toán THPT
                </span>
              </div>
            </div>

            <p className="font-sans text-sm text-ink-secondary leading-relaxed max-w-md pt-1">
              Triết lý: “{mockCenterInfo.slogan}”. Chuyên sâu ôn luyện Toán 10 · 11 · 12, luyện thi Tốt nghiệp THPT & Đánh Giá Năng Lực (ĐGNL).
            </p>

            <div className="flex flex-wrap gap-2 pt-2">
              <span className="ui-chip px-3 py-1 rounded-pill bg-paper-white border border-ink/20 text-xs font-mono font-bold text-ink shadow-sm">
                Khối 10 · 11 · 12
              </span>
              <span className="ui-chip px-3 py-1 rounded-pill bg-accent-orange text-paper-white border border-accent-orange text-xs font-mono font-bold shadow-sm">
                Online & Offline
              </span>
              <span className="ui-chip px-3 py-1 rounded-pill bg-accent-lime text-ink border border-ink/20 text-xs font-mono font-bold shadow-sm">
                Niên khóa 2026 - 2027
              </span>
            </div>
          </div>

          {/* Điều hướng nhanh (3 Cột) */}
          <div className="md:col-span-3 space-y-3.5">
            <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-ink pb-1 border-b border-border-subtle">
              Mục lục trang
            </h4>
            <ul className="space-y-2.5 text-sm font-sans font-medium text-ink-secondary">
              <li>
                <a href="#classes" className="hover:text-accent-orange transition-colors flex items-center justify-between group">
                  <span>Lớp học đang mở</span>
                  <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                </a>
              </li>
              <li>
                <a href="#teacher" className="hover:text-accent-orange transition-colors flex items-center justify-between group">
                  <span>Thầy Tài & Triết lý</span>
                  <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                </a>
              </li>
              <li>
                <a href="#assistants" className="hover:text-accent-orange transition-colors flex items-center justify-between group">
                  <span>Đội ngũ Trợ giảng</span>
                  <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                </a>
              </li>
              <li>
                <a href="#contact" className="hover:text-accent-orange transition-colors flex items-center justify-between group">
                  <span>Đăng ký xếp lớp</span>
                  <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                </a>
              </li>
            </ul>
          </div>

          {/* Thông tin liên hệ (3 Cột) */}
          <div className="md:col-span-3 space-y-3.5">
            <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-ink pb-1 border-b border-border-subtle">
              Thông tin kết nối
            </h4>
            <div className="space-y-2 text-sm font-sans text-ink-secondary">
              <p>
                Hotline / Zalo:{" "}
                <a
                  href={mockCenterInfo.zaloUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono font-bold text-accent-orange hover:underline block"
                >
                  {mockCenterInfo.hotline}
                </a>
              </p>
              <p className="text-xs leading-relaxed text-ink-muted pt-1">
                Lớp học Offline tại Hà Nội & Hệ thống phòng học Online tương tác trực tiếp toàn quốc.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom copyright line */}
        <div className="mt-14 pt-6 border-t border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono text-ink-muted">
          <span>© 2026 Lớp Toán Thầy Tài · Bản quyền thuộc về hệ thống</span>
          <span className="font-bold text-ink">Rèn Đức · Luyện Tài · Vững Bước Tương Lai</span>
        </div>
      </div>
    </footer>
  );
};
