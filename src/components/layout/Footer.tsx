import React from "react";
import { mockCenterInfo } from "@/data/mockData";

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-ink bg-paper-cream mt-10 sm:mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-card-sm bg-accent-orange text-paper-white flex items-center justify-center font-display font-extrabold text-lg border border-ink shrink-0">
                ∑
              </div>
              <span className="font-display font-extrabold text-xl tracking-tight text-ink whitespace-nowrap">
                {mockCenterInfo.brandName}
              </span>
            </div>
            <p className="font-sans text-sm text-ink-secondary leading-relaxed max-w-md">
              {mockCenterInfo.slogan}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <span className="ui-chip px-3 py-1 rounded-pill bg-paper-white border border-ink text-[11px] font-mono font-bold text-ink">
                10 · 11 · 12
              </span>
              <span className="ui-chip px-3 py-1 rounded-pill bg-accent-orange text-paper-white border border-ink text-[11px] font-mono font-bold">
                Online · Offline
              </span>
            </div>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-ink whitespace-nowrap">
              Mục lục
            </h4>
            <ul className="space-y-2 text-sm font-sans text-ink-secondary">
              <li>
                <a href="#classes" className="hover:text-ink transition-colors whitespace-nowrap">
                  Lớp học
                </a>
              </li>
              <li>
                <a href="#teacher" className="hover:text-ink transition-colors whitespace-nowrap">
                  Thầy Tài
                </a>
              </li>
              <li>
                <a href="#assistants" className="hover:text-ink transition-colors whitespace-nowrap">
                  Trợ giảng
                </a>
              </li>
              <li>
                <a href="#contact" className="hover:text-ink transition-colors whitespace-nowrap">
                  Liên hệ
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-ink whitespace-nowrap">
              Liên hệ
            </h4>
            <a
              href={mockCenterInfo.zaloUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block text-sm font-sans text-ink-secondary hover:text-ink whitespace-nowrap"
            >
              Zalo {mockCenterInfo.hotline}
            </a>
            <p className="text-sm font-sans text-ink-secondary leading-relaxed">
              Offline Hà Nội · Online trực tiếp
            </p>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] font-mono text-ink-muted uppercase tracking-wider">
          <span className="whitespace-nowrap">© 2026 Lớp Toán Thầy Tài</span>
          <span className="whitespace-nowrap">Rèn Đức · Luyện Tài</span>
        </div>
      </div>
    </footer>
  );
};
