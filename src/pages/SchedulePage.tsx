import { Calendar, Clock } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import scheduleData from "../data/schedule.json";

interface ScheduleItem {
  time?: string;
  title?: string;
  note?: string;
}

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
type DayKey = (typeof DAYS)[number];

const SCHEDULE = scheduleData as Partial<Record<DayKey, ScheduleItem[]>>;

function getTodayKey(): DayKey {
  const idx = new Date().getDay();
  return DAYS[(idx + 6) % 7] ?? "monday";
}

export function SchedulePage() {
  const today = getTodayKey();
  const [selected, setSelected] = useState<DayKey>(today);
  const items = SCHEDULE[selected] ?? [];

  return (
    <div className="mx-auto max-w-[1440px] space-y-8 px-4 py-10 sm:px-8">
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-apple-blue">
          <Calendar className="h-3.5 w-3.5" />
          Weekly Airing Calendar
        </div>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink sm:text-4xl">Release Schedule</h1>
        <p className="mt-1 text-sm text-ink-muted">Upcoming weekly episode drops</p>
      </div>

      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {DAYS.map((day) => {
          const active = day === selected;
          const isToday = day === today;
          return (
            <button
              key={day}
              type="button"
              onClick={() => setSelected(day)}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold capitalize transition ${
                active ? "bg-ink text-black" : "border border-white/10 bg-white/[0.04] text-ink-muted hover:text-ink"
              }`}
            >
              {day}
              {isToday ? " · Today" : ""}
            </button>
          );
        })}
      </div>

      {items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/15 bg-surface-elevated/60 p-14 text-center text-sm text-ink-muted">
          No scheduled releases for {selected}.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, idx) => (
            <Link
              key={`${item.title}-${idx}`}
              to={`/search?q=${encodeURIComponent(item.title ?? "")}`}
              className="group rounded-2xl border border-white/10 bg-surface-elevated p-5 transition hover:border-white/30 hover:bg-white/[0.06]"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-apple-blue/15 px-2.5 py-1 font-semibold text-apple-blue">
                  <Clock className="h-3 w-3" />
                  {item.time || "TBA"}
                </span>
                {item.note ? (
                  <span className="rounded-full bg-apple-green/15 px-2.5 py-0.5 text-[11px] font-semibold text-apple-green">
                    {item.note}
                  </span>
                ) : null}
              </div>
              <h2 className="mt-3 text-base font-semibold text-ink group-hover:text-white">
                {item.title || "Untitled"}
              </h2>
              <p className="mt-1 text-xs text-ink-muted">Tap to search episodes →</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
