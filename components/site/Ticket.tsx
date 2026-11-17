"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon, TrainIcon } from "@/components/icons";
import { directionLabel, formatDate, isWaiting, statusInfo, type Tone } from "@/lib/format";
import type { Companion, PublicJourney, SeatInfo, TicketStatus } from "@/lib/types";

const toneClass: Record<Tone, string> = {
  green: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-rose-50 text-rose-800 ring-rose-200",
  gray: "bg-stone-100 text-stone-700 ring-stone-200",
};

const dotClass: Record<Tone, string> = {
  green: "bg-emerald-500",
  amber: "bg-amber-500",
  red: "bg-rose-500",
  gray: "bg-stone-400",
};

export function StatusBadge({ status, small }: { status: TicketStatus; small?: boolean }) {
  const s = statusInfo(status);
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full font-semibold ring-1 ${toneClass[s.tone]} ${
        small ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      }`}
    >
      <span className={`size-1.5 rounded-full ${dotClass[s.tone]}`} />
      {s.label}
    </span>
  );
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable (e.g. insecure context) — ignore */
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex size-8 items-center justify-center rounded-lg text-muted transition hover:bg-maroon-50 hover:text-maroon-700"
      aria-label={copied ? "Copied" : label}
      title={copied ? "Copied!" : label}
    >
      {copied ? <CheckIcon className="size-4 text-emerald-600" /> : <CopyIcon className="size-4" />}
    </button>
  );
}

/** Coloured strip + train + route: shared by guest tickets and PNR results. */
export function JourneyHeader({
  journey: j,
  boardingName,
  boardingCode,
  status,
}: {
  journey: PublicJourney;
  boardingName: string;
  boardingCode: string;
  status?: TicketStatus;
}) {
  const fromName = boardingName || j.from;
  const fromCode = boardingCode || j.fromCode;
  const going = j.direction === "going";
  return (
    <>
      <div
        className={`flex items-center justify-between gap-3 px-4 py-2 text-[11px] font-bold tracking-[0.14em] uppercase ${
          going ? "bg-maroon-700 text-gold-100" : "bg-gold-200 text-maroon-900"
        }`}
      >
        <span className="flex items-center gap-1.5">
          <TrainIcon className="size-4" />
          {directionLabel(j.direction)} journey
        </span>
        <span className="tracking-wide">
          {formatDate(j.date)}
          {j.departureTime && ` · ${j.departureTime}`}
        </span>
      </div>
      <div className="px-4 pt-3.5 pb-3">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 leading-snug">
            <span className="mr-1.5 rounded-md bg-ivory px-1.5 py-0.5 font-mono text-[13px] font-semibold text-maroon-800 ring-1 ring-line">
              {j.trainNo}
            </span>
            <span className="font-semibold text-ink">{j.trainName}</span>
          </p>
          {status !== undefined && <StatusBadge status={status} />}
        </div>
        <div className="mt-3.5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
          <div className="min-w-0">
            <p className="font-display text-[28px] leading-none font-bold text-maroon-800">{fromCode || "—"}</p>
            <p className="mt-1 truncate text-[13px] text-muted">{fromName}</p>
          </div>
          <div className="flex w-16 items-center text-gold-500 sm:w-28" aria-hidden="true">
            <span className="size-1.5 rounded-full bg-current" />
            <span className="h-px flex-1 border-t border-dashed border-current" />
            <TrainIcon className="mx-1 size-4 text-maroon-600" />
            <span className="h-px flex-1 border-t border-dashed border-current" />
            <span className="size-1.5 rounded-full bg-current" />
          </div>
          <div className="min-w-0 text-right">
            <p className="font-display text-[28px] leading-none font-bold text-maroon-800">{j.toCode || "—"}</p>
            <p className="mt-1 truncate text-[13px] text-muted">{j.to}</p>
          </div>
        </div>
        {j.notes && <p className="mt-3 rounded-lg bg-gold-50 px-3 py-2 text-[13px] text-gold-700">{j.notes}</p>}
      </div>
    </>
  );
}

export function Perforation() {
  return (
    <div className="relative h-0 border-t-2 border-dashed border-line" aria-hidden="true">
      <span className="absolute -top-[11px] -left-[11px] size-5 rounded-full border border-line bg-paper" />
      <span className="absolute -top-[11px] -right-[11px] size-5 rounded-full border border-line bg-paper" />
    </div>
  );
}

function SeatField({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-bold tracking-[0.14em] text-muted uppercase">{label}</p>
      <p
        className={`truncate font-semibold text-ink ${big ? "font-mono text-2xl leading-tight text-maroon-900" : "mt-1 text-[15px]"}`}
      >
        {value || "—"}
      </p>
    </div>
  );
}

export function SeatBlock({ seat }: { seat: SeatInfo }) {
  const waiting = isWaiting(seat.status);
  const info = statusInfo(seat.status);
  return (
    <div className="px-4 py-3">
      {waiting && !seat.coach ? (
        <div className="flex items-end justify-between gap-3">
          <SeatField
            label={seat.status === "RAC" ? "RAC number" : "Waiting list"}
            value={`${seat.status} ${seat.waitNo}`.trim()}
            big
          />
          <p className="text-right text-xs text-muted">Coach &amp; berth after charting</p>
        </div>
      ) : (
        <div className="grid grid-cols-[auto_auto_1fr] gap-x-6">
          <SeatField label="Coach" value={seat.coach} big />
          <SeatField label="Berth" value={seat.seat} big />
          <SeatField label="Type" value={seat.berth} />
        </div>
      )}
      {info.hint && (
        <p
          className={`mt-3 rounded-lg px-3 py-2 text-[13px] leading-snug ${
            info.tone === "amber" ? "bg-amber-50 text-amber-900" : "bg-rose-50 text-rose-900"
          }`}
        >
          {info.hint}
        </p>
      )}
    </div>
  );
}

export function PnrStrip({ pnr, ticketType, quota }: { pnr: string; ticketType: string; quota: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line bg-ivory/70 py-1.5 pr-2 pl-4">
      <p className="flex items-center text-sm">
        <span className="mr-1.5 text-[11px] font-bold tracking-[0.14em] text-muted uppercase">PNR</span>
        <span className="font-mono font-semibold tracking-wide">{pnr}</span>
        <CopyButton text={pnr} label="Copy PNR" />
      </p>
      <p className="text-xs text-muted">
        {ticketType}
        {quota && ` · ${quota} quota`}
      </p>
    </div>
  );
}

export function companionsText(companions: Companion[]): string {
  const named = companions.filter((c) => c.name).map((c) => c.name);
  const unnamed = companions.length - named.length;
  const shown = named.slice(0, 4);
  const rest = named.length - shown.length + unnamed;
  return [shown.join(", "), rest > 0 ? `${shown.length ? "+" : ""}${rest} ${shown.length ? "more" : rest === 1 ? "other" : "others"}` : ""]
    .filter(Boolean)
    .join(" ");
}
