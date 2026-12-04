import { format } from "date-fns";

export type BookingCard = {
  id: string;
  service: string;
  staff: string;
  startsAt: string;
  endsAt: string;
  status: string;
};

export function BookingCardView({ booking }: { booking: BookingCard }) {
  const start = new Date(booking.startsAt);
  const end = new Date(booking.endsAt);

  return (
    <div className="overflow-hidden rounded-xl border border-emerald-400/35 bg-gradient-to-br from-[#0f2a22] to-[#0a1c17] shadow-lg shadow-emerald-950/30">
      <div className="border-b border-emerald-400/20 bg-emerald-500/10 px-3 py-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-200/90">
          Booking confirmed
        </p>
        <p className="mt-0.5 text-sm font-semibold text-white">
          {booking.service}
        </p>
      </div>
      <div className="space-y-2 px-3 py-2.5 text-xs text-emerald-50/95">
        <div className="flex items-start justify-between gap-3">
          <span className="text-emerald-200/70">When</span>
          <span className="text-right font-medium">
            {format(start, "EEE MMM d")}
            <br />
            {format(start, "HH:mm")} – {format(end, "HH:mm")}
          </span>
        </div>
        <div className="flex items-start justify-between gap-3">
          <span className="text-emerald-200/70">Staff</span>
          <span className="text-right font-medium">{booking.staff}</span>
        </div>
        <div className="flex items-start justify-between gap-3">
          <span className="text-emerald-200/70">Status</span>
          <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-200">
            {booking.status.toLowerCase()}
          </span>
        </div>
        <div className="flex items-start justify-between gap-3 border-t border-emerald-400/15 pt-2">
          <span className="text-emerald-200/70">Booking ID</span>
          <span className="font-mono text-[11px] text-emerald-100/90">
            {booking.id.slice(0, 10)}…
          </span>
        </div>
      </div>
    </div>
  );
}
