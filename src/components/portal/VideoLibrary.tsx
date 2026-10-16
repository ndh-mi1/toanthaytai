"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Search, Star, Video, X } from "lucide-react";
import { MicroLabel } from "@/components/ui/MicroLabel";
import {
  extractYoutubeId,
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
  order_index: number;
  is_featured: boolean;
  thumbnail_url?: string;
  watched_today?: boolean;
}

interface VideoLibraryProps {
  /** Deep-link id from ?video= */
  initialVideoId?: string | null;
  onClearDeepLink?: () => void;
  onPlayerOpenChange?: (open: boolean) => void;
}

export default function VideoLibrary({
  initialVideoId,
  onClearDeepLink,
  onPlayerOpenChange,
}: VideoLibraryProps) {
  const [videos, setVideos] = useState<PortalVideo[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [grade, setGrade] = useState<"all" | "10" | "11" | "12">("all");
  const [topic, setTopic] = useState<string>("all");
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
      if (topic !== "all") params.set("topic", topic);
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/videos?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setVideos(data.videos || []);
        setTopics(data.topics || []);
      }
    } catch (err) {
      console.error("VideoLibrary load:", err);
    } finally {
      setLoading(false);
    }
  }, [grade, topic, q]);

  useEffect(() => {
    const t = setTimeout(load, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  // Deep-link mở player
  useEffect(() => {
    if (!initialVideoId || videos.length === 0) return;
    const found = videos.find((v) => v.id === initialVideoId);
    if (found) {
      setActive(found);
      recordView(found.id);
    } else {
      // tải riêng nếu filter đang ẩn video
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

  const featured = useMemo(
    () => videos.filter((v) => v.is_featured),
    [videos]
  );
  const rest = useMemo(
    () => videos.filter((v) => !v.is_featured),
    [videos]
  );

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

  const renderCard = (v: PortalVideo) => {
    const yid = v.youtube_id || extractYoutubeId(v.video_url) || "";
    const thumb = v.thumbnail_url || toThumbnailUrl(yid);
    return (
      <button
        key={v.id}
        type="button"
        onClick={() => openPlayer(v)}
        className="text-left rounded-card border border-border bg-paper-white overflow-hidden flex flex-col hover:border-indigo transition-colors active:scale-[0.99]"
      >
        <div className="relative aspect-video bg-veil">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={thumb} alt="" className="w-full h-full object-cover" />
          {v.is_featured && (
            <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-pill bg-indigo text-paper-white font-mono text-[10px] font-bold">
              <Star className="w-3 h-3" />
              Nổi bật
            </span>
          )}
          {v.watched_today && (
            <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-pill bg-paper-white/90 border border-border font-mono text-[10px] font-bold text-indigo">
              Đã xem
            </span>
          )}
        </div>
        <div className="p-3 space-y-1.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <MicroLabel dotColor="indigo">
              {v.grade ? `K${v.grade}` : "Chung"}
            </MicroLabel>
            {v.topic && (
              <span className="font-mono text-[10px] text-ink-muted">{v.topic}</span>
            )}
          </div>
          <h3 className="font-display font-bold text-sm text-ink line-clamp-2 leading-snug">
            {v.title}
          </h3>
        </div>
      </button>
    );
  };

  return (
    <section id="portal-videos" className="space-y-4 scroll-mt-20 sm:scroll-mt-8">
      <div>
        <h2 className="font-display font-extrabold text-lg sm:text-xl text-ink flex items-center gap-2">
          <Video className="w-5 h-5 text-indigo shrink-0" />
          Bài giảng video
        </h2>
        <p className="font-sans text-sm text-ink-secondary mt-0.5">
          Kho dùng chung — xem trên YouTube ngay trong cổng học tập.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm bài giảng..."
            className="w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-card-sm border border-border bg-paper-white font-sans text-base"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 -mx-0.5 px-0.5">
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

        {topics.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setTopic("all")}
              className={`shrink-0 px-3 py-2 rounded-pill font-mono text-xs font-bold border ${
                topic === "all"
                  ? "bg-indigo text-paper-white border-border"
                  : "bg-paper-white text-ink border-border"
              }`}
            >
              Mọi chủ đề
            </button>
            {topics.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTopic(t)}
                className={`shrink-0 px-3 py-2 rounded-pill font-mono text-xs font-bold border whitespace-nowrap ${
                  topic === t
                    ? "bg-indigo text-paper-white border-border"
                    : "bg-paper-white text-ink border-border"
                }`}
              >
                {t}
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
            Khi Thầy đăng video, danh sách sẽ hiện tại đây.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {featured.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-mono text-xs font-bold uppercase text-indigo tracking-wider">
                Xem trước · Nổi bật
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {featured.map(renderCard)}
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(featured.length > 0 ? rest : videos).map(renderCard)}
          </div>
        </div>
      )}

      {/* Player sheet */}
      {active && (
        <div className="fixed inset-0 z-[60] bg-ink/70 backdrop-blur-sm flex items-stretch sm:items-center justify-center p-0 sm:p-4">
          <div className="portal-modal-sheet w-full max-w-3xl max-h-[100dvh] sm:max-h-[92vh] flex flex-col bg-paper-white sm:rounded-card-lg border-0 sm:border border-border shadow-editorial overflow-hidden">
            <div className="p-3 sm:p-4 border-b border-border flex items-start justify-between gap-3 shrink-0 pt-[max(0.75rem,env(safe-area-inset-top))]">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <MicroLabel dotColor="indigo">
                    {active.grade ? `Khối ${active.grade}` : "Chung"}
                  </MicroLabel>
                  {active.topic && (
                    <span className="font-mono text-[10px] text-ink-muted">
                      {active.topic}
                    </span>
                  )}
                </div>
                <h3 className="font-display font-bold text-base sm:text-lg text-ink leading-tight">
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
            {active.description && (
              <div className="p-4 overflow-y-auto flex-1 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <p className="font-sans text-sm text-ink-secondary leading-relaxed whitespace-pre-wrap">
                  {active.description}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
