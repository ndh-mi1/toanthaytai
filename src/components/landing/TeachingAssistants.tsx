"use client";

import React, { useState, useEffect } from "react";
import { MessageCircle, ShieldCheck, Sparkles, CheckCircle2 } from "lucide-react";
import { mockAssistants, AssistantInfo } from "@/data/mockData";

export const TeachingAssistants: React.FC = () => {
  const [assistants, setAssistants] = useState<AssistantInfo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    async function loadAssistants() {
      try {
        const res = await fetch("/api/assistants");
        if (res.ok) {
          const data = await res.json();
          if (isMounted && Array.isArray(data.assistants) && data.assistants.length > 0) {
            setAssistants(data.assistants);
          }
        }
      } catch (err) {
        console.error("Lỗi khi tải danh sách trợ giảng:", err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }
    loadAssistants();
    return () => {
      isMounted = false;
    };
  }, []);

  // Nếu có trợ giảng thật đã cấp tài khoản trong hệ thống thì hiển thị trợ giảng thật
  const isRealData = assistants.length > 0;
  const displayList = isRealData ? assistants : mockAssistants;

  const getInitial = (name: string, fallbackInitial?: string) => {
    if (fallbackInitial) return fallbackInitial;
    const clean = name.replace(/^Anh |^Chị /, "").trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    const lastPart = parts[parts.length - 1] || clean;
    return (lastPart[0] || "T").toUpperCase();
  };

  return (
    <section id="assistants" className="py-14 sm:py-16 border-t border-ink bg-paper-cream">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="mb-8 sm:mb-10 max-w-xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-pill bg-paper-white border border-ink text-xs font-mono font-bold text-accent-orange mb-3">
            <span>●</span>
            <span>ĐỘI NGŨ ĐỒNG HÀNH</span>
          </div>
          <h2 className="font-display font-extrabold text-3xl sm:text-5xl text-ink tracking-tight">
            Trợ giảng
          </h2>
          <p className="font-sans text-sm text-ink-secondary mt-3 leading-relaxed">
            Mỗi lớp đều có trợ giảng chuyên trách theo sát tiến độ, đôn đốc bài tập về nhà và giải đáp thắc mắc 24/7.
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-[14px]">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="rounded-card-lg border border-ink/20 bg-paper-white/50 p-6 min-h-[260px] animate-pulse flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <div className="h-4 w-16 bg-ink/10 rounded"></div>
                    <div className="h-5 w-24 bg-ink/10 rounded-pill"></div>
                  </div>
                  <div className="w-14 h-14 rounded-full bg-ink/10"></div>
                  <div className="h-6 w-32 bg-ink/10 rounded"></div>
                  <div className="h-3 w-20 bg-ink/10 rounded"></div>
                  <div className="h-10 w-full bg-ink/10 rounded"></div>
                </div>
                <div className="h-4 w-full bg-ink/10 rounded pt-4 border-t border-border-subtle"></div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[14px]">
            {displayList.map((ta, index) => (
              <div
                key={ta.id}
                className="land-card rounded-card-lg border border-ink bg-paper-white p-6 flex flex-col justify-between min-h-[260px] transition-all hover:-translate-y-0.5 hover:shadow-retro"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="font-mono text-[11px] text-ink-muted whitespace-nowrap">
                      TG · 0{index + 1}
                    </span>
                    <span className="ui-chip px-2.5 py-0.5 rounded-pill bg-paper-cream border border-ink text-[10px] font-mono font-bold text-ink">
                      {ta.assignedGrades}
                    </span>
                  </div>

                  <div className="w-14 h-14 rounded-full bg-accent-orange text-paper-white flex items-center justify-center font-display font-extrabold text-2xl border border-ink mb-4 shadow-sm">
                    {getInitial(ta.name, ta.initial)}
                  </div>

                  <h3 className="font-display font-extrabold text-xl text-ink tracking-tight flex items-center gap-2">
                    <span>{ta.name}</span>
                    {isRealData && (
                      <span title="Tài khoản trợ giảng đã kích hoạt">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 inline shrink-0" />
                      </span>
                    )}
                  </h3>
                  <p className="font-mono text-xs text-accent-orange font-semibold mt-1">
                    {ta.role}
                  </p>
                  <p className="font-sans text-sm text-ink-secondary mt-3 leading-relaxed">
                    {ta.specialty}
                  </p>

                  {ta.phone && (
                    <div className="mt-4 pt-3 border-t border-border-subtle flex items-center justify-between text-xs font-mono">
                      <span className="text-ink-muted">Hotline / Zalo TA:</span>
                      <a
                        href={`https://zalo.me/${ta.phone.replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold text-accent-orange hover:underline inline-flex items-center gap-1 group"
                        title="Chat Zalo với Trợ giảng"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-accent-orange" />
                        <span>{ta.phone}</span>
                        <span className="group-hover:translate-x-0.5 transition-transform text-[10px]">↗</span>
                      </a>
                    </div>
                  )}
                </div>

                <div className="font-mono text-[11px] text-ink-muted mt-6 pt-4 border-t border-border-subtle flex items-center justify-between whitespace-nowrap">
                  <span>Hỗ trợ học sinh trong lớp</span>
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-bold text-[10px]">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                    Đang phụ trách
                  </span>
                </div>
              </div>
            ))}

            {/* Nếu chỉ có 1 trợ giảng thật, hiển thị thêm 2 card thông tin tiêu chuẩn để Bento grid đầy đặn, đẹp mắt */}
            {isRealData && displayList.length === 1 && (
              <>
                <div className="land-card rounded-card-lg border border-dashed border-ink/40 bg-paper-white/80 p-6 flex flex-col justify-between min-h-[260px]">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <span className="font-mono text-[11px] text-accent-orange font-bold whitespace-nowrap">
                        TIÊU CHUẨN
                      </span>
                      <span className="ui-chip px-2.5 py-0.5 rounded-pill bg-paper-cream border border-ink text-[10px] font-mono font-bold text-ink">
                        Đội ngũ tuyển chọn
                      </span>
                    </div>

                    <div className="w-14 h-14 rounded-full bg-accent-lime/30 text-ink flex items-center justify-center font-display font-extrabold text-2xl border border-ink mb-4 shadow-sm">
                      <ShieldCheck className="w-7 h-7 text-ink" />
                    </div>

                    <h3 className="font-display font-extrabold text-xl text-ink tracking-tight">
                      Tiêu chuẩn Trợ giảng
                    </h3>
                    <p className="font-mono text-xs text-ink-muted font-semibold mt-1">
                      Chuyên môn & Tinh thần
                    </p>
                    <p className="font-sans text-sm text-ink-secondary mt-3 leading-relaxed">
                      100% Trợ giảng được tuyển chọn từ sinh viên Chuyên Toán, ĐH Sư Phạm top đầu, đạt điểm 9+ môn Toán kỳ thi TN THPT.
                    </p>
                  </div>

                  <div className="font-mono text-[11px] text-ink-muted mt-6 pt-4 border-t border-border-subtle flex items-center justify-between whitespace-nowrap">
                    <span>Đảm bảo chất lượng đồng hành</span>
                    <span className="text-ink font-bold text-[10px]">Chuẩn mực 100%</span>
                  </div>
                </div>

                <div className="land-card rounded-card-lg border border-dashed border-ink/40 bg-paper-white/80 p-6 flex flex-col justify-between min-h-[260px]">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <span className="font-mono text-[11px] text-accent-orange font-bold whitespace-nowrap">
                        HỖ TRỢ 1:1
                      </span>
                      <span className="ui-chip px-2.5 py-0.5 rounded-pill bg-paper-cream border border-ink text-[10px] font-mono font-bold text-ink">
                        Theo sát 24/7
                      </span>
                    </div>

                    <div className="w-14 h-14 rounded-full bg-accent-orange/20 text-accent-orange flex items-center justify-center font-display font-extrabold text-2xl border border-ink mb-4 shadow-sm">
                      <Sparkles className="w-7 h-7 text-accent-orange" />
                    </div>

                    <h3 className="font-display font-extrabold text-xl text-ink tracking-tight">
                      Đôn đốc & Giải đáp
                    </h3>
                    <p className="font-mono text-xs text-accent-orange font-semibold mt-1">
                      Theo sát từng buổi học
                    </p>
                    <p className="font-sans text-sm text-ink-secondary mt-3 leading-relaxed">
                      Chấm và chữa chi tiết từng bước làm, nhắc nhở nộp bài đúng hạn và giải đáp nhanh mọi khúc mắc qua Zalo nhóm lớp.
                    </p>
                  </div>

                  <div className="font-mono text-[11px] text-ink-muted mt-6 pt-4 border-t border-border-subtle flex items-center justify-between whitespace-nowrap">
                    <span>Không để học sinh bị hổng kiến thức</span>
                    <span className="text-accent-orange font-bold text-[10px]">Hỗ trợ 24/7</span>
                  </div>
                </div>
              </>
            )}

            {/* Nếu có đúng 2 trợ giảng thật, hiển thị thêm 1 card tiêu chuẩn */}
            {isRealData && displayList.length === 2 && (
              <div className="land-card rounded-card-lg border border-dashed border-ink/40 bg-paper-white/80 p-6 flex flex-col justify-between min-h-[260px]">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="font-mono text-[11px] text-accent-orange font-bold whitespace-nowrap">
                      TIÊU CHUẨN
                    </span>
                    <span className="ui-chip px-2.5 py-0.5 rounded-pill bg-paper-cream border border-ink text-[10px] font-mono font-bold text-ink">
                      Tuyển chọn
                    </span>
                  </div>

                  <div className="w-14 h-14 rounded-full bg-accent-lime/30 text-ink flex items-center justify-center font-display font-extrabold text-2xl border border-ink mb-4 shadow-sm">
                    <ShieldCheck className="w-7 h-7 text-ink" />
                  </div>

                  <h3 className="font-display font-extrabold text-xl text-ink tracking-tight">
                    Cam kết chất lượng
                  </h3>
                  <p className="font-mono text-xs text-ink-muted font-semibold mt-1">
                    Trợ giảng chuyên trách
                  </p>
                  <p className="font-sans text-sm text-ink-secondary mt-3 leading-relaxed">
                    Đồng hành cùng học sinh trong suốt khóa học: sửa bài chi tiết, báo cáo chuyên cần định kỳ cho phụ huynh và giải đáp 24/7.
                  </p>
                </div>

                <div className="font-mono text-[11px] text-ink-muted mt-6 pt-4 border-t border-border-subtle whitespace-nowrap">
                  <span>Mỗi lớp đều có trợ giảng kèm sát</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
