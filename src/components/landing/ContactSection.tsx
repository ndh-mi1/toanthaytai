"use client";

import React, { useState } from "react";
import { mockCenterInfo } from "@/data/mockData";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { EditorialButton } from "@/components/ui/EditorialButton";
import { StatusPill } from "@/components/ui/StatusPill";
import { Phone, MapPin, MessageCircle, Facebook, Bell, Check, AlertCircle, ShieldCheck } from "lucide-react";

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
    <section id="contact" className="py-16 sm:py-24 border-t border-ink/15 bg-paper-cream">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        {/* Banner Thông Báo Đợt Tuyển Sinh */}
        <div className="doppel-shell mb-10">
          <div className="doppel-core bg-paper-white p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-l-[8px] border-l-accent-orange">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-[14px] bg-accent-lime text-ink flex items-center justify-center border-2 border-ink shrink-0 shadow-sm">
                <Bell className="w-6 h-6 stroke-[2.5]" />
              </div>
              <div className="min-w-0">
                <p className="font-display font-black text-lg text-ink">
                  Đợt tuyển sinh Khối 10, 11, 12 sắp chốt danh sách
                </p>
                <p className="font-sans text-xs sm:text-sm text-ink-secondary">
                  Mỗi lớp giới hạn 50 em. Để lại thông tin để Thầy và Trợ giảng liên hệ xếp lịch test đầu vào miễn phí.
                </p>
              </div>
            </div>
            <div className="shrink-0">
              <StatusPill variant="live">Hotline {mockCenterInfo.hotline}</StatusPill>
            </div>
          </div>
        </div>

        {/* 2 Cột Bento: Thông tin liên hệ & Form Đăng ký */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Cột 1: Thông tin liên hệ & Địa chỉ (5 Cột) */}
          <div className="lg:col-span-5 doppel-shell flex flex-col justify-between">
            <div className="doppel-core bg-paper-white p-7 sm:p-9 flex flex-col justify-between h-full">
              <div>
                <div className="flex items-center justify-between mb-6 gap-2">
                  <MicroLabel dotColor="orange">TRỰC TIẾP & ONLINE</MicroLabel>
                  <StatusPill variant="lime">Hỗ trợ 24/7</StatusPill>
                </div>

                <h3 className="font-display font-black text-2xl sm:text-3xl text-ink tracking-tight mb-2">
                  Liên hệ Thầy Tài
                </h3>
                <p className="font-sans text-xs sm:text-sm text-ink-secondary leading-relaxed mb-6">
                  Thầy và đội ngũ trợ giảng sẵn sàng tư vấn lộ trình học phù hợp nhất với năng lực của học sinh.
                </p>

                <div className="space-y-4">
                  <div className="flex items-start gap-3.5 p-3.5 rounded-card-sm border border-border-subtle bg-paper-cream/60">
                    <MapPin className="w-4 h-4 text-accent-orange shrink-0 mt-0.5" />
                    <div>
                      <span className="font-mono text-xs font-bold text-ink block mb-0.5">
                        Địa điểm lớp học:
                      </span>
                      <span className="font-sans text-xs sm:text-sm text-ink-secondary">
                        {mockCenterInfo.address}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5 p-3.5 rounded-card-sm border border-border-subtle bg-paper-cream/60">
                    <Phone className="w-4 h-4 text-accent-orange shrink-0 mt-0.5" />
                    <div>
                      <span className="font-mono text-xs font-bold text-ink block mb-0.5">
                        Hotline tư vấn & Zalo:
                      </span>
                      <a
                        href={`https://zalo.me/${mockCenterInfo.hotline.replace(/\s/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono text-sm font-bold text-accent-orange hover:underline block"
                      >
                        {mockCenterInfo.hotline}
                      </a>
                    </div>
                  </div>
                </div>

                {/* Quick Channels */}
                <div className="mt-6">
                  <span className="font-mono text-xs font-bold text-ink block mb-2.5 uppercase tracking-wider">
                    Kênh hỗ trợ nhanh:
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    <a
                      href={`https://zalo.me/${mockCenterInfo.hotline.replace(/\s/g, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-pill border border-ink/20 bg-paper-cream hover:bg-accent-orange hover:text-paper-white text-xs font-mono font-bold text-ink transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Zalo
                    </a>
                    <a
                      href={mockCenterInfo.messengerUrl || "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-pill border border-ink/20 bg-paper-cream hover:bg-accent-orange hover:text-paper-white text-xs font-mono font-bold text-ink transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Chat
                    </a>
                    <a
                      href={mockCenterInfo.fanpageUrl || "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-pill border border-ink/20 bg-paper-cream hover:bg-accent-orange hover:text-paper-white text-xs font-mono font-bold text-ink transition-colors"
                    >
                      <Facebook className="w-3.5 h-3.5" />
                      Fanpage
                    </a>
                  </div>
                </div>
              </div>

              <div className="pt-6 mt-8 border-t border-border-subtle flex items-center justify-between gap-2 text-[11px] font-mono text-ink-muted">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Bảo mật thông tin
                </span>
                <span className="font-bold text-ink">Phản hồi &lt;15 phút</span>
              </div>
            </div>
          </div>

          {/* Cột 2: Form Đăng ký Tư vấn (7 Cột) */}
          <div className="lg:col-span-7 doppel-shell flex flex-col justify-between">
            <div className="doppel-core bg-paper-white p-7 sm:p-9 flex flex-col justify-between h-full">
              <div>
                <div className="flex items-center justify-between mb-4 gap-2">
                  <MicroLabel dotColor="lime">ĐĂNG KÝ TRỰC TUYẾN</MicroLabel>
                  <span className="font-mono text-[11px] text-accent-orange font-bold uppercase tracking-wider">
                    ● Kiểm tra đầu vào 0đ
                  </span>
                </div>

                <h3 className="font-display font-black text-2xl sm:text-3xl text-ink tracking-tight mb-2">
                  Đăng ký tư vấn & Xếp lớp
                </h3>
                <p className="font-sans text-xs sm:text-sm text-ink-secondary mb-6">
                  Điền họ tên và số điện thoại, Trợ giảng sẽ gọi điện tư vấn lộ trình và gửi link làm bài kiểm tra phân lớp.
                </p>

                {formSubmitted ? (
                  <div className="p-6 sm:p-8 border-2 border-ink rounded-[20px] bg-accent-lime/20 text-center space-y-4">
                    <div className="w-16 h-16 rounded-full bg-accent-lime text-ink mx-auto flex items-center justify-center border-2 border-ink font-bold text-xl shadow-sm">
                      <Check className="w-8 h-8 stroke-[3] text-emerald-800" />
                    </div>
                    <div>
                      <span className="font-mono text-xs font-bold text-emerald-800 uppercase tracking-wider block mb-1">
                        ✓ HỆ THỐNG ĐÃ TIẾP NHẬN THÀNH CÔNG
                      </span>
                      <h4 className="font-display font-black text-2xl text-ink">
                        Đăng Ký Tư Vấn Thành Công!
                      </h4>
                    </div>

                    <div className="p-4 rounded-card-sm bg-paper-white border border-ink text-left space-y-1.5 font-mono text-xs max-w-sm mx-auto shadow-sm">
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

                    <p className="font-sans text-xs sm:text-sm text-ink-secondary max-w-sm mx-auto leading-relaxed">
                      Thầy Tài hoặc trợ giảng sẽ liên hệ lại với bạn qua số điện thoại/Zalo trong vòng <strong>15 phút</strong> để xếp lịch kiểm tra đầu vào miễn phí.
                    </p>

                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => setFormSubmitted(false)}
                        className="px-5 py-2.5 rounded-pill border border-ink bg-paper-white hover:bg-paper-cream text-ink font-mono text-xs font-bold transition-colors shadow-sm"
                      >
                        + Gửi thêm đăng ký cho bạn khác
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    {formError && (
                      <div className="p-3.5 rounded-card-sm border border-red-500 bg-red-50 text-xs sm:text-sm text-red-800 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{formError}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block font-mono text-xs font-bold text-ink uppercase tracking-wider">
                          Họ và tên học sinh *
                        </label>
                        <input
                          type="text"
                          required
                          value={formData.studentName}
                          onChange={(e) =>
                            setFormData({ ...formData, studentName: e.target.value })
                          }
                          placeholder="vd: Nguyễn Minh Quân"
                          className="w-full px-4 py-2.5 rounded-card-sm border border-ink/20 bg-paper-cream text-sm font-sans focus:outline-none focus:ring-2 focus:ring-accent-orange/30 focus:border-accent-orange text-ink transition-all"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block font-mono text-xs font-bold text-ink uppercase tracking-wider">
                          Số điện thoại (hoặc Zalo) *
                        </label>
                        <input
                          type="tel"
                          required
                          value={formData.phone}
                          onChange={(e) =>
                            setFormData({ ...formData, phone: e.target.value })
                          }
                          placeholder="vd: 0987 654 321"
                          className="w-full px-4 py-2.5 rounded-card-sm border border-ink/20 bg-paper-cream text-sm font-sans focus:outline-none focus:ring-2 focus:ring-accent-orange/30 focus:border-accent-orange text-ink transition-all"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block font-mono text-xs font-bold text-ink uppercase tracking-wider">
                        Khối lớp đăng ký
                      </label>
                      <div className="grid grid-cols-3 gap-2.5">
                        {[
                          { label: "Khối 10", val: "10" },
                          { label: "Khối 11", val: "11" },
                          { label: "Khối 12", val: "12" },
                        ].map((item) => (
                          <button
                            key={item.val}
                            type="button"
                            onClick={() => setFormData({ ...formData, grade: item.val })}
                            className={`py-2.5 px-3 rounded-pill border text-xs font-mono font-bold transition-all whitespace-nowrap ${
                              formData.grade === item.val
                                ? "bg-accent-orange text-paper-white border-accent-orange shadow-sm"
                                : "bg-paper-cream text-ink border-ink/20 hover:bg-paper-muted"
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block font-mono text-xs font-bold text-ink uppercase tracking-wider">
                        Ghi chú nguyện vọng (nếu có)
                      </label>
                      <textarea
                        rows={3}
                        value={formData.note}
                        onChange={(e) =>
                          setFormData({ ...formData, note: e.target.value })
                        }
                        placeholder="vd: Thi khối A00, cần củng cố hình không gian..."
                        className="w-full px-4 py-2.5 rounded-card-sm border border-ink/20 bg-paper-cream text-sm font-sans focus:outline-none focus:ring-2 focus:ring-accent-orange/30 focus:border-accent-orange text-ink transition-all"
                      />
                    </div>

                    <div className="pt-2">
                      <EditorialButton
                        type="submit"
                        variant="primary"
                        disabled={submitting}
                        className="w-full justify-between"
                      >
                        {submitting ? "Đang gửi đăng ký..." : "Gửi thông tin đăng ký ngay"}
                      </EditorialButton>
                    </div>

                    <p className="font-mono text-[11px] text-ink-muted text-center pt-1">
                      Hệ thống tự động lưu trữ và bảo mật dữ liệu theo quy chế lớp học.
                    </p>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal Thông Báo Nổi Bật Sau Khi Gửi Thành Công */}
      {showSuccessModal && (
        <div
          className="fixed inset-0 z-[9999] bg-ink/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setShowSuccessModal(false)}
        >
          <div
            className="w-full max-w-md bg-paper-white border-2 border-ink rounded-[24px] p-6 sm:p-8 shadow-retro text-center space-y-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-16 h-16 rounded-full bg-accent-lime text-ink mx-auto flex items-center justify-center border-2 border-ink font-bold shadow-sm">
              <Check className="w-8 h-8 stroke-[3] text-emerald-800" />
            </div>

            <div>
              <span className="font-mono text-xs font-bold text-accent-orange uppercase tracking-wider block mb-1">
                ✓ THÔNG BÁO TỪ HỆ THỐNG
              </span>
              <h3 className="font-display font-black text-2xl text-ink">
                Đăng Ký Thành Công!
              </h3>
            </div>

            <div className="p-4 rounded-card-sm bg-paper-cream border border-border-subtle text-left space-y-1.5 font-mono text-xs">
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

            <p className="font-sans text-xs sm:text-sm text-ink-secondary leading-relaxed">
              Cảm ơn bạn! Thông tin đã được chuyển trực tiếp tới Thầy Tài và Trợ giảng. Thầy/Cô sẽ liên hệ lại qua điện thoại / Zalo trong vòng <strong>15 phút</strong> để trao đổi lộ trình và xếp lịch kiểm tra đầu vào miễn phí.
            </p>

            <button
              type="button"
              onClick={() => setShowSuccessModal(false)}
              className="w-full py-3 px-6 rounded-pill bg-accent-lime text-ink border border-ink font-mono text-xs font-bold uppercase tracking-wider hover:bg-[#cbf400] transition-all shadow-sm cursor-pointer"
            >
              ✓ Tôi đã hiểu & Đóng thông báo
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
