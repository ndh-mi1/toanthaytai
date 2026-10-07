"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckSquare,
  Clipboard,
  Copy,
  Edit3,
  Filter,
  Plus,
  Scissors,
  Trash2,
} from "lucide-react";
import { MathText } from "@/components/ui/MathText";
import {
  HomeworkQuestion,
  QuestionType,
} from "@/lib/assignment-helpers";
import PdfCropModal from "@/components/admin/PdfCropModal";

export type PdfPageShot = { page: number; data_url: string };

interface QuestionStudioProps {
  questions: HomeworkQuestion[];
  onChange: (next: HomeworkQuestion[]) => void;
  pdfPageScreenshots?: PdfPageShot[];
  onPdfPagesChange?: (pages: PdfPageShot[]) => void;
  listMaxHeightClass?: string;
  emptyHint?: string;
}

const LATEX_TOOLS = [
  { label: "$x$", insert: "$x$" },
  { label: "$x^2$", insert: "$x^2$" },
  { label: "\\frac{a}{b}", insert: "$\\frac{a}{b}$" },
  { label: "\\sqrt{x}", insert: "$\\sqrt{x}$" },
  { label: "\\le", insert: "$\\le$" },
  { label: "\\ge", insert: "$\\ge$" },
  { label: "\\in", insert: "$\\in$" },
  { label: "\\neq", insert: "$\\neq$" },
  { label: "\\infty", insert: "$\\infty$" },
  { label: "\\alpha", insert: "$\\alpha$" },
  { label: "\\pi", insert: "$\\pi$" },
  { label: "\\vec{u}", insert: "$\\vec{u}$" },
  { label: "\\pm", insert: "$\\pm$" },
];

const DEFAULT_POINTS: Record<QuestionType, number> = {
  trac_nghiem: 0.25,
  dung_sai: 1,
  tra_loi_ngan: 0.5,
};

function renumber(list: HomeworkQuestion[]): HomeworkQuestion[] {
  return list.map((q, idx) => ({ ...q, id: idx + 1 }));
}

function blankQuestion(type: QuestionType, id: number): HomeworkQuestion {
  const base = {
    id,
    type,
    content: `Câu ${id}:`,
    points: DEFAULT_POINTS[type],
    needs_review: true as boolean | undefined,
  };
  if (type === "trac_nghiem") {
    return {
      ...base,
      options: { A: "", B: "", C: "", D: "" },
      correct_answer: "A",
    };
  }
  if (type === "dung_sai") {
    return {
      ...base,
      sub_questions: (["a", "b", "c", "d"] as const).map((sub_id) => ({
        sub_id,
        content: `Mệnh đề ${sub_id}`,
        correct_answer: true,
      })),
      correct_answer: "",
    };
  }
  return { ...base, correct_answer: "" };
}

function convertType(q: HomeworkQuestion, nextType: QuestionType): HomeworkQuestion {
  if (q.type === nextType) return q;
  const shared = {
    id: q.id,
    content: q.content,
    image_url: q.image_url,
    points: DEFAULT_POINTS[nextType],
    needs_review: true as boolean | undefined,
  };
  if (nextType === "trac_nghiem") {
    return {
      ...shared,
      type: "trac_nghiem",
      options: q.options || { A: "", B: "", C: "", D: "" },
      correct_answer:
        q.type === "trac_nghiem" && q.correct_answer
          ? q.correct_answer
          : "A",
    };
  }
  if (nextType === "dung_sai") {
    return {
      ...shared,
      type: "dung_sai",
      sub_questions: q.sub_questions?.length
        ? q.sub_questions
        : (["a", "b", "c", "d"] as const).map((sub_id) => ({
            sub_id,
            content: `Mệnh đề ${sub_id}`,
            correct_answer: true,
          })),
      correct_answer: "",
    };
  }
  return {
    ...shared,
    type: "tra_loi_ngan",
    correct_answer: q.type === "tra_loi_ngan" ? q.correct_answer || "" : "",
  };
}

function questionNeedsReview(q: HomeworkQuestion): boolean {
  if (q.type === "tra_loi_ngan") return !q.correct_answer?.trim();
  if (q.type === "trac_nghiem") {
    if (q.needs_review) return true;
    const opts = q.options;
    if (!opts) return true;
    return ["A", "B", "C", "D"].some((k) => {
      const v = opts[k as "A" | "B" | "C" | "D"];
      return !v || !String(v).trim();
    });
  }
  if (q.type === "dung_sai") {
    if (q.needs_review) return true;
    return !q.sub_questions || q.sub_questions.length < 4;
  }
  return !!q.needs_review;
}

/**
 * Studio xem trước & hiệu chỉnh đề (HITL) — dùng chung BTVN / Kiểm tra.
 * Hỗ trợ: thêm / xóa / nhân bản / đổi loại / kéo thứ tự ↑↓ / lọc cần review / ảnh / LaTeX.
 */
export default function QuestionStudio({
  questions,
  onChange,
  pdfPageScreenshots = [],
  onPdfPagesChange,
  listMaxHeightClass = "max-h-[min(56vh,520px)]",
  emptyHint = "Chưa có câu hỏi. Import Word/PDF/Excel hoặc bấm «Thêm câu» bên dưới.",
}: QuestionStudioProps) {
  const [editingQuestionId, setEditingQuestionId] = useState<number | null>(null);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [activeCropQId, setActiveCropQId] = useState<number | null>(null);
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const [localPdfPages, setLocalPdfPages] = useState<PdfPageShot[]>(pdfPageScreenshots);
  const [filterMode, setFilterMode] = useState<"all" | "review">("all");

  const pdfPages = onPdfPagesChange ? pdfPageScreenshots : localPdfPages;
  const setPdfPages = (pages: PdfPageShot[]) => {
    if (onPdfPagesChange) onPdfPagesChange(pages);
    else setLocalPdfPages(pages);
  };

  React.useEffect(() => {
    if (!onPdfPagesChange) setLocalPdfPages(pdfPageScreenshots);
  }, [pdfPageScreenshots, onPdfPagesChange]);

  const commit = (next: HomeworkQuestion[]) => onChange(renumber(next));

  const updateQ = (
    qId: number,
    patch: Partial<HomeworkQuestion> | ((q: HomeworkQuestion) => HomeworkQuestion)
  ) => {
    onChange(
      questions.map((q) => {
        if (q.id !== qId) return q;
        return typeof patch === "function" ? patch(q) : { ...q, ...patch };
      })
    );
  };

  const handleAdd = (type: QuestionType) => {
    const nextId = questions.length + 1;
    const q = blankQuestion(type, nextId);
    commit([...questions, q]);
    setEditingQuestionId(nextId);
    setFilterMode("all");
  };

  const handleDuplicate = (qId: number) => {
    const idx = questions.findIndex((q) => q.id === qId);
    if (idx < 0) return;
    const copy: HomeworkQuestion = {
      ...JSON.parse(JSON.stringify(questions[idx])),
      id: questions.length + 1,
    };
    const next = [...questions];
    next.splice(idx + 1, 0, copy);
    commit(next);
  };

  const handleMove = (qId: number, dir: -1 | 1) => {
    const idx = questions.findIndex((q) => q.id === qId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= questions.length) return;
    const next = [...questions];
    [next[idx], next[target]] = [next[target], next[idx]];
    commit(next);
  };

  const handleChangeType = (qId: number, type: QuestionType) => {
    updateQ(qId, (q) => convertType(q, type));
  };

  const handleRemove = (qId: number) => {
    if (!confirm(`Xóa câu ${qId}?`)) return;
    commit(questions.filter((q) => q.id !== qId));
    if (editingQuestionId === qId) setEditingQuestionId(null);
  };

  const handleClearAll = () => {
    if (questions.length === 0) return;
    if (!confirm(`Xóa toàn bộ ${questions.length} câu hỏi?`)) return;
    onChange([]);
    setEditingQuestionId(null);
  };

  const handleUpdateContent = (qId: number, content: string) => updateQ(qId, { content });

  const handleUpdateOption = (qId: number, optKey: "A" | "B" | "C" | "D", text: string) => {
    updateQ(qId, (q) => {
      const currentOptions = q.options || { A: "", B: "", C: "", D: "" };
      const updatedOptions = { ...currentOptions, [optKey]: text };
      const hasMissing = Object.values(updatedOptions).some((v) => !v || v.trim() === "");
      return { ...q, options: updatedOptions, needs_review: hasMissing };
    });
  };

  const handleUpdateSubContent = (qId: number, subId: "a" | "b" | "c" | "d", text: string) => {
    updateQ(qId, (q) => {
      if (!q.sub_questions) return q;
      return {
        ...q,
        sub_questions: q.sub_questions.map((sub) =>
          sub.sub_id === subId ? { ...sub, content: text } : sub
        ),
      };
    });
  };

  const handleSelectCorrect = (qId: number, optKey: "A" | "B" | "C" | "D") => {
    updateQ(qId, { correct_answer: optKey, needs_review: false });
  };

  const handleToggleSub = (qId: number, subId: "a" | "b" | "c" | "d") => {
    updateQ(qId, (q) => {
      if (!q.sub_questions) return q;
      return {
        ...q,
        sub_questions: q.sub_questions.map((sub) =>
          sub.sub_id === subId ? { ...sub, correct_answer: !sub.correct_answer } : sub
        ),
        needs_review: false,
      };
    });
  };

  const handlePoints = (qId: number, points: number) => {
    updateQ(qId, { points: Math.max(0, points) });
  };

  const handleUploadImage = (qId: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") updateQ(qId, { image_url: reader.result });
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleRemoveImage = (qId: number) => updateQ(qId, { image_url: undefined });

  const handlePasteClipboard = async (qId: number) => {
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const type = item.types.find((t) => t.startsWith("image/"));
        if (!type) continue;
        const blob = await item.getType(type);
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string") updateQ(qId, { image_url: reader.result });
        };
        reader.readAsDataURL(blob);
        return;
      }
      alert("Clipboard không có ảnh. Win+Shift+S rồi thử lại, hoặc Ctrl+V khi focus thẻ câu.");
    } catch {
      alert("Không đọc clipboard. Focus thẻ câu → Ctrl+V, hoặc tải file ảnh.");
    }
  };

  const reviewIds = useMemo(
    () => new Set(questions.filter(questionNeedsReview).map((q) => q.id)),
    [questions]
  );

  const visible = filterMode === "review" ? questions.filter((q) => reviewIds.has(q.id)) : questions;

  return (
    <>
      <div className="p-4 rounded-card-md bg-paper-cream border-2 border-ink space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
          <div>
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-ink flex items-center gap-1.5">
              <CheckSquare className="w-4 h-4 text-accent-orange" />
              <span>Studio đề bài ({questions.length} câu)</span>
            </span>
            <span className="font-mono text-[10px] text-ink-muted block mt-0.5">
              TN {questions.filter((q) => q.type === "trac_nghiem").length} · Đ/S{" "}
              {questions.filter((q) => q.type === "dung_sai").length} · Ngắn{" "}
              {questions.filter((q) => q.type === "tra_loi_ngan").length}
              {reviewIds.size > 0 ? ` · ${reviewIds.size} cần rà soát` : ""}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {pdfPages.length > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-accent-orange/10 text-accent-orange border border-accent-orange/30 font-mono text-[10px] font-bold">
                <Scissors className="w-3 h-3" />
                {pdfPages.length} trang PDF
              </span>
            )}
            <button
              type="button"
              onClick={() => setFilterMode(filterMode === "review" ? "all" : "review")}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded border font-mono text-[10px] font-bold ${
                filterMode === "review"
                  ? "bg-amber-100 border-amber-400 text-amber-900"
                  : "bg-paper-white border-border-subtle text-ink"
              }`}
            >
              <Filter className="w-3 h-3" />
              {filterMode === "review" ? "Đang lọc cần review" : "Lọc cần review"}
            </button>
          </div>
        </div>

        {/* Thanh thao tác studio */}
        <div className="flex flex-wrap gap-1.5 p-2 rounded-card-sm bg-paper-white border border-border-subtle">
          <span className="font-mono text-[10px] text-ink-muted font-bold self-center mr-1">Thêm:</span>
          {(
            [
              ["trac_nghiem", "Trắc nghiệm"],
              ["dung_sai", "Đúng/Sai"],
              ["tra_loi_ngan", "Trả lời ngắn"],
            ] as const
          ).map(([type, label]) => (
            <button
              key={type}
              type="button"
              onClick={() => handleAdd(type)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-card-sm bg-accent-orange text-paper-white border border-ink font-mono text-[10px] font-bold"
            >
              <Plus className="w-3 h-3" />
              {label}
            </button>
          ))}
          <span className="w-px h-5 bg-border-subtle self-center mx-1" />
          <button
            type="button"
            disabled={questions.length === 0}
            onClick={handleClearAll}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-card-sm border border-red-300 text-red-700 font-mono text-[10px] font-bold disabled:opacity-40 hover:bg-red-50"
          >
            <Trash2 className="w-3 h-3" />
            Xóa hết
          </button>
        </div>

        {reviewIds.size > 0 && (
          <div className="p-2.5 rounded-card-sm bg-amber-50 border border-amber-300 text-amber-900 font-mono text-xs">
            <strong>{reviewIds.size}</strong> câu còn thiếu đáp án / phương án — bấm «Lọc cần review» để chỉ xem các câu đó.
          </div>
        )}

        <div
          className={`${listMaxHeightClass} overflow-y-auto p-2 bg-paper-white rounded-card-sm border border-border-subtle space-y-2.5`}
        >
          {questions.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="font-mono text-xs text-ink-muted">{emptyHint}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => handleAdd("trac_nghiem")}
                  className="px-3 py-1.5 rounded-card-sm bg-accent-orange text-paper-white border border-ink font-mono text-[11px] font-bold"
                >
                  + Thêm câu trắc nghiệm
                </button>
              </div>
            </div>
          ) : visible.length === 0 ? (
            <div className="py-8 text-center font-mono text-xs text-ink-muted">
              Không còn câu cần review.{" "}
              <button
                type="button"
                className="underline text-accent-orange font-bold"
                onClick={() => setFilterMode("all")}
              >
                Hiện tất cả
              </button>
            </div>
          ) : (
            visible.map((q, visibleIdx) => {
              const realIdx = questions.findIndex((x) => x.id === q.id);
              const flagged = reviewIds.has(q.id);
              return (
                <div
                  key={q.id}
                  tabIndex={0}
                  onPaste={(e) => {
                    const items = e.clipboardData?.items;
                    if (!items) return;
                    for (let i = 0; i < items.length; i++) {
                      if (items[i].type.startsWith("image/")) {
                        const file = items[i].getAsFile();
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === "string") {
                              updateQ(q.id, { image_url: reader.result as string });
                            }
                          };
                          reader.readAsDataURL(file);
                          e.preventDefault();
                          break;
                        }
                      }
                    }
                  }}
                  className={`p-3 rounded-card-sm border space-y-2 text-xs font-sans relative group focus:outline-none focus:ring-1 focus:ring-accent-orange/50 ${
                    flagged
                      ? "bg-amber-50/40 border-amber-300"
                      : "bg-paper-cream/40 border-border-subtle"
                  }`}
                >
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono font-bold text-ink">Câu {q.id}</span>
                      <select
                        value={q.type}
                        onChange={(e) => handleChangeType(q.id, e.target.value as QuestionType)}
                        className="px-1.5 py-0.5 rounded border border-border-subtle bg-paper-white font-mono text-[10px] font-bold"
                        title="Đổi loại câu"
                      >
                        <option value="trac_nghiem">Trắc nghiệm</option>
                        <option value="dung_sai">Đúng / Sai 4 ý</option>
                        <option value="tra_loi_ngan">Trả lời ngắn</option>
                      </select>
                      {flagged && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-200 text-amber-900 border border-amber-400">
                          Cần review
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 flex-wrap">
                      <button
                        type="button"
                        disabled={realIdx <= 0}
                        onClick={() => handleMove(q.id, -1)}
                        className="p-1 rounded border border-border-subtle disabled:opacity-30 hover:bg-paper-cream"
                        title="Đưa lên"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={realIdx >= questions.length - 1}
                        onClick={() => handleMove(q.id, 1)}
                        className="p-1 rounded border border-border-subtle disabled:opacity-30 hover:bg-paper-cream"
                        title="Đưa xuống"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(q.id)}
                        className="p-1 rounded border border-border-subtle hover:bg-paper-cream"
                        title="Nhân bản câu"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingQuestionId(editingQuestionId === q.id ? null : q.id)
                        }
                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold flex items-center gap-1 border ${
                          editingQuestionId === q.id
                            ? "bg-accent-orange text-white border-accent-orange"
                            : "bg-paper-white text-ink border-border-subtle"
                        }`}
                      >
                        <Edit3 className="w-3 h-3" />
                        {editingQuestionId === q.id ? "Đóng" : "Sửa đề"}
                      </button>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          max="10"
                          value={q.points}
                          onChange={(e) => handlePoints(q.id, parseFloat(e.target.value) || 0)}
                          className="w-14 px-1.5 py-0.5 font-mono text-xs text-right font-bold text-accent-orange rounded border border-border-subtle bg-paper-white"
                        />
                        <span className="font-mono text-[10px] text-ink-muted">đ</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemove(q.id)}
                        className="p-1 rounded text-ink-muted hover:text-red-600 hover:bg-red-50"
                        title="Xóa câu"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {editingQuestionId === q.id ? (
                    <div className="p-3 rounded-card-sm bg-paper-cream/90 border-2 border-accent-orange space-y-2.5">
                      <div className="flex items-center justify-between flex-wrap gap-1">
                        <span className="font-mono text-xs font-bold text-accent-orange flex items-center gap-1.5">
                          <Edit3 className="w-3.5 h-3.5" />
                          Soạn thảo câu {q.id}
                        </span>
                        <span className="text-[10px] text-ink-muted font-mono italic">
                          LaTeX trong $...$
                        </span>
                      </div>
                      <div className="flex items-center gap-1 flex-wrap p-1.5 bg-paper-white rounded border border-border-subtle">
                        <span className="text-[10px] font-mono text-ink-muted font-bold mr-1">Chèn:</span>
                        {LATEX_TOOLS.map((tool) => (
                          <button
                            key={tool.label}
                            type="button"
                            onClick={() => {
                              const current = q.content || "";
                              handleUpdateContent(
                                q.id,
                                current ? `${current} ${tool.insert}` : tool.insert
                              );
                            }}
                            className="px-1.5 py-0.5 rounded bg-paper-cream hover:bg-accent-orange/15 border border-border-subtle font-mono text-[10px]"
                          >
                            {tool.label}
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={3}
                        value={q.content}
                        onChange={(e) => handleUpdateContent(q.id, e.target.value)}
                        className="w-full p-2 text-xs font-mono rounded border border-border-subtle bg-paper-white focus:outline-none focus:border-accent-orange"
                      />
                      <div className="p-2.5 rounded bg-paper-white border border-border-subtle">
                        <div className="text-[10px] font-mono text-ink-muted uppercase mb-1">Live preview</div>
                        <MathText content={q.content || "(Trống)"} className="text-xs text-ink block" as="div" />
                      </div>
                      {q.type === "trac_nghiem" && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {(["A", "B", "C", "D"] as const).map((opt) => (
                            <div
                              key={opt}
                              className="flex items-center gap-1.5 bg-paper-white p-1.5 rounded border border-border-subtle"
                            >
                              <strong className="font-mono text-xs text-accent-orange w-4">{opt}:</strong>
                              <input
                                type="text"
                                value={q.options?.[opt] || ""}
                                onChange={(e) => handleUpdateOption(q.id, opt, e.target.value)}
                                className="w-full text-xs font-mono bg-transparent border-none focus:outline-none"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                      {q.type === "dung_sai" && q.sub_questions && (
                        <div className="space-y-1.5">
                          {q.sub_questions.map((sub) => (
                            <div
                              key={sub.sub_id}
                              className="flex items-center gap-1.5 bg-paper-white p-1.5 rounded border border-border-subtle"
                            >
                              <strong className="font-mono text-xs text-accent-orange w-5">{sub.sub_id})</strong>
                              <input
                                type="text"
                                value={sub.content}
                                onChange={(e) =>
                                  handleUpdateSubContent(q.id, sub.sub_id, e.target.value)
                                }
                                className="w-full text-xs font-mono bg-transparent border-none focus:outline-none"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => setEditingQuestionId(null)}
                          className="px-3 py-1 rounded bg-accent-orange text-paper-white font-mono text-xs font-bold"
                        >
                          Hoàn tất câu {q.id}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      onClick={() => setEditingQuestionId(q.id)}
                      className="cursor-pointer rounded p-1 -m-1 hover:bg-accent-orange/5"
                    >
                      <MathText content={q.content} className="text-ink font-medium text-xs block" as="p" />
                    </div>
                  )}

                  {q.image_url ? (
                    <div className="p-2 rounded bg-paper-white border border-border-subtle flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setZoomImageUrl(q.image_url!)}
                        className="flex items-center gap-2 text-left"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={q.image_url}
                          alt={`Hình câu ${q.id}`}
                          className="h-14 w-auto max-w-[150px] object-contain rounded border bg-white p-1"
                        />
                        <span className="font-mono text-[11px] text-ink-muted">
                          <span className="font-bold text-ink block">Đã gắn hình</span>
                          Xem phóng to
                        </span>
                      </button>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveCropQId(q.id);
                            setCropModalOpen(true);
                          }}
                          className="px-2 py-1 rounded bg-accent-orange/10 text-accent-orange border border-accent-orange/30 font-mono text-[10px] font-bold inline-flex items-center gap-1"
                        >
                          <Scissors className="w-3 h-3" /> Cắt lại
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePasteClipboard(q.id)}
                          className="px-2 py-1 rounded bg-paper-cream border font-mono text-[10px] font-bold inline-flex items-center gap-1"
                        >
                          <Clipboard className="w-3 h-3" /> Dán
                        </button>
                        <label className="px-2 py-1 rounded bg-paper-cream border font-mono text-[10px] font-bold cursor-pointer">
                          Đổi file
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleUploadImage(q.id, e)}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(q.id)}
                          className="px-2 py-1 rounded text-red-600 font-mono text-[10px] font-bold"
                        >
                          Xóa hình
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveCropQId(q.id);
                          setCropModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-card-sm bg-accent-orange text-paper-white font-mono text-[10px] font-bold"
                      >
                        <Scissors className="w-3 h-3" /> Cắt từ trang đề
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePasteClipboard(q.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-card-sm bg-paper-white border font-mono text-[10px] font-semibold"
                      >
                        <Clipboard className="w-3 h-3" /> Dán
                      </button>
                      <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-card-sm bg-paper-white border border-dashed font-mono text-[10px] font-semibold cursor-pointer">
                        Tải ảnh
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleUploadImage(q.id, e)}
                        />
                      </label>
                    </div>
                  )}

                  {q.type === "trac_nghiem" && (
                    <div className="pt-1">
                      {q.options && Object.values(q.options).some((v) => v && v.trim() !== "") ? (
                        <div className="grid grid-cols-2 gap-1.5">
                          {(["A", "B", "C", "D"] as const).map((opt) => {
                            const optVal = q.options?.[opt];
                            const isMissing = !optVal || optVal.trim() === "" || optVal.trim() === opt;
                            const isCorrect = q.correct_answer === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => handleSelectCorrect(q.id, opt)}
                                className={`p-1.5 rounded border text-[11px] font-mono flex items-center justify-between text-left ${
                                  isCorrect
                                    ? "bg-accent-lime/40 border-accent-lime font-bold"
                                    : "bg-paper-white border-border-subtle hover:border-ink"
                                } ${isMissing ? "border-amber-400 bg-amber-50/50" : ""}`}
                              >
                                <span>
                                  <strong>{opt}.</strong>{" "}
                                  {isMissing ? (
                                    <span className="text-amber-700 italic text-[10px]">(Chưa có)</span>
                                  ) : (
                                    <MathText content={optVal!} />
                                  )}
                                </span>
                                {isCorrect && <Check className="w-3.5 h-3.5 text-accent-orange shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="p-2 rounded bg-amber-50 border border-amber-300 text-[11px] font-mono flex flex-wrap gap-2 items-center justify-between">
                          <span>Chưa có A–D — sửa đề hoặc chọn đáp án</span>
                          <div className="flex gap-1">
                            {(["A", "B", "C", "D"] as const).map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => handleSelectCorrect(q.id, opt)}
                                className={`px-2 py-0.5 rounded text-xs font-bold border ${
                                  q.correct_answer === opt
                                    ? "bg-accent-orange text-white border-accent-orange"
                                    : "bg-white border-border-subtle"
                                }`}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {q.type === "dung_sai" && q.sub_questions && (
                    <div className="space-y-1.5 pt-1">
                      {q.sub_questions.map((sub) => (
                        <div
                          key={sub.sub_id}
                          className="p-1.5 rounded bg-paper-white border text-[11px] flex items-center justify-between font-mono gap-2"
                        >
                          <span>
                            <strong>{sub.sub_id})</strong> <MathText content={sub.content} />
                          </span>
                          <button
                            type="button"
                            onClick={() => handleToggleSub(q.id, sub.sub_id)}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border shrink-0 ${
                              sub.correct_answer
                                ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                                : "bg-red-100 text-red-800 border-red-300"
                            }`}
                          >
                            {sub.correct_answer ? "ĐÚNG" : "SAI"}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {q.type === "tra_loi_ngan" && (
                    <div
                      className={`p-1.5 rounded border text-[11px] font-mono flex items-center justify-between gap-2 ${
                        !q.correct_answer?.trim()
                          ? "bg-amber-50/70 border-amber-400"
                          : "bg-paper-white border-border-subtle"
                      }`}
                    >
                      <span className="text-ink-muted shrink-0">Đáp án:</span>
                      <input
                        type="text"
                        value={q.correct_answer || ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateQ(q.id, { correct_answer: val, needs_review: !val.trim() });
                        }}
                        className={`px-2 py-0.5 rounded border font-bold text-xs w-full max-w-xs ${
                          !q.correct_answer?.trim()
                            ? "border-amber-400 bg-amber-50"
                            : "border-emerald-300 bg-emerald-50"
                        }`}
                        placeholder="Nhập đáp án..."
                      />
                    </div>
                  )}

                  {visibleIdx === visible.length - 1 && filterMode === "all" && (
                    <div className="pt-1 flex justify-center">
                      <button
                        type="button"
                        onClick={() => handleAdd(q.type)}
                        className="text-[10px] font-mono font-bold text-accent-orange hover:underline inline-flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" /> Thêm câu cùng loại sau câu này
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {zoomImageUrl && (
        <div
          className="fixed inset-0 z-[100] bg-ink/80 flex items-center justify-center p-4 cursor-zoom-out"
          onClick={() => setZoomImageUrl(null)}
        >
          <div
            className="relative max-w-4xl max-h-[90vh] bg-white p-3 rounded-card border-2 border-ink"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomImageUrl(null)}
              className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-accent-orange text-white border border-ink font-bold"
            >
              ✕
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={zoomImageUrl} alt="Chi tiết" className="max-h-[82vh] max-w-full object-contain" />
          </div>
        </div>
      )}

      <PdfCropModal
        isOpen={cropModalOpen}
        onClose={() => {
          setCropModalOpen(false);
          setActiveCropQId(null);
        }}
        targetQuestionId={activeCropQId}
        targetQuestionContent={questions.find((q) => q.id === activeCropQId)?.content}
        pdfPages={
          pdfPages.length > 0
            ? pdfPages
            : (() => {
                const currentQ = questions.find((q) => q.id === activeCropQId);
                return currentQ?.image_url
                  ? [{ page: 1, data_url: currentQ.image_url }]
                  : [];
              })()
        }
        onConfirmCrop={(qId, cropped) => {
          updateQ(qId, { image_url: cropped });
          setCropModalOpen(false);
          setActiveCropQId(null);
        }}
        onUploadPdfPages={(pages) => setPdfPages(pages)}
      />
    </>
  );
}
