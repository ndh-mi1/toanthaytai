"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Pencil,
  Play,
  Plus,
  Trash2,
  UploadCloud,
  Video,
  X,
} from "lucide-react";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { AdminSectionHeader } from "@/components/admin/AdminSectionHeader";
import {
  extractYoutubeId,
  groupVideosByChapter,
  toEmbedUrl,
  toThumbnailUrl,
  VideoImportRow,
} from "@/lib/video-helpers";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";

interface VideoRow {
  id: string;
  title: string;
  video_url: string;
  youtube_id: string;
  description: string | null;
  grade: number | null;
  topic: string | null;
  chapter: string | null;
  de_bai_url: string | null;
  dap_an_url: string | null;
  handout_url: string | null;
  record_part: number | null;
  program: string | null;
  order_index: number;
  is_published: boolean;
  is_featured: boolean;
  thumbnail_url?: string;
  view_count?: number;
}

const emptyForm = {
  title: "",
  video_url: "",
  grade: "" as "" | "10" | "11" | "12",
  chapter: "",
  de_bai_url: "",
  dap_an_url: "",
  handout_url: "",
  record_part: "",
  program: "",
  is_published: true,
};

interface VideosTabProps {
  onCountChange?: (count: number) => void;
}

export default function VideosTab({ onCountChange }: VideosTabProps) {
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);

  const [showImport, setShowImport] = useState(false);
  const [previewRows, setPreviewRows] = useState<
    (VideoImportRow & { already_imported?: boolean })[]
  >([]);
  const [previewErrors, setPreviewErrors] = useState<
    { rowNumber: number; message: string }[]
  >([]);
  const [importing, setImporting] = useState(false);
  const [gradeFilter, setGradeFilter] = useState<"all" | "10" | "11" | "12">(
    "all"
  );
  const [expandedChapters, setExpandedChapters] = useState<Set<string>>(
    () => new Set()
  );
  const [active, setActive] = useState<VideoRow | null>(null);
  const [activeSiblings, setActiveSiblings] = useState<VideoRow[]>([]);
  /** Chọn chương có sẵn hoặc nhập chương mới */
  const [chapterMode, setChapterMode] = useState<"existing" | "new">("new");
  const previewNewCount = previewRows.filter((r) => !r.already_imported).length;
  const previewSkipCount = previewRows.filter((r) => r.already_imported).length;

  const toggleChapter = (chapter: string) => {
    setExpandedChapters((prev) => {
      const next = new Set(prev);
      if (next.has(chapter)) next.delete(chapter);
      else next.add(chapter);
      return next;
    });
  };

  const openPlayer = (v: VideoRow, siblings: VideoRow[]) => {
    setActive(v);
    setActiveSiblings(siblings.length > 1 ? siblings : [v]);
  };

  const closePlayer = () => {
    setActive(null);
    setActiveSiblings([]);
  };

  const loadVideos = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/videos");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lỗi tải video");
      const list = data.videos || [];
      setVideos(list);
      onCountChange?.(list.length);
    } catch (err: any) {
      setMsg({ type: "error", text: err.message || "Không tải được video." });
    } finally {
      setLoading(false);
    }
  }, [onCountChange]);

  useEffect(() => {
    loadVideos();
  }, [loadVideos]);

  useBodyScrollLock(showForm || showImport || !!active);

  const filteredVideos = useMemo(() => {
    if (gradeFilter === "all") return videos;
    const g = Number(gradeFilter);
    return videos.filter((v) => v.grade === g);
  }, [videos, gradeFilter]);

  const grouped = useMemo(
    () => groupVideosByChapter(filteredVideos),
    [filteredVideos]
  );

  const existingChapters = useMemo(
    () =>
      Array.from(
        new Set(
          videos
            .map((v) => (v.chapter || v.topic || "").trim())
            .filter(Boolean)
        )
      ).sort((a, b) => a.localeCompare(b, "vi")),
    [videos]
  );

  const existingPrograms = useMemo(
    () =>
      Array.from(
        new Set(videos.map((v) => (v.program || "").trim()).filter(Boolean))
      ).sort((a, b) => a.localeCompare(b, "vi")),
    [videos]
  );

  const openCreate = () => {
    setEditingId(null);
    const firstChapter = existingChapters[0] || "";
    const firstProgram = existingPrograms[0] || "";
    setForm({
      ...emptyForm,
      chapter: firstChapter,
      program: firstProgram,
    });
    setChapterMode(firstChapter ? "existing" : "new");
    setShowForm(true);
  };

  const openEdit = (v: VideoRow) => {
    setEditingId(v.id);
    const chapter = v.chapter || v.topic || "";
    setForm({
      title: v.title,
      video_url: v.video_url,
      grade: v.grade ? (String(v.grade) as "10" | "11" | "12") : "",
      chapter,
      de_bai_url: v.de_bai_url || "",
      dap_an_url: v.dap_an_url || "",
      handout_url: v.handout_url || "",
      record_part: v.record_part != null ? String(v.record_part) : "",
      program: v.program || "",
      is_published: v.is_published,
    });
    setChapterMode(
      chapter && existingChapters.includes(chapter) ? "existing" : "new"
    );
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMsg(null);
    try {
      const chapter = form.chapter.trim();
      if (!chapter) {
        throw new Error("Chọn hoặc nhập Chương học.");
      }
      if (!form.title.trim() || !form.video_url.trim()) {
        throw new Error("Thiếu tiêu đề bài hoặc link RECORD.");
      }
      const payload = {
        title: form.title.trim(),
        video_url: form.video_url.trim(),
        grade: form.grade || null,
        topic: chapter,
        chapter,
        de_bai_url: form.de_bai_url.trim() || null,
        dap_an_url: form.dap_an_url.trim() || null,
        handout_url: form.handout_url.trim() || null,
        record_part: form.record_part.trim()
          ? parseInt(form.record_part, 10)
          : null,
        program: form.program.trim() || null,
        is_published: form.is_published,
      };

      const res = await fetch(editingId ? `/api/videos/${editingId}` : "/api/videos", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lưu thất bại");

      setMsg({
        type: "success",
        text: editingId ? "Đã cập nhật." : "Đã thêm record.",
      });
      setShowForm(false);
      await loadVideos();
    } catch (err: any) {
      setMsg({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Xóa «${title}»?`)) return;
    try {
      const res = await fetch(`/api/videos/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Xóa thất bại");
      setMsg({ type: "success", text: "Đã xóa." });
      await loadVideos();
    } catch (err: any) {
      setMsg({ type: "error", text: err.message });
    }
  };

  const togglePublished = async (v: VideoRow) => {
    try {
      const res = await fetch(`/api/videos/${v.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_published: !v.is_published }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      await loadVideos();
    } catch (err: any) {
      setMsg({ type: "error", text: err.message });
    }
  };

  const runPreviewFile = async (file: File) => {
    setImporting(true);
    setMsg(null);
    setPreviewRows([]);
    setPreviewErrors([]);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("preview", "true");
      fd.append("mode", "upsert");
      const res = await fetch("/api/videos/import", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Parse thất bại");
      setPreviewRows(data.rows || []);
      setPreviewErrors(data.errors || []);
    } catch (err: any) {
      setMsg({ type: "error", text: err.message });
    } finally {
      setImporting(false);
    }
  };

  const confirmImport = async () => {
    if (previewRows.length === 0) return;
    setImporting(true);
    try {
      const res = await fetch("/api/videos/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          preview: false,
          mode: "upsert",
          rows: previewRows,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Import thất bại");
      setMsg({
        type: "success",
        text: `Import xong: +${data.inserted || 0} mới · đồng bộ ${data.updated || 0} đã có (đề/đáp án/handout).`,
      });
      setShowImport(false);
      setPreviewRows([]);
      setPreviewErrors([]);
      await loadVideos();
    } catch (err: any) {
      setMsg({ type: "error", text: err.message });
    } finally {
      setImporting(false);
    }
  };

  const closeImport = () => {
    setShowImport(false);
    setPreviewRows([]);
    setPreviewErrors([]);
  };

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        label="Video bài giảng"
        title="Kho Record"
        dotColor="indigo"
        actions={
          <>
            <button
              type="button"
              onClick={() => setShowImport(true)}
              className="group inline-flex items-center gap-3 bg-indigo hover:bg-royal text-paper-white border border-border font-sans font-semibold text-sm pl-5 pr-2 py-2.5 rounded-pill transition-all shadow-editorial whitespace-nowrap"
            >
              <span>Import Sheet</span>
              <span className="w-8 h-8 rounded-full bg-paper-white text-indigo flex items-center justify-center">
                <FileSpreadsheet className="w-4 h-4" />
              </span>
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-card-sm border border-border bg-paper-white hover:bg-veil font-mono text-xs font-bold text-ink"
            >
              <Plus className="w-3.5 h-3.5" />
              Thêm 1 record
            </button>
          </>
        }
      />

      {msg && (
        <div
          className={`flex items-start gap-2 p-3 rounded-card-sm border text-sm ${
            msg.type === "success"
              ? "bg-halo/15 border-border text-ink"
              : "bg-red-50 border-red-300 text-red-800"
          }`}
        >
          {msg.type === "success" ? (
            <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span className="font-sans">{msg.text}</span>
          <button
            type="button"
            className="ml-auto text-ink-muted"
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
          <p className="font-mono text-xs text-ink-muted uppercase">Đang tải…</p>
        </div>
      ) : videos.length === 0 ? (
        <div className="p-12 text-center bg-paper-white rounded-card-lg border border-border">
          <Video className="w-10 h-10 text-ink-muted mx-auto mb-3" />
          <h3 className="font-display font-bold text-lg text-ink">Chưa có record</h3>
          <p className="font-sans text-xs text-ink-secondary mt-1 max-w-sm mx-auto">
            Xuất Google Sheet → Excel → Import để nạp cả chương.
          </p>
          <button
            type="button"
            onClick={() => setShowImport(true)}
            className="mt-4 px-5 py-2.5 rounded-pill bg-indigo text-paper-white font-mono text-xs font-bold border border-border hover:bg-royal"
          >
            Import Sheet
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:justify-between">
            <p className="font-mono text-[11px] font-bold text-ink-muted">
              {grouped.length} chương · {filteredVideos.length} record
            </p>
            <div className="flex gap-2 overflow-x-auto">
              {(["all", "10", "11", "12"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGradeFilter(g)}
                  className={`shrink-0 px-3 py-1.5 rounded-pill font-mono text-xs font-bold border ${
                    gradeFilter === g
                      ? "bg-ink text-paper-white border-ink"
                      : "bg-paper-white text-ink border-border"
                  }`}
                >
                  {g === "all" ? "Khối" : `K${g}`}
                </button>
              ))}
            </div>
          </div>
          {filteredVideos.length === 0 ? (
            <div className="p-8 text-center bg-paper-white rounded-card border border-border">
              <p className="font-sans text-sm text-ink-secondary">
                Không có record cho khối đã chọn.
              </p>
            </div>
          ) : (
            grouped.map((block) => {
              const open = expandedChapters.has(block.chapter);
              const chRecords = block.lessons.reduce(
                (n, l) => n + l.items.length,
                0
              );
              return (
                <div
                  key={block.chapter}
                  className="rounded-card border border-border bg-paper-white overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleChapter(block.chapter)}
                    className="w-full px-4 py-3 bg-veil/50 flex items-center gap-2.5 text-left hover:bg-veil transition-colors"
                    aria-expanded={open}
                  >
                    {open ? (
                      <ChevronDown className="w-4 h-4 text-indigo shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block font-display font-bold text-sm text-ink truncate">
                        {block.chapter}
                      </span>
                      <span className="font-mono text-[10px] text-ink-muted">
                        {block.lessons.length} bài · {chRecords} record
                      </span>
                    </span>
                  </button>
                  {open && (
                    <ul className="divide-y divide-border-subtle border-t border-border">
                      {block.lessons.map((lesson) => {
                        const head = lesson.items[0];
                        return (
                          <li
                            key={lesson.key}
                            className="p-3 sm:p-4 space-y-2"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap gap-1.5">
                                  {head.grade != null && (
                                    <MicroLabel dotColor="halo">
                                      K{head.grade}
                                    </MicroLabel>
                                  )}
                                  {head.program && (
                                    <span className="font-mono text-[10px] text-ink-muted">
                                      {head.program}
                                    </span>
                                  )}
                                </div>
                                <p className="font-display font-bold text-sm text-ink leading-snug">
                                  {lesson.title}
                                </p>
                                <p className="font-mono text-[10px] text-ink-muted">
                                  {[
                                    head.de_bai_url && "Đề",
                                    head.dap_an_url && "Đáp án",
                                    head.handout_url && "Handout",
                                  ]
                                    .filter(Boolean)
                                    .join(" · ") || "Chưa gắn tài liệu"}
                                </p>
                              </div>
                            </div>
                            <div className="space-y-2">
                              {lesson.items.map((v) => {
                                const thumb =
                                  v.thumbnail_url ||
                                  toThumbnailUrl(
                                    v.youtube_id ||
                                      extractYoutubeId(v.video_url) ||
                                      ""
                                  );
                                const part =
                                  lesson.items.length > 1
                                    ? `P${v.record_part || 1}`
                                    : "RECORD";
                                return (
                                  <div
                                    key={v.id}
                                    className="flex items-center gap-3 rounded-card-sm border border-border bg-veil/30 p-2"
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openPlayer(v, lesson.items)
                                      }
                                      className="group relative w-28 sm:w-40 aspect-video rounded-sm border border-border overflow-hidden shrink-0 bg-ink/5 hover:border-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-halo"
                                      title="Xem video"
                                    >
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={thumb}
                                        alt=""
                                        className="w-full h-full object-cover"
                                      />
                                      <span className="absolute inset-0 flex items-center justify-center bg-ink/25 group-hover:bg-ink/40 transition-colors">
                                        <span className="w-10 h-10 rounded-full bg-indigo text-paper-white border border-border flex items-center justify-center">
                                          <Play className="w-4 h-4 fill-current ml-0.5" />
                                        </span>
                                      </span>
                                    </button>
                                    <div className="min-w-0 flex-1">
                                      <p className="font-mono text-[11px] font-bold text-indigo">
                                        {part}
                                        {!v.is_published && (
                                          <span className="ml-2 text-ink-muted font-normal">
                                            · Ẩn
                                          </span>
                                        )}
                                      </p>
                                      <p className="font-mono text-[10px] text-ink-muted truncate">
                                        {v.youtube_id} · {v.view_count || 0} xem
                                      </p>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openPlayer(v, lesson.items)
                                        }
                                        className="mt-1.5 inline-flex items-center gap-1 font-mono text-[11px] font-bold text-indigo hover:underline"
                                      >
                                        <Play className="w-3 h-3 fill-current" />
                                        Xem video
                                      </button>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => openEdit(v)}
                                        className="p-2 rounded-card-sm border border-border hover:bg-paper-white"
                                        title="Sửa"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => togglePublished(v)}
                                        className="p-2 rounded-card-sm border border-border hover:bg-paper-white"
                                        title={
                                          v.is_published ? "Ẩn" : "Hiện"
                                        }
                                      >
                                        {v.is_published ? (
                                          <Eye className="w-3.5 h-3.5 text-indigo" />
                                        ) : (
                                          <EyeOff className="w-3.5 h-3.5 text-ink-muted" />
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleDelete(v.id, v.title)
                                        }
                                        className="p-2 rounded-card-sm border border-border hover:bg-red-50 text-red-700"
                                        title="Xóa"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Form sửa / thêm 1 record — khớp cột Excel mẫu */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-ink/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-xl bg-paper-white rounded-t-card-lg sm:rounded-card-lg border border-border shadow-editorial max-h-[92dvh] overflow-y-auto">
            <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between sticky top-0 bg-paper-white z-10">
              <div>
                <h3 className="font-display font-bold text-lg text-ink">
                  {editingId ? "Sửa record" : "Thêm 1 record"}
                </h3>
                <p className="font-mono text-[10px] text-ink-muted mt-0.5">
                  Cột giống Excel: Chương · Tiêu đề · Đề · Đáp án · RECORD · Handout
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="w-10 h-10 rounded-card-sm border border-border flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
              {/* CHƯƠNG HỌC */}
              <div className="space-y-2">
                <label className="font-mono text-xs font-bold uppercase text-ink">
                  Chương học *
                </label>
                <div className="inline-flex p-1 rounded-pill border border-border bg-veil gap-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setChapterMode("existing");
                      if (
                        existingChapters.length > 0 &&
                        !existingChapters.includes(form.chapter)
                      ) {
                        setForm((f) => ({
                          ...f,
                          chapter: existingChapters[0],
                        }));
                      }
                    }}
                    disabled={existingChapters.length === 0}
                    className={`px-3 py-1.5 rounded-pill font-mono text-[11px] font-bold disabled:opacity-40 ${
                      chapterMode === "existing"
                        ? "bg-ink text-paper-white"
                        : "text-ink"
                    }`}
                  >
                    Chọn có sẵn
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setChapterMode("new");
                      if (existingChapters.includes(form.chapter)) {
                        setForm((f) => ({ ...f, chapter: "" }));
                      }
                    }}
                    className={`px-3 py-1.5 rounded-pill font-mono text-[11px] font-bold ${
                      chapterMode === "new"
                        ? "bg-ink text-paper-white"
                        : "text-ink"
                    }`}
                  >
                    Thêm chương mới
                  </button>
                </div>
                {chapterMode === "existing" ? (
                  <select
                    required
                    value={form.chapter}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, chapter: e.target.value }))
                    }
                    className="w-full px-3 py-2.5 rounded-card-sm border border-border bg-veil font-sans text-sm"
                  >
                    <option value="" disabled>
                      — Chọn chương —
                    </option>
                    {existingChapters.map((ch) => (
                      <option key={ch} value={ch}>
                        {ch}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    required
                    value={form.chapter}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, chapter: e.target.value }))
                    }
                    className="w-full px-3 py-2.5 rounded-card-sm border border-border bg-veil font-sans text-sm"
                    placeholder="Vd: HÀM SỐ VÀ ĐỒ THỊ"
                  />
                )}
              </div>

              {/* TIÊU ĐỀ BÀI HỌC */}
              <div className="space-y-1.5">
                <label className="font-mono text-xs font-bold uppercase text-ink">
                  Tiêu đề bài học *
                </label>
                <input
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, title: e.target.value }))
                  }
                  className="w-full px-3 py-2.5 rounded-card-sm border border-border bg-veil font-sans text-sm"
                  placeholder="1. ĐƠN ĐIỆU CỰC TRỊ HÀM SỐ"
                />
              </div>

              {/* ĐỀ BÀI · ĐÁP ÁN */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="font-mono text-xs font-bold uppercase text-ink">
                    Đề bài
                  </label>
                  <input
                    value={form.de_bai_url}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, de_bai_url: e.target.value }))
                    }
                    className="w-full px-3 py-2.5 rounded-card-sm border border-border bg-veil font-mono text-xs"
                    placeholder="https://drive.google.com/…"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-mono text-xs font-bold uppercase text-ink">
                    Đáp án
                  </label>
                  <input
                    value={form.dap_an_url}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, dap_an_url: e.target.value }))
                    }
                    className="w-full px-3 py-2.5 rounded-card-sm border border-border bg-veil font-mono text-xs"
                    placeholder="https://drive.google.com/…"
                  />
                </div>
              </div>

              {/* RECORD */}
              <div className="space-y-1.5">
                <label className="font-mono text-xs font-bold uppercase text-ink">
                  Record (YouTube) *
                </label>
                <input
                  required
                  value={form.video_url}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, video_url: e.target.value }))
                  }
                  className="w-full px-3 py-2.5 rounded-card-sm border border-border bg-veil font-mono text-sm"
                  placeholder="https://youtu.be/… hoặc watch?v=…"
                />
              </div>

              {/* HANDOUT */}
              <div className="space-y-1.5">
                <label className="font-mono text-xs font-bold uppercase text-ink">
                  Handout
                </label>
                <input
                  value={form.handout_url}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, handout_url: e.target.value }))
                  }
                  className="w-full px-3 py-2.5 rounded-card-sm border border-border bg-veil font-mono text-xs"
                  placeholder="https://drive.google.com/…"
                />
              </div>

              {/* Nhóm ca (tab Sheet) · Phần P · Khối */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5 sm:col-span-1">
                  <label className="font-mono text-xs font-bold uppercase text-ink">
                    Nhóm ca
                  </label>
                  <input
                    list="program-suggestions"
                    value={form.program}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, program: e.target.value }))
                    }
                    className="w-full px-3 py-2.5 rounded-card-sm border border-border bg-veil font-sans text-sm"
                    placeholder="LỚP 12T1-2"
                  />
                  <datalist id="program-suggestions">
                    {existingPrograms.map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </div>
                <div className="space-y-1.5">
                  <label className="font-mono text-xs font-bold uppercase text-ink">
                    Phần (P)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.record_part}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, record_part: e.target.value }))
                    }
                    className="w-full px-3 py-2.5 rounded-card-sm border border-border bg-veil font-mono text-sm"
                    placeholder="1"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-mono text-xs font-bold uppercase text-ink">
                    Khối
                  </label>
                  <select
                    value={form.grade}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        grade: e.target.value as typeof form.grade,
                      }))
                    }
                    className="w-full px-3 py-2.5 rounded-card-sm border border-border bg-veil font-mono text-sm"
                  >
                    <option value="">Chung</option>
                    <option value="10">10</option>
                    <option value="11">11</option>
                    <option value="12">12</option>
                  </select>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 font-mono text-xs font-bold">
                <input
                  type="checkbox"
                  checked={form.is_published}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, is_published: e.target.checked }))
                  }
                />
                Học sinh được xem
              </label>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="flex-1 py-3 rounded-card-sm border border-border font-mono text-xs font-bold"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-3 rounded-card-sm bg-indigo text-paper-white border border-border font-mono text-xs font-bold disabled:opacity-50"
                >
                  {submitting ? "Đang lưu…" : "Lưu"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import Excel */}
      {showImport && (
        <div className="fixed inset-0 z-50 bg-ink/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-xl bg-paper-white rounded-t-card-lg sm:rounded-card-lg border border-border shadow-editorial max-h-[92dvh] overflow-y-auto">
            <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between sticky top-0 bg-paper-white z-10">
              <h3 className="font-display font-bold text-lg text-ink">
                Import Sheet Record
              </h3>
              <button
                type="button"
                onClick={closeImport}
                className="w-10 h-10 rounded-card-sm border border-border flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-5 space-y-4">
              <ol className="font-sans text-xs text-ink-secondary space-y-1.5 list-decimal list-inside leading-relaxed">
                <li>Google Sheet → File → Tải về → Excel (.xlsx)</li>
                <li>Upload file bên dưới (giữ hyperlink RECORD / Đề / Đáp án)</li>
                <li>
                  Sheet đại (có CHƯƠNG) hoặc sheet ÔN TẬP (không cần CHƯƠNG) — lọc
                  theo khối 10/11/12; ôn tập hiện cuối
                </li>
                <li>Xem trước → thêm mới + đồng bộ đề/đáp án theo youtube_id</li>
              </ol>

              <div className="flex flex-wrap gap-2">
                <a
                  href="/api/videos/template"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-card-sm border border-border bg-veil font-mono text-xs font-bold text-ink"
                >
                  <Download className="w-3.5 h-3.5" />
                  Tải file mẫu
                </a>
                <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-card-sm bg-indigo text-paper-white border border-border font-mono text-xs font-bold cursor-pointer hover:bg-royal">
                  <UploadCloud className="w-3.5 h-3.5" />
                  {importing ? "Đang đọc…" : "Upload Excel"}
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    className="hidden"
                    disabled={importing}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) runPreviewFile(f);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>

              {(previewRows.length > 0 || previewErrors.length > 0) && (
                <div className="space-y-2">
                  <p className="font-mono text-xs font-bold text-ink">
                    Hợp lệ: {previewRows.length}
                    {previewNewCount > 0 ? ` · Mới: ${previewNewCount}` : ""}
                    {previewSkipCount > 0
                      ? ` · Đã có: ${previewSkipCount}`
                      : ""}
                    {previewErrors.length > 0
                      ? ` · Cảnh báo: ${previewErrors.length}`
                      : ""}
                  </p>
                  {previewErrors.length > 0 && (
                    <ul className="text-xs font-mono text-amber-800 space-y-1 max-h-24 overflow-y-auto border border-amber-200 rounded-card-sm p-2 bg-amber-50">
                      {previewErrors.slice(0, 12).map((er, i) => (
                        <li key={i}>
                          Dòng {er.rowNumber}: {er.message}
                        </li>
                      ))}
                    </ul>
                  )}
                  {previewRows.length > 0 && (
                    <div className="max-h-52 overflow-auto border border-border rounded-card-sm">
                      <table className="w-full text-left font-mono text-[11px]">
                        <thead className="bg-veil sticky top-0">
                          <tr>
                            <th className="p-2">TT</th>
                            <th className="p-2">Chương</th>
                            <th className="p-2">Bài</th>
                            <th className="p-2">P</th>
                            <th className="p-2">Nhóm</th>
                          </tr>
                        </thead>
                        <tbody>
                          {previewRows.map((r, i) => (
                            <tr
                              key={`${r.youtube_id}-${i}`}
                              className={`border-t border-border-subtle ${
                                r.already_imported ? "opacity-55 bg-veil/40" : ""
                              }`}
                            >
                              <td className="p-2 whitespace-nowrap">
                                {r.already_imported ? "Đã có" : "Mới"}
                              </td>
                              <td className="p-2 truncate max-w-[120px]">
                                {r.chapter || "—"}
                              </td>
                              <td className="p-2 truncate max-w-[160px]">
                                {r.title}
                              </td>
                              <td className="p-2">{r.record_part ?? "—"}</td>
                              <td className="p-2 truncate max-w-[90px]">
                                {r.program || "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeImport}
                  className="flex-1 py-3 rounded-card-sm border border-border font-mono text-xs font-bold"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  disabled={importing || previewRows.length === 0}
                  onClick={confirmImport}
                  className="flex-1 py-3 rounded-card-sm bg-indigo text-paper-white border border-border font-mono text-xs font-bold disabled:opacity-50"
                >
                  {importing
                    ? "Đang import…"
                    : previewNewCount === 0
                      ? `Đồng bộ ${previewSkipCount} (đề/đáp án)`
                      : previewSkipCount > 0
                        ? `+${previewNewCount} mới · đồng bộ ${previewSkipCount}`
                        : `Thêm ${previewNewCount} mới`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {active && (
        <div
          className="fixed inset-0 z-[60] bg-ink/60 backdrop-blur-sm flex items-stretch sm:items-center justify-center p-0 sm:p-3"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-6xl max-h-[100dvh] sm:max-h-[92vh] flex flex-col bg-paper-white sm:rounded-card-lg border-0 sm:border border-border shadow-editorial overflow-hidden">
            <div className="p-3 sm:p-4 border-b border-border flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0 flex-1 space-y-1">
                {(active.chapter || active.topic) && (
                  <MicroLabel dotColor="indigo">
                    {active.chapter || active.topic}
                  </MicroLabel>
                )}
                <h3 className="font-display font-extrabold text-base sm:text-xl text-ink leading-tight">
                  {active.title}
                </h3>
                {active.program && (
                  <p className="font-mono text-[11px] text-ink-muted">
                    {active.program}
                    {active.grade != null ? ` · K${active.grade}` : ""}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={closePlayer}
                className="w-11 h-11 rounded-card-sm border border-border flex items-center justify-center shrink-0"
                aria-label="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {activeSiblings.length > 1 && (
              <div className="px-3 py-2 border-b border-border bg-veil flex gap-2 overflow-x-auto shrink-0">
                {activeSiblings.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActive(s)}
                    className={`shrink-0 min-h-[40px] px-3.5 rounded-pill font-mono text-xs font-bold border ${
                      s.id === active.id
                        ? "bg-indigo text-paper-white border-indigo"
                        : "bg-paper-white text-ink border-border"
                    }`}
                  >
                    Phần {s.record_part || "·"}
                  </button>
                ))}
              </div>
            )}
            <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
              <aside className="order-2 lg:order-1 w-full lg:w-[17.5rem] shrink-0 border-t lg:border-t-0 lg:border-r border-border p-3 space-y-2 bg-paper-white">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                  Tài liệu
                </p>
                <div className="flex flex-col gap-2">
                  {(
                    [
                      { href: active.de_bai_url, label: "Đề bài" },
                      { href: active.dap_an_url, label: "Đáp án" },
                      { href: active.handout_url, label: "Handout" },
                    ] as const
                  ).map((item) =>
                    item.href ? (
                      <a
                        key={item.label}
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-between gap-1.5 min-h-[40px] w-full px-3 py-2 rounded-pill border border-border bg-veil font-mono text-[11px] font-bold text-indigo hover:bg-indigo hover:text-paper-white hover:border-indigo"
                      >
                        {item.label}
                      </a>
                    ) : (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          window.alert(
                            `${item.label} đang cập nhật. Thầy sẽ bổ sung link sớm.`
                          );
                        }}
                        className="inline-flex items-center justify-between gap-1.5 min-h-[40px] w-full px-3 py-2 rounded-pill border border-border bg-veil/60 font-mono text-[11px] font-bold text-ink-muted"
                        title="Đang cập nhật"
                      >
                        {item.label}
                        <span className="text-[9px] uppercase tracking-wide opacity-80">
                          Soon
                        </span>
                      </button>
                    )
                  )}
                </div>
              </aside>
              <div className="order-1 lg:order-2 flex-1 min-w-0 min-h-0 bg-ink flex items-center justify-center p-0 sm:p-2">
                <div className="relative w-full aspect-video max-h-full bg-ink">
                  <iframe
                    key={active.id}
                    title={active.title}
                    src={`${toEmbedUrl(
                      active.youtube_id ||
                        extractYoutubeId(active.video_url) ||
                        ""
                    )}?playsinline=1&rel=0`}
                    className="absolute inset-0 h-full w-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
