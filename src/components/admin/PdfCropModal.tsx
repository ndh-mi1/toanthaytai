"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { Scissors, X, Check, Clipboard, Upload, ZoomIn, ZoomOut, RefreshCw } from "lucide-react";

interface PdfCropModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetQuestionId: number | null;
  targetQuestionContent?: string;
  pdfPages: { page: number; data_url: string }[];
  initialPage?: number;
  onConfirmCrop: (questionId: number, croppedDataUrl: string) => void;
}

type CropRect = { x: number; y: number; width: number; height: number };

export default function PdfCropModal({
  isOpen,
  onClose,
  targetQuestionId,
  targetQuestionContent,
  pdfPages,
  initialPage = 1,
  onConfirmCrop,
}: PdfCropModalProps) {
  const [activePage, setActivePage] = useState<number>(initialPage);
  const [drawingPage, setDrawingPage] = useState<number | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState<{ x: number; y: number } | null>(null);
  const [cropRect, setCropRect] = useState<CropRect | null>(null);
  const [previewSnippet, setPreviewSnippet] = useState<string | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(1.0);
  const [pasteToast, setPasteToast] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const pageImageRefs = useRef<Map<number, HTMLImageElement>>(new Map());
  const pageSectionRefs = useRef<Map<number, HTMLElement>>(new Map());
  const didScrollToInitial = useRef(false);

  const sortedPages = [...pdfPages].sort((a, b) => a.page - b.page);

  // Reset + cuộn tới trang gợi ý khi mở modal
  useEffect(() => {
    if (!isOpen) {
      didScrollToInitial.current = false;
      return;
    }
    const page = Math.min(Math.max(1, initialPage), Math.max(1, sortedPages.length));
    setActivePage(page);
    setCropRect(null);
    setPreviewSnippet(null);
    setDrawingPage(null);
    setZoomLevel(1.0);
  }, [isOpen, initialPage, sortedPages.length]);

  useEffect(() => {
    if (!isOpen || didScrollToInitial.current || sortedPages.length === 0) return;
    const target =
      sortedPages.find((p) => p.page === initialPage)?.page ?? sortedPages[0]?.page;
    if (target == null) return;

    // Đợi layout ảnh ổn định rồi cuộn
    const t = window.setTimeout(() => {
      const el = pageSectionRefs.current.get(target);
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
      didScrollToInitial.current = true;
    }, 80);
    return () => window.clearTimeout(t);
  }, [isOpen, initialPage, sortedPages]);

  // Cập nhật trang đang xem theo vị trí cuộn (IntersectionObserver)
  useEffect(() => {
    if (!isOpen || sortedPages.length === 0) return;
    const root = scrollRef.current;
    if (!root) return;

    const ratios = new Map<number, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const page = Number((entry.target as HTMLElement).dataset.page);
          if (!Number.isFinite(page)) continue;
          ratios.set(page, entry.isIntersecting ? entry.intersectionRatio : 0);
        }
        let bestPage = activePage;
        let bestRatio = -1;
        ratios.forEach((ratio, page) => {
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestPage = page;
          }
        });
        if (bestRatio > 0) setActivePage(bestPage);
      },
      { root, threshold: [0.15, 0.35, 0.55, 0.75] }
    );

    for (const p of sortedPages) {
      const el = pageSectionRefs.current.get(p.page);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ gắn lại khi mở / đổi số trang
  }, [isOpen, sortedPages.length]);

  // Ctrl+V dán ảnh
  useEffect(() => {
    if (!isOpen) return;

    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/")) {
          const file = items[i].getAsFile();
          if (file) {
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === "string") {
                setPreviewSnippet(reader.result);
                setCropRect(null);
                setDrawingPage(null);
                setPasteToast("Đã dán ảnh từ Clipboard thành công!");
                setTimeout(() => setPasteToast(null), 3000);
              }
            };
            reader.readAsDataURL(file);
            e.preventDefault();
            break;
          }
        }
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const getLocalPoint = (page: number, e: React.MouseEvent) => {
    const img = pageImageRefs.current.get(page);
    if (!img) return null;
    const rect = img.getBoundingClientRect();
    const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    const y = Math.max(0, Math.min(e.clientY - rect.top, rect.height));
    return { x, y, img };
  };

  const handleMouseDown = (page: number, e: React.MouseEvent) => {
    e.preventDefault();
    const pt = getLocalPoint(page, e);
    if (!pt) return;
    setIsDrawing(true);
    setDrawingPage(page);
    setStartPoint({ x: pt.x, y: pt.y });
    setCropRect({ x: pt.x, y: pt.y, width: 0, height: 0 });
    setPreviewSnippet(null);
  };

  const handleMouseMove = (page: number, e: React.MouseEvent) => {
    if (!isDrawing || drawingPage !== page || !startPoint) return;
    const pt = getLocalPoint(page, e);
    if (!pt) return;
    setCropRect({
      x: Math.min(startPoint.x, pt.x),
      y: Math.min(startPoint.y, pt.y),
      width: Math.abs(pt.x - startPoint.x),
      height: Math.abs(pt.y - startPoint.y),
    });
  };

  const generateCropPreview = useCallback(
    (page: number, rect: CropRect) => {
      if (rect.width < 10 || rect.height < 10) return;
      const img = pageImageRefs.current.get(page);
      if (!img) return;

      const scaleX = img.naturalWidth / img.clientWidth;
      const scaleY = img.naturalHeight / img.clientHeight;
      const sourceX = Math.round(rect.x * scaleX);
      const sourceY = Math.round(rect.y * scaleY);
      const sourceW = Math.round(rect.width * scaleX);
      const sourceH = Math.round(rect.height * scaleY);
      if (sourceW <= 0 || sourceH <= 0) return;

      const canvas = document.createElement("canvas");
      canvas.width = sourceW;
      canvas.height = sourceH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, sourceW, sourceH);
      ctx.drawImage(img, sourceX, sourceY, sourceW, sourceH, 0, 0, sourceW, sourceH);
      setPreviewSnippet(canvas.toDataURL("image/png"));
    },
    []
  );

  const handleMouseUp = (page: number) => {
    if (!isDrawing || drawingPage !== page) return;
    setIsDrawing(false);
    if (cropRect) generateCropPreview(page, cropRect);
  };

  const handleConfirm = () => {
    if (!previewSnippet || targetQuestionId === null) return;
    onConfirmCrop(targetQuestionId, previewSnippet);
    onClose();
  };

  const handleUploadLocalFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPreviewSnippet(reader.result);
        setCropRect(null);
        setDrawingPage(null);
        setPasteToast("Đã tải ảnh từ máy tính!");
        setTimeout(() => setPasteToast(null), 3000);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  if (!isOpen || targetQuestionId === null) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 md:p-6 bg-ink/75 backdrop-blur-sm animate-fade-in">
      <div className="bg-paper-white border border-border-subtle rounded-card shadow-modal w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-border-subtle bg-paper-cream flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-full bg-accent-orange/15 text-accent-orange flex items-center justify-center font-bold shrink-0">
              <Scissors className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-accent-orange">
                  CẮT HÌNH VẼ & ĐỒ THỊ TỪ TRANG ĐỀ
                </span>
                <span className="px-2 py-0.5 rounded bg-ink text-paper-white font-mono text-[11px] font-bold">
                  GÁN VÀO CÂU {targetQuestionId}
                </span>
              </div>
              {targetQuestionContent && (
                <p
                  className="text-xs text-ink-muted line-clamp-1 max-w-md mt-0.5"
                  title={targetQuestionContent}
                >
                  {targetQuestionContent}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {sortedPages.length > 0 && (
              <div
                className="px-2.5 py-1 rounded bg-paper-white border border-border-subtle text-xs font-mono font-bold text-ink"
                title="Cuộn trong khung đề để chuyển trang"
              >
                Trang {activePage} / {sortedPages.length}
              </div>
            )}

            <div className="hidden sm:flex items-center gap-1 border border-border-subtle rounded bg-paper-white px-1.5 py-0.5 text-xs font-mono">
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.max(0.75, z - 0.15))}
                className="p-1 rounded hover:bg-paper-cream"
                title="Thu nhỏ"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="px-1 text-[11px] text-ink-muted">{Math.round(zoomLevel * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.min(1.8, z + 0.15))}
                className="p-1 rounded hover:bg-paper-cream"
                title="Phóng to"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-card-sm text-ink-muted hover:text-ink hover:bg-paper-cream transition-colors ml-1"
              title="Đóng (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Instructions */}
        <div className="px-5 py-2 bg-accent-lime/20 border-b border-border-subtle flex flex-wrap items-center justify-between text-xs text-ink gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-accent-orange">💡 Hướng dẫn:</span>
            <span>
              <strong>Cuộn</strong> để lướt từng trang đề · Kéo chuột khoanh đồ thị / hình vẽ · Hoặc{" "}
              <kbd className="px-1.5 py-0.5 rounded bg-paper-white border border-border-subtle font-mono text-[10px] font-bold">
                Ctrl+V
              </kbd>{" "}
              dán ảnh chụp màn hình.
            </span>
          </div>
          {pasteToast && (
            <span className="font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded text-[11px] animate-pulse">
              ✓ {pasteToast}
            </span>
          )}
        </div>

        {/* Scrollable pages */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto overflow-x-auto bg-slate-100 p-4 select-none"
        >
          {sortedPages.length === 0 ? (
            <div className="text-center py-20 text-ink-muted">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 opacity-50" />
              <p>Đang tải ảnh trang đề thi...</p>
            </div>
          ) : (
            <div
              className="mx-auto flex flex-col gap-6"
              style={{
                width: `${Math.round(760 * zoomLevel)}px`,
                maxWidth: "100%",
              }}
            >
              {sortedPages.map((p) => (
                <section
                  key={p.page}
                  data-page={p.page}
                  ref={(el) => {
                    if (el) pageSectionRefs.current.set(p.page, el);
                    else pageSectionRefs.current.delete(p.page);
                  }}
                  className="relative"
                >
                  <div className="sticky top-0 z-10 mb-2 flex justify-center pointer-events-none">
                    <span className="px-2.5 py-0.5 rounded-full bg-ink/80 text-paper-white font-mono text-[10px] font-bold shadow">
                      Trang {p.page}
                    </span>
                  </div>

                  <div
                    className="relative mx-auto border border-slate-300 shadow-md bg-white cursor-crosshair"
                    onMouseDown={(e) => handleMouseDown(p.page, e)}
                    onMouseMove={(e) => handleMouseMove(p.page, e)}
                    onMouseUp={() => handleMouseUp(p.page)}
                    onMouseLeave={() => handleMouseUp(p.page)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      ref={(el) => {
                        if (el) pageImageRefs.current.set(p.page, el);
                        else pageImageRefs.current.delete(p.page);
                      }}
                      src={p.data_url}
                      alt={`Trang ${p.page}`}
                      className="w-full h-auto pointer-events-none block"
                      draggable={false}
                    />

                    {drawingPage === p.page && cropRect && cropRect.width > 2 && cropRect.height > 2 && (
                      <div
                        className="absolute pointer-events-none border-2 border-accent-orange bg-accent-orange/15 shadow-sm"
                        style={{
                          left: cropRect.x,
                          top: cropRect.y,
                          width: cropRect.width,
                          height: cropRect.height,
                        }}
                      >
                        <div className="absolute -top-6 left-0 bg-ink text-paper-white text-[10px] font-mono px-1.5 py-0.5 rounded whitespace-nowrap shadow">
                          {Math.round(cropRect.width)} × {Math.round(cropRect.height)} px
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-border-subtle bg-paper-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            {previewSnippet ? (
              <div className="flex items-center gap-2.5">
                <div className="w-16 h-14 border border-accent-orange rounded bg-paper-cream overflow-hidden flex items-center justify-center p-0.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewSnippet}
                    alt="Ảnh cắt xem trước"
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
                <div>
                  <span className="font-mono text-[11px] font-bold text-accent-orange block">
                    Đã chọn vùng hình vẽ
                    {drawingPage != null ? ` (trang ${drawingPage})` : ""}
                  </span>
                  <span className="text-[11px] text-ink-muted">
                    Sẵn sàng gán vào Câu {targetQuestionId}
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-xs text-ink-muted italic flex items-center gap-1.5">
                <Scissors className="w-3.5 h-3.5" />
                Cuộn tới trang có hình, rồi kéo chuột khoanh vùng cần cắt.
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-card-sm bg-paper-cream hover:bg-paper-white text-ink border border-border-subtle hover:border-ink font-mono text-xs font-semibold cursor-pointer transition-colors"
              title="Chọn ảnh từ máy tính thay vì cắt từ đề"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Chọn file ảnh</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleUploadLocalFile} />
            </label>

            <button
              type="button"
              onClick={async () => {
                try {
                  const clipboardItems = await navigator.clipboard.read();
                  for (const item of clipboardItems) {
                    const imgType = item.types.find((t) => t.startsWith("image/"));
                    if (imgType) {
                      const blob = await item.getType(imgType);
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === "string") {
                          setPreviewSnippet(reader.result);
                          setCropRect(null);
                          setDrawingPage(null);
                          setPasteToast("Đã dán ảnh từ clipboard!");
                          setTimeout(() => setPasteToast(null), 3000);
                        }
                      };
                      reader.readAsDataURL(blob);
                      return;
                    }
                  }
                  alert(
                    "Clipboard không có dữ liệu hình ảnh. Dùng Windows+Shift+S chụp hình trước rồi bấm lại."
                  );
                } catch {
                  alert(
                    "Trình duyệt chặn Clipboard. Hãy bấm Ctrl+V trực tiếp trên bàn phím."
                  );
                }
              }}
              className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-card-sm bg-paper-cream hover:bg-paper-white text-ink border border-border-subtle hover:border-ink font-mono text-xs font-semibold cursor-pointer transition-colors"
              title="Dán ảnh vừa chụp (Ctrl+V)"
            >
              <Clipboard className="w-3.5 h-3.5" />
              <span>Dán (Ctrl+V)</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-card-sm text-ink-muted hover:text-ink font-mono text-xs font-semibold transition-colors"
            >
              Hủy
            </button>

            <button
              type="button"
              disabled={!previewSnippet}
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-card-sm bg-accent-orange hover:bg-accent-orange/90 text-paper-white font-mono text-xs font-bold shadow-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Gán vào Câu {targetQuestionId}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
