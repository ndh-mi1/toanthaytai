"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { StatusPill } from "@/components/ui/StatusPill";
import {
  ArrowLeft,
  Lock,
  User,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import { usernameToInternalEmail } from "@/lib/auth-helpers";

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

      // Tự động chuyển đổi tên đăng nhập thành định danh nội bộ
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
        // Xác định vai trò từ bảng public.users hoặc metadata
        let userRole = data.user.user_metadata?.role || "student";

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
          // Bỏ qua nếu lỗi mạng, dùng role từ metadata
        }

        const roleText =
          userRole === "admin"
            ? "QUẢN TRỊ VIÊN"
            : userRole === "ta"
            ? "TRỢ GIẢNG"
            : "HỌC VIÊN";

        setSuccessMsg(`Đăng nhập thành công! Đang chuyển hướng tới quyền ${roleText}...`);

        setTimeout(() => {
          if (userRole === "admin" || userRole === "ta") {
            router.push("/admin");
          } else {
            router.push("/portal");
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
    <div className="min-h-screen bg-paper flex flex-col justify-between p-4 sm:p-8 selection:bg-accent-lime selection:text-ink">
      {/* Top Navigation Bar */}
      <header className="max-w-7xl mx-auto w-full flex items-center justify-between pb-6 border-b border-border-subtle">
        <Link
          href="/"
          className="group inline-flex items-center gap-2.5 font-mono text-xs font-bold text-ink hover:text-accent-orange transition-colors"
        >
          <span className="w-7 h-7 rounded-full bg-paper-white border border-ink flex items-center justify-center group-hover:-translate-x-0.5 transition-transform">
            <ArrowLeft className="w-3.5 h-3.5" />
          </span>
          <span>Về trang chủ</span>
        </Link>

        <div className="flex items-center gap-2">
          <span className="hidden sm:inline font-mono text-xs text-ink-muted">
            Lớp Toán Thầy Tài
          </span>
          <StatusPill variant="live">Cổng Xác Thực</StatusPill>
        </div>
      </header>

      {/* Main Login Card Area */}
      <main className="my-auto py-8 sm:py-12 flex justify-center items-center">
        <div className="doppel-shell w-full max-w-md">
          <div className="doppel-core bg-paper-white p-7 sm:p-10 relative overflow-hidden">
            {/* Halftone corner watermark */}
            <div className="absolute -top-12 -right-12 w-40 h-40 bg-halftone-pattern opacity-10 pointer-events-none rounded-full" />

            {/* Header info */}
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-6 gap-2">
                <div className="w-11 h-11 rounded-[14px] bg-accent-orange text-paper-white flex items-center justify-center font-display font-black text-2xl border-2 border-ink shadow-sm">
                  ∑
                </div>
                <StatusPill variant="lime">Nội bộ</StatusPill>
              </div>

              <h1 className="font-display font-black text-3xl sm:text-4xl text-ink tracking-tight mb-2">
                Đăng nhập
              </h1>
              <p className="font-sans text-xs sm:text-sm text-ink-secondary leading-relaxed mb-6">
                Cổng đăng nhập chung dành cho Học sinh, Trợ giảng và Admin. Vui lòng sử dụng tài khoản do trung tâm cấp.
              </p>

              {/* Error Alert Box */}
              {errorMsg && (
                <div className="mb-6 p-4 rounded-card-sm bg-red-50 border border-red-500 text-xs sm:text-sm font-sans text-red-800 space-y-1 animate-fadeIn">
                  <div className="font-mono font-bold text-red-600 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>Lỗi đăng nhập</span>
                  </div>
                  <p>{errorMsg}</p>
                </div>
              )}

              {/* Success Alert Box */}
              {successMsg && (
                <div className="mb-6 p-4 rounded-card-sm bg-emerald-50 border border-emerald-500 text-xs sm:text-sm font-sans text-emerald-800 space-y-1 animate-fadeIn">
                  <div className="font-mono font-bold text-emerald-700 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Xác thực thành công</span>
                  </div>
                  <p>{successMsg}</p>
                </div>
              )}

              {/* Login Form */}
              <form onSubmit={handleLogin} className="space-y-4">
                {/* Username Input */}
                <div className="space-y-1.5">
                  <label className="block font-mono text-xs font-bold text-ink uppercase tracking-wider">
                    Tên đăng nhập *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-ink-muted">
                      <User className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="vd: huy.nguyendinh"
                      className="w-full pl-10 pr-4 py-2.5 rounded-card-sm border border-ink/20 bg-paper-cream text-sm font-sans focus:outline-none focus:ring-2 focus:ring-accent-orange/30 focus:border-accent-orange text-ink transition-all"
                    />
                  </div>
                  <span className="block font-mono text-[10px] text-ink-muted">
                    Nhập tên đăng nhập (không cần đuôi email)
                  </span>
                </div>

                {/* Password Input */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block font-mono text-xs font-bold text-ink uppercase tracking-wider">
                      Mật khẩu *
                    </label>
                    <a
                      href="https://zalo.me/0961223680"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-mono font-semibold text-accent-orange hover:underline whitespace-nowrap"
                    >
                      Quên mật khẩu?
                    </a>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-ink-muted">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-11 py-2.5 rounded-card-sm border border-ink/20 bg-paper-cream text-sm font-sans focus:outline-none focus:ring-2 focus:ring-accent-orange/30 focus:border-accent-orange text-ink transition-all font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-ink-muted hover:text-ink transition-colors"
                      title={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Submit Button */}
                <div className="pt-3">
                  <button
                    type="submit"
                    disabled={loading}
                    className="group w-full py-3 px-6 rounded-pill bg-accent-lime hover:bg-[#cbf400] text-ink border border-ink font-sans font-bold text-sm transition-all duration-150 flex items-center justify-between shadow-sm active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <span>{loading ? "Đang xác thực..." : "Đăng nhập hệ thống"}</span>
                    <span className="w-7 h-7 rounded-full bg-ink text-accent-lime flex items-center justify-center group-hover:translate-x-0.5 transition-transform shrink-0">
                      <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                  </button>
                </div>
              </form>

              {/* Card Footer Help */}
              <div className="mt-8 pt-5 border-t border-border-subtle space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-ink-muted">
                  <span>Chưa có tài khoản?</span>
                  <span className="font-bold text-accent-orange">Cấp bởi Trung tâm</span>
                </div>
                <p className="font-sans text-xs text-ink-secondary leading-relaxed">
                  Liên hệ Thầy Tài qua Hotline/Zalo{" "}
                  <a
                    href="https://zalo.me/0961223680"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono font-bold text-ink hover:text-accent-orange underline decoration-accent-orange"
                  >
                    096 122 36 80
                  </a>{" "}
                  để được cấp tài khoản hoặc hỗ trợ đặt lại mật khẩu.
                </p>
                <div className="pt-2 flex items-center gap-1.5 text-[10px] font-mono text-ink-muted">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Phiên đăng nhập được bảo mật bởi Supabase Auth</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Page Footer */}
      <footer className="max-w-7xl mx-auto w-full text-center text-xs font-mono text-ink-muted pt-6 border-t border-border-subtle">
        © 2026 Lớp Toán Thầy Tài · Cổng quản lý học tập & luyện thi
      </footer>
    </div>
  );
}
