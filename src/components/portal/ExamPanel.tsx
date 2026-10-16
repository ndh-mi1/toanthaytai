"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ClipboardCheck,
  Send,
  Timer,
  X,
} from "lucide-react";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { MathText } from "@/components/ui/MathText";
import {
  HomeworkQuestion,
  StudentQuestionAnswer,
} from "@/lib/assignment-helpers";
import { getExamCountdown } from "@/lib/exam-helpers";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";

interface StudentExamItem {
  id: string;
  class_id: string;
  class_name: string;
  grade: number;
  title: string;
  duration_minutes: number;
  opens_at: string;
  total_questions: number;
  attempt: {
    id: string;
    score: number | null;
    submitted_at: string | null;
    started_at: string;
    deadline_at: string;
    is_submitted: boolean;
    in_progress: boolean;
  } | null;
}

interface ExamPanelProps {
  onExamsLoaded?: (exams: StudentExamItem[]) => void;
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
      .padStart(2, "0")}`;
  } catch {
    return iso;
  }
}

export default function ExamPanel({ onExamsLoaded }: ExamPanelProps) {
  const [exams, setExams] = useState<StudentExamItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Taking state
  const [activeExamId, setActiveExamId] = useState<string | null>(null);
  const [examTitle, setExamTitle] = useState("");
  const [questions, setQuestions] = useState<HomeworkQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, StudentQuestionAnswer>>({});
  const [deadlineAt, setDeadlineAt] = useState<string | null>(null);
  const [countdown, setCountdown] = useState("—");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ score: number; message: string } | null>(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);

  const answersRef = useRef(answers);
  const examIdRef = useRef(activeExamId);
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const submittedRef = useRef(false);
  const doSubmitRef = useRef<(auto?: boolean) => Promise<void>>(async () => {});
  const onExamsLoadedRef = useRef(onExamsLoaded);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);
  useEffect(() => {
    examIdRef.current = activeExamId;
  }, [activeExamId]);
  useEffect(() => {
    onExamsLoadedRef.current = onExamsLoaded;
  }, [onExamsLoaded]);

  const loadExams = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/exams");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Không tải được đề thi");
      const list = data.exams || [];
      setExams(list);
      onExamsLoadedRef.current?.(list);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExams();
  }, [loadExams]);

  const doSubmit = useCallback(
    async (auto = false) => {
      const id = examIdRef.current;
      if (!id || submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      setConfirmSubmit(false);
      try {
        if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
        const res = await fetch(`/api/exams/${id}/submit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answers: Object.values(answersRef.current) }),
        });
        const data = await res.json();
        if (!res.ok && !data.result) throw new Error(data.error || "Nộp thất bại");
        setResult({
          score: data.result?.score ?? 0,
          message: data.message || (auto ? "Hết giờ — đã thu bài." : "Đã nộp bài."),
        });
        setActiveExamId(null);
        setQuestions([]);
        setDeadlineAt(null);
        await loadExams();
      } catch (err: any) {
        submittedRef.current = false;
        setError(err.message);
      } finally {
        setSubmitting(false);
      }
    },
    [loadExams]
  );

  useEffect(() => {
    doSubmitRef.current = doSubmit;
  }, [doSubmit]);

  const flushAutosave = useCallback(async () => {
    const id = examIdRef.current;
    if (!id || submittedRef.current) return;
    const payload = Object.values(answersRef.current);
    setSaveStatus("saving");
    try {
      const res = await fetch(`/api/exams/${id}/autosave`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: payload }),
      });
      if (!res.ok) {
        if (res.status === 403 || res.status === 409) {
          await doSubmitRef.current(true);
          return;
        }
        throw new Error("Autosave lỗi");
      }
      setSaveStatus("saved");
    } catch {
      setSaveStatus("error");
    }
  }, []);

  const scheduleAutosave = useCallback(() => {
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => {
      flushAutosave();
    }, 1500);
  }, [flushAutosave]);

  // Countdown tick
  useEffect(() => {
    if (!deadlineAt || !activeExamId) return;
    const tick = () => {
      const c = getExamCountdown(deadlineAt);
      setCountdown(c.displayText);
      if (c.isExpired && !submittedRef.current) {
        doSubmit(true);
      }
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [deadlineAt, activeExamId, doSubmit]);

  useBodyScrollLock(!!activeExamId);

  const startExam = async (exam: StudentExamItem) => {
    if (exam.attempt?.is_submitted) return;
    setStarting(true);
    setError(null);
    setResult(null);
    submittedRef.current = false;
    try {
      const res = await fetch(`/api/exams/${exam.id}/start`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Không bắt đầu được");

      const qs: HomeworkQuestion[] = data.exam?.questions || [];
      setQuestions(qs);
      setExamTitle(data.exam?.title || exam.title);
      setActiveExamId(exam.id);
      setDeadlineAt(data.attempt.deadline_at);

      const map: Record<number, StudentQuestionAnswer> = {};
      for (const a of data.attempt.answers || []) {
        if (a?.question_id != null) map[a.question_id] = a;
      }
      setAnswers(map);
      setSaveStatus("idle");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setStarting(false);
    }
  };

  const setAnswer = (partial: StudentQuestionAnswer) => {
    setAnswers((prev) => {
      const next = {
        ...prev,
        [partial.question_id]: { ...prev[partial.question_id], ...partial },
      };
      return next;
    });
    scheduleAutosave();
  };

  const answeredCount = questions.filter((q) => {
    const a = answers[q.id];
    if (!a) return false;
    if (q.type === "dung_sai") {
      const s = a.sub_answers || {};
      return ["a", "b", "c", "d"].some((k) => (s as any)[k] !== undefined && (s as any)[k] !== null);
    }
    return !!(a.selected_answer && String(a.selected_answer).trim());
  }).length;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-lg sm:text-2xl font-bold text-ink flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 sm:w-6 sm:h-6 text-indigo shrink-0" />
            Kiểm tra trên lớp
          </h2>
          <p className="font-sans text-sm text-ink-secondary mt-0.5">
            Đồng hồ server · Tự lưu · Nộp một lần.
          </p>
        </div>
      </div>

      {error && (
        <div className="flex gap-2 p-3 rounded-card-sm border border-red-400 bg-red-50 text-red-800 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          {error}
        </div>
      )}

      {result && !activeExamId && (
        <div className="flex gap-2 p-4 rounded-card border border-border bg-halo/25 text-ink">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <div>
            <p className="font-display font-bold text-lg">{result.score}/10</p>
            <p className="font-sans text-sm">{result.message}</p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="p-6 text-center font-mono text-xs text-ink-muted border border-border rounded-card bg-paper-white">
          Đang tải đề thi...
        </div>
      ) : exams.length === 0 ? (
        <div className="p-8 text-center border border-border rounded-card bg-paper-white">
          <Timer className="w-9 h-9 mx-auto text-ink-muted mb-2" />
          <p className="font-display font-bold text-ink">Chưa có đề thi đang mở</p>
          <p className="font-sans text-xs text-ink-secondary mt-1">
            Khi Thầy mở kiểm tra, đề sẽ hiện tại đây.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {exams.map((exam) => {
            const done = exam.attempt?.is_submitted;
            const mid = exam.attempt?.in_progress;
            return (
              <div
                key={exam.id}
                className={`p-5 rounded-card border border-border flex flex-col gap-3 ${
                  mid ? "bg-indigo/5 border-2 border-indigo" : "bg-paper-white"
                }`}
              >
                <div className="flex justify-between gap-2">
                  <MicroLabel dotColor={done ? "lime" : "orange"}>
                    {exam.class_name} · K{exam.grade}
                  </MicroLabel>
                  <span className="font-mono text-[10px] flex items-center gap-1 text-ink-muted">
                    <Clock className="w-3 h-3" />
                    {exam.duration_minutes} phút
                  </span>
                </div>
                <h3 className="font-display font-bold text-lg text-ink">{exam.title}</h3>
                <p className="font-sans text-xs text-ink-secondary">
                  {exam.total_questions} câu · Mở {formatDateTime(exam.opens_at)}
                </p>
                {done ? (
                  <p className="font-mono text-sm font-bold text-ink">
                    Điểm: {exam.attempt?.score ?? "—"}/10
                  </p>
                ) : (
                  <button
                    type="button"
                    disabled={starting}
                    onClick={() => startExam(exam)}
                    className="mt-auto w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-card-sm bg-indigo text-paper-white border border-border font-mono text-sm font-bold disabled:opacity-50"
                  >
                    {mid ? "Tiếp tục làm bài" : "Bắt đầu làm bài"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Phòng thi fullscreen modal */}
      {activeExamId && (
        <div className="fixed inset-0 z-[60] bg-veil flex flex-col">
          <header className="shrink-0 flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 sm:py-3 border-b border-border bg-paper-white pt-[max(0.5rem,env(safe-area-inset-top))]">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[10px] text-ink-muted">PHÒNG THI</p>
              <h3 className="font-display font-bold text-sm sm:text-base text-ink truncate">{examTitle}</h3>
              <p className="font-mono text-[10px] text-ink-muted mt-0.5">
                {saveStatus === "saving" && "Đang lưu..."}
                {saveStatus === "saved" && "Đã lưu"}
                {saveStatus === "error" && "Lỗi lưu"}
                {saveStatus === "idle" && `${answeredCount}/${questions.length} câu`}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`font-mono text-base sm:text-lg font-black px-2.5 sm:px-3 py-1.5 rounded-card-sm border border-border tabular-nums ${
                  countdown.startsWith("00:") && parseInt(countdown.slice(3), 10) < 5
                    ? "bg-red-600 text-white animate-pulse"
                    : "bg-halo/20 text-indigo"
                }`}
              >
                {countdown}
              </span>
              <button
                type="button"
                onClick={() => setConfirmSubmit(true)}
                disabled={submitting}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 sm:px-4 py-2.5 rounded-card-sm bg-ink text-paper-white font-mono text-xs font-bold"
              >
                <Send className="w-4 h-4" />
                <span className="hidden xs:inline sm:inline">Nộp</span>
              </button>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto px-3 sm:px-4 py-4 sm:py-6 max-w-3xl mx-auto w-full space-y-4 sm:space-y-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            {questions.map((q) => {
              const ans = answers[q.id];
              return (
                <div key={q.id} className="p-4 sm:p-5 rounded-card border border-border bg-paper-white space-y-3">
                  <div className="flex items-start gap-2">
                    <span className="font-mono text-xs font-bold px-2 py-1 rounded-full bg-veil border border-border shrink-0">
                      Câu {q.id}
                    </span>
                    <div className="font-sans text-sm text-ink leading-relaxed">
                      <MathText content={q.content} />
                    </div>
                  </div>
                  {q.image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={q.image_url}
                      alt={`Hình câu ${q.id}`}
                      className="max-h-64 w-full object-contain rounded-card-sm border border-border-subtle"
                    />
                  )}

                  {q.type === "trac_nghiem" && (
                    <div className="grid gap-2.5">
                      {(["A", "B", "C", "D"] as const).map((opt) => {
                        const label = q.options?.[opt];
                        if (!label && !q.options) {
                          /* vẫn hiện A-D nếu không có options text */
                        }
                        if (q.options && !label) return null;
                        const selected = ans?.selected_answer === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setAnswer({ question_id: q.id, selected_answer: opt })
                            }
                            className={`min-h-[52px] text-left px-3.5 py-3 rounded-card-sm border-2 font-sans text-sm ${
                              selected
                                ? "border-indigo bg-halo/20 text-indigo font-medium"
                                : "border-border-subtle hover:border-indigo"
                            }`}
                          >
                            <span className="font-mono font-bold mr-2">{opt}.</span>
                            {label ? <MathText content={label} /> : null}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {q.type === "dung_sai" && (
                    <div className="space-y-2.5">
                      {(q.sub_questions || []).map((sub) => {
                        const val = ans?.sub_answers?.[sub.sub_id];
                        return (
                          <div
                            key={sub.sub_id}
                            className="flex flex-col gap-2.5 p-3 rounded-card-sm bg-veil border border-border-subtle"
                          >
                            <div className="flex items-start gap-2">
                              <span className="font-mono text-xs font-bold shrink-0">{sub.sub_id})</span>
                              <span className="flex-1 font-sans text-sm">
                                <MathText content={sub.content} />
                              </span>
                            </div>
                            <div className="flex gap-2">
                              {[true, false].map((choice) => (
                                <button
                                  key={String(choice)}
                                  type="button"
                                  onClick={() =>
                                    setAnswer({
                                      question_id: q.id,
                                      sub_answers: {
                                        ...(ans?.sub_answers || {}),
                                        [sub.sub_id]: choice,
                                      },
                                    })
                                  }
                                  className={`flex-1 min-h-[44px] px-3 py-2.5 rounded-card-sm border font-mono text-sm font-bold ${
                                    val === choice
                                      ? "bg-indigo text-paper-white border-border"
                                      : "border-border bg-paper-white"
                                  }`}
                                >
                                  {choice ? "Đúng" : "Sai"}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {q.type === "tra_loi_ngan" && (
                    <input
                      type="text"
                      value={ans?.selected_answer || ""}
                      onChange={(e) =>
                        setAnswer({ question_id: q.id, selected_answer: e.target.value })
                      }
                      placeholder="Nhập đáp số..."
                      className="w-full min-h-[48px] px-3.5 py-3 rounded-card-sm border border-border font-mono text-base"
                    />
                  )}
                </div>
              );
            })}
          </div>

          {confirmSubmit && (
            <div className="fixed inset-0 z-[70] bg-ink/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
              <div className="bg-paper-white border border-border rounded-t-card sm:rounded-card p-5 sm:p-6 max-w-sm w-full space-y-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                <h4 className="font-display font-bold text-lg text-ink">Nộp bài thi?</h4>
                <p className="font-sans text-sm text-ink-secondary">
                  Đã trả lời {answeredCount}/{questions.length} câu. Sau khi nộp không thể sửa hoặc làm lại.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmSubmit(false)}
                    className="flex-1 min-h-[48px] px-3 py-3 rounded-card-sm border border-border font-mono text-sm font-bold inline-flex items-center justify-center gap-1"
                  >
                    <X className="w-4 h-4" />
                    Hủy
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => doSubmit(false)}
                    className="flex-1 min-h-[48px] px-3 py-3 rounded-card-sm bg-indigo text-paper-white border border-border font-mono text-sm font-bold"
                  >
                    {submitting ? "Đang nộp..." : "Xác nhận nộp"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
