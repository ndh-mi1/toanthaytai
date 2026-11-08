"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { StatusPill } from "@/components/ui/StatusPill";
import {
  ArrowLeft,
  Lock,
  User,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
} from "lucide-react";
import { usernameToInternalEmail } from "@/lib/auth-helpers";
import { BrandLogo } from "@/components/ui/BrandLogo";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const supabase = createClient();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const cleanUser = username.trim().toLowerCase();
      if (!cleanUser) {
        setErrorMsg("Vui lòng nhập tên đăng nhập của bạn.");
        setLoading(false);
        return;
      }

      if (!password) {
        setErrorMsg("Vui lòng nhập mật khẩu.");
        setLoading(false);
        return;
      }

      const loginEmail = usernameToInternalEmail(cleanUser);

      const { data, error } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password: password,
      });

      if (error) {
        setErrorMsg(
          error.message === "Invalid login credentials"
            ? "Tên đăng nhập hoặc mật khẩu không chính xác. Vui lòng kiểm tra lại!"
            : error.message
        );
        return;
      }

      if (data.user) {
        let userRole: string | null = null;

        try {
          const { data: dbUser } = await supabase
            .from("users")
            .select("role")
            .eq("id", data.user.id)
            .single();

          if (dbUser?.role) {
            userRole = dbUser.role;
          }
        } catch {
          /* ignore */
        }

        if (!userRole) {
          setErrorMsg(
            "Không xác định được vai trò tài khoản. Liên hệ Thầy Tài hoặc Trợ giảng."
          );
          await supabase.auth.signOut();
          return;
        }

        setSuccessMsg("Đăng nhập thành công. Đang chuyển hướng…");

        setTimeout(() => {
          if (userRole === "admin" || userRole === "ta") {
            router.push("/admin");
          } else if (userRole === "student") {
            router.push("/portal");
          } else {
            router.push("/login");
          }
          router.refresh();
        }, 500);
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Đã xảy ra lỗi kết nối tới máy chủ xác thực.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper flex flex-col p-4 sm:p-6 selection:bg-veil selection:text-ink pb-[max(1rem,env(safe-area-inset-bottom))]">
      <header className="max-w-lg mx-auto w-full flex items-center justify-between py-3 border-b border-border pt-[max(0.75rem,env(safe-area-inset-top))]">
        <Link
          href="/"
          className="group inline-flex items-center gap-2 min-h-[40px] font-mono text-xs font-bold text-ink hover:text-indigo transition-colors"
        >
          <span className="w-8 h-8 rounded-full bg-white border border-border flex items-center justify-center group-hover:-translate-x-0.5 transition-transform">
            <ArrowLeft className="w-3.5 h-3.5" />
          </span>
          <span>Trang chủ</span>
        </Link>
        <StatusPill variant="live">Nội bộ</StatusPill>
      </header>

      <main className="flex-1 flex justify-center items-center py-8 sm:py-10">
        <div className="doppel-shell w-full max-w-[22rem] sm:max-w-sm">
          <div className="doppel-core bg-paper-white p-5 sm:p-6 relative overflow-hidden">
            <div className="absolute -top-10 -right-10 w-32 h-32 bg-halftone-pattern opacity-10 pointer-events-none rounded-full" />

            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-5">
                <BrandLogo size="md" href="/" />
                <div className="min-w-0">
                  <h1 className="font-display font-black text-xl sm:text-2xl text-ink tracking-tight leading-none">
                    Đăng nhập
                  </h1>
                  <p className="font-sans text-xs text-ink-secondary mt-1.5 leading-snug">
                    Dùng tài khoản do trung tâm cấp.
                  </p>
                </div>
              </div>

              {errorMsg && (
                <div className="mb-4 p-3 rounded-card-sm bg-danger-soft border border-danger/40 text-xs font-sans text-danger space-y-1">
                  <div className="font-mono font-bold flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>Lỗi đăng nhập</span>
                  </div>
                  <p>{errorMsg}</p>
                </div>
              )}

              {successMsg && (
                <div className="mb-4 p-3 rounded-card-sm bg-success-soft border border-success/40 text-xs font-sans text-success space-y-1">
                  <div className="font-mono font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Thành công</span>
                  </div>
                  <p>{successMsg}</p>
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label className="block font-mono text-[11px] font-bold text-ink uppercase tracking-wider">
                    Tên đăng nhập
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-muted">
                      <User className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="vd: huy.nguyendinh"
                      className="w-full min-h-[44px] pl-9 pr-3 py-2.5 rounded-card-sm border border-border bg-veil text-sm font-sans focus:outline-none focus:ring-2 focus:ring-halo/40 focus:border-indigo text-ink transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-mono text-[11px] font-bold text-ink uppercase tracking-wider">
                    Mật khẩu
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-muted">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full min-h-[44px] pl-9 pr-11 py-2.5 rounded-card-sm border border-border bg-veil text-sm font-sans focus:outline-none focus:ring-2 focus:ring-halo/40 focus:border-indigo text-ink transition-all font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 w-11 flex items-center justify-center text-muted hover:text-ink transition-colors"
                      title={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                      aria-label={
                        showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"
                      }
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="group w-full min-h-[46px] mt-1 py-3 px-5 rounded-pill bg-indigo hover:bg-royal text-white border border-indigo font-sans font-bold text-sm transition-colors duration-150 flex items-center justify-between shadow-editorial active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <span>{loading ? "Đang xác thực…" : "Đăng nhập"}</span>
                  <span className="w-6 h-6 rounded-full bg-ink text-white flex items-center justify-center group-hover:translate-x-0.5 transition-transform shrink-0">
                    <ArrowRight className="w-3 h-3 stroke-[2.5]" />
                  </span>
                </button>
              </form>

              <p className="mt-5 pt-4 border-t border-border-subtle font-sans text-xs text-muted leading-relaxed">
                Cần tài khoản hoặc đặt lại mật khẩu? Zalo{" "}
                <a
                  href="https://zalo.me/0961223680"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono font-bold text-ink hover:text-indigo underline decoration-indigo/40 underline-offset-2"
                >
                  096 122 36 80
                </a>
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-lg mx-auto w-full text-center text-[11px] font-mono text-muted py-3 border-t border-border">
        © 2026 Lớp Toán Thầy Tài
      </footer>
    </div>
  );
}
