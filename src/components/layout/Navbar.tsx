"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { mockCenterInfo } from "@/data/mockData";
import { EditorialButton } from "@/components/ui/EditorialButton";
import { StatusPill } from "@/components/ui/StatusPill";
import { createClient } from "@/lib/supabase/client";
import { LogOut, LayoutDashboard, Menu, X } from "lucide-react";

export const Navbar: React.FC = () => {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [role, setRole] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const supabase = createClient();

  useEffect(() => {
    async function checkUser() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.user) {
        setUser(session.user);
        setName(
          session.user.user_metadata?.full_name || session.user.email?.split("@")[0]
        );
        setRole(session.user.user_metadata?.role || "student");
        try {
          const { data } = await supabase
            .from("users")
            .select("role, full_name")
            .eq("id", session.user.id)
            .single();
          if (data) {
            setRole(data.role);
            setName(data.full_name);
          }
        } catch {
          /* ignore */
        }
      } else {
        setUser(null);
        setRole(null);
        setName(null);
      }
    }

    checkUser();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser(session.user);
        setName(
          session.user.user_metadata?.full_name || session.user.email?.split("@")[0]
        );
        setRole(session.user.user_metadata?.role || "student");
      } else {
        setUser(null);
        setRole(null);
        setName(null);
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [supabase]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setRole(null);
    setName(null);
    router.refresh();
  };

  const dashboardHref = role === "admin" || role === "ta" ? "/admin" : "/portal";

  return (
    <header className="sticky top-0 z-50 bg-paper/95 backdrop-blur-md border-b border-ink/20 transition-all">
      {/* Top micro announcement banner */}
      <div className="border-b border-ink/10 bg-paper-cream/80 py-1.5 px-4 sm:px-8 flex items-center justify-between text-[11px] font-mono tracking-wider text-ink-secondary gap-2">
        <div className="flex items-center gap-2 truncate">
          <span className="w-1.5 h-1.5 rounded-full bg-accent-orange animate-pulse shrink-0"></span>
          <span className="font-semibold text-ink truncate">{mockCenterInfo.academicYear}</span>
          <span className="hidden md:inline text-ink-muted">· Tuyển sinh Khối 10, 11, 12</span>
        </div>
        <StatusPill variant="live">Tuyển sinh 2026</StatusPill>
      </div>

      {/* Main navigation row */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand logo */}
        <Link href="/" className="group flex items-center gap-3 min-w-0 shrink">
          <div className="w-10 h-10 rounded-[12px] bg-accent-orange text-paper-white flex items-center justify-center font-display font-black text-xl border-2 border-ink transition-transform duration-200 group-hover:-rotate-6 shadow-sm shrink-0">
            ∑
          </div>
          <div className="min-w-0">
            <span className="font-display font-black text-lg sm:text-xl tracking-tight text-ink block leading-tight truncate">
              {mockCenterInfo.brandName}
            </span>
            <span className="font-mono text-[10px] tracking-wider text-accent-orange font-bold uppercase block leading-none mt-0.5 whitespace-nowrap">
              Toán 10 · 11 · 12 · TN THPT
            </span>
          </div>
        </Link>

        {/* Desktop links */}
        <nav className="hidden lg:flex items-center gap-7 text-sm font-sans font-semibold text-ink whitespace-nowrap">
          <a
            href="/#classes"
            className="hover:text-accent-orange transition-colors decoration-accent-orange hover:underline underline-offset-8"
          >
            Lớp học
          </a>
          <a
            href="/#teacher"
            className="hover:text-accent-orange transition-colors decoration-accent-orange hover:underline underline-offset-8"
          >
            Thầy Tài
          </a>
          <a
            href="/#assistants"
            className="hover:text-accent-orange transition-colors decoration-accent-orange hover:underline underline-offset-8"
          >
            Trợ giảng
          </a>
          <a
            href="/#contact"
            className="hover:text-accent-orange transition-colors decoration-accent-orange hover:underline underline-offset-8"
          >
            Tư vấn & Xếp lớp
          </a>
        </nav>

        {/* Right CTA / Auth actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          <a
            href={mockCenterInfo.zaloUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex ui-chip px-3.5 py-2 rounded-pill border border-ink bg-paper-white text-xs font-mono font-bold hover:bg-accent-orange hover:text-paper-white transition-all duration-150 shadow-sm"
          >
            Zalo {mockCenterInfo.hotline}
          </a>

          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href={dashboardHref}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-pill border border-ink bg-accent-lime hover:bg-[#cbf400] text-xs font-mono font-bold text-ink transition-all whitespace-nowrap shadow-sm active:scale-95"
              >
                <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                <span className="max-w-[110px] truncate hidden sm:inline">{name || "Vào lớp"}</span>
                <span className="sm:hidden">Vào lớp</span>
              </Link>
              <button
                onClick={handleLogout}
                title="Đăng xuất"
                className="p-2 rounded-pill border border-ink bg-paper-cream hover:bg-accent-orange hover:text-paper-white transition-colors text-ink"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <EditorialButton href="/login" variant="primary">
              Đăng nhập
            </EditorialButton>
          )}

          {/* Mobile hamburger toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-pill border border-ink bg-paper-white hover:bg-paper-cream text-ink transition-colors"
            aria-label="Mở menu điều hướng"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-ink/15 bg-paper-cream/95 backdrop-blur-md px-4 py-4 space-y-3 font-sans text-sm font-semibold">
          <a
            href="/#classes"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 px-3 rounded-card-sm hover:bg-paper-white text-ink"
          >
            📚 Danh sách Lớp học
          </a>
          <a
            href="/#teacher"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 px-3 rounded-card-sm hover:bg-paper-white text-ink"
          >
            👨‍🏫 Thầy Tài & Triết lý
          </a>
          <a
            href="/#assistants"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 px-3 rounded-card-sm hover:bg-paper-white text-ink"
          >
            👥 Đội ngũ Trợ giảng
          </a>
          <a
            href="/#contact"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 px-3 rounded-card-sm hover:bg-paper-white text-ink"
          >
            📞 Đăng ký Tư vấn
          </a>
          <div className="pt-2 border-t border-border-subtle flex gap-2">
            <a
              href={mockCenterInfo.zaloUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 text-center py-2 px-3 rounded-pill border border-ink bg-paper-white font-mono text-xs font-bold text-accent-orange"
            >
              Zalo {mockCenterInfo.hotline}
            </a>
          </div>
        </div>
      )}
    </header>
  );
};
