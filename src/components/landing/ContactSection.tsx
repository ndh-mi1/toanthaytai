"use client";

import React, { useState } from "react";
import { mockCenterInfo } from "@/data/mockData";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { EditorialButton } from "@/components/ui/EditorialButton";
import { StatusPill } from "@/components/ui/StatusPill";
import { Phone, MapPin, MessageCircle, Facebook, Bell, Check, AlertCircle } from "lucide-react";

export const ContactSection: React.FC = () => {
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [submittedInfo, setSubmittedInfo] = useState<{
    studentName: string;
    phone: string;
    grade: string;
  } | null>(null);
  const [formData, setFormData] = useState({
    studentName: "",
    phone: "",
    grade: "10",
    note: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/consultation-leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentName: formData.studentName.trim(),
          phone: formData.phone.trim(),
          grade: Number(formData.grade),
          note: formData.note.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || "Gửi thất bại. Thử lại hoặc gọi Zalo.");
        return;
      }

      setSubmittedInfo({
        studentName: formData.studentName.trim(),
        phone: formData.phone.trim(),
        grade: formData.grade,
      });
      setShowSuccessModal(true);
      setFormSubmitted(true);
      setFormData({ studentName: "", phone: "", grade: "10", note: "" });
    } catch {
      setFormError("Không kết nối được máy chủ. Thử lại hoặc gọi Zalo.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="contact" className="py-14 sm:py-20 border-t border-ink bg-paper-cream">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="mb-10 bg-paper-white border border-ink rounded-card-md p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-l-[6px] border-l-accent-orange">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-card-sm bg-accent-lime text-ink flex items-center justify-center border border-ink shrink-0">
              <Bell className="w-5 h-5 stroke-[2]" />
            </div>
            <div className="min-w-0">
              <p className="font-display font-bold text-base text-ink">
                Lớp 12 sắp đầy
              </p>
              <p className="font-sans text-sm text-ink-secondary">
                Liên hệ Zalo hoặc để lại thông tin để xếp lịch test.
              </p>
            </div>
          </div>
          <div className="shrink-0">
            <StatusPill variant="live">Hotline {mockCenterInfo.hotline}</StatusPill>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-paper-white border border-ink rounded-card-lg p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-6 gap-2">
                <MicroLabel dotColor="orange">Liên hệ</MicroLabel>
                <StatusPill variant="lime">Online · Offline</StatusPill>
              </div>

              <h3 className="font-display font-extrabold text-2xl sm:text-3xl text-ink tracking-tight mb-2">
                Liên hệ
              </h3>
              <p className="font-sans text-sm text-ink-secondary leading-relaxed mb-6">
                Thầy và trợ giảng sẵn sàng tư vấn lộ trình phù hợp.
              </p>

              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-accent-orange shrink-0 mt-0.5" />
                  <div>
                    <span className="font-mono font-bold text-ink block mb-0.5">
                      Địa chỉ
                    </span>
                    <span className="font-sans text-sm text-ink-secondary">
                      {mockCenterInfo.address}
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-accent-orange shrink-0 mt-0.5" />
                  <div>
                    <span className="font-mono font-bold text-ink block mb-0.5">
                      Hotline / Zalo
                    </span>
                    <span className="font-sans text-sm text-ink-secondary whitespace-nowrap">
                      {mockCenterInfo.hotline}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <span className="font-mono text-xs font-bold text-ink block mb-2 whitespace-nowrap">
                  Kênh nhanh
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <a
                    href={`https://zalo.me/${mockCenterInfo.hotline.replace(/\s/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-pill border border-ink bg-paper-cream hover:bg-accent-lime text-xs font-mono font-bold text-ink transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Zalo
                  </a>
                  <a
                    href={mockCenterInfo.messengerUrl || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-pill border border-ink bg-paper-cream hover:bg-accent-lime text-xs font-mono font-bold text-ink transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Chat
                  </a>
                  <a
                    href={mockCenterInfo.fanpageUrl || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-pill border border-ink bg-paper-cream hover:bg-accent-lime text-xs font-mono font-bold text-ink transition-colors"
                  >
                    <Facebook className="w-3.5 h-3.5" />
                    Fanpage
                  </a>
                </div>
              </div>
            </div>

            <div className="pt-6 mt-8 border-t border-border-subtle flex items-center justify-between gap-2 text-[11px] font-mono text-ink-muted">
              <span className="whitespace-nowrap">Phản hồi</span>
              <span className="font-bold text-ink whitespace-nowrap">Dưới 15 phút</span>
            </div>
          </div>

          <div className="lg:col-span-7 bg-paper-white border border-ink rounded-card-lg p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4 gap-2">
                <MicroLabel dotColor="lime">Đăng ký</MicroLabel>
                <span className="font-mono text-[11px] text-ink-muted whitespace-nowrap">
                  Test xếp lớp miễn phí
                </span>
              </div>

              <h3 className="font-display font-extrabold text-2xl sm:text-3xl text-ink tracking-tight mb-2">
                Đăng ký tư vấn
              </h3>
              <p className="font-sans text-sm text-ink-secondary mb-6">
                Để lại thông tin, trợ giảng sẽ liên hệ xếp lịch test.
              </p>

              {formSubmitted ? (
                <div className="p-6 sm:p-8 border-2 border-ink rounded-card-md bg-accent-lime/25 text-center space-y-4 animate-fadeIn">
                  <div className="w-14 h-14 rounded-full bg-accent-lime text-ink mx-auto flex items-center justify-center border-2 border-ink font-bold text-xl shadow-sm">
                    <Check className="w-7 h-7 stroke-[3] text-green-800" />
                  </div>
                  <div>
                    <span className="font-mono text-xs font-bold text-green-800 uppercase tracking-wider block mb-1">
                      ✓ HỆ THỐNG ĐÃ TIẾP NHẬN
                    </span>
                    <h4 className="font-display font-extrabold text-2xl text-ink">
                      Đăng Ký Tư Vấn Thành Công!
                    </h4>
                  </div>
                  <div className="p-3.5 rounded-card-sm bg-paper-white/80 border border-ink text-left space-y-1 font-mono text-xs max-w-sm mx-auto">
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Học sinh:</span>
                      <strong className="text-ink">{submittedInfo?.studentName}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Số điện thoại:</span>
                      <strong className="text-accent-orange font-bold">{submittedInfo?.phone}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Khối lớp:</span>
                      <strong className="text-ink">Khối {submittedInfo?.grade}</strong>
                    </div>
                  </div>
                  <p className="font-sans text-sm text-ink-secondary max-w-sm mx-auto leading-relaxed">
                    Thầy Tài hoặc trợ giảng sẽ liên hệ lại với bạn qua số điện thoại/Zalo trong vòng <strong>15 phút</strong> để xếp lịch kiểm tra đầu vào miễn phí.
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setFormSubmitted(false)}
                      className="px-4 py-2 rounded-card-sm border border-ink bg-paper-white hover:bg-paper-cream text-ink font-mono text-xs font-bold transition-colors"
                    >
                      + Gửi thêm đăng ký cho bạn khác
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {formError && (
                    <div className="p-3 rounded-card-sm border border-red-500 bg-red-50 text-sm text-red-800 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{formError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="block font-mono text-xs font-bold text-ink whitespace-nowrap">
                        Họ và tên *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.studentName}
                        onChange={(e) =>
                          setFormData({ ...formData, studentName: e.target.value })
                        }
                        placeholder="vd: Nguyễn Minh Quân"
                        className="w-full px-4 py-2.5 rounded-card-sm border border-ink bg-paper-cream text-sm font-sans focus:outline-none focus:ring-2 focus:ring-accent-lime text-ink"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block font-mono text-xs font-bold text-ink whitespace-nowrap">
                        Số điện thoại *
                      </label>
                      <input
                        type="tel"
                        required
                        value={formData.phone}
                        onChange={(e) =>
                          setFormData({ ...formData, phone: e.target.value })
                        }
                        placeholder="vd: 0987.654.321"
                        className="w-full px-4 py-2.5 rounded-card-sm border border-ink bg-paper-cream text-sm font-sans focus:outline-none focus:ring-2 focus:ring-accent-lime text-ink"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block font-mono text-xs font-bold text-ink whitespace-nowrap">
                      Khối
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: "Khối 10", val: "10" },
                        { label: "Khối 11", val: "11" },
                        { label: "Khối 12", val: "12" },
                      ].map((item) => (
                        <button
                          key={item.val}
                          type="button"
                          onClick={() => setFormData({ ...formData, grade: item.val })}
                          className={`py-2 px-3 rounded-card-sm border text-xs font-mono font-bold transition-all whitespace-nowrap ${
                            formData.grade === item.val
                              ? "bg-accent-orange text-paper-white border-ink shadow-sm"
                              : "bg-paper-cream text-ink border-ink hover:bg-paper-muted"
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block font-mono text-xs font-bold text-ink whitespace-nowrap">
                      Ghi chú
                    </label>
                    <textarea
                      rows={3}
                      value={formData.note}
                      onChange={(e) =>
                        setFormData({ ...formData, note: e.target.value })
                      }
                      placeholder="vd: Thi khối A00, cần ôn hình không gian..."
                      className="w-full px-4 py-2 rounded-card-sm border border-ink bg-paper-cream text-sm font-sans focus:outline-none focus:ring-2 focus:ring-accent-lime text-ink"
                    />
                  </div>

                  <div className="pt-2">
                    <EditorialButton
                      type="submit"
                      variant="primary"
                      disabled={submitting}
                      className="w-full justify-between"
                    >
                      {submitting ? "Đang gửi..." : "Gửi đăng ký"}
                    </EditorialButton>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modal Thông Báo Nổi Bật Chính Giữa Màn Hình */}
      {showSuccessModal && (
        <div
          className="fixed inset-0 z-[9999] bg-ink/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setShowSuccessModal(false)}
        >
          <div
            className="w-full max-w-md bg-paper-white border-2 border-ink rounded-card-lg p-6 sm:p-8 shadow-retro text-center space-y-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-16 h-16 rounded-full bg-accent-lime text-ink mx-auto flex items-center justify-center border-2 border-ink font-bold shadow-sm">
              <Check className="w-8 h-8 stroke-[3] text-green-800" />
            </div>

            <div>
              <span className="font-mono text-xs font-bold text-accent-orange uppercase tracking-wider block mb-1">
                ✓ THÔNG BÁO TỪ HỆ THỐNG
              </span>
              <h3 className="font-display font-extrabold text-2xl text-ink">
                Đăng Ký Thành Công!
              </h3>
            </div>

            <div className="p-3.5 rounded-card-sm bg-paper-cream border border-border-subtle text-left space-y-1.5 font-mono text-xs">
              <div className="flex justify-between">
                <span className="text-ink-muted">Học sinh:</span>
                <strong className="text-ink">{submittedInfo?.studentName}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Số điện thoại:</span>
                <strong className="text-accent-orange">{submittedInfo?.phone}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Khối lớp:</span>
                <strong className="text-ink">Khối {submittedInfo?.grade}</strong>
              </div>
            </div>

            <p className="font-sans text-sm text-ink-secondary leading-relaxed">
              Cảm ơn bạn! Thông tin đã được chuyển trực tiếp tới Thầy Tài và Trợ giảng. Thầy/Cô sẽ liên hệ lại qua điện thoại / Zalo trong vòng <strong>15 phút</strong> để trao đổi lộ trình và xếp lịch kiểm tra đầu vào miễn phí.
            </p>

            <button
              type="button"
              onClick={() => setShowSuccessModal(false)}
              className="w-full py-3 px-6 rounded-card-sm bg-accent-lime text-ink border border-ink font-mono text-xs font-bold uppercase tracking-wider hover:bg-accent-lime/90 transition-all shadow-sm cursor-pointer"
            >
              ✓ Tôi đã hiểu & Đóng thông báo
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
