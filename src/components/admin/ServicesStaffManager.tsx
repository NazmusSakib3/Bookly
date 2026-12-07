"use client";

import {
  createService,
  createStaff,
  deleteService,
  deleteStaff,
  updateService,
  updateStaff,
} from "@/app/admin/actions";
import type { WorkingHours } from "@/lib/booking/types";

type ServiceRow = {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  priceCents: number;
  active: boolean;
};

type StaffRow = {
  id: string;
  name: string;
  roleTitle: string | null;
  active: boolean;
  workingHours: WorkingHours;
};

function weekdayWindow(hours: WorkingHours): { start: string; end: string; saturday: boolean } {
  const mon = hours["1"]?.[0];
  return {
    start: mon?.[0] ?? "09:00",
    end: mon?.[1] ?? "18:00",
    saturday: (hours["6"]?.length ?? 0) > 0,
  };
}

export function ServicesStaffManager({
  businessSlug,
  services,
  staff,
}: {
  businessSlug: string;
  services: ServiceRow[];
  staff: StaffRow[];
}) {
  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">
            Services
          </h2>
        </div>

        <form
          action={createService}
          className="grid gap-2 rounded-xl border border-dashed border-stone-300 bg-white p-4 sm:grid-cols-5"
        >
          <input type="hidden" name="businessSlug" value={businessSlug} />
          <input
            name="name"
            required
            placeholder="Name"
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm sm:col-span-1"
          />
          <input
            name="description"
            placeholder="Description"
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm sm:col-span-2"
          />
          <input
            name="durationMin"
            type="number"
            min={5}
            defaultValue={30}
            placeholder="Minutes"
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <input
              name="price"
              type="number"
              min={0}
              step="0.01"
              defaultValue={25}
              placeholder="Price"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-stone-900 px-3 py-2 text-sm font-medium text-white"
            >
              Add
            </button>
          </div>
        </form>

        <div className="grid gap-3 sm:grid-cols-2">
          {services.map((s) => (
            <article
              key={s.id}
              className={`rounded-xl border bg-white p-4 ${
                s.active ? "border-stone-200" : "border-stone-200 opacity-60"
              }`}
            >
              <form action={updateService} className="space-y-2">
                <input type="hidden" name="businessSlug" value={businessSlug} />
                <input type="hidden" name="id" value={s.id} />
                <div className="flex gap-2">
                  <input
                    name="name"
                    defaultValue={s.name}
                    className="flex-1 rounded-lg border border-stone-300 px-2 py-1.5 text-sm font-medium"
                  />
                  <input
                    name="price"
                    type="number"
                    step="0.01"
                    defaultValue={(s.priceCents / 100).toFixed(2)}
                    className="w-24 rounded-lg border border-stone-300 px-2 py-1.5 text-sm"
                  />
                </div>
                <input
                  name="description"
                  defaultValue={s.description ?? ""}
                  placeholder="Description"
                  className="w-full rounded-lg border border-stone-300 px-2 py-1.5 text-sm"
                />
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1 text-xs text-stone-600">
                    <span>Mins</span>
                    <input
                      name="durationMin"
                      type="number"
                      defaultValue={s.durationMin}
                      className="w-16 rounded border border-stone-300 px-1 py-1"
                    />
                  </label>
                  <label className="flex items-center gap-1 text-xs text-stone-600">
                    <input
                      name="active"
                      type="checkbox"
                      defaultChecked={s.active}
                    />
                    Active
                  </label>
                  <button
                    type="submit"
                    className="ml-auto rounded-md border border-stone-300 px-2 py-1 text-xs hover:bg-stone-50"
                  >
                    Save
                  </button>
                </div>
              </form>
              <form action={deleteService} className="mt-2">
                <input type="hidden" name="businessSlug" value={businessSlug} />
                <input type="hidden" name="id" value={s.id} />
                <button
                  type="submit"
                  className="text-xs text-red-600 hover:underline"
                >
                  Deactivate
                </button>
              </form>
            </article>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">
          Staff
        </h2>

        <form
          action={createStaff}
          className="flex flex-wrap gap-2 rounded-xl border border-dashed border-stone-300 bg-white p-4"
        >
          <input type="hidden" name="businessSlug" value={businessSlug} />
          <input
            name="name"
            required
            placeholder="Name"
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <input
            name="roleTitle"
            placeholder="Role"
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-stone-900 px-3 py-2 text-sm font-medium text-white"
          >
            Add staff
          </button>
        </form>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {staff.map((s) => {
            const window = weekdayWindow(s.workingHours);
            return (
              <article
                key={s.id}
                className={`rounded-xl border bg-white p-4 ${
                  s.active ? "border-stone-200" : "opacity-60"
                }`}
              >
                <form action={updateStaff} className="space-y-2">
                  <input type="hidden" name="businessSlug" value={businessSlug} />
                  <input type="hidden" name="id" value={s.id} />
                  <input
                    name="name"
                    defaultValue={s.name}
                    className="w-full rounded-lg border border-stone-300 px-2 py-1.5 text-sm font-medium"
                  />
                  <input
                    name="roleTitle"
                    defaultValue={s.roleTitle ?? ""}
                    placeholder="Role"
                    className="w-full rounded-lg border border-stone-300 px-2 py-1.5 text-sm"
                  />
                  <div className="flex gap-2 text-xs text-stone-600">
                    <label className="flex items-center gap-1">
                      Start
                      <input
                        name="weekdayStart"
                        type="time"
                        defaultValue={window.start}
                        className="rounded border border-stone-300 px-1 py-1"
                      />
                    </label>
                    <label className="flex items-center gap-1">
                      End
                      <input
                        name="weekdayEnd"
                        type="time"
                        defaultValue={window.end}
                        className="rounded border border-stone-300 px-1 py-1"
                      />
                    </label>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-stone-600">
                    <input
                      name="saturday"
                      type="checkbox"
                      defaultChecked={window.saturday}
                    />
                    Works Saturdays
                  </label>
                  <label className="flex items-center gap-2 text-xs text-stone-600">
                    <input
                      name="active"
                      type="checkbox"
                      defaultChecked={s.active}
                    />
                    Active
                  </label>
                  <button
                    type="submit"
                    className="rounded-md border border-stone-300 px-2 py-1 text-xs hover:bg-stone-50"
                  >
                    Save
                  </button>
                </form>
                <form action={deleteStaff} className="mt-2">
                  <input type="hidden" name="businessSlug" value={businessSlug} />
                  <input type="hidden" name="id" value={s.id} />
                  <button
                    type="submit"
                    className="text-xs text-red-600 hover:underline"
                  >
                    Deactivate
                  </button>
                </form>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
