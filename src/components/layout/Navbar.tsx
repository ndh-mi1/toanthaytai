"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { mockCenterInfo } from "@/data/mockData";
import { EditorialButton } from "@/components/ui/EditorialButton";
import { StatusPill } from "@/components/ui/StatusPill";
import { createClient } from "@/lib/supabase/client";
import { LogOut, LayoutDashboard, Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";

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
        setRole(null);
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
        setRole(null);
        void supabase
          .from("users")
          .select("role, full_name")
          .eq("id", session.user.id)
          .single()
          .then(({ data }) => {
            if (data) {
              setRole(data.role);
              setName(data.full_name);
            }
          });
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
    <header className="sticky top-0 z-50 bg-paper/95 backdrop-blur-md border-b border-border transition-colors">
      <div className="border-b border-border bg-veil/80 py-1.5 px-4 sm:px-8 flex items-center justify-between text-[11px] font-mono tracking-wider text-muted gap-2">
        <div className="flex items-center gap-2 truncate">
          <span className="w-1.5 h-1.5 rounded-full bg-indigo animate-pulse shrink-0" />
          <span className="font-semibold text-ink truncate">{mockCenterInfo.academicYear}</span>
          <span className="hidden md:inline text-muted">· Xuất phát sớm · Khối 10 · 11 · 12 · HSA</span>
        </div>
        <StatusPill variant="live">Giữ chỗ sớm</StatusPill>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="group flex items-center gap-3 min-w-0 shrink">
          <BrandLogo size="md" interactive={false} />
          <div className="min-w-0">
            <span className="font-display font-black text-lg sm:text-xl tracking-tight text-ink block leading-tight truncate group-hover:text-indigo transition-colors">
              {mockCenterInfo.brandName}
            </span>
            <span className="font-mono text-[10px] tracking-wider text-indigo font-bold uppercase block leading-none mt-0.5 whitespace-nowrap">
              TN THPT · ĐGNL · HSA
            </span>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-7 text-sm font-sans font-semibold text-ink whitespace-nowrap">
          <a href="/#classes" className="hover:text-indigo transition-colors hover:underline underline-offset-8 decoration-indigo">
            Lớp học
          </a>
          <a href="/#teacher" className="hover:text-indigo transition-colors hover:underline underline-offset-8 decoration-indigo">
            Thầy Tài
          </a>
          <a href="/#assistants" className="hover:text-indigo transition-colors hover:underline underline-offset-8 decoration-indigo">
            Trợ giảng
          </a>
          <a href="/#contact" className="hover:text-indigo transition-colors hover:underline underline-offset-8 decoration-indigo">
            Tư vấn & Xếp lớp
          </a>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <a
            href={mockCenterInfo.zaloUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex ui-chip px-3.5 py-2 rounded-pill border border-border bg-white text-xs font-mono font-bold hover:bg-indigo hover:text-white hover:border-indigo transition-colors duration-150"
          >
            Zalo {mockCenterInfo.hotline}
          </a>

          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href={dashboardHref}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-pill border border-indigo bg-indigo hover:bg-royal text-xs font-mono font-bold text-white transition-colors whitespace-nowrap active:scale-95"
              >
                <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                <span className="max-w-[110px] truncate hidden sm:inline">{name || "Vào lớp"}</span>
                <span className="sm:hidden">Vào lớp</span>
              </Link>
              <button
                onClick={handleLogout}
                title="Đăng xuất"
                className="p-2 rounded-pill border border-border bg-veil hover:bg-indigo hover:text-white hover:border-indigo transition-colors text-ink"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <EditorialButton href="/login" variant="primary">
              Đăng nhập
            </EditorialButton>
          )}

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-pill border border-border bg-white hover:bg-veil text-ink transition-colors"
            aria-label="Mở menu điều hướng"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-border bg-veil/95 backdrop-blur-md px-4 py-4 space-y-1 font-sans text-sm font-semibold">
          <a href="/#classes" onClick={() => setMobileMenuOpen(false)} className="block py-2.5 px-3 rounded-card-md hover:bg-white text-ink">
            Danh sách lớp học
          </a>
          <a href="/#teacher" onClick={() => setMobileMenuOpen(false)} className="block py-2.5 px-3 rounded-card-md hover:bg-white text-ink">
            Thầy Tài & Triết lý
          </a>
          <a href="/#assistants" onClick={() => setMobileMenuOpen(false)} className="block py-2.5 px-3 rounded-card-md hover:bg-white text-ink">
            Đội ngũ trợ giảng
          </a>
          <a href="/#contact" onClick={() => setMobileMenuOpen(false)} className="block py-2.5 px-3 rounded-card-md hover:bg-white text-ink">
            Đăng ký tư vấn
          </a>
          <div className="pt-3 border-t border-border">
            <a
              href={mockCenterInfo.zaloUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex text-center justify-center py-2.5 px-3 rounded-pill border border-indigo bg-indigo font-mono text-xs font-bold text-white"
            >
              Zalo {mockCenterInfo.hotline}
            </a>
          </div>
        </div>
      )}
    </header>
  );
};
