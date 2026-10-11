import React from "react";
import { mockCenterInfo } from "@/data/mockData";
import { ArrowUpRight } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-border bg-veil mt-12 sm:mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-14 sm:py-20">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-14">
          <div className="md:col-span-6 space-y-4">
            <div className="flex items-center gap-3">
              <BrandLogo size="md" interactive={false} />
              <div>
                <span className="font-display font-black text-2xl tracking-tight text-ink block leading-none">
                  {mockCenterInfo.brandName}
                </span>
                <span className="font-mono text-[10px] text-indigo font-bold uppercase tracking-wider block mt-1">
                  Trung tâm bồi dưỡng Toán THPT
                </span>
              </div>
            </div>

            <p className="font-sans text-sm text-muted leading-relaxed max-w-md pt-1">
              “{mockCenterInfo.slogan}”. Đồng hành Toán 10 · 11 · 12, luyện thi TN THPT & ĐGNL (HSA). Cơ sở: {mockCenterInfo.address}.
            </p>

            <div className="flex flex-wrap gap-2 pt-2">
              <span className="ui-chip px-3 py-1 rounded-pill bg-white border border-border text-xs font-mono font-bold text-ink">
                Khối 10 · 11 · 12
              </span>
              <span className="ui-chip px-3 py-1 rounded-pill bg-indigo text-white border border-indigo text-xs font-mono font-bold">
                Online & Offline
              </span>
              <span className="ui-chip px-3 py-1 rounded-pill bg-halo/20 text-indigo border border-halo/40 text-xs font-mono font-bold">
                Niên khóa 2026 - 2027
              </span>
            </div>
          </div>

          <div className="md:col-span-3 space-y-3.5">
            <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-ink pb-1 border-b border-border">
              Mục lục trang
            </h4>
            <ul className="space-y-2.5 text-sm font-sans font-medium text-muted">
              {[
                { href: "#classes", label: "Lớp học đang mở" },
                { href: "#teacher", label: "Thầy Tài & Triết lý" },
                { href: "#assistants", label: "Đội ngũ Trợ giảng" },
                { href: "#contact", label: "Đăng ký xếp lớp" },
              ].map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className="hover:text-indigo transition-colors flex items-center justify-between group"
                  >
                    <span>{item.label}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3.5">
            <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-ink pb-1 border-b border-border">
              Thông tin kết nối
            </h4>
            <div className="space-y-2 text-sm font-sans text-muted">
              <p>
                Hotline / Zalo:{" "}
                <a
                  href={mockCenterInfo.zaloUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono font-bold text-indigo hover:underline block"
                >
                  {mockCenterInfo.hotline}
                </a>
              </p>
              <p className="text-xs leading-relaxed text-muted pt-1">
                {mockCenterInfo.address}. Hotline / Zalo: {mockCenterInfo.hotline} (Thầy Tài).
              </p>
            </div>
          </div>
        </div>

        <div className="mt-14 pt-6 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono text-muted">
          <span>© 2026 Lớp Toán Thầy Tài · Bản quyền thuộc về hệ thống</span>
          <span className="font-bold text-ink">Xuất phát sớm · Nắm chắc lợi thế để dẫn đầu</span>
        </div>
      </div>
    </footer>
  );
};
