"use client";

import React, { useState, useEffect } from "react";
import { Calendar, Clock, User, ArrowRight, Sparkles, BookOpen } from "lucide-react";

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

  const getLevelBadge = (level: string) => {
    switch (level.toLowerCase()) {
      case "dễ":
        return {
          label: "Mức Căn Bản",
          style: "bg-emerald-50 text-emerald-800 border-emerald-300",
        };
      case "vừa":
        return {
          label: "Mức Luyện Đề",
          style: "bg-amber-50 text-amber-800 border-amber-300",
        };
      case "khó":
        return {
          label: "Mục Tiêu 9+",
          style: "bg-orange-50 text-orange-800 border-orange-300",
        };
      default:
        return {
          label: level,
          style: "bg-paper-cream text-ink border-ink/20",
        };
    }
  };

  return (
    <section id="classes" className="py-16 sm:py-24 border-t border-ink/15 bg-paper">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        {/* Header section */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-pill bg-paper-white border border-ink/20 text-xs font-mono font-bold text-accent-orange mb-3 shadow-sm">
              <BookOpen className="w-3.5 h-3.5" />
              <span>CHƯƠNG TRÌNH ĐÀO TẠO</span>
            </div>
            <h2 className="font-display font-black text-3xl sm:text-5xl text-ink tracking-tight">
              Danh sách lớp học
            </h2>
            <p className="font-sans text-sm sm:text-base text-ink-secondary mt-3 leading-relaxed">
              Chọn khối và trình độ phù hợp. Mỗi lớp duy trì khoảng 50 học sinh để đảm bảo chất lượng theo sát từng em.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="ui-chip px-3.5 py-1.5 rounded-pill bg-paper-white border border-ink text-xs font-mono font-bold text-ink shadow-sm">
              Tổng số {classes.length} lớp đang mở
            </span>
          </div>
        </div>

        {/* Filter Toolbar (Segmented Controls) */}
        <div className="doppel-shell p-2 mb-10">
          <div className="doppel-core bg-paper-white p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Bộ lọc Khối */}
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="font-mono text-xs font-bold text-ink-muted shrink-0 uppercase tracking-wider">
                Khối:
              </span>
              <div className="inline-flex p-1 rounded-pill bg-paper-cream border border-ink/15 gap-1">
                {[
                  { label: "Tất cả", value: "all" },
                  { label: "Khối 10", value: 10 },
                  { label: "Khối 11", value: 11 },
                  { label: "Khối 12", value: 12 },
                ].map((item) => {
                  const isActive = selectedGrade === item.value;
                  return (
                    <button
                      key={item.label}
                      onClick={() => setSelectedGrade(item.value as any)}
                      className={`px-3.5 py-1 rounded-pill text-xs font-mono font-bold transition-all whitespace-nowrap ${
                        isActive
                          ? "bg-accent-orange text-paper-white shadow-sm"
                          : "text-ink hover:text-accent-orange"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bộ lọc Trình độ */}
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="font-mono text-xs font-bold text-ink-muted shrink-0 uppercase tracking-wider">
                Trình độ:
              </span>
              <div className="inline-flex p-1 rounded-pill bg-paper-cream border border-ink/15 gap-1">
                {[
                  { label: "Tất cả mức", value: "all" },
                  { label: "Dễ (Cơ bản)", value: "dễ" },
                  { label: "Vừa (Luyện đề)", value: "vừa" },
                  { label: "Khó (9+)", value: "khó" },
                ].map((item) => {
                  const isActive = selectedLevel === item.value;
                  return (
                    <button
                      key={item.label}
                      onClick={() => setSelectedLevel(item.value)}
                      className={`px-3.5 py-1 rounded-pill text-xs font-mono font-bold transition-all whitespace-nowrap ${
                        isActive
                          ? "bg-ink text-paper-white shadow-sm"
                          : "text-ink hover:text-accent-orange"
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

        {/* Content Area */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="doppel-shell min-h-[300px] animate-pulse p-6 bg-paper-white/50"
              >
                <div className="space-y-4">
                  <div className="h-5 w-24 bg-ink/10 rounded-pill"></div>
                  <div className="h-7 w-48 bg-ink/10 rounded"></div>
                  <div className="h-20 w-full bg-ink/10 rounded-card-sm"></div>
                  <div className="h-4 w-full bg-ink/10 rounded-pill"></div>
                </div>
              </div>
            ))}
          </div>
        ) : classes.length === 0 ? (
          <div className="doppel-shell">
            <div className="doppel-core bg-paper-cream p-12 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-accent-orange/20 border-2 border-accent-orange flex items-center justify-center mx-auto text-accent-orange font-black text-2xl">
                ∑
              </div>
              <h3 className="font-display font-black text-2xl text-ink">
                Đang chuẩn bị lịch mở lớp mới
              </h3>
              <p className="font-sans text-sm text-ink-secondary max-w-md mx-auto leading-relaxed">
                Các lớp hiện tại đã bắt đầu học. Quý phụ huynh và học sinh vui lòng đăng ký thông tin bên dưới để xếp lớp sớm nhất.
              </p>
              <div className="pt-2">
                <a
                  href="#contact"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-pill bg-accent-orange text-paper-white font-mono text-xs font-bold hover:bg-[#e05600] transition-colors shadow-sm"
                >
                  <span>Đăng ký nhận lịch mở lớp</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        ) : filteredClasses.length === 0 ? (
          <div className="doppel-shell">
            <div className="doppel-core bg-paper-cream p-10 text-center">
              <p className="font-display font-bold text-xl text-ink">
                Không tìm thấy lớp học phù hợp với bộ lọc
              </p>
              <p className="font-sans text-sm text-ink-muted mt-1.5">
                Vui lòng thử chọn khối hoặc trình độ khác để xem thêm danh sách.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredClasses.map((cls) => {
              const capacity = 50;
              const seatsLeft = Math.max(0, capacity - cls.enrollment_count);
              const isFull = seatsLeft <= 0;
              const fillPercentage = Math.min(
                100,
                Math.round((cls.enrollment_count / capacity) * 100)
              );
              const levelBadge = getLevelBadge(cls.level);

              return (
                <div
                  key={cls.id}
                  className="doppel-shell flex flex-col justify-between group hover:-translate-y-1 transition-all duration-300"
                >
                  <div className="doppel-core bg-paper-white p-6 sm:p-7 flex flex-col justify-between h-full">
                    <div>
                      {/* Top Chips */}
                      <div className="flex items-center justify-between gap-2 mb-4">
                        <span className="font-mono text-xs font-bold text-ink uppercase tracking-wider">
                          Khối {cls.grade}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-pill text-[10px] font-mono font-bold border ${levelBadge.style}`}
                          >
                            {levelBadge.label}
                          </span>
                          {isFull ? (
                            <span className="px-2.5 py-0.5 rounded-pill bg-accent-orange text-paper-white text-[10px] font-mono font-bold">
                              Đã đủ
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-pill bg-accent-lime text-ink text-[10px] font-mono font-bold border border-ink/20">
                              Còn ~{seatsLeft}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Class Title */}
                      <h3 className="font-display font-black text-2xl text-ink tracking-tight mb-4 group-hover:text-accent-orange transition-colors">
                        Lớp {cls.name}
                      </h3>

                      {/* Schedule and Info Box */}
                      <div className="space-y-2 p-3.5 rounded-card-sm border border-border-subtle bg-paper-cream mb-5 text-xs font-mono text-ink">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-accent-orange shrink-0" />
                          <span className="font-semibold truncate">
                            {cls.schedule_day || "Đang xếp lịch học"}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-accent-orange shrink-0" />
                          <span className="truncate">
                            {cls.schedule_time || "19:00 - 21:00"}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 pt-1 border-t border-border-subtle/80">
                          <User className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="text-ink-secondary truncate">
                            Trợ giảng:{" "}
                            <strong className="text-ink">
                              {cls.ta_name || "Lê Kim Hoa"}
                            </strong>
                          </span>
                        </div>
                      </div>

                      {/* Capacity Progress Bar */}
                      <div className="space-y-1.5 mb-5">
                        <div className="flex justify-between text-[11px] font-mono">
                          <span className="text-ink-muted">
                            Sĩ số: {cls.enrollment_count} / {capacity} em
                          </span>
                          <span className="font-bold text-ink">{fillPercentage}%</span>
                        </div>
                        <div className="w-full bg-paper-cream border border-ink/20 rounded-full h-2.5 p-[1px] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              isFull ? "bg-accent-orange" : "bg-striped-lime"
                            }`}
                            style={{ width: `${fillPercentage}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Card Footer Action */}
                    <div className="pt-4 border-t border-border-subtle flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-ink-muted">
                        Online · Offline
                      </span>
                      <a
                        href="#contact"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-pill bg-paper-cream hover:bg-accent-orange hover:text-paper-white text-ink font-mono text-xs font-bold border border-ink/20 transition-all duration-150 group/btn"
                      >
                        <span>Đăng ký lớp</span>
                        <ArrowRight className="w-3 h-3 group-hover/btn:translate-x-0.5 transition-transform" />
                      </a>
                    </div>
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
