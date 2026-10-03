"use client";

import React, { useState, useEffect } from "react";
import { Calendar, Clock, User } from "lucide-react";

interface ClassItem {
  id: string;
  name: string;
  grade: number;
  level: string;
  schedule_day: string | null;
  schedule_time: string | null;
  ta_id: string | null;
  ta_name: string | null;
  ta_phone: string | null;
  enrollment_count: number;
  created_at?: string;
}

export const ClassList: React.FC = () => {
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedGrade, setSelectedGrade] = useState<number | "all">("all");
  const [selectedLevel, setSelectedLevel] = useState<string | "all">("all");

  useEffect(() => {
    let isMounted = true;
    async function loadClasses() {
      try {
        const res = await fetch("/api/classes");
        if (res.ok) {
          const data = await res.json();
          if (isMounted) {
            setClasses(data.classes || []);
          }
        }
      } catch (err) {
        console.error("Lỗi khi tải danh sách lớp học:", err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }
    loadClasses();
    return () => {
      isMounted = false;
    };
  }, []);

  const filteredClasses = classes.filter((cls) => {
    const matchGrade = selectedGrade === "all" || cls.grade === selectedGrade;
    const matchLevel = selectedLevel === "all" || cls.level === selectedLevel;
    return matchGrade && matchLevel;
  });

  return (
    <section id="classes" className="py-14 sm:py-20 border-t border-ink bg-paper">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="mb-8 max-w-xl">
          <h2 className="font-display font-extrabold text-3xl sm:text-5xl text-ink tracking-tight">
            Danh sách lớp
          </h2>
          <p className="font-sans text-sm text-ink-secondary mt-3 leading-relaxed">
            Chọn khối và mức. Mỗi lớp khoảng 50 học sinh.
          </p>
        </div>

        <div className="bg-paper-cream border border-ink rounded-card-md p-4 mb-8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-ink-muted shrink-0 whitespace-nowrap">
                Khối:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: "Tất cả", value: "all" },
                  { label: "10", value: 10 },
                  { label: "11", value: 11 },
                  { label: "12", value: 12 },
                ].map((item) => {
                  const isActive = selectedGrade === item.value;
                  return (
                    <button
                      key={item.label}
                      onClick={() => setSelectedGrade(item.value as any)}
                      className={`px-3 py-1 rounded-pill text-xs font-mono font-bold border transition-all whitespace-nowrap ${
                        isActive
                          ? "bg-accent-orange text-paper-white border-ink shadow-sm"
                          : "bg-paper-white text-ink border-ink hover:bg-paper-muted"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-ink-muted shrink-0 whitespace-nowrap">
                Mức:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: "Tất cả", value: "all" },
                  { label: "Dễ", value: "dễ" },
                  { label: "Vừa", value: "vừa" },
                  { label: "Khó", value: "khó" },
                ].map((item) => {
                  const isActive = selectedLevel === item.value;
                  return (
                    <button
                      key={item.label}
                      onClick={() => setSelectedLevel(item.value)}
                      className={`px-3 py-1 rounded-pill text-xs font-mono font-bold border transition-all whitespace-nowrap ${
                        isActive
                          ? "bg-accent-orange text-paper-white border-ink shadow-sm"
                          : "bg-paper-white text-ink border-ink hover:bg-paper-muted"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center border border-dashed border-ink rounded-card-lg bg-paper-cream">
            <div className="w-8 h-8 border-2 border-accent-orange border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="font-mono text-xs text-ink-muted">Đang tải...</p>
          </div>
        ) : classes.length === 0 ? (
          <div className="p-12 text-center border-2 border-dashed border-ink rounded-card-lg bg-paper-cream space-y-3">
            <div className="w-12 h-12 rounded-full bg-accent-orange/20 border border-ink flex items-center justify-center mx-auto text-accent-orange font-bold text-xl">
              ∑
            </div>
            <h3 className="font-display font-extrabold text-2xl text-ink">
              Chưa mở lớp mới
            </h3>
            <p className="font-sans text-sm text-ink-secondary max-w-md mx-auto leading-relaxed">
              Để lại thông tin bên dưới để nhận lịch sớm.
            </p>
            <div className="pt-2">
              <a
                href="#contact"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-pill bg-accent-orange text-paper-white font-mono text-xs font-bold border border-ink hover:opacity-90 transition-colors shadow-retro whitespace-nowrap"
              >
                Đăng ký tư vấn
              </a>
            </div>
          </div>
        ) : filteredClasses.length === 0 ? (
          <div className="p-12 text-center border border-dashed border-ink rounded-card-lg bg-paper-cream">
            <p className="font-display font-bold text-xl text-ink">Không có lớp khớp lọc</p>
            <p className="font-sans text-sm text-ink-muted mt-1">Thử chọn khối hoặc mức khác.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[14px]">
            {filteredClasses.map((cls) => {
              const capacity = 50;
              const seatsLeft = Math.max(0, capacity - cls.enrollment_count);
              const isFull = seatsLeft <= 0;
              const fillPercentage = Math.min(
                100,
                Math.round((cls.enrollment_count / capacity) * 100)
              );

              return (
                <div
                  key={cls.id}
                  className="land-card bg-paper-white border border-ink rounded-card-lg p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <span className="font-mono text-[11px] text-ink-muted whitespace-nowrap">
                        Khối {cls.grade} · {cls.level}
                      </span>
                      {isFull ? (
                        <span className="ui-chip px-2.5 py-0.5 rounded-pill bg-accent-orange text-paper-white text-[10px] font-mono font-bold border border-ink">
                          Đủ sĩ số
                        </span>
                      ) : (
                        <span className="ui-chip px-2.5 py-0.5 rounded-pill bg-accent-lime text-ink text-[10px] font-mono font-bold border border-ink">
                          Còn ~{seatsLeft}
                        </span>
                      )}
                    </div>

                    <h3 className="font-display font-extrabold text-xl text-ink tracking-tight mb-3 leading-snug">
                      {cls.name}
                    </h3>

                    <div className="space-y-2 p-3.5 rounded-card-sm border border-border-subtle bg-paper-cream mb-4 text-xs font-mono text-ink">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-accent-orange shrink-0" />
                        <span className="truncate">{cls.schedule_day || "Đang cập nhật"}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-accent-orange shrink-0" />
                        <span className="truncate">{cls.schedule_time || "Cập nhật sau"}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <User className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                        <span className="text-ink-secondary truncate">
                          TG: {cls.ta_name || "Team Thầy Tài"}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1 mb-4">
                      <div className="flex justify-between text-[11px] font-mono text-ink-muted">
                        <span className="whitespace-nowrap">
                          {cls.enrollment_count}/{capacity}
                        </span>
                        <span>{fillPercentage}%</span>
                      </div>
                      <div className="w-full bg-paper-cream border border-ink rounded-full h-2.5 p-[1px] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            isFull ? "bg-accent-orange" : "bg-striped-lime"
                          }`}
                          style={{ width: `${fillPercentage}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-border-subtle flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-ink-muted whitespace-nowrap">
                      Khối {cls.grade}
                    </span>
                    <a
                      href="#contact"
                      className="ui-chip inline-flex items-center gap-2 px-4 py-1.5 rounded-pill border border-ink text-xs font-mono font-bold bg-paper-cream hover:bg-accent-lime text-ink transition-colors"
                    >
                      Giữ chỗ
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
