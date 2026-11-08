"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ExternalLink,
  FileText,
  Search,
  Star,
  Video,
  X,
} from "lucide-react";
import { MicroLabel } from "@/components/ui/MicroLabel";
import {
  extractYoutubeId,
  groupVideosByChapter,
  toEmbedUrl,
  toThumbnailUrl,
} from "@/lib/video-helpers";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";

export interface PortalVideo {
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
  is_featured: boolean;
  thumbnail_url?: string;
  watched_today?: boolean;
}

interface VideoLibraryProps {
  initialVideoId?: string | null;
  onClearDeepLink?: () => void;
  onPlayerOpenChange?: (open: boolean) => void;
}

function MaterialLink({
  href,
  label,
}: {
  href: string | null | undefined;
  label: string;
}) {
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-card-sm border border-border bg-veil font-mono text-[10px] font-bold text-indigo hover:border-indigo"
      onClick={(e) => e.stopPropagation()}
    >
      <FileText className="w-3 h-3" />
      {label}
      <ExternalLink className="w-3 h-3 opacity-60" />
    </a>
  );
}

export default function VideoLibrary({
  initialVideoId,
  onClearDeepLink,
  onPlayerOpenChange,
}: VideoLibraryProps) {
  const [videos, setVideos] = useState<PortalVideo[]>([]);
  const [chapters, setChapters] = useState<string[]>([]);
  const [programs, setPrograms] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [grade, setGrade] = useState<"all" | "10" | "11" | "12">("all");
  const [chapter, setChapter] = useState<string>("all");
  const [program, setProgram] = useState<string>("all");
  const [active, setActive] = useState<PortalVideo | null>(null);

  useBodyScrollLock(!!active);

  useEffect(() => {
    onPlayerOpenChange?.(!!active);
  }, [active, onPlayerOpenChange]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (grade !== "all") params.set("grade", grade);
      if (chapter !== "all") params.set("topic", chapter);
      if (program !== "all") params.set("program", program);
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/videos?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setVideos(data.videos || []);
        setChapters(data.chapters || data.topics || []);
        setPrograms(data.programs || []);
      }
    } catch (err) {
      console.error("VideoLibrary load:", err);
    } finally {
      setLoading(false);
    }
  }, [grade, chapter, program, q]);

  useEffect(() => {
    const t = setTimeout(load, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  useEffect(() => {
    if (!initialVideoId || videos.length === 0) return;
    const found = videos.find((v) => v.id === initialVideoId);
    if (found) {
      setActive(found);
      recordView(found.id);
    } else {
      fetch(`/api/videos/${initialVideoId}`)
        .then((r) => r.json())
        .then((data) => {
          if (data.video) {
            setActive(data.video);
            recordView(data.video.id);
          }
        })
        .catch(() => {});
    }
  }, [initialVideoId, videos]);

  const grouped = useMemo(() => groupVideosByChapter(videos), [videos]);

  async function recordView(id: string) {
    try {
      await fetch(`/api/videos/${id}/view`, { method: "POST" });
    } catch {
      /* ignore */
    }
  }

  const openPlayer = (v: PortalVideo) => {
    setActive(v);
    recordView(v.id);
  };

  const closePlayer = () => {
    setActive(null);
    onClearDeepLink?.();
  };

  return (
    <section id="portal-videos" className="space-y-4 scroll-mt-20 sm:scroll-mt-8">
      <div>
        <h2 className="font-display font-extrabold text-lg sm:text-xl text-ink flex items-center gap-2">
          <Video className="w-5 h-5 text-indigo shrink-0" />
          Bài giảng · Record
        </h2>
        <p className="font-sans text-sm text-ink-secondary mt-0.5">
          Theo chương Sheet thầy — RECORD YouTube + Đề bài / Đáp án / Handout.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm bài / chương..."
            className="w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-card-sm border border-border bg-paper-white font-sans text-base"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {(["all", "10", "11", "12"] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGrade(g)}
              className={`touch-target shrink-0 px-3 py-2 rounded-pill font-mono text-xs font-bold border transition-colors ${
                grade === g
                  ? "bg-ink text-paper-white border-ink"
                  : "bg-veil text-ink border-border"
              }`}
            >
              {g === "all" ? "Tất cả khối" : `Khối ${g}`}
            </button>
          ))}
        </div>

        {programs.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setProgram("all")}
              className={`shrink-0 px-3 py-2 rounded-pill font-mono text-xs font-bold border ${
                program === "all"
                  ? "bg-indigo text-paper-white border-border"
                  : "bg-paper-white text-ink border-border"
              }`}
            >
              Mọi nhóm ca
            </button>
            {programs.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setProgram(p)}
                className={`shrink-0 px-3 py-2 rounded-pill font-mono text-xs font-bold border whitespace-nowrap ${
                  program === p
                    ? "bg-indigo text-paper-white border-border"
                    : "bg-paper-white text-ink border-border"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        )}

        {chapters.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setChapter("all")}
              className={`shrink-0 px-3 py-2 rounded-pill font-mono text-xs font-bold border ${
                chapter === "all"
                  ? "bg-royal text-paper-white border-border"
                  : "bg-paper-white text-ink border-border"
              }`}
            >
              Mọi chương
            </button>
            {chapters.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setChapter(c)}
                className={`shrink-0 px-3 py-2 rounded-pill font-mono text-xs font-bold border whitespace-nowrap max-w-[220px] truncate ${
                  chapter === c
                    ? "bg-royal text-paper-white border-border"
                    : "bg-paper-white text-ink border-border"
                }`}
                title={c}
              >
                {c}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="p-8 text-center bg-paper-white rounded-card border border-border font-mono text-xs text-ink-muted">
          Đang tải bài giảng...
        </div>
      ) : videos.length === 0 ? (
        <div className="p-8 text-center bg-paper-white rounded-card border border-border">
          <Video className="w-10 h-10 text-ink-muted mx-auto mb-2" />
          <h3 className="font-display font-bold text-base text-ink">
            Chưa có bài giảng
          </h3>
          <p className="font-sans text-xs text-ink-secondary mt-1">
            Import Sheet Record của Thầy để hiện danh sách tại đây.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {grouped.map((block) => (
            <div key={block.chapter} className="space-y-3">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-indigo border-b border-border pb-2">
                {block.chapter}
              </h3>
              <div className="space-y-3">
                {block.lessons.map((lesson) => {
                  const head = lesson.items[0];
                  return (
                    <div
                      key={lesson.key}
                      className="rounded-card border border-border bg-paper-white p-3 sm:p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap gap-1.5">
                            {head.program && (
                              <MicroLabel dotColor="indigo">{head.program}</MicroLabel>
                            )}
                            <MicroLabel dotColor="lime">
                              {head.grade ? `K${head.grade}` : "Chung"}
                            </MicroLabel>
                          </div>
                          <h4 className="font-display font-bold text-sm sm:text-base text-ink leading-snug">
                            {lesson.title}
                          </h4>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <MaterialLink href={head.de_bai_url} label="Đề bài" />
                          <MaterialLink href={head.dap_an_url} label="Đáp án" />
                          <MaterialLink href={head.handout_url} label="Handout" />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {lesson.items.map((v) => {
                          const yid =
                            v.youtube_id || extractYoutubeId(v.video_url) || "";
                          const thumb = v.thumbnail_url || toThumbnailUrl(yid);
                          const partLabel =
                            lesson.items.length > 1
                              ? `RECORD P${v.record_part || 1}`
                              : "RECORD";
                          return (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => openPlayer(v)}
                              className="text-left rounded-card-sm border border-border overflow-hidden hover:border-indigo transition-colors active:scale-[0.99] bg-veil/40"
                            >
                              <div className="relative aspect-video bg-veil">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={thumb}
                                  alt=""
                                  className="w-full h-full object-cover"
                                />
                                <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-pill bg-ink/85 text-paper-white font-mono text-[10px] font-bold">
                                  {partLabel}
                                </span>
                                {v.is_featured && (
                                  <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-pill bg-indigo text-paper-white font-mono text-[10px] font-bold">
                                    <Star className="w-3 h-3" />
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {active && (
        <div className="fixed inset-0 z-[60] bg-ink/70 backdrop-blur-sm flex items-stretch sm:items-center justify-center p-0 sm:p-4">
          <div className="portal-modal-sheet w-full max-w-3xl max-h-[100dvh] sm:max-h-[92vh] flex flex-col bg-paper-white sm:rounded-card-lg border-0 sm:border border-border shadow-editorial overflow-hidden">
            <div className="p-3 sm:p-4 border-b border-border flex items-start justify-between gap-3 shrink-0 pt-[max(0.75rem,env(safe-area-inset-top))]">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <MicroLabel dotColor="indigo">
                    {active.grade ? `Khối ${active.grade}` : "Chung"}
                  </MicroLabel>
                  {(active.chapter || active.topic) && (
                    <span className="font-mono text-[10px] text-ink-muted truncate">
                      {active.chapter || active.topic}
                    </span>
                  )}
                  {active.record_part != null && (
                    <span className="font-mono text-[10px] font-bold text-indigo">
                      P{active.record_part}
                    </span>
                  )}
                </div>
                <h3 className="font-display font-bold text-base sm:text-lg text-ink leading-tight">
                  {active.title}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  <MaterialLink href={active.de_bai_url} label="Đề bài" />
                  <MaterialLink href={active.dap_an_url} label="Đáp án" />
                  <MaterialLink href={active.handout_url} label="Handout" />
                </div>
              </div>
              <button
                type="button"
                onClick={closePlayer}
                className="touch-target w-11 h-11 rounded-card-sm border border-border flex items-center justify-center shrink-0"
                aria-label="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-ink aspect-video w-full shrink-0">
              <iframe
                title={active.title}
                src={`${toEmbedUrl(
                  active.youtube_id || extractYoutubeId(active.video_url) || ""
                )}?playsinline=1&rel=0`}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
