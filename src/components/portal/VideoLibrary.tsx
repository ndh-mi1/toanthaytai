"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  FileText,
  Play,
  Search,
  Video,
  X,
} from "lucide-react";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { PortalSectionHeader } from "@/components/portal/PortalSectionHeader";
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

type GradeFilter = "all" | "10" | "11" | "12";

function MaterialChip({
  href,
  label,
  tone = "default",
}: {
  href: string | null | undefined;
  label: string;
  tone?: "default" | "soft";
}) {
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-pill border font-mono text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-halo focus-visible:ring-offset-2 ${
        tone === "soft"
          ? "border-border bg-paper-white text-ink hover:border-indigo hover:text-indigo"
          : "border-border bg-veil text-indigo hover:bg-indigo hover:text-paper-white hover:border-indigo"
      }`}
    >
      <FileText className="w-3.5 h-3.5 shrink-0" />
      {label}
      <ExternalLink className="w-3 h-3 opacity-50 shrink-0" />
    </a>
  );
}

function FilterChip({
  active,
  onClick,
  children,
  variant = "ink",
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  variant?: "ink" | "indigo";
}) {
  const activeCls =
    variant === "indigo"
      ? "bg-indigo text-paper-white border-indigo"
      : "bg-ink text-paper-white border-ink";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`touch-target shrink-0 px-3.5 py-2 rounded-pill font-mono text-xs font-bold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-halo focus-visible:ring-offset-2 ${
        active ? activeCls : "bg-paper-white text-ink border-border hover:border-indigo"
      }`}
    >
      {children}
    </button>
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
  const [grade, setGrade] = useState<GradeFilter>("all");
  const [chapter, setChapter] = useState<string>("all");
  const [program, setProgram] = useState<string>("all");
  const [openChapters, setOpenChapters] = useState<Set<string>>(new Set());
  const [active, setActive] = useState<PortalVideo | null>(null);
  const [activeSiblings, setActiveSiblings] = useState<PortalVideo[]>([]);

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
    const t = setTimeout(load, q ? 280 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  const grouped = useMemo(() => groupVideosByChapter(videos), [videos]);

  // Mở chương đầu + chương đang lọc
  useEffect(() => {
    if (grouped.length === 0) return;
    setOpenChapters((prev) => {
      const next = new Set(prev);
      if (chapter !== "all") next.add(chapter);
      else if (next.size === 0) next.add(grouped[0].chapter);
      return next;
    });
  }, [grouped, chapter]);

  const lessonCount = useMemo(
    () => grouped.reduce((n, g) => n + g.lessons.length, 0),
    [grouped]
  );

  async function recordView(id: string) {
    try {
      await fetch(`/api/videos/${id}/view`, { method: "POST" });
    } catch {
      /* ignore */
    }
  }

  const openPlayer = (v: PortalVideo, siblings?: PortalVideo[]) => {
    setActive(v);
    setActiveSiblings(siblings && siblings.length > 1 ? siblings : [v]);
    recordView(v.id);
  };

  const closePlayer = () => {
    setActive(null);
    setActiveSiblings([]);
    onClearDeepLink?.();
  };

  useEffect(() => {
    if (!initialVideoId) return;
    const found = videos.find((v) => v.id === initialVideoId);
    if (found) {
      const block = grouped.find((g) =>
        g.lessons.some((l) => l.items.some((i) => i.id === found.id))
      );
      const lesson = block?.lessons.find((l) =>
        l.items.some((i) => i.id === found.id)
      );
      openPlayer(found, lesson?.items);
      return;
    }
    if (videos.length === 0 && !loading) {
      fetch(`/api/videos/${initialVideoId}`)
        .then((r) => r.json())
        .then((data) => {
          if (data.video) openPlayer(data.video, [data.video]);
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialVideoId, videos, loading]);

  const toggleChapter = (name: string) => {
    setOpenChapters((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const expandAll = () => {
    setOpenChapters(new Set(grouped.map((g) => g.chapter)));
  };

  const collapseAll = () => {
    setOpenChapters(new Set());
  };

  const hasFilters =
    grade !== "all" || chapter !== "all" || program !== "all" || q.trim().length > 0;

  const clearFilters = () => {
    setGrade("all");
    setChapter("all");
    setProgram("all");
    setQ("");
  };

  return (
    <section id="portal-videos" className="scroll-mt-20 sm:scroll-mt-8">
      <PortalSectionHeader
        label="Học trên video"
        title="Bài giảng"
        description="Chọn chương → mở bài → bấm Phát. Có đề bài, đáp án và handout cạnh video."
        dotColor="indigo"
        actions={
          !loading && videos.length > 0 ? (
            <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-ink-muted">
              <span className="px-2.5 py-1 rounded-pill bg-veil border border-border text-ink">
                {lessonCount} bài
              </span>
              <span className="px-2.5 py-1 rounded-pill bg-veil border border-border text-ink">
                {videos.length} record
              </span>
            </div>
          ) : undefined
        }
      />

      {/* Toolbar lọc */}
      <div className="sticky top-[3.25rem] sm:top-2 z-30 mb-5 -mx-0.5 px-0.5">
        <div className="rounded-card border border-border bg-paper-white/95 backdrop-blur-md shadow-sm p-3 sm:p-4 space-y-3">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted pointer-events-none" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm tên bài hoặc chương…"
              className="w-full min-h-[48px] pl-11 pr-3 py-2.5 rounded-card-sm border border-border bg-veil font-sans text-base text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-halo focus:ring-offset-1 focus:bg-paper-white"
              aria-label="Tìm bài giảng"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
            <div className="flex gap-2 overflow-x-auto pb-0.5 -mx-0.5 px-0.5">
              {(["all", "10", "11", "12"] as const).map((g) => (
                <FilterChip
                  key={g}
                  active={grade === g}
                  onClick={() => setGrade(g)}
                >
                  {g === "all" ? "Mọi khối" : `Khối ${g}`}
                </FilterChip>
              ))}
            </div>

            <div className="flex flex-1 flex-col sm:flex-row gap-2 min-w-0">
              {programs.length > 0 && (
                <label className="flex-1 min-w-0">
                  <span className="sr-only">Nhóm ca</span>
                  <select
                    value={program}
                    onChange={(e) => setProgram(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-card-sm border border-border bg-veil font-mono text-xs font-bold text-ink focus:outline-none focus:ring-2 focus:ring-halo"
                  >
                    <option value="all">Mọi nhóm ca</option>
                    {programs.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {chapters.length > 0 && (
                <label className="flex-[1.4] min-w-0">
                  <span className="sr-only">Chương</span>
                  <select
                    value={chapter}
                    onChange={(e) => setChapter(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-card-sm border border-border bg-veil font-mono text-xs font-bold text-ink focus:outline-none focus:ring-2 focus:ring-halo"
                  >
                    <option value="all">Mọi chương</option>
                    {chapters.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </div>

          {hasFilters && (
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-border-subtle">
              <p className="font-sans text-xs text-ink-secondary">
                Đang lọc kết quả
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="font-mono text-[11px] font-bold text-indigo hover:text-royal underline-offset-2 hover:underline"
              >
                Xóa bộ lọc
              </button>
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Đang tải">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 rounded-card border border-border bg-veil animate-pulse"
            />
          ))}
        </div>
      ) : videos.length === 0 ? (
        <div className="relative overflow-hidden rounded-card-lg border border-border bg-paper-white p-8 sm:p-10 text-center">
          <div className="absolute -top-8 -right-8 w-40 h-40 rounded-full bg-halo/20 blur-2xl pointer-events-none" />
          <div className="relative z-10 space-y-3 max-w-sm mx-auto">
            <div className="w-14 h-14 mx-auto rounded-full bg-veil border border-border flex items-center justify-center">
              <Video className="w-7 h-7 text-indigo" />
            </div>
            <h3 className="font-display font-extrabold text-lg text-ink">
              {hasFilters ? "Không thấy bài phù hợp" : "Chưa có bài giảng"}
            </h3>
            <p className="font-sans text-sm text-ink-secondary leading-relaxed">
              {hasFilters
                ? "Thử xóa bộ lọc hoặc đổi từ khóa tìm kiếm."
                : "Khi Thầy đăng record, danh sách sẽ hiện tại đây."}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-pill bg-indigo text-paper-white font-mono text-xs font-bold border border-border hover:bg-royal"
              >
                Xóa bộ lọc
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-muted">
              {grouped.length} chương
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={expandAll}
                className="font-mono text-[11px] font-bold text-indigo hover:underline"
              >
                Mở hết
              </button>
              <button
                type="button"
                onClick={collapseAll}
                className="font-mono text-[11px] font-bold text-ink-muted hover:text-ink hover:underline"
              >
                Thu gọn
              </button>
            </div>
          </div>

          {grouped.map((block) => {
            const isOpen = openChapters.has(block.chapter);
            const nLessons = block.lessons.length;
            const nRecords = block.lessons.reduce(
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
                  aria-expanded={isOpen}
                  className="w-full flex items-center gap-3 p-4 sm:px-5 text-left hover:bg-veil/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-halo"
                >
                  <span
                    className={`w-9 h-9 shrink-0 rounded-full border border-border flex items-center justify-center transition-colors ${
                      isOpen ? "bg-indigo text-paper-white border-indigo" : "bg-veil text-indigo"
                    }`}
                  >
                    <BookOpen className="w-4 h-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display font-extrabold text-base sm:text-lg text-ink leading-snug">
                      {block.chapter}
                    </span>
                    <span className="font-mono text-[11px] text-ink-muted">
                      {nLessons} bài · {nRecords} record
                    </span>
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 text-ink-muted shrink-0 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {isOpen && (
                  <ul className="border-t border-border divide-y divide-border-subtle">
                    {block.lessons.map((lesson, idx) => {
                      const head = lesson.items[0];
                      const multi = lesson.items.length > 1;
                      return (
                        <li
                          key={lesson.key}
                          className="p-4 sm:px-5 sm:py-4 bg-paper-white hover:bg-veil/40 transition-colors"
                        >
                          <div className="flex gap-3 sm:gap-4">
                            <span className="hidden sm:flex w-8 h-8 shrink-0 rounded-card-sm bg-veil border border-border items-center justify-center font-mono text-xs font-bold text-ink-muted">
                              {idx + 1}
                            </span>
                            <div className="min-w-0 flex-1 space-y-3">
                              <div className="space-y-1.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="sm:hidden font-mono text-[10px] font-bold text-ink-muted">
                                    #{idx + 1}
                                  </span>
                                  {head.program && (
                                    <MicroLabel dotColor="indigo">
                                      {head.program}
                                    </MicroLabel>
                                  )}
                                  {head.grade != null && (
                                    <MicroLabel dotColor="halo">
                                      Khối {head.grade}
                                    </MicroLabel>
                                  )}
                                  {lesson.items.some((v) => v.watched_today) && (
                                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-success">
                                      <CheckCircle2 className="w-3 h-3" />
                                      Đã xem hôm nay
                                    </span>
                                  )}
                                </div>
                                <h4 className="font-display font-bold text-[15px] sm:text-base text-ink leading-snug">
                                  {lesson.title}
                                </h4>
                              </div>

                              {(head.de_bai_url ||
                                head.dap_an_url ||
                                head.handout_url) && (
                                <div className="flex flex-wrap gap-2">
                                  <MaterialChip
                                    href={head.de_bai_url}
                                    label="Đề bài"
                                    tone="soft"
                                  />
                                  <MaterialChip
                                    href={head.dap_an_url}
                                    label="Đáp án"
                                    tone="soft"
                                  />
                                  <MaterialChip
                                    href={head.handout_url}
                                    label="Handout"
                                    tone="soft"
                                  />
                                </div>
                              )}

                              <div
                                className={`grid gap-2 ${
                                  multi
                                    ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                                    : "grid-cols-1"
                                }`}
                              >
                                {lesson.items.map((v) => {
                                  const yid =
                                    v.youtube_id ||
                                    extractYoutubeId(v.video_url) ||
                                    "";
                                  const thumb =
                                    v.thumbnail_url || toThumbnailUrl(yid);
                                  const partLabel = multi
                                    ? `Phần ${v.record_part || 1}`
                                    : "Xem video";

                                  return (
                                    <button
                                      key={v.id}
                                      type="button"
                                      onClick={() =>
                                        openPlayer(v, lesson.items)
                                      }
                                      className="group flex items-stretch gap-0 rounded-card-sm border border-border bg-veil overflow-hidden text-left hover:border-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-halo focus-visible:ring-offset-2 active:scale-[0.99] transition-all"
                                    >
                                      <div className="relative w-[7.5rem] sm:w-36 shrink-0 aspect-video bg-ink/5">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                          src={thumb}
                                          alt=""
                                          className="w-full h-full object-cover opacity-95 group-hover:opacity-100"
                                        />
                                        <span className="absolute inset-0 flex items-center justify-center bg-ink/25 group-hover:bg-ink/35 transition-colors">
                                          <span className="w-10 h-10 rounded-full bg-indigo text-paper-white border border-border flex items-center justify-center shadow-sm">
                                            <Play className="w-4 h-4 fill-current ml-0.5" />
                                          </span>
                                        </span>
                                      </div>
                                      <div className="flex-1 min-w-0 flex flex-col justify-center px-3 py-2.5 gap-0.5">
                                        <span className="font-mono text-[10px] font-bold uppercase tracking-wide text-indigo">
                                          {partLabel}
                                        </span>
                                        <span className="font-sans text-sm font-semibold text-ink line-clamp-2 leading-snug">
                                          {multi
                                            ? `Record P${v.record_part || 1}`
                                            : "Bấm để phát"}
                                        </span>
                                        {v.watched_today && (
                                          <span className="font-mono text-[10px] text-ink-muted">
                                            Đã xem
                                          </span>
                                        )}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Player */}
      {active && (
        <div
          className="fixed inset-0 z-[60] bg-ink/60 backdrop-blur-sm flex items-stretch sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={active.title}
        >
          <div className="portal-modal-sheet w-full max-w-3xl max-h-[100dvh] sm:max-h-[92vh] flex flex-col bg-paper-white sm:rounded-card-lg border-0 sm:border border-border shadow-editorial overflow-hidden">
            <div className="p-3 sm:p-4 border-b border-border flex items-start justify-between gap-3 shrink-0 pt-[max(0.75rem,env(safe-area-inset-top))] bg-paper-white">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  {(active.chapter || active.topic) && (
                    <MicroLabel dotColor="indigo">
                      {active.chapter || active.topic}
                    </MicroLabel>
                  )}
                  {active.grade != null && (
                    <span className="font-mono text-[10px] font-bold text-ink-muted">
                      Khối {active.grade}
                    </span>
                  )}
                </div>
                <h3 className="font-display font-extrabold text-base sm:text-xl text-ink leading-tight">
                  {active.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={closePlayer}
                className="touch-target w-11 h-11 rounded-card-sm border border-border flex items-center justify-center shrink-0 hover:bg-ink hover:text-paper-white transition-colors"
                aria-label="Đóng video"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeSiblings.length > 1 && (
              <div className="px-3 sm:px-4 py-2 border-b border-border bg-veil flex gap-2 overflow-x-auto">
                {activeSiblings.map((s) => {
                  const selected = s.id === active.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setActive(s);
                        recordView(s.id);
                      }}
                      className={`shrink-0 min-h-[40px] px-3.5 rounded-pill font-mono text-xs font-bold border transition-colors ${
                        selected
                          ? "bg-indigo text-paper-white border-indigo"
                          : "bg-paper-white text-ink border-border hover:border-indigo"
                      }`}
                    >
                      Phần {s.record_part || "·"}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="bg-ink aspect-video w-full shrink-0">
              <iframe
                key={active.id}
                title={active.title}
                src={`${toEmbedUrl(
                  active.youtube_id || extractYoutubeId(active.video_url) || ""
                )}?playsinline=1&rel=0`}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>

            <div className="p-3 sm:p-4 border-t border-border bg-paper-white flex flex-wrap gap-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <MaterialChip href={active.de_bai_url} label="Đề bài" />
              <MaterialChip href={active.dap_an_url} label="Đáp án" />
              <MaterialChip href={active.handout_url} label="Handout" />
              {!active.de_bai_url &&
                !active.dap_an_url &&
                !active.handout_url && (
                  <p className="font-sans text-xs text-ink-muted py-2">
                    Chưa gắn đề / đáp án / handout cho bài này.
                  </p>
                )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
