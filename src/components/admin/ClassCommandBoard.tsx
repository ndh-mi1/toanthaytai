"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Check,
  ClipboardCheck,
  Clock,
  Download,
  Edit3,
  Loader2,
  MapPin,
  Plus,
  Radio,
  Search,
  UploadCloud,
  UserMinus,
  UserPlus,
  X,
} from "lucide-react";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { StatusPill } from "@/components/ui/StatusPill";
import RosterImportModal from "@/components/admin/RosterImportModal";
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
  active_session: {
    id: string;
    expires_at: string;
    present_student_ids?: string[];
  } | null;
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

type StudentSnapshot = {
  recent_attendance: {
    session_id: string;
    class_name: string;
    status: string;
    distance_m: number | null;
    checked_at: string;
  }[];
  homework_summary: {
    pending_count: number;
    overdue_count: number;
    late_submitted_count: number;
    pending: {
      id: string;
      title: string;
      class_name: string;
      deadline: string;
    }[];
    overdue: {
      id: string;
      title: string;
      class_name: string;
      deadline: string;
    }[];
  };
};

interface ClassCommandBoardProps {
  onNavigateOps: (tab: "attendance" | "assignments" | "exams", classId: string) => void;
  onOpenLegacyEnroll?: (classId: string) => void;
  onEditClass?: (classId: string) => void;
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
  onEditClass,
  canManageClasses,
}: ClassCommandBoardProps) {
  const [columns, setColumns] = useState<BoardColumn[]>([]);
  const [availableStudents, setAvailableStudents] = useState<AvailableStudent[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [globalQ, setGlobalQ] = useState("");
  const [todayOnly, setTodayOnly] = useState(false);
  const [gradeFilter, setGradeFilter] = useState<number | null>(null);
  const [mobileClassId, setMobileClassId] = useState<string | null>(null);
  const [columnFilters, setColumnFilters] = useState<Record<string, string>>(
    {}
  );
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [snapshot, setSnapshot] = useState<StudentSnapshot | null>(null);
  const [snapshotLoading, setSnapshotLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [addClassId, setAddClassId] = useState("");
  const [enrollPickerClassId, setEnrollPickerClassId] = useState<string | null>(
    null
  );
  const [enrollPickerQ, setEnrollPickerQ] = useState("");
  const [showImport, setShowImport] = useState(false);

  useBodyScrollLock(!!drawer || !!enrollPickerClassId || showImport);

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
    if (gradeFilter !== null) {
      cols = cols.filter((c) => c.grade === gradeFilter);
    }
    if (todayOnly) {
      const today = cols.filter((c) => c.is_today);
      cols = today.length > 0 ? today : cols;
    }
    return cols;
  }, [columns, todayOnly, gradeFilter]);

  const boardAlerts = useMemo(() => {
    const alerts: string[] = [];
    const over = columns.filter((c) => c.over_capacity);
    if (over.length > 0) {
      alerts.push(
        `${over.length} ca vượt sĩ số ~50: ${over.map((c) => c.name).join(", ")}`
      );
    }
    const ending = columns.filter((c) => {
      if (!c.active_session) return false;
      return (
        new Date(c.active_session.expires_at).getTime() - Date.now() <
        10 * 60 * 1000
      );
    });
    if (ending.length > 0) {
      alerts.push(
        `Phiên điểm danh sắp hết hạn: ${ending.map((c) => c.name).join(", ")}`
      );
    }
    const openAtt = columns.filter((c) => c.active_session);
    if (openAtt.length > 0) {
      alerts.push(`${openAtt.length} ca đang mở điểm danh`);
    }
    return alerts;
  }, [columns]);

  const openDrawer = async (student: BoardStudent | AvailableStudent) => {
    const id = "student_id" in student ? student.student_id : student.id;
    setDrawer({
      student: asBoardStudent(student),
      classIds: studentClassMap.get(id) || [],
    });
    setAddClassId("");
    setSnapshot(null);
    setSnapshotLoading(true);
    try {
      const res = await fetch(`/api/admin/students/${id}/snapshot`);
      const data = await res.json();
      if (res.ok) {
        setSnapshot({
          recent_attendance: data.recent_attendance || [],
          homework_summary: data.homework_summary || {
            pending_count: 0,
            overdue_count: 0,
            late_submitted_count: 0,
            pending: [],
            overdue: [],
          },
        });
      }
    } catch {
      /* ignore */
    } finally {
      setSnapshotLoading(false);
    }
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

  const togglePresent = async (
    sessionId: string,
    studentId: string,
    currentlyPresent: boolean
  ) => {
    const key = `att-${sessionId}-${studentId}`;
    setBusyKey(key);
    try {
      const res = await fetch(
        `/api/attendance/sessions/${sessionId}/manual-checkin`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            student_id: studentId,
            action: currentlyPresent ? "remove" : "present",
            reason: currentlyPresent
              ? "Bỏ tick trên Bảng ca"
              : "Duyệt tay trên Bảng ca",
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Không cập nhật điểm danh");
      await loadBoard();
    } catch (err: any) {
      alert(err.message || "Lỗi điểm danh");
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
      <div className="p-12 text-center bg-paper-white rounded-card-lg border border-border space-y-4">
        <BookOpen className="w-10 h-10 text-ink-muted mx-auto mb-3" />
        <h3 className="font-display font-bold text-lg text-ink">Chưa có lớp</h3>
        <p className="font-sans text-xs text-ink-secondary mt-1 max-w-md mx-auto">
          Tạo lớp (Admin) rồi import Sheet roster, hoặc dùng nút{" "}
          <strong>Import Sheet</strong> trên header tab Lớp.
        </p>
        <button
          type="button"
          onClick={() => setShowImport(true)}
          className="inline-flex items-center gap-2 mx-auto px-4 py-2.5 rounded-pill bg-emerald-600 text-white font-mono text-xs font-bold border border-emerald-700"
        >
          <UploadCloud className="w-4 h-4" />
          Import Sheet
        </button>
        <RosterImportModal
          open={showImport}
          onClose={() => setShowImport(false)}
          onApplied={() => {
            void loadBoard();
          }}
        />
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
            <div className="text-right shrink-0 space-y-1">
              <div>
                <span className="font-mono text-xs font-bold text-ink block">
                  {col.enrollment_count}
                </span>
                <span className="font-mono text-[10px] text-ink-muted">sĩ số</span>
              </div>
              {canManageClasses && onEditClass && (
                <button
                  type="button"
                  title="Sửa lớp"
                  onClick={() => onEditClass(col.class_id)}
                  className="p-1.5 rounded-card-sm border border-border-subtle hover:border-indigo bg-veil text-ink"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              )}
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
              title={
                col.active_session
                  ? "Phiên đang mở — tick ✓ trên từng HS"
                  : "Mở phiên điểm danh rồi tick trên danh sách"
              }
              onClick={() => onNavigateOps("attendance", col.class_id)}
              className={`flex flex-col items-center gap-0.5 py-1.5 rounded-card-sm border transition-colors ${
                col.active_session
                  ? "border-emerald-600 bg-emerald-500 text-white"
                  : "border-border-subtle bg-veil hover:bg-indigo hover:text-paper-white text-ink"
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span className="font-mono text-[9px] font-bold">
                {col.active_session ? "Đang mở" : "Đ.danh"}
              </span>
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
              const presentIds =
                col.active_session?.present_student_ids || [];
              const isPresent = presentIds.includes(s.student_id);
              const attKey = col.active_session
                ? `att-${col.active_session.id}-${s.student_id}`
                : "";
              return (
                <div
                  key={s.student_id}
                  className={`w-full px-3 py-2.5 hover:bg-veil/80 transition-colors flex items-center gap-2 ${
                    hit ? "bg-halo/15 ring-1 ring-inset ring-halo/50" : ""
                  } ${isPresent ? "bg-emerald-50/80" : ""}`}
                >
                  {col.active_session && (
                    <button
                      type="button"
                      title={isPresent ? "Bỏ có mặt" : "Đánh có mặt"}
                      disabled={busyKey === attKey}
                      onClick={() =>
                        togglePresent(
                          col.active_session!.id,
                          s.student_id,
                          isPresent
                        )
                      }
                      className={`w-7 h-7 rounded-card-sm border flex items-center justify-center shrink-0 ${
                        isPresent
                          ? "bg-emerald-500 border-emerald-600 text-white"
                          : "bg-paper-white border-border text-ink-muted hover:border-emerald-500"
                      }`}
                    >
                      {busyKey === attKey ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openDrawer(s)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="font-mono text-[10px] font-bold text-indigo block truncate">
                      {s.student_code || "—"}
                    </span>
                    <span className="font-sans text-xs font-semibold text-ink truncate block">
                      {s.full_name}
                    </span>
                  </button>
                  <button
                    type="button"
                    title="Gỡ khỏi ca"
                    disabled={busyKey === `rm-${col.class_id}-${s.student_id}`}
                    onClick={() => removeFromClass(col.class_id, s.student_id)}
                    className="p-1.5 rounded-card-sm border border-border-subtle text-red-600 hover:bg-red-50 shrink-0"
                  >
                    <UserMinus className="w-3.5 h-3.5" />
                  </button>
                </div>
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
      <div className="flex flex-col gap-3 p-4 rounded-card-lg bg-paper-white border border-border">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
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
            onClick={() => setShowImport(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-pill border border-border bg-indigo text-paper-white font-mono text-[10px] font-bold hover:bg-royal shrink-0"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            Import danh sách HS
          </button>
          <button
            type="button"
            onClick={loadBoard}
            className="px-3 py-2 rounded-pill border border-border bg-veil font-mono text-[10px] font-bold hover:border-indigo shrink-0"
          >
            Làm mới
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-border-subtle">
          <span className="font-mono text-[10px] text-ink-muted font-bold uppercase">
            Khối
          </span>
          {[
            { label: "Tất cả", value: null as number | null },
            { label: "10", value: 10 },
            { label: "11", value: 11 },
            { label: "12", value: 12 },
          ].map((item) => (
            <button
              key={String(item.value)}
              type="button"
              onClick={() => setGradeFilter(item.value)}
              className={`px-2.5 py-1 rounded-pill font-mono text-[10px] font-bold border transition-colors ${
                gradeFilter === item.value
                  ? "bg-ink text-paper-white border-border"
                  : "bg-veil text-ink border-border-subtle hover:border-indigo"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {boardAlerts.length > 0 && (
        <div className="p-3 rounded-card-sm border border-amber-300 bg-amber-50 space-y-1">
          {boardAlerts.map((text, i) => (
            <p
              key={i}
              className="font-mono text-[11px] text-amber-900 flex items-start gap-1.5"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{text}</span>
            </p>
          ))}
        </div>
      )}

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

              <div>
                <h4 className="font-mono text-[10px] font-bold uppercase text-ink-muted mb-2">
                  Điểm danh gần đây
                </h4>
                {snapshotLoading ? (
                  <p className="font-mono text-[11px] text-ink-muted">Đang tải…</p>
                ) : !snapshot?.recent_attendance?.length ? (
                  <p className="font-sans text-xs text-ink-muted">
                    Chưa có bản ghi điểm danh.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {snapshot.recent_attendance.map((r) => (
                      <li
                        key={`${r.session_id}-${r.checked_at}`}
                        className="flex items-center justify-between gap-2 text-[11px] font-mono px-2 py-1.5 rounded-card-sm bg-veil border border-border-subtle"
                      >
                        <span className="truncate text-ink">
                          {r.class_name} ·{" "}
                          {r.status === "present"
                            ? "Có mặt"
                            : r.status === "out_of_range"
                              ? "Ngoài vùng"
                              : "Hết hạn"}
                        </span>
                        <span className="text-ink-muted shrink-0">
                          {new Date(r.checked_at).toLocaleDateString("vi-VN")}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h4 className="font-mono text-[10px] font-bold uppercase text-ink-muted mb-2 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  BTVN chưa nộp / trễ
                </h4>
                {snapshotLoading ? (
                  <p className="font-mono text-[11px] text-ink-muted">Đang tải…</p>
                ) : (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2">
                      <StatusPill variant="warning">
                        Chưa nộp {snapshot?.homework_summary.pending_count ?? 0}
                      </StatusPill>
                      <StatusPill variant="danger">
                        Quá hạn {snapshot?.homework_summary.overdue_count ?? 0}
                      </StatusPill>
                      <StatusPill variant="neutral">
                        Nộp muộn {snapshot?.homework_summary.late_submitted_count ?? 0}
                      </StatusPill>
                    </div>
                    {(snapshot?.homework_summary.overdue?.length || 0) > 0 ? (
                      <ul className="space-y-1.5">
                        {snapshot!.homework_summary.overdue.map((h) => (
                          <li
                            key={h.id}
                            className="text-[11px] font-sans px-2 py-1.5 rounded-card-sm bg-red-50 border border-red-200 text-red-800"
                          >
                            <strong>{h.title}</strong>
                            <span className="font-mono text-[10px] block text-red-700/80">
                              {h.class_name} · hạn{" "}
                              {new Date(h.deadline).toLocaleString("vi-VN")}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (snapshot?.homework_summary.pending?.length || 0) > 0 ? (
                      <ul className="space-y-1.5">
                        {snapshot!.homework_summary.pending.map((h) => (
                          <li
                            key={h.id}
                            className="text-[11px] font-sans px-2 py-1.5 rounded-card-sm bg-veil border border-border-subtle text-ink"
                          >
                            <strong>{h.title}</strong>
                            <span className="font-mono text-[10px] block text-ink-muted">
                              {h.class_name} · hạn{" "}
                              {new Date(h.deadline).toLocaleString("vi-VN")}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="font-sans text-xs text-ink-muted">
                        Không còn BTVN đang treo.
                      </p>
                    )}
                  </div>
                )}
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

      <RosterImportModal
        open={showImport}
        onClose={() => setShowImport(false)}
        onApplied={() => {
          void loadBoard();
        }}
      />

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
