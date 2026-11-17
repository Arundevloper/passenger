"use client";

import { useEffect, useId, useState, useSyncExternalStore, type ReactNode } from "react";
import { AlertIcon, CloseIcon, SearchIcon } from "@/components/icons";
import { MIN_QUERY } from "@/lib/search";
import type { SearchResponse } from "@/lib/types";
import { BookingCard, GuestCard } from "./Results";

type Outcome = { key: string; data?: SearchResponse; error?: string };

const noopSubscribe = () => () => {};
const readUrlQuery = () => new URLSearchParams(window.location.search).get("q") ?? "";

function syncUrl(q: string) {
  const url = new URL(window.location.href);
  if ((url.searchParams.get("q") ?? "") === q) return;
  if (q) url.searchParams.set("q", q);
  else url.searchParams.delete("q");
  window.history.replaceState(window.history.state, "", url);
}

export default function SearchExperience({ idle }: { idle?: ReactNode }) {
  const inputId = useId();
  // Start from ?q= in the link (so a shared link opens straight to the result).
  const urlQuery = useSyncExternalStore(noopSubscribe, readUrlQuery, () => "");
  const [typed, setTyped] = useState<string | null>(null);
  const value = typed ?? urlQuery;
  const q = value.trim();
  const active = q.length >= MIN_QUERY;

  const [attempt, setAttempt] = useState(0);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const key = `${q.toLowerCase()}#${attempt}`;

  useEffect(() => {
    if (typed !== null) syncUrl(q);
    if (!active) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || "Search failed");
        setOutcome({ key, data: body as SearchResponse });
      } catch (err) {
        if (ctrl.signal.aborted) return;
        setOutcome({
          key,
          error: err instanceof TypeError ? "You seem to be offline. Check your internet and try again." : (err as Error).message,
        });
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q, active, key, typed]);

  const current = active && outcome?.key === key ? outcome : null;
  const loading = active && !current;

  return (
    <div>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          (document.activeElement as HTMLElement | null)?.blur(); // close the phone keyboard
        }}
        className="card relative p-2.5 sm:p-3"
      >
        <label htmlFor={inputId} className="sr-only">
          Your name or PNR
        </label>
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-maroon-600" />
          <input
            id={inputId}
            type="search"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="words"
            spellCheck={false}
            value={value}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Type your name, e.g. Savitri"
            className="h-14 w-full rounded-xl border border-line bg-white pr-12 pl-12 text-lg text-ink outline-none transition placeholder:text-muted/60 focus:border-maroon-600 focus:ring-4 focus:ring-maroon-100 [&::-webkit-search-cancel-button]:hidden"
          />
          {loading ? (
            <span className="absolute top-1/2 right-4 size-5 -translate-y-1/2 animate-spin rounded-full border-2 border-maroon-200 border-t-maroon-700" />
          ) : (
            value && (
              <button
                type="button"
                onClick={() => setTyped("")}
                className="absolute top-1/2 right-2 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-maroon-50 hover:text-maroon-700"
                aria-label="Clear search"
              >
                <CloseIcon className="size-5" />
              </button>
            )
          )}
        </div>
        <p className="px-2 pt-2 text-[13px] text-muted">
          Search by your name as written on the ticket, or by your 10-digit PNR.
        </p>
      </form>

      <div className="mt-6" aria-live="polite">
        {!active && idle}
        {loading && <LoadingCards />}
        {current?.error && (
          <div className="card flex flex-col items-center gap-3 px-6 py-8 text-center">
            <AlertIcon className="size-8 text-rose-600" />
            <p className="text-ink">{current.error}</p>
            <button type="button" className="btn-primary" onClick={() => setAttempt((a) => a + 1)}>
              Try again
            </button>
          </div>
        )}
        {current?.data && <ResultsList data={current.data} />}
      </div>
    </div>
  );
}

function ResultsList({ data }: { data: SearchResponse }) {
  if (data.mode === "pnr") {
    if (data.bookings.length === 0) {
      return (
        <NotFound
          title={`No ticket with PNR ${data.query}`}
          body="Please check the number on your ticket (all 10 digits), or search by your name instead."
        />
      );
    }
    return (
      <div className="space-y-5">
        {data.bookings.map((b) => (
          <BookingCard key={b.pnr} booking={b} />
        ))}
      </div>
    );
  }

  const exact = data.guests.filter((g) => g.match === "exact");
  const similar = data.guests.filter((g) => g.match === "similar");
  if (data.guests.length === 0) {
    return (
      <NotFound
        title={`No one found for “${data.query}”`}
        body="Try just your first name, a shorter spelling (e.g. “Sav” for Savitri), or your PNR number. Some counter tickets don’t have names yet."
      />
    );
  }
  return (
    <div className="space-y-5">
      {exact.length > 0 && (
        <p className="px-1 text-sm text-muted">
          {exact.length === 1 ? "1 traveller" : `${exact.length} travellers`} found
        </p>
      )}
      {exact.map((g, i) => (
        <GuestCard key={g.key} guest={g} index={i} />
      ))}
      {similar.length > 0 && (
        <>
          <div className="flex items-center gap-3 px-1 pt-2">
            <span className="h-px flex-1 bg-line" />
            <p className="text-sm font-semibold text-muted">
              {exact.length ? "Similar names" : "Did you mean…"}
            </p>
            <span className="h-px flex-1 bg-line" />
          </div>
          {similar.map((g, i) => (
            <GuestCard key={g.key} guest={g} index={exact.length + i} />
          ))}
        </>
      )}
    </div>
  );
}

function NotFound({ title, body }: { title: string; body: string }) {
  return (
    <div className="card animate-rise flex flex-col items-center gap-2 px-6 py-10 text-center">
      <div className="mb-1 grid size-14 place-items-center rounded-full bg-gold-100 text-2xl">🙏</div>
      <p className="font-display text-2xl font-bold text-maroon-900">{title}</p>
      <p className="max-w-md text-[15px] text-muted">{body}</p>
      <a href="#help" className="mt-2 text-sm font-semibold text-maroon-700 hover:underline">
        Need help? Contact the family ↓
      </a>
    </div>
  );
}

function LoadingCards() {
  return (
    <div className="space-y-4" aria-label="Searching">
      {[0, 1].map((i) => (
        <div key={i} className="card animate-pulse p-4">
          <div className="flex items-center gap-3">
            <div className="size-12 rounded-full bg-gold-100" />
            <div className="space-y-2">
              <div className="h-5 w-40 rounded bg-gold-100" />
              <div className="h-3 w-24 rounded bg-line" />
            </div>
          </div>
          <div className="mt-4 h-32 rounded-2xl bg-ivory" />
        </div>
      ))}
    </div>
  );
}
