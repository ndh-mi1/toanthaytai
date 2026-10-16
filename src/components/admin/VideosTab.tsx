"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Pencil,
  Plus,
  Star,
  Trash2,
  UploadCloud,
  Video,
  X,
} from "lucide-react";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { AdminSectionHeader } from "@/components/admin/AdminSectionHeader";
import {
  extractYoutubeId,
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
  order_index: number;
  is_published: boolean;
  is_featured: boolean;
  thumbnail_url?: string;
  view_count?: number;
}

const emptyForm = {
  title: "",
  video_url: "",
  description: "",
  grade: "" as "" | "10" | "11" | "12",
  topic: "",
  order_index: "0",
  is_published: true,
  is_featured: false,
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
  const [importMode, setImportMode] = useState<"insert" | "upsert">("insert");
  const [tsv, setTsv] = useState("");
  const [previewRows, setPreviewRows] = useState<VideoImportRow[]>([]);
  const [previewErrors, setPreviewErrors] = useState<
    { rowNumber: number; message: string }[]
  >([]);
  const [importing, setImporting] = useState(false);

  const previewId = useMemo(
    () => extractYoutubeId(form.video_url),
    [form.video_url]
  );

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

  useBodyScrollLock(showForm || showImport);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEdit = (v: VideoRow) => {
    setEditingId(v.id);
    setForm({
      title: v.title,
      video_url: v.video_url,
      description: v.description || "",
      grade: v.grade ? (String(v.grade) as "10" | "11" | "12") : "",
      topic: v.topic || "",
      order_index: String(v.order_index ?? 0),
      is_published: v.is_published,
      is_featured: v.is_featured,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMsg(null);
    try {
      const payload = {
        title: form.title.trim(),
        video_url: form.video_url.trim(),
        description: form.description.trim() || null,
        grade: form.grade || null,
        topic: form.topic.trim() || null,
        order_index: parseInt(form.order_index, 10) || 0,
        is_published: form.is_published,
        is_featured: form.is_featured,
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
        text: editingId ? "Đã cập nhật video." : "Đã thêm video mới.",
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
    if (!confirm(`Xóa video «${title}»?`)) return;
    try {
      const res = await fetch(`/api/videos/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Xóa thất bại");
      setMsg({ type: "success", text: "Đã xóa video." });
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

  const runPreview = async (source: "tsv" | "file", file?: File) => {
    setImporting(true);
    setMsg(null);
    try {
      let res: Response;
      if (source === "file" && file) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("preview", "true");
        fd.append("mode", importMode);
        res = await fetch("/api/videos/import", { method: "POST", body: fd });
      } else {
        res = await fetch("/api/videos/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ preview: true, tsv, mode: importMode }),
        });
      }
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
          mode: importMode,
          rows: previewRows.map((r) => ({
            title: r.title,
            youtube_url: r.youtube_url,
            grade: r.grade ?? "",
            topic: r.topic ?? "",
            order_index: r.order_index,
            description: r.description ?? "",
            is_published: r.is_published,
            is_featured: r.is_featured,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Import thất bại");
      setMsg({
        type: "success",
        text: `Import xong: +${data.inserted || 0} mới, cập nhật ${data.updated || 0}.`,
      });
      setShowImport(false);
      setTsv("");
      setPreviewRows([]);
      setPreviewErrors([]);
      await loadVideos();
    } catch (err: any) {
      setMsg({ type: "error", text: err.message });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        label="Video bài giảng"
        title="Kho dùng chung"
        description="Nhúng YouTube (Unlisted/Public). Import từ Google Sheet hoặc Excel mẫu — mọi học sinh đã đăng nhập đều xem được."
        dotColor="lime"
        actions={
          <>
            <a
              href="/api/videos/template"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-card-sm border border-border bg-paper-white hover:bg-veil font-mono text-xs font-bold text-ink"
            >
              <Download className="w-3.5 h-3.5" />
              Tải mẫu
            </a>
            <button
              type="button"
              onClick={() => setShowImport(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-card-sm border border-border bg-veil hover:bg-paper-white font-mono text-xs font-bold text-ink"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Import Sheet
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="group inline-flex items-center gap-3 bg-indigo hover:bg-royal text-paper-white border border-border font-sans font-semibold text-sm pl-5 pr-2 py-2.5 rounded-pill transition-all duration-150 shadow-editorial whitespace-nowrap"
            >
              <span>Thêm video</span>
              <span className="w-8 h-8 rounded-full bg-paper-white text-indigo flex items-center justify-center transition-transform duration-150 group-hover:rotate-90">
                <Plus className="w-4 h-4 stroke-[3]" />
              </span>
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
          <p className="font-mono text-xs text-ink-muted uppercase">Đang tải kho video...</p>
        </div>
      ) : videos.length === 0 ? (
        <div className="p-12 text-center bg-paper-white rounded-card-lg border border-border">
          <Video className="w-10 h-10 text-ink-muted mx-auto mb-3" />
          <h3 className="font-display font-bold text-lg text-ink">Chưa có video</h3>
          <p className="font-sans text-xs text-ink-secondary mt-1 max-w-sm mx-auto">
            Tải mẫu Excel / copy từ Google Sheet rồi Import, hoặc thêm từng video.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setShowImport(true)}
              className="px-4 py-2 rounded-pill border border-border bg-veil font-mono text-xs font-bold"
            >
              Import Sheet
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="px-4 py-2 rounded-pill bg-indigo text-paper-white font-mono text-xs font-bold border border-border hover:bg-royal"
            >
              Thêm video ngay
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {videos.map((v) => {
            const thumb =
              v.thumbnail_url ||
              toThumbnailUrl(v.youtube_id || extractYoutubeId(v.video_url) || "");
            return (
              <div
                key={v.id}
                className="rounded-card border border-border bg-paper-white overflow-hidden flex flex-col"
              >
                <div className="relative aspect-video bg-veil">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={thumb}
                    alt={v.title}
                    className="w-full h-full object-cover"
                  />
                  {v.is_featured && (
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-pill bg-indigo text-paper-white font-mono text-[10px] font-bold">
                      <Star className="w-3 h-3" />
                      Nổi bật
                    </span>
                  )}
                  {!v.is_published && (
                    <span className="absolute top-2 right-2 px-2 py-0.5 rounded-pill bg-ink/80 text-paper-white font-mono text-[10px] font-bold">
                      Ẩn
                    </span>
                  )}
                </div>
                <div className="p-4 flex flex-col gap-3 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <MicroLabel dotColor={v.grade === 12 ? "orange" : "lime"}>
                      {v.grade ? `Khối ${v.grade}` : "Chung"}
                    </MicroLabel>
                    {v.topic && (
                      <span className="font-mono text-[10px] text-ink-muted border border-border-subtle px-2 py-0.5 rounded-pill">
                        {v.topic}
                      </span>
                    )}
                    <span className="font-mono text-[10px] text-ink-muted ml-auto">
                      #{v.order_index} · {v.view_count || 0} lượt xem
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-base text-ink line-clamp-2">
                    {v.title}
                  </h3>
                  <div className="mt-auto flex items-center gap-1.5 pt-2 border-t border-border-subtle">
                    <button
                      type="button"
                      onClick={() => openEdit(v)}
                      className="flex-1 inline-flex items-center justify-center gap-1 py-2 rounded-card-sm border border-border font-mono text-xs font-bold hover:bg-veil"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => togglePublished(v)}
                      className="px-2.5 py-2 rounded-card-sm border border-border hover:bg-veil"
                      title={v.is_published ? "Ẩn" : "Hiện"}
                    >
                      {v.is_published ? (
                        <Eye className="w-4 h-4 text-indigo" />
                      ) : (
                        <EyeOff className="w-4 h-4 text-ink-muted" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(v.id, v.title)}
                      className="px-2.5 py-2 rounded-card-sm border border-border hover:bg-red-50 text-red-700"
                      title="Xóa"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal form */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-ink/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg bg-paper-white rounded-t-card-lg sm:rounded-card-lg border border-border shadow-editorial max-h-[92dvh] overflow-y-auto">
            <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between sticky top-0 bg-paper-white">
              <h3 className="font-display font-bold text-lg text-ink">
                {editingId ? "Sửa video" : "Thêm video"}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="w-10 h-10 rounded-card-sm border border-border flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="font-mono text-xs font-bold uppercase text-ink">
                  Tiêu đề *
                </label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-card-sm border border-border bg-veil font-sans text-sm"
                  placeholder="Bài 1 - Tính đơn điệu"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-mono text-xs font-bold uppercase text-ink">
                  Link YouTube *
                </label>
                <input
                  required
                  value={form.video_url}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, video_url: e.target.value }))
                  }
                  className="w-full px-3 py-2.5 rounded-card-sm border border-border bg-veil font-mono text-sm"
                  placeholder="https://youtu.be/... hoặc watch?v="
                />
                <p className="font-sans text-[11px] text-ink-muted">
                  Đặt video Unlisted trên YouTube rồi dán link. Hệ thống chỉ nhúng iframe.
                </p>
              </div>
              {previewId && (
                <div className="rounded-card-sm overflow-hidden border border-border aspect-video bg-ink">
                  <iframe
                    title="Preview"
                    src={toEmbedUrl(previewId)}
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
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
                    <option value="">Chung (mọi khối)</option>
                    <option value="10">10</option>
                    <option value="11">11</option>
                    <option value="12">12</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="font-mono text-xs font-bold uppercase text-ink">
                    Thứ tự
                  </label>
                  <input
                    type="number"
                    value={form.order_index}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, order_index: e.target.value }))
                    }
                    className="w-full px-3 py-2.5 rounded-card-sm border border-border bg-veil font-mono text-sm"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="font-mono text-xs font-bold uppercase text-ink">
                  Chủ đề
                </label>
                <input
                  value={form.topic}
                  onChange={(e) => setForm((f) => ({ ...f, topic: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-card-sm border border-border bg-veil font-sans text-sm"
                  placeholder="Đạo hàm · HSA · Casio"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-mono text-xs font-bold uppercase text-ink">
                  Mô tả
                </label>
                <textarea
                  value={form.description}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, description: e.target.value }))
                  }
                  rows={2}
                  className="w-full px-3 py-2.5 rounded-card-sm border border-border bg-veil font-sans text-sm"
                />
              </div>
              <div className="flex items-center gap-4">
                <label className="inline-flex items-center gap-2 font-mono text-xs font-bold">
                  <input
                    type="checkbox"
                    checked={form.is_published}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, is_published: e.target.checked }))
                    }
                  />
                  Đăng (học sinh thấy)
                </label>
                <label className="inline-flex items-center gap-2 font-mono text-xs font-bold">
                  <input
                    type="checkbox"
                    checked={form.is_featured}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, is_featured: e.target.checked }))
                    }
                  />
                  Nổi bật
                </label>
              </div>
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
                  {submitting ? "Đang lưu..." : "Lưu video"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import wizard */}
      {showImport && (
        <div className="fixed inset-0 z-50 bg-ink/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-2xl bg-paper-white rounded-t-card-lg sm:rounded-card-lg border border-border shadow-editorial max-h-[92dvh] overflow-y-auto">
            <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between sticky top-0 bg-paper-white z-10">
              <h3 className="font-display font-bold text-lg text-ink">
                Import từ Sheet / Excel
              </h3>
              <button
                type="button"
                onClick={() => setShowImport(false)}
                className="w-10 h-10 rounded-card-sm border border-border flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-5 space-y-4">
              <p className="font-sans text-xs text-ink-secondary">
                Copy cả khối (kèm dòng header) từ Google Sheet → dán vào ô dưới. Hoặc tải file
                Excel mẫu, điền rồi upload.
              </p>

              <div className="flex flex-wrap gap-3 items-center">
                <label className="inline-flex items-center gap-2 font-mono text-xs font-bold">
                  <input
                    type="radio"
                    checked={importMode === "insert"}
                    onChange={() => setImportMode("insert")}
                  />
                  Thêm mới
                </label>
                <label className="inline-flex items-center gap-2 font-mono text-xs font-bold">
                  <input
                    type="radio"
                    checked={importMode === "upsert"}
                    onChange={() => setImportMode("upsert")}
                  />
                  Đồng bộ theo youtube_id
                </label>
                <a
                  href="/api/videos/template"
                  className="ml-auto inline-flex items-center gap-1 text-xs font-mono font-bold text-indigo underline"
                >
                  <Download className="w-3.5 h-3.5" />
                  Tải mẫu
                </a>
              </div>

              <textarea
                value={tsv}
                onChange={(e) => setTsv(e.target.value)}
                rows={6}
                placeholder={"title\tyoutube_url\tgrade\ttopic\nBài 1\thttps://youtu.be/...\t12\tĐạo hàm"}
                className="w-full px-3 py-2.5 rounded-card-sm border border-border bg-veil font-mono text-xs"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={importing || !tsv.trim()}
                  onClick={() => runPreview("tsv")}
                  className="px-4 py-2.5 rounded-card-sm border border-border bg-veil font-mono text-xs font-bold disabled:opacity-50"
                >
                  Xem trước (dán)
                </button>
                <label className="px-4 py-2.5 rounded-card-sm border border-border bg-paper-white font-mono text-xs font-bold cursor-pointer inline-flex items-center gap-1.5">
                  <UploadCloud className="w-3.5 h-3.5" />
                  Upload Excel
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) runPreview("file", f);
                    }}
                  />
                </label>
              </div>

              {(previewRows.length > 0 || previewErrors.length > 0) && (
                <div className="space-y-2">
                  <p className="font-mono text-xs font-bold text-ink">
                    Hợp lệ: {previewRows.length} · Lỗi: {previewErrors.length}
                  </p>
                  {previewErrors.length > 0 && (
                    <ul className="text-xs font-mono text-red-700 space-y-1 max-h-28 overflow-y-auto border border-red-200 rounded-card-sm p-2 bg-red-50">
                      {previewErrors.map((er, i) => (
                        <li key={i}>
                          Dòng {er.rowNumber}: {er.message}
                        </li>
                      ))}
                    </ul>
                  )}
                  {previewRows.length > 0 && (
                    <div className="max-h-48 overflow-auto border border-border rounded-card-sm">
                      <table className="w-full text-left font-mono text-[11px]">
                        <thead className="bg-veil sticky top-0">
                          <tr>
                            <th className="p-2">#</th>
                            <th className="p-2">Tiêu đề</th>
                            <th className="p-2">ID</th>
                            <th className="p-2">Khối</th>
                            <th className="p-2">Chủ đề</th>
                          </tr>
                        </thead>
                        <tbody>
                          {previewRows.map((r) => (
                            <tr key={r.rowNumber} className="border-t border-border-subtle">
                              <td className="p-2">{r.rowNumber}</td>
                              <td className="p-2">{r.title}</td>
                              <td className="p-2">{r.youtube_id}</td>
                              <td className="p-2">{r.grade ?? "—"}</td>
                              <td className="p-2">{r.topic ?? "—"}</td>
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
                  onClick={() => setShowImport(false)}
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
                  {importing ? "Đang import..." : `Xác nhận import (${previewRows.length})`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
