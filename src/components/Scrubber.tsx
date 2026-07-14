"use client";

import { useId, useRef, useState, useTransition } from "react";
import {
  downloadCsv,
  parseCsvWithPhone,
  rowsToCsv,
  scrubPhones,
  type ParsedCsv,
} from "@/lib/csv";

type FileSlot = {
  file: File | null;
  parsed: ParsedCsv | null;
  error: string | null;
};

const emptySlot = (): FileSlot => ({ file: null, parsed: null, error: null });

export default function Scrubber() {
  const listInputId = useId();
  const scrubInputId = useId();
  const listRef = useRef<HTMLInputElement>(null);
  const scrubRef = useRef<HTMLInputElement>(null);

  const [list, setList] = useState<FileSlot>(emptySlot);
  const [scrub, setScrub] = useState<FileSlot>(emptySlot);
  const [resultSummary, setResultSummary] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  async function handleFile(
    file: File | null,
    setter: (slot: FileSlot) => void,
  ) {
    if (!file) {
      setter(emptySlot());
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseCsvWithPhone(text);
      if (parsed.rows.length === 0) {
        setter({
          file,
          parsed: null,
          error: "No data rows found in this CSV.",
        });
        return;
      }
      setter({ file, parsed, error: null });
      setResultSummary(null);
      setActionError(null);
    } catch (err) {
      setter({
        file,
        parsed: null,
        error: err instanceof Error ? err.message : "Could not read CSV.",
      });
    }
  }

  function onScrub() {
    setActionError(null);

    if (!list.parsed || !scrub.parsed) {
      setActionError("Upload both CSVs before scrubbing.");
      return;
    }

    startTransition(() => {
      try {
        const remaining = scrubPhones(list.parsed!, scrub.parsed!);
        const csv = rowsToCsv(list.parsed!.headers, remaining);
        const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
        downloadCsv(`scrubbed-${stamp}.csv`, csv);

        const removed = list.parsed!.rows.length - remaining.length;
        setResultSummary(
          `Downloaded ${remaining.length} remaining row${remaining.length === 1 ? "" : "s"} (${removed} scrubbed).`,
        );
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : "Something went wrong.",
        );
      }
    });
  }

  const ready = Boolean(list.parsed && scrub.parsed);

  return (
    <div className="scrubber">
      <div className="slots">
        <FileDrop
          inputId={listInputId}
          inputRef={listRef}
          label="Your list"
          hint="CSV with everyone (before scrub)"
          slot={list}
          onPick={(file) => handleFile(file, setList)}
        />
        <FileDrop
          inputId={scrubInputId}
          inputRef={scrubRef}
          label="Scrubbed set"
          hint="CSV of numbers already contacted / removed"
          slot={scrub}
          onPick={(file) => handleFile(file, setScrub)}
        />
      </div>

      <button
        type="button"
        className="scrub-btn"
        disabled={!ready || isPending}
        onClick={onScrub}
      >
        {isPending ? "Scrubbing…" : "Who did I scrub?"}
      </button>

      {actionError && <p className="status error">{actionError}</p>}
      {resultSummary && !actionError && (
        <p className="status ok">{resultSummary}</p>
      )}

      <p className="footnote">
        Phone formats are normalized before comparison —{" "}
        <code>+1(234)567-8910</code>, <code>(234) 567-8910</code>, and{" "}
        <code>234-567-8910</code> count as the same number. Everything runs in
        your browser; files are not uploaded to a server.
      </p>
    </div>
  );
}

function FileDrop({
  inputId,
  inputRef,
  label,
  hint,
  slot,
  onPick,
}: {
  inputId: string;
  inputRef: React.RefObject<HTMLInputElement | null>;
  label: string;
  hint: string;
  slot: FileSlot;
  onPick: (file: File | null) => void;
}) {
  return (
    <label htmlFor={inputId} className="drop">
      <span className="drop-label">{label}</span>
      <span className="drop-hint">{hint}</span>
      <span className="drop-file">
        {slot.file ? slot.file.name : "Choose a .csv file"}
      </span>
      {slot.parsed && (
        <span className="drop-meta">
          {slot.parsed.rows.length} rows · phone column “
          {slot.parsed.phoneColumn}”
        </span>
      )}
      {slot.error && <span className="drop-error">{slot.error}</span>}
      <input
        id={inputId}
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        className="sr-only"
        onChange={(e) => onPick(e.target.files?.[0] ?? null)}
      />
    </label>
  );
}
