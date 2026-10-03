"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { EditorialButton } from "@/components/ui/EditorialButton";
import { StatusPill } from "@/components/ui/StatusPill";
import { ArrowLeft, Lock, Mail, ShieldAlert, CheckCircle, AlertCircle, Sparkles } from "lucide-react";

import { usernameToInternalEmail } from "@/lib/auth-helpers";

const testAccounts = {
  admin: {
    username: "tai.nguyenduc",
    password: "ThayTai@2026#admin",
    label: "Thầy Tài (Admin)",
  },
  ta: {
    username: "hoa.lekim",
    password: "ThayTai@2026#ta",
    label: "Lê Kim Hoa (Trợ Giảng)",
  },
  student: {
    username: "huy.nguyendinh",
    password: "ThayTai@2026#student",
    label: "Nguyễn Đình Huy (Học Sinh)",
  },
};

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<"student" | "ta" | "admin">("student");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const supabase = createClient();

  const handleSelectRole = (selectedRole: "student" | "ta" | "admin") => {
    setRole(selectedRole);
    setErrorMsg(null);
  };

  const handleQuickFill = (targetRole: "student" | "ta" | "admin") => {
    setRole(targetRole);
    setUsername(testAccounts[targetRole].username);
    setPassword(testAccounts[targetRole].password);
    setErrorMsg(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const cleanUser = username.trim().toLowerCase();
      // Tự động chuyển đổi tên đăng nhập thành định danh nội bộ
      const loginEmail = usernameToInternalEmail(cleanUser);

      const { data, error } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password: password,
      });

      if (error) {
        setErrorMsg(
          error.message === "Invalid login credentials"
            ? "Sai tên đăng nhập hoặc mật khẩu. Vui lòng kiểm tra lại!"
            : error.message
        );
        return;
      }

      if (data.user) {
        // Lấy thông tin role từ public.users (hoặc fallback từ user_metadata)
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
          // Bỏ qua nếu bảng chưa query được, dùng role từ metadata
        }

        setSuccessMsg(`Đăng nhập thành công! Đang chuyển hướng quyền ${userRole.toUpperCase()}...`);

        setTimeout(() => {
          if (userRole === "admin" || userRole === "ta") {
            router.push("/admin");
          } else {
            router.push("/portal");
          }
          router.refresh();
        }, 600);
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Đã xảy ra lỗi kết nối tới hệ thống xác thực.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper flex flex-col justify-between p-4 sm:p-8">
      {/* Top bar */}
      <div className="max-w-7xl mx-auto w-full flex items-center justify-between pb-6 border-b border-border-subtle">
        <Link
          href="/"
          className="inline-flex items-center gap-2 font-mono text-xs font-bold text-ink hover:text-accent-orange transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Về trang chủ</span>
        </Link>
        <div className="font-mono text-xs text-ink-muted hidden sm:block whitespace-nowrap">
          Lớp Toán Thầy Tài
        </div>
      </div>

      <div className="my-auto py-8 sm:py-12 flex justify-center">
        <div className="w-full max-w-md bg-paper-white border border-ink rounded-card-lg p-6 sm:p-8 relative overflow-hidden shadow-none">
          <div className="absolute -top-12 -right-12 w-36 h-36 bg-halftone-pattern opacity-10 pointer-events-none rounded-full" />

          <div className="flex items-center justify-between mb-6 gap-2">
            <MicroLabel dotColor="orange">Đăng nhập</MicroLabel>
            <StatusPill variant="lime">Nội bộ</StatusPill>
          </div>

          <h1 className="font-display font-extrabold text-3xl text-ink tracking-tight mb-2">
            Đăng nhập
          </h1>
          <p className="font-sans text-sm text-ink-secondary mb-6">
            Dành cho thầy, trợ giảng và học sinh. Tài khoản do trung tâm cấp.
          </p>

          {/* Role Switcher (Segmented issue selector with Orange active) */}
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-paper-cream border border-ink rounded-card-sm mb-4">
            {[
              { id: "student", label: "Học sinh" },
              { id: "ta", label: "Trợ giảng" },
              { id: "admin", label: "Admin" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectRole(item.id as any)}
                className={`py-1.5 text-xs font-mono font-bold rounded-card-sm transition-all ${
                  role === item.id
                    ? "bg-accent-orange text-paper-white shadow-sm"
                    : "text-ink-secondary hover:text-ink"
                }`}
              >
                {role === item.id && <span className="text-paper-white mr-1">●</span>}
                {item.label}
              </button>
            ))}
          </div>

          {/* Quick-Fill Test Account Pill */}
          <div className="mb-6 p-2.5 rounded-card-sm bg-paper-cream border border-dashed border-ink flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-mono text-[11px] text-ink">
              <Sparkles className="w-3.5 h-3.5 text-accent-orange shrink-0" />
              <span>Điền mẫu:</span>
              <span className="font-bold underline decoration-accent-orange">
                {testAccounts[role].label}
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleQuickFill(role)}
              className="px-2 py-1 rounded bg-accent-orange text-paper-white font-mono text-[10px] font-bold uppercase tracking-wider hover:opacity-90 shrink-0"
            >
              Tự Điền
            </button>
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <div className="mb-6 p-4 rounded-card-sm bg-red-50 border border-red-500 text-sm font-sans text-red-800 space-y-1">
              <div className="font-mono font-bold text-red-600 flex items-center gap-1.5 whitespace-nowrap">
                <AlertCircle className="w-4 h-4 shrink-0" />
                Lỗi đăng nhập
              </div>
              <p>{errorMsg}</p>
            </div>
          )}

          {successMsg && (
            <div className="mb-6 p-4 rounded-card-sm bg-green-50 border border-green-500 text-sm font-sans text-green-800 space-y-1">
              <div className="font-mono font-bold text-green-600 flex items-center gap-1.5 whitespace-nowrap">
                <CheckCircle className="w-4 h-4 shrink-0" />
                Thành công
              </div>
              <p>{successMsg}</p>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block font-mono text-xs font-bold text-ink whitespace-nowrap">
                Tên đăng nhập
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={
                    role === "student"
                      ? "huy.nguyendinh"
                      : role === "ta"
                      ? "hoa.lekim"
                      : "tai.nguyenduc"
                  }
                  className="w-full px-4 py-2.5 rounded-card-sm border border-ink bg-paper-cream text-sm font-sans focus:outline-none focus:ring-2 focus:ring-accent-lime text-ink"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block font-mono text-xs font-bold text-ink whitespace-nowrap">
                  Mật khẩu
                </label>
                <span className="text-[11px] font-mono text-ink-muted hover:underline cursor-pointer whitespace-nowrap">
                  Quên mật khẩu?
                </span>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-2.5 rounded-card-sm border border-ink bg-paper-cream text-sm font-sans focus:outline-none focus:ring-2 focus:ring-accent-lime text-ink"
              />
            </div>

            <div className="pt-2">
              <EditorialButton
                type="submit"
                variant="primary"
                disabled={loading}
                className="w-full justify-between"
              >
                {loading ? "Đang đăng nhập..." : "Đăng nhập"}
              </EditorialButton>
            </div>
          </form>

          <div className="mt-8 pt-4 border-t border-border-subtle space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-ink-muted">
              <span className="whitespace-nowrap">Chưa có tài khoản?</span>
              <span className="font-bold text-accent-orange whitespace-nowrap">Do trung tâm cấp</span>
            </div>
            <p className="font-sans text-sm text-ink-secondary leading-relaxed">
              Liên hệ Zalo{" "}
              <a
                href="https://zalo.me/0961223680"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-ink hover:underline decoration-accent-orange whitespace-nowrap"
              >
                096 122 36 80
              </a>
              {" "}để được cấp tài khoản.
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto w-full text-center text-xs font-mono text-ink-muted pt-6 border-t border-border-subtle whitespace-nowrap">
        © 2026 Lớp Toán Thầy Tài
      </div>
    </div>
  );
}
