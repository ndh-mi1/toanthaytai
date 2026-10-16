"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle,
  ClipboardList,
  Clock,
  Eye,
  FileSpreadsheet,
  Plus,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { AdminSectionHeader } from "@/components/admin/AdminSectionHeader";
import { HomeworkQuestion } from "@/lib/assignment-helpers";
import QuestionStudio, { PdfPageShot } from "@/components/admin/QuestionStudio";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";

interface ClassOption {
  id: string;
  name: string;
  grade: number;
  level: string;
}

interface AssignmentOption {
  id: string;
  title: string;
  class_id: string;
  class_name: string;
  total_questions: number;
  answer_key?: HomeworkQuestion[];
}

interface ExamItem {
  id: string;
  class_id: string;
  class_name: string;
  grade: number;
  level: string;
  title: string;
  duration_minutes: number;
  opens_at: string;
  created_at: string;
  total_questions: number;
  attempt_count: number;
  submitted_count: number;
  total_students: number;
  is_open: boolean;
  answer_key?: HomeworkQuestion[];
}

interface AttemptRow {
  id: string;
  student_id: string;
  started_at: string;
  deadline_at: string;
  score: number | null;
  submitted_at: string | null;
  student?: { id: string; full_name: string; phone?: string } | null;
}

function formatDateTime(iso: string) {
  try {
    const d = new Date(iso);
    return `${d.getHours().toString().padStart(2, "0")}:${d
      .getMinutes()
      .toString()
      .padStart(2, "0")} ${d.getDate().toString().padStart(2, "0")}/${(
      d.getMonth() + 1
    )
      .toString()
      .padStart(2, "0")}/${d.getFullYear()}`;
  } catch {
    return iso;
  }
}

function toLocalInputValue(d: Date) {
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

interface ExamsTabProps {
  classesList: ClassOption[];
  assignmentsList: AssignmentOption[];
  onCountChange?: (count: number) => void;
  initialClassId?: string | null;
  autoOpenCreate?: boolean;
  onPrefillConsumed?: () => void;
}

export default function ExamsTab({
  classesList,
  assignmentsList,
  onCountChange,
  initialClassId,
  autoOpenCreate,
  onPrefillConsumed,
}: ExamsTabProps) {
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    class_id: "",
    title: "",
    duration_minutes: 45,
    opens_at: toLocalInputValue(new Date()),
    source_assignment_id: "",
  });
  const [questions, setQuestions] = useState<HomeworkQuestion[]>([]);
  const [pdfPages, setPdfPages] = useState<PdfPageShot[]>([]);
  const [importing, setImporting] = useState(false);
  const [importNote, setImportNote] = useState<string | null>(null);

  const [reportExam, setReportExam] = useState<ExamItem | null>(null);
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [reportLoading, setReportLoading] = useState(false);

  const loadExams = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/exams");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lỗi tải đề thi");
      const list = data.exams || [];
      setExams(list);
      onCountChange?.(list.length);
    } catch (err: any) {
      setMsg({ type: "error", text: err.message || "Không tải được đề thi." });
    } finally {
      setLoading(false);
    }
  }, [onCountChange]);

  useEffect(() => {
    loadExams();
  }, [loadExams]);

  useBodyScrollLock(showCreate || !!reportExam);

  const resetCreateForm = (classId?: string | null) => {
    setForm({
      class_id: classId || classesList[0]?.id || "",
      title: "",
      duration_minutes: 45,
      opens_at: toLocalInputValue(new Date()),
      source_assignment_id: "",
    });
    setQuestions([]);
    setPdfPages([]);
    setImportNote(null);
    setMsg(null);
  };

  const openCreate = () => {
    resetCreateForm();
    setShowCreate(true);
  };

  useEffect(() => {
    if (!autoOpenCreate || !initialClassId) return;
    resetCreateForm(initialClassId);
    setShowCreate(true);
    onPrefillConsumed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenCreate, initialClassId]);

  const cloneFromAssignment = async (assignmentId: string) => {
    setForm((f) => ({ ...f, source_assignment_id: assignmentId }));
    if (!assignmentId) {
      setQuestions([]);
      setImportNote(null);
      return;
    }
    const local = assignmentsList.find((a) => a.id === assignmentId);
    if (local?.answer_key?.length) {
      setQuestions(local.answer_key);
      setPdfPages([]);
      setForm((f) => ({
        ...f,
        class_id: local.class_id || f.class_id,
        title: f.title || `Kiểm tra: ${local.title}`,
      }));
      setImportNote(`Đã sao chép ${local.answer_key.length} câu từ BTVN «${local.title}». Hãy rà soát studio bên dưới.`);
      return;
    }
    try {
      setImporting(true);
      const res = await fetch(`/api/assignments/${assignmentId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const qs: HomeworkQuestion[] = data.assignment?.answer_key || data.assignment?.questions || [];
      setQuestions(qs);
      setPdfPages([]);
      setForm((f) => ({
        ...f,
        class_id: data.assignment?.class_id || f.class_id,
        title: f.title || `Kiểm tra: ${data.assignment?.title || ""}`,
      }));
      setImportNote(`Đã sao chép ${qs.length} câu từ BTVN. Hãy rà soát studio bên dưới.`);
    } catch (err: any) {
      setImportNote(err.message || "Không lấy được đề BTVN.");
    } finally {
      setImporting(false);
    }
  };

  const handleFileImport = async (file: File) => {
    setImporting(true);
    setImportNote(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const isExcel = /\.(xlsx|xls|csv)$/i.test(file.name);
      const res = await fetch(
        isExcel ? "/api/assignments/parse-excel" : "/api/assignments/parse-document",
        { method: "POST", body: fd }
      );
      const data = await res.json();
      if (!res.ok || (data.success === false && data.error)) {
        throw new Error(data.error || "Parse thất bại");
      }
      const qs: HomeworkQuestion[] = data.questions || data.answer_key || [];
      if (!qs.length) throw new Error("Không trích xuất được câu hỏi.");
      setQuestions(qs);
      if (Array.isArray(data.pdf_page_screenshots) && data.pdf_page_screenshots.length > 0) {
        setPdfPages(data.pdf_page_screenshots);
      } else {
        setPdfPages([]);
      }
      if (data.suggested_title && !form.title.trim()) {
        setForm((f) => ({ ...f, title: data.suggested_title }));
      }
      const typeInfo = data.detected_types
        ? ` (${data.detected_types.trac_nghiem} TN · ${data.detected_types.dung_sai} Đ/S · ${data.detected_types.tra_loi_ngan} ngắn)`
        : "";
      setImportNote(
        `Đã nạp ${qs.length} câu${typeInfo} từ «${file.name}». Rà soát & chỉnh trong studio bên dưới trước khi tạo đề.`
      );
    } catch (err: any) {
      setImportNote(err.message || "Lỗi import file.");
    } finally {
      setImporting(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.class_id || !form.title.trim() || questions.length === 0) {
      setMsg({ type: "error", text: "Thiếu lớp, tiêu đề hoặc câu hỏi." });
      return;
    }
    const missing = questions.filter(
      (q) =>
        (q.type === "tra_loi_ngan" && !q.correct_answer?.trim()) ||
        (q.type === "trac_nghiem" && q.needs_review) ||
        (q.type === "dung_sai" && q.needs_review)
    );
    if (missing.length > 0) {
      setMsg({
        type: "error",
        text: `Còn ${missing.length} câu thiếu đáp án/phương án — chỉnh trong studio rồi tạo lại.`,
      });
      return;
    }
    setSubmitting(true);
    setMsg(null);
    try {
      const res = await fetch("/api/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          class_id: form.class_id,
          title: form.title.trim(),
          duration_minutes: form.duration_minutes,
          opens_at: new Date(form.opens_at).toISOString(),
          questions,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Tạo đề thất bại");
      setMsg({ type: "success", text: data.message || "Đã tạo đề thi." });
      setShowCreate(false);
      await loadExams();
    } catch (err: any) {
      setMsg({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (exam: ExamItem) => {
    if (!confirm(`Xóa đề thi «${exam.title}»?`)) return;
    try {
      const res = await fetch(`/api/exams/${exam.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMsg({ type: "success", text: data.message || "Đã xóa." });
      await loadExams();
    } catch (err: any) {
      setMsg({ type: "error", text: err.message });
    }
  };

  const openReport = async (exam: ExamItem) => {
    setReportExam(exam);
    setReportLoading(true);
    setAttempts([]);
    try {
      const res = await fetch(`/api/exams/${exam.id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setAttempts(data.exam?.attempts || []);
    } catch (err: any) {
      setMsg({ type: "error", text: err.message });
    } finally {
      setReportLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        label="Kiểm tra trên lớp"
        title="Đề thi · giờ server"
        description="Tạo đề như giao BTVN: import → studio chỉnh đáp án / LaTeX / cắt hình → phát hành."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="group inline-flex items-center gap-3 bg-indigo hover:bg-royal text-paper-white border border-border font-sans font-semibold text-sm pl-5 pr-2 py-2.5 rounded-pill transition-all duration-150 shadow-editorial whitespace-nowrap"
          >
            <span>Tạo đề thi</span>
            <span className="w-8 h-8 rounded-full bg-paper-white text-indigo flex items-center justify-center transition-transform duration-150 group-hover:rotate-90">
              <Plus className="w-4 h-4 stroke-[3]" />
            </span>
          </button>
        }
      />

      {msg && !showCreate && (
        <div
          className={`flex items-start gap-2 p-3 rounded-card-sm border text-sm font-sans ${
            msg.type === "success"
              ? "bg-halo/20 border-border text-ink"
              : "bg-red-50 border-red-400 text-red-800"
          }`}
        >
          {msg.type === "success" ? (
            <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span className="flex-1">{msg.text}</span>
          <button
            type="button"
            className="text-ink-muted shrink-0"
            onClick={() => setMsg(null)}
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center bg-paper-white rounded-card-lg border border-border">
          <div className="w-8 h-8 border-2 border-indigo border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <p className="font-mono text-xs text-ink-muted uppercase">Đang tải đề thi...</p>
        </div>
      ) : exams.length === 0 ? (
        <div className="p-12 text-center border border-border rounded-card-lg bg-paper-white">
          <ClipboardList className="w-10 h-10 mx-auto text-ink-muted mb-3" />
          <h3 className="font-display font-bold text-lg text-ink">Chưa có đề thi</h3>
          <p className="font-sans text-xs text-ink-secondary mt-1 max-w-sm mx-auto">
            Tạo đề mới với studio chỉnh sửa đầy đủ (giống giao BTVN).
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-4 px-4 py-2 rounded-pill bg-indigo text-paper-white font-mono text-xs font-bold border border-border hover:bg-royal"
          >
            Tạo đề thi ngay
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {exams.map((exam) => (
            <div
              key={exam.id}
              className="p-5 rounded-card border border-border bg-paper-white flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <MicroLabel dotColor={exam.is_open ? "lime" : "orange"}>
                  {exam.is_open ? "Đã mở" : "Chờ mở"} · K{exam.grade}
                </MicroLabel>
                <span className="font-mono text-[10px] text-ink-muted flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {exam.duration_minutes} phút
                </span>
              </div>
              <h3 className="font-display font-bold text-lg text-ink leading-snug">{exam.title}</h3>
              <p className="font-sans text-xs text-ink-secondary">
                {exam.class_name} · {exam.total_questions} câu · Mở {formatDateTime(exam.opens_at)}
              </p>
              <p className="font-mono text-xs text-ink">
                Nộp {exam.submitted_count}/{exam.total_students} · Đã vào phòng {exam.attempt_count}
              </p>
              <div className="mt-auto flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => openReport(exam)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-card-sm border border-border bg-veil font-mono text-[11px] font-bold"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Kết quả
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(exam)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-card-sm border border-red-300 text-red-700 font-mono text-[11px] font-bold hover:bg-red-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Xóa
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal tạo đề — studio đầy đủ */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-ink/70 backdrop-blur-sm">
          <div className="w-full sm:max-w-4xl max-h-[96vh] overflow-y-auto bg-paper-white border border-border rounded-t-card-lg sm:rounded-card-lg shadow-editorial">
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 border-b border-border bg-veil">
              <div>
                <MicroLabel dotColor="orange">Tạo đề thi</MicroLabel>
                <h3 className="font-display font-bold text-xl text-ink">Studio phòng kiểm tra</h3>
                <p className="font-sans text-xs text-ink-secondary mt-0.5">
                  Import → hiệu chỉnh đáp án / LaTeX / hình như giao BTVN → phát hành
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-2 rounded-card-sm border border-border hover:bg-paper-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-5 space-y-4">
              {msg && (
                <div
                  className={`flex items-start gap-2 p-3 rounded-card-sm border text-sm ${
                    msg.type === "success"
                      ? "bg-halo/20 border-border text-ink"
                      : "bg-red-50 border-red-400 text-red-800"
                  }`}
                >
                  {msg.type === "success" ? (
                    <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  {msg.text}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-mono text-[11px] font-bold text-ink">Lớp</span>
                  <select
                    required
                    value={form.class_id}
                    onChange={(e) => setForm((f) => ({ ...f, class_id: e.target.value }))}
                    className="w-full px-3 py-2 rounded-card-sm border border-border bg-paper-white font-sans text-sm"
                  >
                    <option value="">— Chọn lớp —</option>
                    {classesList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (K{c.grade} · {c.level})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="font-mono text-[11px] font-bold text-ink">Thời gian (phút)</span>
                  <input
                    type="number"
                    min={1}
                    max={300}
                    required
                    value={form.duration_minutes}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, duration_minutes: Number(e.target.value) || 45 }))
                    }
                    className="w-full px-3 py-2 rounded-card-sm border border-border font-mono text-sm"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-mono text-[11px] font-bold text-ink">Tiêu đề</span>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="VD: Kiểm tra 45 phút — Đạo hàm"
                  className="w-full px-3 py-2 rounded-card-sm border border-border font-sans text-sm"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-mono text-[11px] font-bold text-ink">Mở đề lúc</span>
                <input
                  type="datetime-local"
                  required
                  value={form.opens_at}
                  onChange={(e) => setForm((f) => ({ ...f, opens_at: e.target.value }))}
                  className="w-full px-3 py-2 rounded-card-sm border border-border font-mono text-sm"
                />
              </label>

              <div className="space-y-2 p-4 rounded-card-sm border border-border bg-veil">
                <p className="font-mono text-[11px] font-bold text-ink flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Nguồn câu hỏi
                </p>
                <label className="block space-y-1">
                  <span className="font-sans text-xs text-ink-secondary">Sao chép từ BTVN</span>
                  <select
                    value={form.source_assignment_id}
                    onChange={(e) => cloneFromAssignment(e.target.value)}
                    className="w-full px-3 py-2 rounded-card-sm border border-border bg-paper-white font-sans text-sm"
                  >
                    <option value="">— Không chọn —</option>
                    {assignmentsList.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.class_name}: {a.title} ({a.total_questions} câu)
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2 px-3 py-2 rounded-card-sm border border-dashed border-border bg-paper-white cursor-pointer hover:bg-halo/15">
                  <UploadCloud className="w-4 h-4 shrink-0" />
                  <span className="font-sans text-xs">
                    {importing ? "Đang xử lý AI / Excel..." : "Tải PDF / Word / Excel (giống giao BTVN)"}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.docx,.doc,.xlsx,.xls"
                    className="hidden"
                    disabled={importing}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFileImport(f);
                      e.target.value = "";
                    }}
                  />
                </label>
                {importNote && (
                  <p className="font-sans text-xs text-ink flex items-start gap-1.5">
                    <FileSpreadsheet className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                    {importNote}
                  </p>
                )}
              </div>

              <QuestionStudio
                questions={questions}
                onChange={setQuestions}
                pdfPageScreenshots={pdfPages}
                onPdfPagesChange={setPdfPages}
                listMaxHeightClass="max-h-[min(52vh,480px)]"
                emptyHint="Import PDF/Word/Excel hoặc sao chép BTVN — studio chỉnh sửa sẽ hiện tại đây."
              />

              <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-border-subtle sticky bottom-0 bg-paper-white py-3">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-card-sm border border-border font-mono text-xs font-bold"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting || questions.length === 0 || importing}
                  className="px-4 py-2 rounded-card-sm bg-indigo text-paper-white border border-border font-mono text-xs font-bold disabled:opacity-50"
                >
                  {submitting ? "Đang tạo..." : `Tạo đề (${questions.length} câu)`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {reportExam && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-ink/70 backdrop-blur-sm">
          <div className="w-full sm:max-w-3xl max-h-[92vh] overflow-y-auto bg-paper-white border border-border rounded-t-card sm:rounded-card">
            <div className="sticky top-0 flex items-center justify-between px-5 py-4 border-b border-border bg-veil">
              <div>
                <MicroLabel dotColor="lime">Kết quả</MicroLabel>
                <h3 className="font-display font-bold text-lg text-ink">{reportExam.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setReportExam(null)}
                className="p-2 rounded-card-sm border border-border"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5">
              {reportLoading ? (
                <p className="font-mono text-xs text-ink-muted">Đang tải...</p>
              ) : attempts.length === 0 ? (
                <p className="font-sans text-sm text-ink-secondary">Chưa có học sinh nào vào phòng thi.</p>
              ) : (
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="font-mono text-[11px] border-b border-border">
                      <th className="py-2 pr-2">Học sinh</th>
                      <th className="py-2 pr-2">Bắt đầu</th>
                      <th className="py-2 pr-2">Nộp</th>
                      <th className="py-2">Điểm</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attempts.map((a) => (
                      <tr key={a.id} className="border-b border-border-subtle font-sans text-xs">
                        <td className="py-2 pr-2 font-medium">{a.student?.full_name || a.student_id}</td>
                        <td className="py-2 pr-2 font-mono">{formatDateTime(a.started_at)}</td>
                        <td className="py-2 pr-2 font-mono">
                          {a.submitted_at ? formatDateTime(a.submitted_at) : "Đang làm"}
                        </td>
                        <td className="py-2 font-mono font-bold">
                          {a.score != null ? `${a.score}/10` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
