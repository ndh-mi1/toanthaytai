"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, Loader2, UploadCloud, X } from "lucide-react";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import type { DiffAction, RosterDiffItem } from "@/lib/roster-import-helpers";

type ClassOpt = { id: string; name: string };

type PreviewPayload = {
  format: string;
  detected_classes: string[];
  class_mapping: Record<string, string | null>;
  classes: ClassOpt[];
  parse_errors: { rowNumber: number; message: string }[];
  diff: RosterDiffItem[];
  summary: Record<string, number>;
  valid_rows: number;
};

type CreatedCred = {
  student_code: string;
  full_name: string;
  username: string;
  password: string;
};

const ACTION_LABEL: Record<DiffAction, string> = {
  create_and_enroll: "Tạo mới + xếp",
  enroll_existing: "Xếp vào ca",
  rename_and_enroll: "Đổi tên + xếp",
  already_enrolled: "Đã có trong ca",
  skip_unmapped_class: "Chưa map lớp",
};

const ACTION_TONE: Record<DiffAction, string> = {
  create_and_enroll: "text-indigo",
  enroll_existing: "text-emerald-700",
  rename_and_enroll: "text-amber-800",
  already_enrolled: "text-ink-muted",
  skip_unmapped_class: "text-red-700",
};

interface RosterImportModalProps {
  open: boolean;
  onClose: () => void;
  onApplied: () => void;
}

export default function RosterImportModal({
  open,
  onClose,
  onApplied,
}: RosterImportModalProps) {
  useBodyScrollLock(open);

  const [tsv, setTsv] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewPayload | null>(null);
  const [classMapping, setClassMapping] = useState<
    Record<string, string | null>
  >({});
  const [updateNames, setUpdateNames] = useState(true);
  const [created, setCreated] = useState<CreatedCred[]>([]);
  const [applyMsg, setApplyMsg] = useState<string | null>(null);
  const lastFileRef = useRef<File | null>(null);
  const classMappingRef = useRef(classMapping);
  classMappingRef.current = classMapping;

  useEffect(() => {
    if (!open) {
      setTsv("");
      setBusy(false);
      setError(null);
      setPreview(null);
      setClassMapping({});
      setCreated([]);
      setApplyMsg(null);
      setUpdateNames(true);
      lastFileRef.current = null;
    }
  }, [open]);

  if (!open) return null;

  const runPreview = async (source: "tsv" | "file" | "remap", file?: File) => {
    setBusy(true);
    setError(null);
    setCreated([]);
    setApplyMsg(null);
    const mapping = classMappingRef.current;
    try {
      let res: Response;
      const useFile =
        (source === "file" && file) ||
        (source === "remap" && lastFileRef.current && !tsv.trim());
      const activeFile = source === "file" ? file : lastFileRef.current;

      if (useFile && activeFile) {
        if (source === "file" && file) lastFileRef.current = file;
        const fd = new FormData();
        fd.append("file", activeFile);
        fd.append("preview", "true");
        fd.append("class_mapping", JSON.stringify(mapping));
        res = await fetch("/api/classes/roster-import", {
          method: "POST",
          body: fd,
        });
      } else if (source === "remap" && preview?.diff?.length && !tsv.trim()) {
        res = await fetch("/api/classes/roster-import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            preview: true,
            class_mapping: mapping,
            rows: preview.diff.map((d) => ({
              class_key: d.class_key,
              student_code: d.student_code,
              full_name: d.full_name,
              rowNumber: d.rowNumber,
            })),
          }),
        });
      } else {
        lastFileRef.current = null;
        res = await fetch("/api/classes/roster-import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            preview: true,
            tsv,
            class_mapping: mapping,
          }),
        });
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Preview thất bại");
      setPreview(data as PreviewPayload);
      setClassMapping(data.class_mapping || {});
    } catch (err: any) {
      setError(err.message || "Lỗi preview");
      setPreview(null);
    } finally {
      setBusy(false);
    }
  };

  const runApply = async () => {
    if (!preview) return;
    const actionable =
      (preview.summary.create_and_enroll || 0) +
      (preview.summary.enroll_existing || 0) +
      (preview.summary.rename_and_enroll || 0);
    const renameOnly = (preview.diff || []).filter(
      (d) =>
        d.action === "already_enrolled" &&
        d.existing_full_name &&
        d.existing_full_name.trim().toLowerCase() !==
          d.full_name.trim().toLowerCase()
    ).length;
    if (actionable === 0 && !(updateNames && renameOnly > 0)) {
      setError("Không có thay đổi để áp dụng. Map đủ lớp hoặc chọn sheet khác.");
      return;
    }
    if (
      !confirm(
        `Áp dụng import?\n• Tạo mới: ${preview.summary.create_and_enroll || 0}\n• Xếp thêm: ${preview.summary.enroll_existing || 0}\n• Đổi tên + xếp: ${preview.summary.rename_and_enroll || 0}`
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        apply: true,
        class_mapping: classMapping,
        update_names: updateNames,
        rows: preview.diff.map((d) => ({
          class_key: d.class_key,
          student_code: d.student_code,
          full_name: d.full_name,
          rowNumber: d.rowNumber,
        })),
      };
      if (tsv.trim()) payload.tsv = tsv;

      const res = await fetch("/api/classes/roster-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Apply thất bại");
      setCreated(data.created || []);
      setApplyMsg(data.message || "Đã áp dụng.");
      if (data.errors?.length) {
        setError(data.errors.slice(0, 8).join(" · "));
      }
      onApplied();
    } catch (err: any) {
      setError(err.message || "Lỗi apply");
    } finally {
      setBusy(false);
    }
  };

  const summary = preview?.summary;

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-paper-white rounded-t-card-lg sm:rounded-card-lg border border-border shadow-editorial max-h-[92dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between sticky top-0 bg-paper-white z-10">
          <div>
            <MicroLabel dotColor="orange">Danh sách lớp</MicroLabel>
            <h3 className="font-display font-bold text-lg text-ink mt-0.5">
              Import danh sách học sinh
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-card-sm border border-border flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          <p className="font-sans text-xs text-ink-secondary">
            Form nhiều lớp trong 1 file: mỗi ca 2 cột (MÃ HS | HỌ VÀ TÊN), hàng đầu =
            tên ca (tự nhận). Tải mẫu → điền / copy từ Sheet thầy → upload. Rồi điểm
            danh trên Bảng ca.
          </p>

          <div className="flex flex-wrap gap-3 items-center">
            <label className="inline-flex items-center gap-2 font-mono text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={updateNames}
                onChange={(e) => setUpdateNames(e.target.checked)}
              />
              Đồng bộ họ tên nếu lệch Sheet
            </label>
            <a
              href="/api/classes/roster-template"
              className="ml-auto inline-flex items-center gap-1 text-xs font-mono font-bold text-indigo underline"
            >
              <Download className="w-3.5 h-3.5" />
              Tải mẫu nhiều lớp
            </a>
          </div>

          <textarea
            value={tsv}
            onChange={(e) => setTsv(e.target.value)}
            rows={8}
            placeholder={
              "ĐẠI D1 • T4\t\tĐẠI D2 • T6\t\tHÌNH H1\t\n57 học sinh\t\t44 học sinh\t\t48 học sinh\t\nMÃ HS\tHỌ VÀ TÊN\tMÃ HS\tHỌ VÀ TÊN\tMÃ HS\tHỌ VÀ TÊN\nK10-001\tNguyễn A\tK10-010\tTrần B\tK10-020\tLê C"
            }
            className="w-full px-3 py-2.5 rounded-card-sm border border-border bg-veil font-mono text-xs"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || !tsv.trim()}
              onClick={() => runPreview("tsv")}
              className="px-4 py-2.5 rounded-card-sm border border-border bg-veil font-mono text-xs font-bold disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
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
                  e.target.value = "";
                }}
              />
            </label>
          </div>

          {error && (
            <p className="font-mono text-xs text-red-700 bg-red-50 border border-red-200 rounded-card-sm p-2">
              {error}
            </p>
          )}
          {applyMsg && (
            <p className="font-mono text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-card-sm p-2">
              {applyMsg}
            </p>
          )}

          {preview && (
            <div className="space-y-3">
              <p className="font-mono text-xs font-bold text-ink">
                Format: {preview.format} · Hợp lệ: {preview.valid_rows} · Lỗi
                parse: {preview.parse_errors?.length || 0}
              </p>

              {preview.parse_errors?.length > 0 && (
                <ul className="text-xs font-mono text-red-700 space-y-1 max-h-24 overflow-y-auto border border-red-200 rounded-card-sm p-2 bg-red-50">
                  {preview.parse_errors.slice(0, 40).map((er, i) => (
                    <li key={i}>
                      Dòng {er.rowNumber}: {er.message}
                    </li>
                  ))}
                </ul>
              )}

              {preview.detected_classes.length > 0 && (
                <div className="space-y-2 border border-border rounded-card-sm p-3 bg-veil">
                  <p className="font-mono text-[10px] font-bold uppercase text-ink-muted">
                    Map ca Sheet → lớp hệ thống
                  </p>
                  {preview.detected_classes.map((key) => (
                    <div
                      key={key}
                      className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3"
                    >
                      <span className="font-mono text-[11px] font-bold text-ink min-w-[140px] truncate">
                        {key}
                      </span>
                      <select
                        value={classMapping[key] || ""}
                        onChange={(e) =>
                          setClassMapping((prev) => ({
                            ...prev,
                            [key]: e.target.value || null,
                          }))
                        }
                        className="flex-1 px-2 py-1.5 rounded-card-sm border border-border bg-paper-white font-mono text-[11px]"
                      >
                        <option value="">— Bỏ qua ca này —</option>
                        {(preview.classes || []).map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runPreview("remap")}
                    className="mt-1 px-3 py-1.5 rounded-card-sm border border-border bg-paper-white font-mono text-[10px] font-bold disabled:opacity-50"
                  >
                    Tính lại diff sau khi map
                  </button>
                </div>
              )}

              {summary && (
                <div className="flex flex-wrap gap-2 font-mono text-[10px] font-bold">
                  {(
                    [
                      ["create_and_enroll", "Tạo mới"],
                      ["enroll_existing", "Xếp thêm"],
                      ["rename_and_enroll", "Đổi tên+xếp"],
                      ["already_enrolled", "Đã có"],
                      ["skip_unmapped_class", "Chưa map"],
                    ] as const
                  ).map(([k, label]) => (
                    <span
                      key={k}
                      className="px-2 py-1 rounded-pill border border-border bg-paper-white"
                    >
                      {label}: {summary[k] || 0}
                    </span>
                  ))}
                </div>
              )}

              {preview.diff.length > 0 && (
                <div className="max-h-56 overflow-auto border border-border rounded-card-sm">
                  <table className="w-full text-left font-mono text-[11px]">
                    <thead className="bg-veil sticky top-0">
                      <tr>
                        <th className="p-2">#</th>
                        <th className="p-2">Mã</th>
                        <th className="p-2">Tên</th>
                        <th className="p-2">Ca Sheet</th>
                        <th className="p-2">Hành động</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.diff.slice(0, 200).map((d, i) => (
                        <tr
                          key={`${d.student_code}-${d.class_key}-${i}`}
                          className="border-t border-border-subtle"
                        >
                          <td className="p-2 text-ink-muted">{d.rowNumber}</td>
                          <td className="p-2 font-bold">{d.student_code}</td>
                          <td className="p-2">
                            {d.full_name}
                            {d.existing_full_name &&
                              d.existing_full_name !== d.full_name && (
                                <span className="block text-[10px] text-amber-800">
                                  hiện: {d.existing_full_name}
                                </span>
                              )}
                          </td>
                          <td className="p-2 truncate max-w-[120px]">
                            {d.class_key}
                          </td>
                          <td
                            className={`p-2 font-bold ${ACTION_TONE[d.action]}`}
                          >
                            {ACTION_LABEL[d.action]}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {created.length > 0 && (
            <div className="space-y-2 border border-indigo/30 rounded-card-sm p-3 bg-halo/20">
              <p className="font-mono text-[10px] font-bold uppercase text-indigo">
                Tài khoản vừa tạo — lưu / gửi phụ huynh
              </p>
              <div className="max-h-40 overflow-auto">
                <table className="w-full font-mono text-[11px]">
                  <thead>
                    <tr className="text-ink-muted">
                      <th className="text-left p-1">Mã</th>
                      <th className="text-left p-1">Tên</th>
                      <th className="text-left p-1">Username</th>
                      <th className="text-left p-1">Mật khẩu</th>
                    </tr>
                  </thead>
                  <tbody>
                    {created.map((c) => (
                      <tr key={c.student_code} className="border-t border-border-subtle">
                        <td className="p-1 font-bold">{c.student_code}</td>
                        <td className="p-1">{c.full_name}</td>
                        <td className="p-1">{c.username}</td>
                        <td className="p-1">{c.password}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button
                type="button"
                onClick={() => {
                  const lines = [
                    "Mã HS\tHọ tên\tUsername\tMật khẩu",
                    ...created.map(
                      (c) =>
                        `${c.student_code}\t${c.full_name}\t${c.username}\t${c.password}`
                    ),
                  ];
                  void navigator.clipboard?.writeText(lines.join("\n"));
                }}
                className="px-3 py-1.5 rounded-card-sm border border-border font-mono text-[10px] font-bold"
              >
                Copy bảng mật khẩu
              </button>
            </div>
          )}

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-card-sm border border-border font-mono text-xs font-bold"
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={busy || !preview || preview.valid_rows === 0}
              onClick={runApply}
              className="flex-1 py-3 rounded-card-sm bg-indigo text-paper-white border border-border font-mono text-xs font-bold disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
              Áp dụng import
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
