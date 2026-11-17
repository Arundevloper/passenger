"use client";

import { useState, type FormEvent } from "react";
import { PlusIcon, TrashIcon } from "@/components/icons";
import { directionLabel, formatDate } from "@/lib/format";
import { BERTHS } from "@/lib/types";
import type { Berth, Booking, Contact, Direction, Journey, Settings, Sex, TicketStatus } from "@/lib/types";
import { api, ApiError, tempId } from "./client";
import { ConfirmButton, Field, FormError, Modal } from "./Modal";

type Done = (message: string) => void;

interface EditorProps {
  onClose: () => void;
  onDone: Done;
  onAuthLost: () => void;
}

/** Shared save/delete plumbing for the three editors. */
function useSubmit(onDone: Done, onAuthLost: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setError(null);
    try {
      await action();
      onDone(success);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) onAuthLost();
      else setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}

// ───────────────────────────── Booking ─────────────────────────────

const STATUS_OPTIONS: { value: TicketStatus; label: string }[] = [
  { value: "CNF", label: "CNF · Confirmed" },
  { value: "RAC", label: "RAC" },
  { value: "RLWL", label: "RLWL · Waitlist" },
  { value: "GNWL", label: "GNWL · Waitlist" },
  { value: "PQWL", label: "PQWL · Waitlist" },
  { value: "RSWL", label: "RSWL · Waitlist" },
  { value: "WL", label: "WL · Waitlist" },
  { value: "CAN", label: "Cancelled" },
  { value: "", label: "Not set" },
];

type PassengerForm = {
  id: string;
  name: string;
  age: string;
  sex: Sex;
  status: TicketStatus;
  coach: string;
  seat: string;
  berth: Berth;
  waitNo: string;
};

type BookingForm = Omit<Booking, "_id" | "passengers" | "updatedAt"> & { passengers: PassengerForm[] };

function emptyPassenger(prev?: PassengerForm): PassengerForm {
  return {
    id: tempId(),
    name: "",
    age: "",
    sex: "",
    status: prev?.status ?? "CNF",
    coach: prev?.coach ?? "",
    seat: "",
    berth: "",
    waitNo: "",
  };
}

function toForm(b: Booking | null, journeyId: string): BookingForm {
  if (!b) {
    return {
      journeyId,
      pnr: "",
      ticketType: "E-Ticket",
      quota: "General",
      boardingName: "",
      boardingCode: "",
      notes: "",
      passengers: [emptyPassenger()],
    };
  }
  return {
    journeyId: b.journeyId,
    pnr: b.pnr,
    ticketType: b.ticketType,
    quota: b.quota,
    boardingName: b.boardingName,
    boardingCode: b.boardingCode,
    notes: b.notes ?? "",
    passengers: b.passengers.map((p) => ({ ...p, age: p.age === null ? "" : String(p.age) })),
  };
}

export function journeyOptionLabel(j: Journey) {
  return `${directionLabel(j.direction)} · ${formatDate(j.date)} · ${j.trainNo} ${j.trainName} (${j.fromCode || j.from} → ${
    j.toCode || j.to
  })`;
}

export function BookingEditor({
  booking,
  journeys,
  defaultJourneyId,
  focusPassengerId,
  ...props
}: EditorProps & {
  booking: Booking | null;
  journeys: Journey[];
  defaultJourneyId?: string;
  focusPassengerId?: string;
}) {
  const [form, setForm] = useState<BookingForm>(() => toForm(booking, defaultJourneyId ?? journeys[0]?._id ?? ""));
  const { busy, error, run } = useSubmit(props.onDone, props.onAuthLost);
  const journey = journeys.find((j) => j._id === form.journeyId);

  const set = <K extends keyof BookingForm>(key: K, value: BookingForm[K]) => setForm((f) => ({ ...f, [key]: value }));
  const setP = (i: number, patch: Partial<PassengerForm>) =>
    setForm((f) => ({ ...f, passengers: f.passengers.map((p, idx) => (idx === i ? { ...p, ...patch } : p)) }));

  function submit(e: FormEvent) {
    e.preventDefault();
    const payload = {
      ...form,
      passengers: form.passengers.map((p) => ({ ...p, age: p.age.trim() === "" ? null : Number(p.age) })),
    };
    run(
      () => (booking ? api(`/api/admin/bookings/${booking._id}`, "PUT", payload) : api("/api/admin/bookings", "POST", payload)),
      booking ? `Saved PNR ${form.pnr}` : `Added PNR ${form.pnr}`,
    );
  }

  const missing = form.passengers.filter((p) => !p.name.trim()).length;

  return (
    <Modal
      wide
      title={booking ? `Edit ticket ${booking.pnr}` : "Add a ticket"}
      subtitle={journey ? journeyOptionLabel(journey) : "Choose the train below"}
      onClose={props.onClose}
      onSubmit={submit}
      footer={
        <>
          {booking && (
            <ConfirmButton
              disabled={busy}
              onConfirm={() => run(() => api(`/api/admin/bookings/${booking._id}`, "DELETE"), `Deleted PNR ${booking.pnr}`)}
            >
              <TrashIcon className="size-4" /> Delete ticket
            </ConfirmButton>
          )}
          <span className="flex-1" />
          <button type="button" className="btn-ghost" onClick={props.onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? "Saving…" : booking ? "Save changes" : "Add ticket"}
          </button>
        </>
      }
    >
      <FormError message={error} />

      <fieldset className="grid gap-4 sm:grid-cols-6">
        <Field label="Train" className="sm:col-span-6">
          <select className="input" value={form.journeyId} onChange={(e) => set("journeyId", e.target.value)} required>
            {journeys.length === 0 && <option value="">Add a train first</option>}
            {journeys.map((j) => (
              <option key={j._id} value={j._id}>
                {journeyOptionLabel(j)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="PNR" className="sm:col-span-2">
          <input
            className="input font-mono"
            value={form.pnr}
            onChange={(e) => set("pnr", e.target.value)}
            placeholder="e.g. 6950577184"
            inputMode="numeric"
            required
          />
        </Field>
        <Field label="Ticket type" className="sm:col-span-2">
          <select className="input" value={form.ticketType} onChange={(e) => set("ticketType", e.target.value)}>
            {["E-Ticket", "Window Ticket", "Other"].map((t) => (
              <option key={t}>{t}</option>
            ))}
            {!["E-Ticket", "Window Ticket", "Other"].includes(form.ticketType) && <option>{form.ticketType}</option>}
          </select>
        </Field>
        <Field label="Quota" className="sm:col-span-2">
          <input className="input" list="quota-list" value={form.quota} onChange={(e) => set("quota", e.target.value)} placeholder="General" />
          <datalist id="quota-list">
            {["General", "Ladies", "Tatkal", "Premium Tatkal", "Senior Citizen"].map((q) => (
              <option key={q} value={q} />
            ))}
          </datalist>
        </Field>
        <Field label="Boarding station (if different)" className="sm:col-span-4">
          <input
            className="input"
            value={form.boardingName}
            onChange={(e) => set("boardingName", e.target.value)}
            placeholder={journey ? `Default: ${journey.from}` : "e.g. Surat"}
          />
        </Field>
        <Field label="Station code" className="sm:col-span-2">
          <input
            className="input uppercase"
            value={form.boardingCode}
            onChange={(e) => set("boardingCode", e.target.value)}
            placeholder={journey?.fromCode || "e.g. ST"}
          />
        </Field>
      </fieldset>

      <div className="mt-7 mb-3 flex items-end justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-bold text-maroon-900">Passengers ({form.passengers.length})</h3>
          {missing > 0 && (
            <p className="text-sm text-amber-700">
              {missing} without a name — guests can only find themselves by name once it’s filled in.
            </p>
          )}
        </div>
      </div>

      <ol className="space-y-3">
        {form.passengers.map((p, i) => (
          <li
            key={p.id}
            className={`rounded-2xl border bg-white p-3 sm:p-4 ${p.name.trim() ? "border-line" : "border-amber-300 bg-amber-50/40"}`}
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="grid size-7 place-items-center rounded-full bg-gold-100 text-sm font-bold text-maroon-800">{i + 1}</span>
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm text-muted hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40"
                disabled={form.passengers.length === 1}
                onClick={() => setForm((f) => ({ ...f, passengers: f.passengers.filter((_, idx) => idx !== i) }))}
                aria-label={`Remove passenger ${i + 1}`}
              >
                <TrashIcon className="size-4" /> Remove
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
              <Field label="Name" className="col-span-2 sm:col-span-3">
                <input
                  className={`input uppercase ${p.name.trim() ? "" : "border-amber-300"}`}
                  value={p.name}
                  onChange={(e) => setP(i, { name: e.target.value })}
                  placeholder="Name not on ticket — add it"
                  autoFocus={p.id === focusPassengerId}
                />
              </Field>
              <Field label="Age">
                <input
                  className="input"
                  value={p.age}
                  onChange={(e) => setP(i, { age: e.target.value.replace(/\D/g, "").slice(0, 3) })}
                  inputMode="numeric"
                  placeholder="—"
                />
              </Field>
              <Field label="Sex" className="sm:col-span-2">
                <div className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-ivory p-1">
                  {(["M", "F", ""] as Sex[]).map((s) => (
                    <button
                      key={s || "none"}
                      type="button"
                      onClick={() => setP(i, { sex: s })}
                      className={`rounded-lg py-1.5 text-sm font-semibold transition ${
                        p.sex === s ? "bg-maroon-700 text-white shadow-sm" : "text-muted hover:bg-white"
                      }`}
                      aria-pressed={p.sex === s}
                    >
                      {s === "M" ? "Male" : s === "F" ? "Female" : "—"}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="Status" className="col-span-2">
                <select className="input" value={p.status} onChange={(e) => setP(i, { status: e.target.value as TicketStatus })}>
                  {STATUS_OPTIONS.map((o) => (
                    <option key={o.value || "none"} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Coach">
                <input className="input uppercase" value={p.coach} onChange={(e) => setP(i, { coach: e.target.value })} placeholder="S4" />
              </Field>
              <Field label="Berth no.">
                <input
                  className="input"
                  value={p.seat}
                  onChange={(e) => setP(i, { seat: e.target.value })}
                  inputMode="numeric"
                  placeholder="22"
                />
              </Field>
              <Field label="Berth type">
                <select className="input" value={p.berth} onChange={(e) => setP(i, { berth: e.target.value as Berth })}>
                  {BERTHS.map((b) => (
                    <option key={b || "none"} value={b}>
                      {b || "—"}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="WL / RAC no.">
                <input
                  className="input"
                  value={p.waitNo}
                  onChange={(e) => setP(i, { waitNo: e.target.value })}
                  inputMode="numeric"
                  placeholder="—"
                />
              </Field>
            </div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="btn-ghost mt-3 w-full border-dashed"
        disabled={form.passengers.length >= 12}
        onClick={() => setForm((f) => ({ ...f, passengers: [...f.passengers, emptyPassenger(f.passengers.at(-1))] }))}
      >
        <PlusIcon className="size-4" /> Add passenger
      </button>
    </Modal>
  );
}

// ───────────────────────────── Journey ─────────────────────────────

type JourneyForm = Omit<Journey, "_id">;

export function JourneyEditor({ journey, ...props }: EditorProps & { journey: Journey | null }) {
  const [form, setForm] = useState<JourneyForm>(() => {
    if (journey) {
      const { _id: _ignored, ...rest } = journey;
      void _ignored;
      return rest;
    }
    return {
      direction: "going",
      trainNo: "",
      trainName: "",
      from: "",
      fromCode: "",
      to: "",
      toCode: "",
      date: "",
      departureTime: "",
      notes: "",
    };
  });
  const { busy, error, run } = useSubmit(props.onDone, props.onAuthLost);
  const set = <K extends keyof JourneyForm>(key: K, value: JourneyForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  function submit(e: FormEvent) {
    e.preventDefault();
    run(
      () => (journey ? api(`/api/admin/journeys/${journey._id}`, "PUT", form) : api("/api/admin/journeys", "POST", form)),
      journey ? `Saved train ${form.trainNo}` : `Added train ${form.trainNo}`,
    );
  }

  return (
    <Modal
      title={journey ? `Edit train ${journey.trainNo}` : "Add a train"}
      subtitle="A train leg that guests travel on — tickets are added under it."
      onClose={props.onClose}
      onSubmit={submit}
      footer={
        <>
          {journey && (
            <ConfirmButton
              disabled={busy}
              onConfirm={() => run(() => api(`/api/admin/journeys/${journey._id}`, "DELETE"), `Deleted train ${journey.trainNo}`)}
            >
              <TrashIcon className="size-4" /> Delete train
            </ConfirmButton>
          )}
          <span className="flex-1" />
          <button type="button" className="btn-ghost" onClick={props.onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? "Saving…" : journey ? "Save changes" : "Add train"}
          </button>
        </>
      }
    >
      <FormError message={error} />
      <div className="grid gap-4 sm:grid-cols-6">
        <div className="sm:col-span-6">
          <span className="label">Journey</span>
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-ivory p-1">
            {(["going", "return"] as Direction[]).map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={form.direction === d}
                onClick={() => set("direction", d)}
                className={`rounded-lg py-2 text-sm font-semibold transition ${
                  form.direction === d ? "bg-maroon-700 text-white shadow-sm" : "text-muted hover:bg-white"
                }`}
              >
                {directionLabel(d)}
              </button>
            ))}
          </div>
        </div>
        <Field label="Train no." className="sm:col-span-2">
          <input className="input font-mono" value={form.trainNo} onChange={(e) => set("trainNo", e.target.value)} placeholder="12994" required />
        </Field>
        <Field label="Train name" className="sm:col-span-4">
          <input className="input" value={form.trainName} onChange={(e) => set("trainName", e.target.value)} placeholder="Puri – Gandhidham SF Express" />
        </Field>
        <Field label="Date" className="sm:col-span-3">
          <input className="input" type="date" value={form.date} onChange={(e) => set("date", e.target.value)} required />
        </Field>
        <Field label="Departure time (optional)" className="sm:col-span-3">
          <input className="input" type="time" value={form.departureTime} onChange={(e) => set("departureTime", e.target.value)} />
        </Field>
        <Field label="From station" className="sm:col-span-4">
          <input className="input" value={form.from} onChange={(e) => set("from", e.target.value)} placeholder="Nagpur" required />
        </Field>
        <Field label="Code" className="sm:col-span-2">
          <input className="input uppercase" value={form.fromCode} onChange={(e) => set("fromCode", e.target.value)} placeholder="NGP" />
        </Field>
        <Field label="To station" className="sm:col-span-4">
          <input className="input" value={form.to} onChange={(e) => set("to", e.target.value)} placeholder="Vadodara Jn" required />
        </Field>
        <Field label="Code" className="sm:col-span-2">
          <input className="input uppercase" value={form.toCode} onChange={(e) => set("toCode", e.target.value)} placeholder="BRC" />
        </Field>
        <Field label="Note for guests (optional)" className="sm:col-span-6">
          <textarea
            className="input min-h-20"
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
            placeholder="e.g. Reach the station 30 minutes early. Food will be packed."
          />
        </Field>
      </div>
    </Modal>
  );
}

// ───────────────────────────── Settings ─────────────────────────────

export function SettingsEditor({ settings, ...props }: EditorProps & { settings: Settings }) {
  const [form, setForm] = useState<Settings>(() => ({
    ...settings,
    contacts: settings.contacts.length ? settings.contacts : [{ name: "", phone: "" }],
  }));
  const { busy, error, run } = useSubmit(props.onDone, props.onAuthLost);
  const setContact = (i: number, patch: Partial<Contact>) =>
    setForm((f) => ({ ...f, contacts: f.contacts.map((c, idx) => (idx === i ? { ...c, ...patch } : c)) }));

  return (
    <Modal
      title="Site settings"
      subtitle="What guests see at the top and bottom of the page."
      onClose={props.onClose}
      onSubmit={(e) => {
        e.preventDefault();
        run(() => api("/api/admin/settings", "PUT", form), "Settings saved");
      }}
      footer={
        <>
          <span className="flex-1" />
          <button type="button" className="btn-ghost" onClick={props.onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? "Saving…" : "Save settings"}
          </button>
        </>
      }
    >
      <FormError message={error} />
      <div className="space-y-4">
        <Field label="Title">
          <input
            className="input"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Arun weds Priya"
            required
          />
        </Field>
        <Field label="Subtitle">
          <input className="input" value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} />
        </Field>
        <Field label="Message in the help box">
          <textarea
            className="input min-h-24"
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
          />
        </Field>
        <div>
          <span className="label">Contacts for guests (call / WhatsApp)</span>
          <div className="space-y-2">
            {form.contacts.map((c, i) => (
              <div key={i} className="flex gap-2">
                <input
                  className="input"
                  value={c.name}
                  onChange={(e) => setContact(i, { name: e.target.value })}
                  placeholder="Name, e.g. Ramesh (Mama ji)"
                  aria-label={`Contact ${i + 1} name`}
                />
                <input
                  className="input max-w-44 font-mono"
                  value={c.phone}
                  onChange={(e) => setContact(i, { phone: e.target.value })}
                  placeholder="98xxxxxxxx"
                  inputMode="tel"
                  aria-label={`Contact ${i + 1} phone`}
                />
                <button
                  type="button"
                  className="grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-rose-50 hover:text-rose-700"
                  onClick={() => setForm((f) => ({ ...f, contacts: f.contacts.filter((_, idx) => idx !== i) }))}
                  aria-label={`Remove contact ${i + 1}`}
                >
                  <TrashIcon className="size-4" />
                </button>
              </div>
            ))}
          </div>
          {form.contacts.length < 4 && (
            <button
              type="button"
              className="btn-ghost mt-2 border-dashed"
              onClick={() => setForm((f) => ({ ...f, contacts: [...f.contacts, { name: "", phone: "" }] }))}
            >
              <PlusIcon className="size-4" /> Add contact
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
