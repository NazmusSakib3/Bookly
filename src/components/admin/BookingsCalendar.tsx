"use client";

import {
  addDays,
  addMinutes,
  differenceInMinutes,
  format,
  isSameDay,
  startOfDay,
  startOfWeek,
} from "date-fns";
import { useMemo, useState } from "react";
import { updateBookingStatus } from "@/app/admin/actions";

export type CalendarBooking = {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
  customerName: string;
  customerPhone: string;
  serviceName: string;
  staffName: string;
  staffId: string;
};

const HOUR_START = 8;
const HOUR_END = 20;
const PX_PER_MIN = 1.2;

export function BookingsCalendar({
  bookings,
  businessSlug,
}: {
  bookings: CalendarBooking[];
  businessSlug: string;
}) {
  const [anchor, setAnchor] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [view, setView] = useState<"week" | "day">("week");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const days = useMemo(() => {
    if (view === "day") return [anchor];
    return Array.from({ length: 7 }, (_, i) => addDays(anchor, i));
  }, [anchor, view]);

  const hours = useMemo(
    () => Array.from({ length: HOUR_END - HOUR_START }, (_, i) => HOUR_START + i),
    [],
  );

  const selected = bookings.find((b) => b.id === selectedId) ?? null;

  function dayBookings(day: Date) {
    return bookings.filter(
      (b) =>
        isSameDay(new Date(b.startsAt), day) &&
        b.status !== "CANCELLED",
    );
  }

  function topOffset(startsAt: string) {
    const start = new Date(startsAt);
    const base = startOfDay(start);
    const mins = differenceInMinutes(start, addMinutes(base, HOUR_START * 60));
    return Math.max(0, mins) * PX_PER_MIN;
  }

  function height(startsAt: string, endsAt: string) {
    return Math.max(24, differenceInMinutes(new Date(endsAt), new Date(startsAt)) * PX_PER_MIN);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setAnchor((d) => addDays(d, view === "day" ? -1 : -7))
            }
            className="rounded-md border border-stone-300 px-2 py-1 text-sm"
          >
            ←
          </button>
          <button
            type="button"
            onClick={() =>
              setAnchor(
                view === "day"
                  ? startOfDay(new Date())
                  : startOfWeek(new Date(), { weekStartsOn: 1 }),
              )
            }
            className="rounded-md border border-stone-300 px-2 py-1 text-sm"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() =>
              setAnchor((d) => addDays(d, view === "day" ? 1 : 7))
            }
            className="rounded-md border border-stone-300 px-2 py-1 text-sm"
          >
            →
          </button>
          <p className="ml-2 text-sm font-medium text-stone-700">
            {view === "day"
              ? format(anchor, "EEEE, MMM d")
              : `${format(days[0], "MMM d")} – ${format(days[6], "MMM d, yyyy")}`}
          </p>
        </div>
        <div className="flex rounded-lg border border-stone-300 p-0.5 text-sm">
          <button
            type="button"
            onClick={() => {
              setView("week");
              setAnchor(startOfWeek(anchor, { weekStartsOn: 1 }));
            }}
            className={`rounded-md px-3 py-1 ${
              view === "week" ? "bg-stone-900 text-white" : "text-stone-600"
            }`}
          >
            Week
          </button>
          <button
            type="button"
            onClick={() => {
              setView("day");
              setAnchor(startOfDay(anchor));
            }}
            className={`rounded-md px-3 py-1 ${
              view === "day" ? "bg-stone-900 text-white" : "text-stone-600"
            }`}
          >
            Day
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
        <div
          className="grid min-w-[720px]"
          style={{
            gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))`,
          }}
        >
          <div className="border-b border-stone-200" />
          {days.map((day) => (
            <div
              key={day.toISOString()}
              className="border-b border-l border-stone-200 px-2 py-2 text-center"
            >
              <p className="text-xs uppercase text-stone-400">
                {format(day, "EEE")}
              </p>
              <p className="text-sm font-semibold text-stone-800">
                {format(day, "d")}
              </p>
            </div>
          ))}

          <div className="relative border-stone-100">
            {hours.map((h) => (
              <div
                key={h}
                className="border-b border-stone-100 pr-2 text-right text-[10px] text-stone-400"
                style={{ height: 60 * PX_PER_MIN }}
              >
                {format(addMinutes(startOfDay(new Date()), h * 60), "HH:mm")}
              </div>
            ))}
          </div>

          {days.map((day) => (
            <div
              key={`col-${day.toISOString()}`}
              className="relative border-l border-stone-100"
              style={{ height: (HOUR_END - HOUR_START) * 60 * PX_PER_MIN }}
            >
              {hours.map((h) => (
                <div
                  key={h}
                  className="absolute inset-x-0 border-b border-stone-50"
                  style={{ top: (h - HOUR_START) * 60 * PX_PER_MIN, height: 0 }}
                />
              ))}
              {dayBookings(day).map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedId(b.id)}
                  className={`absolute inset-x-1 overflow-hidden rounded-md border px-1.5 py-1 text-left text-[10px] leading-tight shadow-sm ${
                    selectedId === b.id
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-emerald-200 bg-emerald-50 text-emerald-950"
                  }`}
                  style={{
                    top: topOffset(b.startsAt),
                    height: height(b.startsAt, b.endsAt),
                  }}
                  title={`${b.serviceName} · ${b.customerName}`}
                >
                  <span className="block truncate font-semibold">
                    {format(new Date(b.startsAt), "HH:mm")} {b.serviceName}
                  </span>
                  <span className="block truncate opacity-80">
                    {b.staffName} · {b.customerName}
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      {selected && (
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold text-stone-900">
                {selected.serviceName}
              </h3>
              <p className="text-sm text-stone-600">
                {format(new Date(selected.startsAt), "EEE MMM d, HH:mm")} –{" "}
                {format(new Date(selected.endsAt), "HH:mm")} · {selected.staffName}
              </p>
              <p className="mt-1 text-sm text-stone-500">
                {selected.customerName} · {selected.customerPhone}
              </p>
              <p className="mt-1 text-xs text-stone-400">
                Status: {selected.status} · ID {selected.id}
              </p>
            </div>
            <div className="flex gap-2">
              <form action={updateBookingStatus}>
                <input type="hidden" name="businessSlug" value={businessSlug} />
                <input type="hidden" name="id" value={selected.id} />
                <input type="hidden" name="status" value="COMPLETED" />
                <button
                  type="submit"
                  className="rounded-md border border-stone-300 px-3 py-1.5 text-xs hover:bg-stone-50"
                >
                  Mark completed
                </button>
              </form>
              <form action={updateBookingStatus}>
                <input type="hidden" name="businessSlug" value={businessSlug} />
                <input type="hidden" name="id" value={selected.id} />
                <input type="hidden" name="status" value="CANCELLED" />
                <button
                  type="submit"
                  className="rounded-md border border-red-200 px-3 py-1.5 text-xs text-red-700 hover:bg-red-50"
                >
                  Cancel
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      <details className="rounded-xl border border-stone-200 bg-white">
        <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-stone-700">
          List view ({bookings.length})
        </summary>
        <div className="overflow-x-auto border-t border-stone-100">
          <table className="w-full text-left text-sm">
            <thead className="bg-stone-50 text-stone-500">
              <tr>
                <th className="px-4 py-2 font-medium">When</th>
                <th className="px-4 py-2 font-medium">Service</th>
                <th className="px-4 py-2 font-medium">Staff</th>
                <th className="px-4 py-2 font-medium">Customer</th>
                <th className="px-4 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => (
                <tr key={b.id} className="border-t border-stone-100">
                  <td className="px-4 py-2 whitespace-nowrap">
                    {format(new Date(b.startsAt), "EEE MMM d, HH:mm")}
                  </td>
                  <td className="px-4 py-2">{b.serviceName}</td>
                  <td className="px-4 py-2">{b.staffName}</td>
                  <td className="px-4 py-2">{b.customerName}</td>
                  <td className="px-4 py-2">{b.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
