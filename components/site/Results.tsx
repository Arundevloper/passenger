"use client";

import { ShareIcon, UsersIcon } from "@/components/icons";
import { directionLabel, formatDate, initials, isWaiting, sexLabel, statusInfo } from "@/lib/format";
import type { BookingResult, Direction, GuestResult, Trip } from "@/lib/types";
import { JourneyHeader, Perforation, PnrStrip, SeatBlock, StatusBadge, companionsText } from "./Ticket";

function seatLine(t: Trip): string {
  const s = t.seat;
  if (isWaiting(s.status) && !s.coach) return `${s.status} ${s.waitNo} (${statusInfo(s.status).label})`;
  return [s.coach && `Coach ${s.coach}`, s.seat && `Berth ${s.seat}${s.berth ? ` (${s.berth})` : ""}`, statusInfo(s.status).label]
    .filter(Boolean)
    .join(" · ");
}

function shareText(guest: GuestResult): string {
  const lines = [`*${guest.name}* — wedding travel`];
  for (const t of guest.trips) {
    const j = t.journey;
    lines.push(
      "",
      `🚆 ${directionLabel(j.direction)} · ${formatDate(j.date)}${j.departureTime ? ` · ${j.departureTime}` : ""}`,
      `${j.trainNo} ${j.trainName}`,
      `${t.boardingName || j.from} (${t.boardingCode || j.fromCode}) → ${j.to} (${j.toCode})`,
      seatLine(t),
      `PNR ${t.pnr}`,
    );
  }
  return lines.join("\n");
}

function ShareButton({ guest }: { guest: GuestResult }) {
  async function share() {
    const url = `${window.location.origin}/?q=${encodeURIComponent(guest.name)}`;
    const text = shareText(guest);
    if (navigator.share) {
      try {
        await navigator.share({ title: `${guest.name} — wedding travel`, text, url });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n\n${url}`)}`, "_blank", "noopener");
  }
  return (
    <button type="button" onClick={share} className="btn-ghost shrink-0 px-3 py-2" aria-label={`Share ${guest.name}'s tickets`}>
      <ShareIcon className="size-4" />
      <span className="hidden sm:inline">Share</span>
    </button>
  );
}

function MissingLeg({ direction }: { direction: Direction }) {
  return (
    <div className="rounded-2xl border border-dashed border-line px-4 py-3 text-[13px] leading-snug text-muted">
      <span className="font-semibold text-ink">No {directionLabel(direction).toLowerCase()} ticket found under this name.</span>{" "}
      It may be on a counter ticket without a name, or spelt differently — try{" "}
      <a href="#help" className="font-semibold text-maroon-700 underline-offset-2 hover:underline">
        asking the family
      </a>
      .
    </div>
  );
}

function TripTicket({ trip }: { trip: Trip }) {
  const companions = companionsText(trip.companions);
  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
      <JourneyHeader
        journey={trip.journey}
        boardingName={trip.boardingName}
        boardingCode={trip.boardingCode}
        status={trip.seat.status}
      />
      <Perforation />
      <SeatBlock seat={trip.seat} />
      <PnrStrip pnr={trip.pnr} ticketType={trip.ticketType} quota={trip.quota} />
      {companions && (
        <p className="flex items-start gap-2 border-t border-line px-4 py-2.5 text-[13px] text-muted">
          <UsersIcon className="mt-px size-4 shrink-0 text-gold-500" />
          <span>
            Same ticket: <span className="text-ink">{companions}</span>
          </span>
        </p>
      )}
    </article>
  );
}

export function GuestCard({ guest, index }: { guest: GuestResult; index: number }) {
  const hasGoing = guest.trips.some((t) => t.journey.direction === "going");
  const hasReturn = guest.trips.some((t) => t.journey.direction === "return");
  const meta = [guest.age !== null && `${guest.age} yrs`, sexLabel(guest.sex)].filter(Boolean).join(" · ");
  return (
    <section className="card animate-rise overflow-hidden" style={{ animationDelay: `${Math.min(index, 6) * 50}ms` }}>
      <header className="flex items-center gap-3 px-4 pt-4 pb-3">
        <div className="grid size-12 shrink-0 place-items-center rounded-full bg-maroon-700 font-display text-xl font-bold text-gold-100 ring-4 ring-gold-100">
          {initials(guest.name)}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-[26px] leading-tight font-bold text-maroon-900">{guest.name}</h3>
          {meta && <p className="text-sm text-muted">{meta}</p>}
        </div>
        <ShareButton guest={guest} />
      </header>
      <div className="space-y-3 px-3 pb-3 sm:px-4 sm:pb-4">
        {guest.trips.map((t, i) => (
          <TripTicket key={`${t.pnr}-${i}`} trip={t} />
        ))}
        {!hasGoing && <MissingLeg direction="going" />}
        {!hasReturn && <MissingLeg direction="return" />}
      </div>
    </section>
  );
}

export function BookingCard({ booking }: { booking: BookingResult }) {
  return (
    <section className="card animate-rise overflow-hidden">
      <JourneyHeader journey={booking.journey} boardingName={booking.boardingName} boardingCode={booking.boardingCode} />
      <Perforation />
      <ul className="divide-y divide-line">
        {booking.passengers.map((p, i) => {
          const waiting = isWaiting(p.status) && !p.coach;
          return (
            <li key={i} className="flex items-center gap-3 px-4 py-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gold-100 text-sm font-bold text-maroon-800">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`truncate font-semibold ${p.name ? "text-ink" : "text-muted italic"}`}>
                  {p.name || `Passenger ${i + 1}`}
                </p>
                <p className="text-xs text-muted">
                  {[p.age !== null && `${p.age} yrs`, sexLabel(p.sex)].filter(Boolean).join(" · ") || "—"}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-base font-semibold text-maroon-900">
                  {waiting ? `${p.status} ${p.waitNo}` : [p.coach, p.seat].filter(Boolean).join(" / ") || "—"}
                </p>
                {!waiting && p.berth && <p className="text-xs text-muted">{p.berth}</p>}
              </div>
              <div className="hidden w-28 justify-end sm:flex">
                <StatusBadge status={p.status} small />
              </div>
            </li>
          );
        })}
      </ul>
      <PnrStrip pnr={booking.pnr} ticketType={booking.ticketType} quota={booking.quota} />
    </section>
  );
}
