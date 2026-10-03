"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { mockCenterInfo } from "@/data/mockData";
import { EditorialButton } from "@/components/ui/EditorialButton";
import { StatusPill } from "@/components/ui/StatusPill";
import { createClient } from "@/lib/supabase/client";
import { LogOut, LayoutDashboard } from "lucide-react";

export const Navbar: React.FC = () => {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [role, setRole] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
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
    <header className="sticky top-0 z-50 bg-paper/95 backdrop-blur-sm border-b border-ink">
      <div className="border-b border-border-subtle py-1.5 px-4 sm:px-8 flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-ink-secondary gap-2">
        <span className="ui-chip truncate">{mockCenterInfo.academicYear}</span>
        <StatusPill variant="live">Tuyển sinh</StatusPill>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="group flex items-center gap-2.5 min-w-0 shrink">
          <div className="w-9 h-9 rounded-card-sm bg-accent-orange text-paper-white flex items-center justify-center font-display font-extrabold text-xl border border-ink transition-transform group-hover:-rotate-3 shadow-sm shrink-0">
            ∑
          </div>
          <div className="min-w-0">
            <span className="font-display font-extrabold text-lg sm:text-xl tracking-tight text-ink block leading-none truncate">
              {mockCenterInfo.brandName}
            </span>
            <span className="font-mono text-[10px] tracking-wider text-ink-muted uppercase block mt-0.5 whitespace-nowrap">
              Toán 10 · 11 · 12
            </span>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-6 text-sm font-sans font-medium text-ink whitespace-nowrap">
          <a href="/#classes" className="hover:underline decoration-accent-orange decoration-2 underline-offset-4">
            Lớp học
          </a>
          <a href="/#teacher" className="hover:underline decoration-accent-orange decoration-2 underline-offset-4">
            Thầy Tài
          </a>
          <a href="/#assistants" className="hover:underline decoration-accent-orange decoration-2 underline-offset-4">
            Trợ giảng
          </a>
          <a href="/#contact" className="hover:underline decoration-accent-orange decoration-2 underline-offset-4">
            Liên hệ
          </a>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={mockCenterInfo.zaloUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex ui-chip px-3 py-2 rounded-pill border border-ink bg-paper-white text-xs font-mono font-bold hover:bg-accent-orange hover:text-paper-white transition-colors"
          >
            Zalo {mockCenterInfo.hotline}
          </a>

          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href={dashboardHref}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-pill border border-ink bg-accent-lime text-xs font-mono font-bold text-ink hover:opacity-90 transition-all whitespace-nowrap"
              >
                <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                <span className="max-w-[100px] truncate hidden sm:inline">{name || "Vào lớp"}</span>
                <span className="sm:hidden">Vào</span>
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
        </div>
      </div>
    </header>
  );
};
