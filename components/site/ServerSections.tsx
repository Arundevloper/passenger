import { connection } from "next/server";
import { PhoneIcon, TrainIcon, WhatsAppIcon } from "@/components/icons";
import { dateParts, directionLabel } from "@/lib/format";
import { loadSettings, loadTrainsOverview } from "@/lib/site";

export async function HeroTitle() {
  await connection();
  const s = await loadSettings();
  return (
    <>
      <h1 className="font-display text-[44px] leading-[1.05] font-bold text-gold-100 drop-shadow-sm sm:text-6xl">
        {s.title}
      </h1>
      {s.subtitle && <p className="mx-auto mt-3 max-w-md text-base text-gold-100/80 sm:text-lg">{s.subtitle}</p>}
    </>
  );
}

export function HeroTitleFallback() {
  return (
    <div className="flex flex-col items-center gap-3" aria-hidden="true">
      <div className="h-12 w-72 max-w-full animate-pulse rounded-lg bg-white/10" />
      <div className="h-5 w-64 max-w-full animate-pulse rounded bg-white/10" />
    </div>
  );
}

export async function TrainsOverview() {
  await connection();
  const trains = await loadTrainsOverview();
  if (trains.length === 0) return null;
  return (
    <section aria-labelledby="trains-heading">
      <h2 id="trains-heading" className="mb-3 flex items-center gap-2 px-1 font-display text-2xl font-bold text-maroon-900">
        <TrainIcon className="size-5 text-gold-500" />
        Wedding trains
      </h2>
      <ul className="space-y-3">
        {trains.map(({ journey: j, travellers }) => {
          const d = dateParts(j.date);
          const going = j.direction === "going";
          return (
            <li key={j._id} className="card flex items-stretch overflow-hidden">
              <div
                className={`flex w-[72px] shrink-0 flex-col items-center justify-center py-3 ${
                  going ? "bg-maroon-700 text-gold-100" : "bg-gold-200 text-maroon-900"
                }`}
              >
                <span className="text-[10px] font-bold tracking-[0.16em] uppercase opacity-80">{d?.weekday}</span>
                <span className="font-display text-3xl leading-none font-bold">{d?.day ?? "?"}</span>
                <span className="text-xs font-semibold uppercase">{d?.month}</span>
              </div>
              <div className="min-w-0 flex-1 px-4 py-3">
                <p className="text-[11px] font-bold tracking-[0.14em] text-gold-700 uppercase">
                  {directionLabel(j.direction)} journey
                </p>
                <p className="truncate font-semibold">
                  <span className="font-mono text-maroon-700">{j.trainNo}</span> · {j.trainName}
                </p>
                <p className="mt-0.5 truncate text-sm text-muted">
                  {j.from} <span className="text-gold-500">→</span> {j.to}
                  {j.departureTime && ` · departs ${j.departureTime}`}
                </p>
              </div>
              <div className="hidden flex-col items-end justify-center pr-4 text-right sm:flex">
                <span className="font-display text-2xl leading-none font-bold text-maroon-800">{travellers}</span>
                <span className="text-xs text-muted">travellers</span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export async function HelpSection() {
  await connection();
  const s = await loadSettings();
  if (!s.message && s.contacts.length === 0) return null;
  return (
    <section id="help" className="card mt-10 scroll-mt-6 overflow-hidden">
      <div className="border-b border-line bg-gold-50 px-5 py-3">
        <h2 className="font-display text-2xl font-bold text-maroon-900">Need help?</h2>
      </div>
      <div className="space-y-4 px-5 py-4">
        {s.message && <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink">{s.message}</p>}
        {s.contacts.length > 0 && (
          <ul className="grid gap-3 sm:grid-cols-2">
            {s.contacts.map((c, i) => {
              const digits = c.phone.replace(/\D/g, "");
              const wa = digits.length === 10 ? `91${digits}` : digits;
              return (
                <li key={i} className="flex items-center gap-3 rounded-xl border border-line bg-white p-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{c.name || "Contact"}</p>
                    {c.phone && <p className="font-mono text-sm text-muted">{c.phone}</p>}
                  </div>
                  {digits && (
                    <>
                      <a
                        href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}
                        className="grid size-10 place-items-center rounded-full bg-maroon-50 text-maroon-700 hover:bg-maroon-100"
                        aria-label={`Call ${c.name}`}
                      >
                        <PhoneIcon className="size-[18px]" />
                      </a>
                      <a
                        href={`https://wa.me/${wa}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="grid size-10 place-items-center rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        aria-label={`WhatsApp ${c.name}`}
                      >
                        <WhatsAppIcon className="size-5" />
                      </a>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
