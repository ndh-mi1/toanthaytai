"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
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
  onPlayerOpenChange?: (open: boolean) => void;
  onClearDeepLink?: () => void;
}

type LessonRef = {
  key: string;
  chapter: string;
  title: string;
  items: PortalVideo[];
};

function MaterialChip({
  href,
  label,
}: {
  href: string | null | undefined;
  label: string;
}) {
  const base =
    "inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-pill border font-mono text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-halo";

  if (!href) {
    return (
      <button
        type="button"
        onClick={() => {
          window.alert(`${label} đang cập nhật. Thầy sẽ bổ sung link sớm.`);
        }}
        className={`${base} border-border bg-veil/60 text-ink-muted`}
        title="Đang cập nhật"
      >
        <FileText className="w-3.5 h-3.5" />
        {label}
        <span className="font-mono text-[9px] uppercase tracking-wide opacity-80">
          Soon
        </span>
      </button>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`${base} border-border bg-veil text-indigo hover:bg-indigo hover:text-paper-white hover:border-indigo`}
    >
      <FileText className="w-3.5 h-3.5" />
      {label}
      <ExternalLink className="w-3 h-3 opacity-50" />
    </a>
  );
}

export default function VideoLibrary({
  initialVideoId,
  onPlayerOpenChange,
  onClearDeepLink,
}: VideoLibraryProps) {
  const [videos, setVideos] = useState<PortalVideo[]>([]);
  const [programs, setPrograms] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [program, setProgram] = useState<string>("all");
  const [grade, setGrade] = useState<"all" | "10" | "11" | "12">("all");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
  const [expandedChapters, setExpandedChapters] = useState<Set<string>>(
    () => new Set()
  );
  const [active, setActive] = useState<PortalVideo | null>(null);
  const [activeSiblings, setActiveSiblings] = useState<PortalVideo[]>([]);

  useBodyScrollLock(!!active);

  useEffect(() => {
    onPlayerOpenChange?.(!!active);
    return () => {
      onPlayerOpenChange?.(false);
    };
  }, [active, onPlayerOpenChange]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (grade !== "all") params.set("grade", grade);
      if (program !== "all") params.set("program", program);
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/videos?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setVideos(data.videos || []);
        setPrograms(data.programs || []);
      }
    } catch (err) {
      console.error("VideoLibrary load:", err);
    } finally {
      setLoading(false);
    }
  }, [grade, program, q]);

  useEffect(() => {
    const t = setTimeout(load, q ? 280 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  const grouped = useMemo(() => groupVideosByChapter(videos), [videos]);

  const allLessons: LessonRef[] = useMemo(() => {
    const list: LessonRef[] = [];
    for (const block of grouped) {
      for (const lesson of block.lessons) {
        list.push({
          key: lesson.key,
          chapter: block.chapter,
          title: lesson.title,
          items: lesson.items,
        });
      }
    }
    return list;
  }, [grouped]);

  const selectedLesson = useMemo(
    () => allLessons.find((l) => l.key === selectedKey) || null,
    [allLessons, selectedKey]
  );

  // Chọn bài đầu khi có data / giữ selection nếu còn
  useEffect(() => {
    if (allLessons.length === 0) {
      setSelectedKey(null);
      return;
    }
    if (!selectedKey || !allLessons.some((l) => l.key === selectedKey)) {
      const first = allLessons[0];
      setSelectedKey(first.key);
      setExpandedChapters((prev) => {
        if (prev.has(first.chapter)) return prev;
        const next = new Set(prev);
        next.add(first.chapter);
        return next;
      });
    }
  }, [allLessons, selectedKey]);

  // Mở module chứa bài đang chọn
  useEffect(() => {
    if (!selectedLesson) return;
    setExpandedChapters((prev) => {
      if (prev.has(selectedLesson.chapter)) return prev;
      const next = new Set(prev);
      next.add(selectedLesson.chapter);
      return next;
    });
  }, [selectedLesson]);

  async function recordView(id: string) {
    try {
      await fetch(`/api/videos/${id}/view`, { method: "POST" });
    } catch {
      /* ignore */
    }
  }

  const openPlayer = (v: PortalVideo, siblings: PortalVideo[]) => {
    setActive(v);
    setActiveSiblings(siblings.length > 1 ? siblings : [v]);
    recordView(v.id);
  };

  const closePlayer = () => {
    setActive(null);
    setActiveSiblings([]);
    onClearDeepLink?.();
  };

  useEffect(() => {
    if (!initialVideoId || videos.length === 0) return;
    const found = videos.find((v) => v.id === initialVideoId);
    if (!found) {
      fetch(`/api/videos/${initialVideoId}`)
        .then((r) => r.json())
        .then((data) => {
          if (data.video) openPlayer(data.video, [data.video]);
        })
        .catch(() => {});
      return;
    }
    const lesson = allLessons.find((l) =>
      l.items.some((i) => i.id === found.id)
    );
    if (lesson) {
      setSelectedKey(lesson.key);
      setMobileShowDetail(true);
      setExpandedChapters((prev) => new Set(prev).add(lesson.chapter));
      openPlayer(found, lesson.items);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialVideoId, videos, allLessons]);

  const selectLesson = (key: string) => {
    setSelectedKey(key);
    setMobileShowDetail(true);
  };

  const toggleChapter = (chapter: string) => {
    setExpandedChapters((prev) => {
      const next = new Set(prev);
      if (next.has(chapter)) next.delete(chapter);
      else next.add(chapter);
      return next;
    });
  };

  const head = selectedLesson?.items[0];

  return (
    <section className="scroll-mt-4">
      <PortalSectionHeader
        label="Học trên video"
        title="Bài giảng"
        dotColor="indigo"
      />

      <div className="mb-4 flex flex-col sm:flex-row gap-2 sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted pointer-events-none" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Lọc bài trong menu…"
            className="w-full min-h-[44px] pl-10 pr-3 rounded-card-sm border border-border bg-paper-white font-sans text-sm focus:outline-none focus:ring-2 focus:ring-halo"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto">
          {(["all", "10", "11", "12"] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGrade(g)}
              className={`shrink-0 px-3 py-2 rounded-pill font-mono text-xs font-bold border ${
                grade === g
                  ? "bg-ink text-paper-white border-ink"
                  : "bg-paper-white text-ink border-border"
              }`}
            >
              {g === "all" ? "Khối" : `K${g}`}
            </button>
          ))}
        </div>
        {programs.length > 0 && (
          <select
            value={program}
            onChange={(e) => setProgram(e.target.value)}
            className="min-h-[44px] px-3 rounded-card-sm border border-border bg-paper-white font-mono text-xs font-bold"
          >
            <option value="all">Mọi nhóm ca</option>
            {programs.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <div className="h-64 rounded-card border border-border bg-veil animate-pulse" />
      ) : allLessons.length === 0 ? (
        <div className="rounded-card-lg border border-border bg-paper-white p-10 text-center">
          <Video className="w-10 h-10 text-ink-muted mx-auto mb-3" />
          <h3 className="font-display font-bold text-lg text-ink">Chưa có bài giảng</h3>
          <p className="font-sans text-sm text-ink-secondary mt-1">
            Khi Thầy đăng record, danh sách sẽ hiện ở menu bên trái.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[28rem]">
          {/* Menu trái — module (chương) xổ xuống */}
          <aside
            className={`lg:col-span-4 xl:col-span-3 ${
              mobileShowDetail ? "hidden lg:flex" : "flex"
            } flex-col rounded-card border border-border bg-paper-white overflow-hidden max-h-[70vh] lg:max-h-[calc(100vh-12rem)]`}
          >
            <div className="px-3 py-2.5 border-b border-border bg-veil shrink-0">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                Mục lục · {grouped.length} module · {allLessons.length} bài
              </p>
            </div>
            <nav className="flex-1 overflow-y-auto overscroll-contain">
              {grouped.map((block) => {
                const open = expandedChapters.has(block.chapter);
                return (
                  <div
                    key={block.chapter}
                    className="border-b border-border-subtle last:border-0"
                  >
                    <button
                      type="button"
                      onClick={() => toggleChapter(block.chapter)}
                      className="w-full sticky top-0 z-[1] px-3 py-3 bg-veil/95 backdrop-blur-sm border-b border-border-subtle flex items-center gap-2 text-left hover:bg-veil"
                      aria-expanded={open}
                    >
                      {open ? (
                        <ChevronDown className="w-4 h-4 text-indigo shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block font-mono text-[10px] font-bold text-indigo uppercase tracking-wide truncate">
                          {block.chapter}
                        </span>
                        <span className="font-mono text-[10px] text-ink-muted">
                          {block.lessons.length} bài
                        </span>
                      </span>
                    </button>
                    {open && (
                      <ul>
                        {block.lessons.map((lesson, idx) => {
                          const selected = lesson.key === selectedKey;
                          const watched = lesson.items.some(
                            (i) => i.watched_today
                          );
                          return (
                            <li key={lesson.key}>
                              <button
                                type="button"
                                onClick={() => selectLesson(lesson.key)}
                                className={`w-full text-left px-3 py-3 flex gap-2 items-start border-l-[3px] transition-colors ${
                                  selected
                                    ? "bg-indigo/5 border-l-indigo"
                                    : "border-l-transparent hover:bg-veil/60"
                                }`}
                              >
                                <span className="font-mono text-[10px] font-bold text-ink-muted w-5 shrink-0 pt-0.5">
                                  {idx + 1}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span
                                    className={`block font-sans text-sm leading-snug line-clamp-2 ${
                                      selected
                                        ? "font-bold text-ink"
                                        : "font-medium text-ink"
                                    }`}
                                  >
                                    {lesson.title}
                                  </span>
                                  <span className="font-mono text-[10px] text-ink-muted mt-0.5 block">
                                    {lesson.items.length > 1
                                      ? `${lesson.items.length} phần`
                                      : "1 record"}
                                    {watched ? " · đã xem" : ""}
                                  </span>
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                );
              })}
            </nav>
          </aside>

          {/* Nội dung bài */}
          <div
            className={`lg:col-span-8 xl:col-span-9 ${
              mobileShowDetail ? "flex" : "hidden lg:flex"
            } flex-col rounded-card border border-border bg-paper-white overflow-hidden min-h-[24rem]`}
          >
            {selectedLesson && head ? (
              <>
                <div className="p-4 sm:p-5 border-b border-border space-y-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowDetail(false)}
                    className="lg:hidden inline-flex items-center gap-1.5 font-mono text-xs font-bold text-indigo"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Mục lục
                  </button>
                  <div className="flex flex-wrap gap-1.5">
                    <MicroLabel dotColor="indigo">
                      {selectedLesson.chapter}
                    </MicroLabel>
                    {head.program && (
                      <MicroLabel dotColor="halo">{head.program}</MicroLabel>
                    )}
                    {head.grade != null && (
                      <span className="font-mono text-[10px] font-bold text-ink-muted">
                        Khối {head.grade}
                      </span>
                    )}
                    {selectedLesson.items.some((i) => i.watched_today) && (
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-success">
                        <CheckCircle2 className="w-3 h-3" />
                        Đã xem hôm nay
                      </span>
                    )}
                  </div>
                  <h3 className="font-display font-extrabold text-xl sm:text-2xl text-ink leading-tight">
                    {selectedLesson.title}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    <MaterialChip href={head.de_bai_url} label="Đề bài" />
                    <MaterialChip href={head.dap_an_url} label="Đáp án" />
                    <MaterialChip href={head.handout_url} label="Handout" />
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                    Record
                  </p>
                  <div className="grid grid-cols-1 gap-4">
                    {selectedLesson.items.map((v) => {
                      const yid =
                        v.youtube_id || extractYoutubeId(v.video_url) || "";
                      const thumb = v.thumbnail_url || toThumbnailUrl(yid);
                      const multi = selectedLesson.items.length > 1;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => openPlayer(v, selectedLesson.items)}
                          className="group rounded-card border border-border overflow-hidden text-left hover:border-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-halo bg-veil/30"
                        >
                          <div className="relative w-full aspect-video bg-ink/5">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={thumb}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute inset-0 flex items-center justify-center bg-ink/25 group-hover:bg-ink/40 transition-colors">
                              <span className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-indigo text-paper-white border border-border flex items-center justify-center shadow-editorial">
                                <Play className="w-6 h-6 fill-current ml-0.5" />
                              </span>
                            </span>
                            {multi && (
                              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-pill bg-ink/80 text-paper-white font-mono text-[11px] font-bold">
                                Phần {v.record_part || 1}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 text-center">
                <div>
                  <BookOpen className="w-8 h-8 text-ink-muted mx-auto mb-2" />
                  <p className="font-sans text-sm text-ink-secondary">
                    Chọn một bài ở menu bên trái.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {active && (
        <div
          className="fixed inset-0 z-[60] bg-ink/60 backdrop-blur-sm flex items-stretch sm:items-center justify-center p-0 sm:p-3"
          role="dialog"
          aria-modal="true"
        >
          <div className="portal-modal-sheet w-full max-w-5xl max-h-[100dvh] sm:max-h-[92vh] flex flex-col bg-paper-white sm:rounded-card-lg border-0 sm:border border-border shadow-editorial overflow-hidden">
            <div className="p-3 sm:p-4 border-b border-border flex items-start justify-between gap-3 shrink-0 pt-[max(0.75rem,env(safe-area-inset-top))]">
              <div className="min-w-0 flex-1 space-y-1">
                {(active.chapter || active.topic) && (
                  <MicroLabel dotColor="indigo">
                    {active.chapter || active.topic}
                  </MicroLabel>
                )}
                <h3 className="font-display font-extrabold text-base sm:text-xl text-ink leading-tight">
                  {active.title}
                </h3>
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
            {activeSiblings.length > 1 && (
              <div className="px-3 py-2 border-b border-border bg-veil flex gap-2 overflow-x-auto shrink-0">
                {activeSiblings.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setActive(s);
                      recordView(s.id);
                    }}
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
            <div className="relative w-full bg-ink aspect-video max-h-[min(52vh,480px)] shrink-0">
              <iframe
                key={active.id}
                title={active.title}
                src={`${toEmbedUrl(
                  active.youtube_id || extractYoutubeId(active.video_url) || ""
                )}?playsinline=1&rel=0`}
                className="absolute inset-0 h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
            <div className="p-3 sm:p-4 border-t border-border flex flex-wrap gap-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] shrink-0 bg-paper-white">
              <MaterialChip href={active.de_bai_url} label="Đề bài" />
              <MaterialChip href={active.dap_an_url} label="Đáp án" />
              <MaterialChip href={active.handout_url} label="Handout" />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
