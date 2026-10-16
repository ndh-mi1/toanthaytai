"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  ClipboardCheck,
  Download,
  Loader2,
  MapPin,
  Plus,
  Radio,
  Search,
  UserMinus,
  UserPlus,
  X,
} from "lucide-react";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { StatusPill } from "@/components/ui/StatusPill";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import {
  buildRosterCsv,
  downloadTextFile,
  isScheduleToday,
} from "@/lib/class-board-helpers";

export type BoardStudent = {
  student_id: string;
  enrollment_id: string;
  full_name: string;
  student_code: string | null;
  username: string;
  phone: string | null;
  enrolled_at: string;
};

export type BoardColumn = {
  class_id: string;
  name: string;
  grade: number;
  level: string;
  schedule_day: string | null;
  schedule_time: string | null;
  ta_name: string | null;
  enrollment_count: number;
  is_today: boolean;
  over_capacity: boolean;
  active_session: { id: string; expires_at: string } | null;
  students: BoardStudent[];
};

export type AvailableStudent = {
  id: string;
  full_name: string;
  phone: string | null;
  student_code: string | null;
  username: string;
};

type DrawerState = {
  student: BoardStudent | AvailableStudent;
  classIds: string[];
} | null;

interface ClassCommandBoardProps {
  onNavigateOps: (tab: "attendance" | "assignments" | "exams", classId: string) => void;
  onOpenLegacyEnroll?: (classId: string) => void;
  canManageClasses?: boolean;
}

function asBoardStudent(
  s: BoardStudent | AvailableStudent,
  enrollmentId = ""
): BoardStudent {
  if ("student_id" in s) return s;
  return {
    student_id: s.id,
    enrollment_id: enrollmentId,
    full_name: s.full_name,
    student_code: s.student_code,
    username: s.username,
    phone: s.phone,
    enrolled_at: "",
  };
}

export default function ClassCommandBoard({
  onNavigateOps,
  onOpenLegacyEnroll,
}: ClassCommandBoardProps) {
  const [columns, setColumns] = useState<BoardColumn[]>([]);
  const [availableStudents, setAvailableStudents] = useState<AvailableStudent[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [globalQ, setGlobalQ] = useState("");
  const [todayOnly, setTodayOnly] = useState(false);
  const [mobileClassId, setMobileClassId] = useState<string | null>(null);
  const [columnFilters, setColumnFilters] = useState<Record<string, string>>(
    {}
  );
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [addClassId, setAddClassId] = useState("");
  const [enrollPickerClassId, setEnrollPickerClassId] = useState<string | null>(
    null
  );
  const [enrollPickerQ, setEnrollPickerQ] = useState("");

  useBodyScrollLock(!!drawer || !!enrollPickerClassId);

  const loadBoard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/classes/roster-board");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Không tải được bảng ca");
      const cols: BoardColumn[] = (data.columns || []).map((c: BoardColumn) => ({
        ...c,
        is_today: c.is_today || isScheduleToday(c.schedule_day),
      }));
      setColumns(cols);
      setAvailableStudents(data.available_students || []);
      if (!mobileClassId && cols.length > 0) {
        const todayCol = cols.find((c) => c.is_today);
        setMobileClassId(todayCol?.class_id || cols[0].class_id);
      }
    } catch (err: any) {
      setError(err.message || "Lỗi tải bảng ca");
    } finally {
      setLoading(false);
    }
  }, [mobileClassId]);

  useEffect(() => {
    loadBoard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const qNorm = globalQ.trim().toLowerCase();

  const studentClassMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const col of columns) {
      for (const s of col.students) {
        const prev = map.get(s.student_id) || [];
        prev.push(col.class_id);
        map.set(s.student_id, prev);
      }
    }
    return map;
  }, [columns]);

  const matchesQuery = (s: {
    full_name: string;
    student_code?: string | null;
    username?: string;
    phone?: string | null;
  }) => {
    if (!qNorm) return true;
    return (
      s.full_name.toLowerCase().includes(qNorm) ||
      (s.student_code || "").toLowerCase().includes(qNorm) ||
      (s.username || "").toLowerCase().includes(qNorm) ||
      (s.phone || "").includes(qNorm)
    );
  };

  const visibleColumns = useMemo(() => {
    let cols = columns;
    if (todayOnly) {
      const today = cols.filter((c) => c.is_today);
      cols = today.length > 0 ? today : cols;
    }
    return cols;
  }, [columns, todayOnly]);

  const openDrawer = (student: BoardStudent | AvailableStudent) => {
    const id = "student_id" in student ? student.student_id : student.id;
    setDrawer({
      student: asBoardStudent(student),
      classIds: studentClassMap.get(id) || [],
    });
    setAddClassId("");
  };

  const removeFromClass = async (classId: string, studentId: string) => {
    const key = `rm-${classId}-${studentId}`;
    if (!confirm("Gỡ học sinh khỏi ca này?")) return;
    setBusyKey(key);
    try {
      const res = await fetch(
        `/api/classes/${classId}/enrollments/${studentId}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Không gỡ được");
      await loadBoard();
      if (drawer) {
        const id =
          "student_id" in drawer.student
            ? drawer.student.student_id
            : drawer.student.id;
        if (id === studentId) {
          setDrawer({
            ...drawer,
            classIds: drawer.classIds.filter((c) => c !== classId),
          });
        }
      }
    } catch (err: any) {
      alert(err.message || "Lỗi gỡ học sinh");
    } finally {
      setBusyKey(null);
    }
  };

  const enrollToClass = async (classId: string, studentIds: string[]) => {
    if (studentIds.length === 0) return;
    const key = `en-${classId}`;
    setBusyKey(key);
    try {
      const res = await fetch(`/api/classes/${classId}/enrollments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ student_ids: studentIds }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Không xếp được");
      await loadBoard();
      setEnrollPickerClassId(null);
      setEnrollPickerQ("");
      if (drawer) {
        const id =
          "student_id" in drawer.student
            ? drawer.student.student_id
            : drawer.student.id;
        if (studentIds.includes(id) && !drawer.classIds.includes(classId)) {
          setDrawer({ ...drawer, classIds: [...drawer.classIds, classId] });
        }
      }
    } catch (err: any) {
      alert(err.message || "Lỗi xếp lớp");
    } finally {
      setBusyKey(null);
    }
  };

  const exportColumn = (col: BoardColumn) => {
    const csv = buildRosterCsv(col.name, col.students);
    const safe = col.name.replace(/[^\w\u00C0-\u024F]+/g, "_").slice(0, 40);
    downloadTextFile(`roster_${safe}.csv`, csv);
  };

  if (loading) {
    return (
      <div className="p-12 text-center bg-paper-white rounded-card-lg border border-border">
        <Loader2 className="w-8 h-8 animate-spin text-indigo mx-auto mb-2" />
        <p className="font-mono text-xs text-ink-muted uppercase">
          Đang tải bàn điều khiển ca…
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 bg-red-50 border border-red-300 rounded-card-lg text-red-800 font-sans text-sm">
        {error}
        <button
          type="button"
          onClick={loadBoard}
          className="ml-3 underline font-mono text-xs font-bold"
        >
          Thử lại
        </button>
      </div>
    );
  }

  if (columns.length === 0) {
    return (
      <div className="p-12 text-center bg-paper-white rounded-card-lg border border-border">
        <BookOpen className="w-10 h-10 text-ink-muted mx-auto mb-3" />
        <h3 className="font-display font-bold text-lg text-ink">Chưa có lớp</h3>
        <p className="font-sans text-xs text-ink-secondary mt-1">
          Tạo lớp (Admin) rồi quay lại Bảng ca để xếp học sinh theo từng ca.
        </p>
      </div>
    );
  }

  const renderColumn = (col: BoardColumn) => {
    const colQ = (columnFilters[col.class_id] || "").toLowerCase();
    const students = col.students.filter((s) => {
      const localOk =
        !colQ ||
        s.full_name.toLowerCase().includes(colQ) ||
        (s.student_code || "").toLowerCase().includes(colQ);
      return localOk && matchesQuery(s);
    });
    const sessionSoon =
      col.active_session &&
      new Date(col.active_session.expires_at).getTime() - Date.now() <
        10 * 60 * 1000;

    return (
      <div
        key={col.class_id}
        className={`flex flex-col min-w-[280px] w-[min(100%,320px)] sm:w-[300px] shrink-0 rounded-card-lg border bg-paper-white ${
          col.is_today ? "border-indigo shadow-editorial ring-1 ring-halo/40" : "border-border"
        }`}
      >
        <div className="p-4 border-b border-border-subtle space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <MicroLabel dotColor={col.is_today ? "orange" : "indigo"}>
                Khối {col.grade}
                {col.is_today ? " · Hôm nay" : ""}
              </MicroLabel>
              <h3 className="font-display font-extrabold text-lg text-ink leading-snug mt-1 truncate">
                {col.name}
              </h3>
              <p className="font-mono text-[11px] text-ink-muted mt-0.5">
                {[col.schedule_day, col.schedule_time].filter(Boolean).join(" · ") ||
                  "Chưa có lịch"}
              </p>
            </div>
            <div className="text-right shrink-0">
              <span className="font-mono text-xs font-bold text-ink block">
                {col.enrollment_count}
              </span>
              <span className="font-mono text-[10px] text-ink-muted">sĩ số</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {col.active_session && (
              <StatusPill variant="live">
                <span className="inline-flex items-center gap-1">
                  <Radio className="w-3 h-3" /> Điểm danh mở
                </span>
              </StatusPill>
            )}
            {col.over_capacity && (
              <StatusPill variant="warning">
                <span className="inline-flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> &gt;50
                </span>
              </StatusPill>
            )}
            {sessionSoon && (
              <StatusPill variant="warning">Sắp hết phiên</StatusPill>
            )}
          </div>

          {/* Ops strip */}
          <div className="grid grid-cols-4 gap-1 pt-1">
            <button
              type="button"
              title="Mở điểm danh"
              onClick={() => onNavigateOps("attendance", col.class_id)}
              className="flex flex-col items-center gap-0.5 py-1.5 rounded-card-sm border border-border-subtle bg-veil hover:bg-indigo hover:text-paper-white text-ink transition-colors"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span className="font-mono text-[9px] font-bold">Đ.danh</span>
            </button>
            <button
              type="button"
              title="Giao BTVN"
              onClick={() => onNavigateOps("assignments", col.class_id)}
              className="flex flex-col items-center gap-0.5 py-1.5 rounded-card-sm border border-border-subtle bg-veil hover:bg-indigo hover:text-paper-white text-ink transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="font-mono text-[9px] font-bold">BTVN</span>
            </button>
            <button
              type="button"
              title="Mở đề thi"
              onClick={() => onNavigateOps("exams", col.class_id)}
              className="flex flex-col items-center gap-0.5 py-1.5 rounded-card-sm border border-border-subtle bg-veil hover:bg-indigo hover:text-paper-white text-ink transition-colors"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span className="font-mono text-[9px] font-bold">Thi</span>
            </button>
            <button
              type="button"
              title="Xuất CSV"
              onClick={() => exportColumn(col)}
              className="flex flex-col items-center gap-0.5 py-1.5 rounded-card-sm border border-border-subtle bg-veil hover:bg-indigo hover:text-paper-white text-ink transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="font-mono text-[9px] font-bold">CSV</span>
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-muted" />
            <input
              value={columnFilters[col.class_id] || ""}
              onChange={(e) =>
                setColumnFilters((prev) => ({
                  ...prev,
                  [col.class_id]: e.target.value,
                }))
              }
              placeholder="Lọc trong ca…"
              className="w-full pl-8 pr-2 py-1.5 text-[11px] font-mono rounded-card-sm border border-border-subtle bg-veil focus:bg-paper-white focus:border-indigo focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto max-h-[420px] divide-y divide-border-subtle">
          {students.length === 0 ? (
            <p className="p-4 font-mono text-[11px] text-ink-muted text-center">
              Không có học sinh khớp bộ lọc
            </p>
          ) : (
            students.map((s) => {
              const hit = qNorm && matchesQuery(s);
              return (
                <button
                  key={s.student_id}
                  type="button"
                  onClick={() => openDrawer(s)}
                  className={`w-full text-left px-3 py-2.5 hover:bg-veil/80 transition-colors flex items-center gap-2 ${
                    hit ? "bg-halo/15 ring-1 ring-inset ring-halo/50" : ""
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <span className="font-mono text-[10px] font-bold text-indigo block truncate">
                      {s.student_code || "—"}
                    </span>
                    <span className="font-sans text-xs font-semibold text-ink truncate block">
                      {s.full_name}
                    </span>
                  </div>
                  <button
                    type="button"
                    title="Gỡ khỏi ca"
                    disabled={busyKey === `rm-${col.class_id}-${s.student_id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeFromClass(col.class_id, s.student_id);
                    }}
                    className="p-1.5 rounded-card-sm border border-border-subtle text-red-600 hover:bg-red-50 shrink-0"
                  >
                    <UserMinus className="w-3.5 h-3.5" />
                  </button>
                </button>
              );
            })
          )}
        </div>

        <div className="p-3 border-t border-border-subtle flex gap-2">
          <button
            type="button"
            onClick={() => {
              setEnrollPickerClassId(col.class_id);
              setEnrollPickerQ("");
            }}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-pill bg-indigo text-paper-white font-mono text-[10px] font-bold border border-border hover:bg-royal"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Xếp HS
          </button>
          {onOpenLegacyEnroll && (
            <button
              type="button"
              onClick={() => onOpenLegacyEnroll(col.class_id)}
              className="px-3 py-2 rounded-pill bg-veil border border-border font-mono text-[10px] font-bold text-ink hover:border-indigo"
              title="Modal xếp lớp đầy đủ"
            >
              Đầy đủ
            </button>
          )}
        </div>
      </div>
    );
  };

  const enrollCandidates = availableStudents.filter((s) => {
    if (!enrollPickerClassId) return false;
    const already = studentClassMap.get(s.id)?.includes(enrollPickerClassId);
    if (already) return false;
    const q = enrollPickerQ.trim().toLowerCase();
    if (!q) return true;
    return (
      s.full_name.toLowerCase().includes(q) ||
      (s.student_code || "").toLowerCase().includes(q) ||
      s.username.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center gap-3 p-4 rounded-card-lg bg-paper-white border border-border">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            value={globalQ}
            onChange={(e) => setGlobalQ(e.target.value)}
            placeholder="Tìm mã HS / tên xuyên mọi ca…"
            className="w-full pl-10 pr-3 py-2.5 text-xs font-mono rounded-card-sm border border-border-subtle bg-veil focus:bg-paper-white focus:border-indigo focus:outline-none"
          />
        </div>
        <label className="inline-flex items-center gap-2 font-mono text-xs font-bold text-ink cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={todayOnly}
            onChange={(e) => setTodayOnly(e.target.checked)}
            className="rounded border-border"
          />
          Chỉ ca hôm nay
        </label>
        <button
          type="button"
          onClick={loadBoard}
          className="px-3 py-2 rounded-pill border border-border bg-veil font-mono text-[10px] font-bold hover:border-indigo shrink-0"
        >
          Làm mới
        </button>
      </div>

      {/* Mobile: chọn 1 ca */}
      <div className="sm:hidden">
        <select
          value={mobileClassId || ""}
          onChange={(e) => setMobileClassId(e.target.value)}
          className="w-full px-3 py-2.5 rounded-card-sm border border-border bg-paper-white font-mono text-xs font-bold"
        >
          {visibleColumns.map((c) => (
            <option key={c.class_id} value={c.class_id}>
              {c.name}
              {c.is_today ? " · Hôm nay" : ""} ({c.enrollment_count})
            </option>
          ))}
        </select>
        <div className="mt-3 flex justify-center">
          {visibleColumns
            .filter((c) => c.class_id === mobileClassId)
            .map(renderColumn)}
        </div>
      </div>

      {/* Desktop: cột ngang */}
      <div className="hidden sm:flex gap-4 overflow-x-auto pb-2 snap-x">
        {visibleColumns.map((c) => (
          <div key={c.class_id} className="snap-start">
            {renderColumn(c)}
          </div>
        ))}
      </div>

      {/* Drawer hồ sơ nhanh */}
      {drawer && (
        <div
          className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-sm flex justify-end"
          onClick={() => setDrawer(null)}
        >
          <div
            className="w-full max-w-md h-full bg-paper-white border-l border-border shadow-editorial flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-border-subtle flex items-start justify-between gap-3">
              <div className="min-w-0">
                <MicroLabel dotColor="orange">Hồ sơ nhanh</MicroLabel>
                <h3 className="font-display font-extrabold text-xl text-ink mt-1 truncate">
                  {drawer.student.full_name}
                </h3>
                <p className="font-mono text-xs text-indigo font-bold mt-0.5">
                  {drawer.student.student_code || "Chưa có mã HS"}
                  {"student_id" in drawer.student &&
                  drawer.student.username
                    ? ` · @${drawer.student.username}`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawer(null)}
                className="w-9 h-9 rounded-full border border-border flex items-center justify-center hover:bg-royal hover:text-paper-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div className="space-y-1 font-sans text-sm text-ink-secondary">
                <p>
                  <span className="font-mono text-[10px] uppercase text-ink-muted">
                    SĐT
                  </span>
                  <br />
                  {drawer.student.phone || "—"}
                </p>
              </div>

              <div>
                <h4 className="font-mono text-[10px] font-bold uppercase text-ink-muted mb-2">
                  Các ca đang học
                </h4>
                {drawer.classIds.length === 0 ? (
                  <p className="font-sans text-xs text-ink-muted">
                    Chưa xếp ca nào.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {drawer.classIds.map((cid) => {
                      const col = columns.find((c) => c.class_id === cid);
                      if (!col) return null;
                      const sid =
                        "student_id" in drawer.student
                          ? drawer.student.student_id
                          : drawer.student.id;
                      return (
                        <li
                          key={cid}
                          className="flex items-center justify-between gap-2 p-3 rounded-card-sm border border-border bg-veil"
                        >
                          <div className="min-w-0">
                            <p className="font-display font-bold text-sm text-ink truncate">
                              {col.name}
                            </p>
                            <p className="font-mono text-[10px] text-ink-muted">
                              {col.schedule_day || "—"}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={busyKey === `rm-${cid}-${sid}`}
                            onClick={() => removeFromClass(cid, sid)}
                            className="text-[10px] font-mono font-bold text-red-600 underline shrink-0"
                          >
                            Gỡ
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div>
                <h4 className="font-mono text-[10px] font-bold uppercase text-ink-muted mb-2">
                  Xếp thêm ca
                </h4>
                <div className="flex gap-2">
                  <select
                    value={addClassId}
                    onChange={(e) => setAddClassId(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-card-sm border border-border bg-veil font-mono text-xs font-bold"
                  >
                    <option value="">Chọn ca…</option>
                    {columns
                      .filter((c) => !drawer.classIds.includes(c.class_id))
                      .map((c) => (
                        <option key={c.class_id} value={c.class_id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={!addClassId || busyKey?.startsWith("en-")}
                    onClick={() => {
                      const sid =
                        "student_id" in drawer.student
                          ? drawer.student.student_id
                          : drawer.student.id;
                      enrollToClass(addClassId, [sid]);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-pill bg-indigo text-paper-white font-mono text-[10px] font-bold disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Xếp
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2">
                {drawer.classIds[0] && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigateOps("attendance", drawer.classIds[0])
                      }
                      className="py-2 rounded-card-sm border border-border bg-veil font-mono text-[10px] font-bold"
                    >
                      Điểm danh
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigateOps("assignments", drawer.classIds[0])
                      }
                      className="py-2 rounded-card-sm border border-border bg-veil font-mono text-[10px] font-bold"
                    >
                      BTVN
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigateOps("exams", drawer.classIds[0])
                      }
                      className="py-2 rounded-card-sm border border-border bg-veil font-mono text-[10px] font-bold"
                    >
                      Thi
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Picker xếp HS vào 1 ca */}
      {enrollPickerClassId && (
        <div
          className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6"
          onClick={() => setEnrollPickerClassId(null)}
        >
          <div
            className="w-full max-w-lg max-h-[85vh] bg-paper-white sm:rounded-card-lg border border-border shadow-editorial flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-border-subtle flex items-center justify-between">
              <div>
                <MicroLabel dotColor="lime">Xếp học sinh</MicroLabel>
                <h3 className="font-display font-bold text-lg text-ink">
                  {columns.find((c) => c.class_id === enrollPickerClassId)?.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEnrollPickerClassId(null)}
                className="w-9 h-9 rounded-full border border-border flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 border-b border-border-subtle">
              <input
                value={enrollPickerQ}
                onChange={(e) => setEnrollPickerQ(e.target.value)}
                placeholder="Tìm mã HS / tên…"
                className="w-full px-3 py-2 text-xs font-mono rounded-card-sm border border-border bg-veil focus:outline-none focus:border-indigo"
              />
            </div>
            <div className="overflow-y-auto flex-1 divide-y divide-border-subtle">
              {enrollCandidates.length === 0 ? (
                <p className="p-6 text-center font-mono text-xs text-ink-muted">
                  Không còn học sinh khả dụng (hoặc đã hết khớp tìm kiếm).
                </p>
              ) : (
                enrollCandidates.slice(0, 80).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    disabled={busyKey === `en-${enrollPickerClassId}`}
                    onClick={() => enrollToClass(enrollPickerClassId, [s.id])}
                    className="w-full text-left px-4 py-3 hover:bg-veil flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-[10px] font-bold text-indigo">
                        {s.student_code || "—"}
                      </span>
                      <p className="font-sans text-sm font-semibold text-ink truncate">
                        {s.full_name}
                      </p>
                    </div>
                    <UserPlus className="w-4 h-4 text-indigo shrink-0" />
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
