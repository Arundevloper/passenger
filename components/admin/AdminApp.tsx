"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertIcon,
  EditIcon,
  ExternalIcon,
  LogoutIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  TrainIcon,
} from "@/components/icons";
import { StatusBadge } from "@/components/site/Ticket";
import { Toran } from "@/components/site/Toran";
import { directionLabel, formatDate, isWaiting, pnrDigits, sexLabel, WAITLIST_STATUSES } from "@/lib/format";
import { plain } from "@/lib/search";
import type { Booking, Journey, Passenger, Settings } from "@/lib/types";
import { api } from "./client";
import { BookingEditor, JourneyEditor, SettingsEditor } from "./Editors";

type AdminData = { journeys: Journey[]; bookings: Booking[]; settings: Settings };
type Phase =
  | { kind: "loading" }
  | { kind: "login"; notice?: string }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: AdminData };

async function fetchAdminData(): Promise<Phase> {
  try {
    const res = await fetch("/api/admin/data", { cache: "no-store" });
    const body = await res.json().catch(() => ({}));
    if (res.status === 401) return { kind: "login" };
    if (!res.ok) return { kind: "error", message: body.error || "Could not load the passenger list." };
    return { kind: "ready", data: body as AdminData };
  } catch {
    return { kind: "error", message: "Network error — check your internet connection." };
  }
}

export default function AdminApp() {
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });

  const load = useCallback(async () => setPhase(await fetchAdminData()), []);

  useEffect(() => {
    let cancelled = false;
    fetchAdminData().then((next) => {
      if (!cancelled) setPhase(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (phase.kind === "loading") {
    return (
      <div className="grid min-h-dvh place-items-center">
        <span className="size-8 animate-spin rounded-full border-4 border-maroon-100 border-t-maroon-700" aria-label="Loading" />
      </div>
    );
  }
  if (phase.kind === "login") return <Login notice={phase.notice} onLoggedIn={load} />;
  if (phase.kind === "error") {
    return (
      <div className="grid min-h-dvh place-items-center px-4">
        <div className="card flex max-w-md flex-col items-center gap-3 px-6 py-8 text-center">
          <AlertIcon className="size-8 text-rose-600" />
          <p>{phase.message}</p>
          <button className="btn-primary" onClick={() => void load()}>
            Try again
          </button>
        </div>
      </div>
    );
  }
  return (
    <Dashboard
      data={phase.data}
      reload={load}
      onAuthLost={() => setPhase({ kind: "login", notice: "Your session expired — please log in again." })}
      onLoggedOut={() => setPhase({ kind: "login", notice: "You have been logged out." })}
    />
  );
}

// ───────────────────────────── Login ─────────────────────────────

function Login({ notice, onLoggedIn }: { notice?: string; onLoggedIn: () => Promise<void> }) {
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/admin/session", "POST", { password });
      await onLoggedIn();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="hero-pattern relative flex min-h-dvh items-center justify-center px-4 py-16">
      <Toran />
      <form onSubmit={submit} className="card w-full max-w-sm p-6 sm:p-8">
        <p className="text-xs font-bold tracking-[0.2em] text-gold-700 uppercase">Travel Desk</p>
        <h1 className="mt-1 font-display text-3xl font-bold text-maroon-900">Organiser login</h1>
        <p className="mt-1 text-sm text-muted">Add and edit tickets for the wedding guests.</p>
        {notice && !error && <p className="mt-4 rounded-xl bg-gold-50 px-3 py-2 text-sm text-gold-700">{notice}</p>}
        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">
            {error}
          </p>
        )}
        <label className="mt-5 block">
          <span className="label">Password</span>
          <div className="relative">
            <input
              className="input pr-16"
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              autoFocus
              required
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-maroon-700 hover:bg-maroon-50"
            >
              {show ? "Hide" : "Show"}
            </button>
          </div>
        </label>
        <button type="submit" className="btn-primary mt-5 w-full py-3" disabled={busy || !password}>
          {busy ? "Checking…" : "Log in"}
        </button>
        <Link href="/" className="mt-4 block text-center text-sm text-muted hover:text-maroon-700">
          ← Back to guest page
        </Link>
      </form>
    </div>
  );
}

// ───────────────────────────── Dashboard ─────────────────────────────

type View = "all" | "missing" | "waiting";
type Editor =
  | { kind: "booking"; booking: Booking | null; journeyId?: string; focusPassengerId?: string }
  | { kind: "journey"; journey: Journey | null }
  | { kind: "settings" }
  | null;

function Dashboard({
  data,
  reload,
  onAuthLost,
  onLoggedOut,
}: {
  data: AdminData;
  reload: () => Promise<void>;
  onAuthLost: () => void;
  onLoggedOut: () => void;
}) {
  const [filter, setFilter] = useState("");
  const [view, setView] = useState<View>("all");
  const [editor, setEditor] = useState<Editor>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const stats = useMemo(() => {
    const all = data.bookings.flatMap((b) => b.passengers);
    return {
      total: all.length,
      confirmed: all.filter((p) => p.status === "CNF").length,
      rac: all.filter((p) => p.status === "RAC").length,
      waitlist: all.filter((p) => WAITLIST_STATUSES.includes(p.status)).length,
      missing: all.filter((p) => !p.name.trim()).length,
    };
  }, [data.bookings]);

  const fq = plain(filter);
  const fd = filter.replace(/\D/g, "");

  const rowInView = useCallback(
    (p: Passenger) =>
      view === "all" || (view === "missing" ? !p.name.trim() : isWaiting(p.status)),
    [view],
  );
  const rowMatchesText = useCallback((p: Passenger) => !!fq && plain(p.name).includes(fq), [fq]);

  const bookingVisible = useCallback(
    (b: Booking) => {
      const textOk =
        !fq || (fd.length >= 3 && pnrDigits(b.pnr).includes(fd)) || b.passengers.some((p) => plain(p.name).includes(fq));
      return textOk && b.passengers.some(rowInView);
    },
    [fq, fd, rowInView],
  );

  const filtering = !!fq || view !== "all";
  const journeyIds = new Set(data.journeys.map((j) => j._id));
  const orphans = data.bookings.filter((b) => !journeyIds.has(b.journeyId));

  async function logout() {
    await fetch("/api/admin/session", { method: "DELETE" }).catch(() => {});
    onLoggedOut();
  }

  async function done(message: string) {
    setEditor(null);
    setToast(message);
    await reload();
  }

  const shared = { onClose: () => setEditor(null), onDone: done, onAuthLost };

  return (
    <div className="min-h-dvh pb-24">
      {/* Top bar */}
      <header className="sticky top-0 z-20 bg-maroon-800 text-gold-100 shadow-md">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3">
          <TrainIcon className="size-6 text-gold-400" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-xl leading-tight font-bold">{data.settings.title}</p>
            <p className="text-[11px] font-semibold tracking-[0.18em] text-gold-300/80 uppercase">Admin</p>
          </div>
          <Link href="/" target="_blank" className="btn hidden px-3 text-gold-100 hover:bg-white/10 sm:inline-flex">
            <ExternalIcon className="size-4" /> Guest page
          </Link>
          <button className="btn px-3 text-gold-100 hover:bg-white/10" onClick={() => setEditor({ kind: "settings" })}>
            <SettingsIcon className="size-4" /> <span className="hidden sm:inline">Settings</span>
          </button>
          <button className="btn px-3 text-gold-100 hover:bg-white/10" onClick={logout}>
            <LogoutIcon className="size-4" /> <span className="hidden sm:inline">Log out</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4">
        {/* Stats */}
        <section className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Stat label="Travellers" value={stats.total} />
          <Stat label="Confirmed" value={stats.confirmed} tone="green" />
          <Stat
            label="RAC / Waitlist"
            value={`${stats.rac} / ${stats.waitlist}`}
            tone="amber"
            active={view === "waiting"}
            onClick={() => setView(view === "waiting" ? "all" : "waiting")}
          />
          <Stat
            label="Names missing"
            value={stats.missing}
            tone={stats.missing ? "red" : "green"}
            active={view === "missing"}
            onClick={() => setView(view === "missing" ? "all" : "missing")}
            className="col-span-2 sm:col-span-2"
            hint={stats.missing ? "Guests can’t find these by name — tap to fill them in" : "Everyone is searchable"}
          />
        </section>

        {/* Toolbar */}
        <section className="sticky top-[60px] z-10 -mx-4 mt-4 bg-ivory/95 px-4 py-3 backdrop-blur">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-52 flex-1">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
              <input
                className="input pl-9"
                type="search"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter by name or PNR"
                aria-label="Filter by name or PNR"
              />
            </div>
            <div className="flex rounded-xl border border-line bg-white p-1 text-sm font-semibold">
              {(
                [
                  ["all", "All"],
                  ["missing", "No name"],
                  ["waiting", "WL / RAC"],
                ] as [View, string][]
              ).map(([v, label]) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  aria-pressed={view === v}
                  className={`rounded-lg px-3 py-1.5 transition ${view === v ? "bg-maroon-700 text-white" : "text-muted hover:bg-ivory"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              className="btn-primary"
              onClick={() => setEditor({ kind: "booking", booking: null })}
              disabled={data.journeys.length === 0}
            >
              <PlusIcon className="size-4" /> Ticket
            </button>
            <button className="btn-ghost" onClick={() => setEditor({ kind: "journey", journey: null })}>
              <PlusIcon className="size-4" /> Train
            </button>
          </div>
        </section>

        {data.journeys.length === 0 && (
          <div className="card mt-4 px-6 py-10 text-center">
            <p className="font-display text-2xl font-bold text-maroon-900">No trains yet</p>
            <p className="mt-1 text-muted">Start by adding a train, then add tickets under it.</p>
            <button className="btn-primary mt-4" onClick={() => setEditor({ kind: "journey", journey: null })}>
              <PlusIcon className="size-4" /> Add a train
            </button>
          </div>
        )}

        {/* Journeys */}
        <div className="mt-2 space-y-8">
          {data.journeys.map((j) => {
            const all = data.bookings.filter((b) => b.journeyId === j._id);
            const visible = all.filter(bookingVisible);
            if (filtering && visible.length === 0) return null;
            const travellers = all.reduce((n, b) => n + b.passengers.length, 0);
            return (
              <section key={j._id} aria-label={`${j.trainNo} ${j.trainName}`}>
                <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-line bg-white px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold tracking-[0.12em] uppercase ${
                      j.direction === "going" ? "bg-maroon-700 text-gold-100" : "bg-gold-200 text-maroon-900"
                    }`}
                  >
                    {directionLabel(j.direction)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      <span className="font-mono text-maroon-700">{j.trainNo}</span> {j.trainName}
                    </p>
                    <p className="text-sm text-muted">
                      {formatDate(j.date)}
                      {j.departureTime && ` · ${j.departureTime}`} · {j.from} ({j.fromCode}) → {j.to} ({j.toCode}) ·{" "}
                      {all.length} tickets · {travellers} travellers
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button className="btn-ghost px-3 py-2" onClick={() => setEditor({ kind: "journey", journey: j })}>
                      <EditIcon className="size-4" /> Train
                    </button>
                    <button
                      className="btn-gold px-3 py-2"
                      onClick={() => setEditor({ kind: "booking", booking: null, journeyId: j._id })}
                    >
                      <PlusIcon className="size-4" /> Ticket
                    </button>
                  </div>
                </div>
                {all.length === 0 && <p className="px-1 text-sm text-muted">No tickets on this train yet.</p>}
                <div className="grid gap-4 lg:grid-cols-2">
                  {visible.map((b) => (
                    <BookingTable
                      key={b._id}
                      booking={b}
                      dim={(p) => view !== "all" && !rowInView(p)}
                      highlight={rowMatchesText}
                      onEdit={(focusPassengerId) =>
                        setEditor({ kind: "booking", booking: b, focusPassengerId })
                      }
                    />
                  ))}
                </div>
              </section>
            );
          })}

          {orphans.length > 0 && (
            <section>
              <h2 className="mb-3 font-display text-xl font-bold text-rose-800">Tickets without a train</h2>
              <div className="grid gap-4 lg:grid-cols-2">
                {orphans.map((b) => (
                  <BookingTable
                    key={b._id}
                    booking={b}
                    dim={() => false}
                    highlight={rowMatchesText}
                    onEdit={(focusPassengerId) => setEditor({ kind: "booking", booking: b, focusPassengerId })}
                  />
                ))}
              </div>
            </section>
          )}

          {filtering && data.journeys.every((j) => !data.bookings.some((b) => b.journeyId === j._id && bookingVisible(b))) && (
            <p className="py-10 text-center text-muted">Nothing matches this filter.</p>
          )}
        </div>
      </main>

      {editor?.kind === "booking" && (
        <BookingEditor
          {...shared}
          booking={editor.booking}
          journeys={data.journeys}
          defaultJourneyId={editor.journeyId}
          focusPassengerId={editor.focusPassengerId}
        />
      )}
      {editor?.kind === "journey" && <JourneyEditor {...shared} journey={editor.journey} />}
      {editor?.kind === "settings" && <SettingsEditor {...shared} settings={data.settings} />}

      <div
        aria-live="polite"
        className={`fixed inset-x-0 bottom-5 z-50 flex justify-center px-4 transition ${
          toast ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"
        }`}
      >
        {toast && (
          <p className="rounded-full bg-maroon-900 px-5 py-2.5 text-sm font-semibold text-gold-100 shadow-xl">✓ {toast}</p>
        )}
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
  active,
  onClick,
  className,
  hint,
}: {
  label: string;
  value: number | string;
  tone?: "green" | "amber" | "red";
  active?: boolean;
  onClick?: () => void;
  className?: string;
  hint?: string;
}) {
  const color =
    tone === "green" ? "text-emerald-700" : tone === "amber" ? "text-amber-700" : tone === "red" ? "text-rose-700" : "text-maroon-900";
  const inner = (
    <>
      <p className="text-[11px] font-bold tracking-[0.14em] text-muted uppercase">{label}</p>
      <p className={`font-display text-3xl leading-tight font-bold ${color}`}>{value}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </>
  );
  const cls = `card px-4 py-3 text-left ${className ?? ""} ${active ? "ring-2 ring-maroon-600" : ""}`;
  return onClick ? (
    <button type="button" onClick={onClick} aria-pressed={active} className={`${cls} transition hover:border-maroon-200`}>
      {inner}
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

function BookingTable({
  booking: b,
  dim,
  highlight,
  onEdit,
}: {
  booking: Booking;
  dim: (p: Passenger) => boolean;
  highlight: (p: Passenger) => boolean;
  onEdit: (focusPassengerId?: string) => void;
}) {
  return (
    <article className="card overflow-hidden">
      <header className="flex items-center gap-3 border-b border-line bg-ivory/60 px-4 py-2.5">
        <div className="min-w-0 flex-1">
          <p className="font-mono font-semibold tracking-wide text-maroon-900">{b.pnr}</p>
          <p className="truncate text-xs text-muted">
            {b.ticketType}
            {b.quota && ` · ${b.quota}`}
            {b.boardingName && ` · boards at ${b.boardingName}${b.boardingCode ? ` (${b.boardingCode})` : ""}`}
          </p>
        </div>
        <button className="btn-ghost px-3 py-1.5" onClick={() => onEdit()}>
          <EditIcon className="size-4" /> Edit
        </button>
      </header>
      <table className="w-full text-sm">
        <thead className="sr-only">
          <tr>
            <th>#</th>
            <th>Name</th>
            <th>Seat</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {b.passengers.map((p, i) => {
            const waiting = isWaiting(p.status) && !p.coach;
            return (
              <tr
                key={p.id}
                onClick={() => onEdit(p.id)}
                className={`cursor-pointer transition hover:bg-gold-50 ${dim(p) ? "opacity-35" : ""} ${
                  highlight(p) ? "bg-gold-100/70" : ""
                }`}
              >
                <td className="w-10 py-2 pl-4 text-muted">{i + 1}</td>
                <td className="py-2 pr-2">
                  {p.name ? (
                    <span className="font-semibold">{p.name}</span>
                  ) : (
                    <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-800">+ Add name</span>
                  )}
                  <span className="block text-xs text-muted">
                    {[p.age !== null && `${p.age}`, sexLabel(p.sex)].filter(Boolean).join(" · ") || "—"}
                  </span>
                </td>
                <td className="py-2 pr-2 font-mono whitespace-nowrap">
                  {waiting ? `${p.status} ${p.waitNo}` : [p.coach, p.seat].filter(Boolean).join("/") || "—"}
                  {!waiting && p.berth && <span className="block font-sans text-xs text-muted">{p.berth}</span>}
                </td>
                <td className="py-2 pr-4 text-right">
                  <StatusBadge status={p.status} small />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </article>
  );
}
