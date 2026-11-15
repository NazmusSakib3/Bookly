export type DayHours = [string, string][];

/** Keys are weekday numbers as strings: "0" (Sun) … "6" (Sat) */
export type WorkingHours = Record<string, DayHours>;

export type TimeSlot = {
  startsAt: Date;
  endsAt: Date;
  staffId: string;
  staffName: string;
};
