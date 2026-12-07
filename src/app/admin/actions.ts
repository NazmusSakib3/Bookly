"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";
import { getDemoBusiness } from "@/lib/business";
import { adminHref } from "@/lib/admin-biz";
import type { WorkingHours } from "@/lib/booking/types";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user) {
    throw new Error("Unauthorized");
  }
  return session;
}

function bizFromForm(formData: FormData) {
  const slug = String(formData.get("businessSlug") ?? "").trim();
  return slug || null;
}

function revalidateAdmin(biz?: string | null) {
  revalidatePath(adminHref("/admin", biz));
  revalidatePath(adminHref("/admin/services", biz));
  revalidatePath(adminHref("/admin/inbox", biz));
  revalidatePath("/admin");
  revalidatePath("/admin/services");
  revalidatePath("/admin/inbox");
}

const defaultHours: WorkingHours = {
  "0": [],
  "1": [["09:00", "18:00"]],
  "2": [["09:00", "18:00"]],
  "3": [["09:00", "18:00"]],
  "4": [["09:00", "18:00"]],
  "5": [["09:00", "18:00"]],
  "6": [["10:00", "16:00"]],
};

export async function createService(formData: FormData) {
  await requireAdmin();
  const biz = bizFromForm(formData);
  const business = await getDemoBusiness(biz);
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const durationMin = Number(formData.get("durationMin") ?? 30);
  const price = Number(formData.get("price") ?? 0);

  if (!name || Number.isNaN(durationMin) || Number.isNaN(price)) {
    throw new Error("Invalid service data");
  }

  await prisma.service.create({
    data: {
      businessId: business.id,
      name,
      description: description || null,
      durationMin,
      priceCents: Math.round(price * 100),
      active: true,
    },
  });

  revalidateAdmin(business.slug);
}

export async function updateService(formData: FormData) {
  await requireAdmin();
  const biz = bizFromForm(formData);
  const business = await getDemoBusiness(biz);
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const durationMin = Number(formData.get("durationMin") ?? 30);
  const price = Number(formData.get("price") ?? 0);
  const active =
    formData.get("active") === "on" || formData.get("active") === "true";

  if (!id || !name) throw new Error("Invalid service data");

  const result = await prisma.service.updateMany({
    where: { id, businessId: business.id },
    data: {
      name,
      description: description || null,
      durationMin,
      priceCents: Math.round(price * 100),
      active,
    },
  });
  if (result.count === 0) throw new Error("Service not found");

  revalidateAdmin(business.slug);
}

export async function deleteService(formData: FormData) {
  await requireAdmin();
  const biz = bizFromForm(formData);
  const business = await getDemoBusiness(biz);
  const id = String(formData.get("id") ?? "");
  if (!id) throw new Error("Missing id");

  const result = await prisma.service.updateMany({
    where: { id, businessId: business.id },
    data: { active: false },
  });
  if (result.count === 0) throw new Error("Service not found");

  revalidateAdmin(business.slug);
}

export async function createStaff(formData: FormData) {
  await requireAdmin();
  const biz = bizFromForm(formData);
  const business = await getDemoBusiness(biz);
  const name = String(formData.get("name") ?? "").trim();
  const roleTitle = String(formData.get("roleTitle") ?? "").trim();
  if (!name) throw new Error("Name required");

  await prisma.staff.create({
    data: {
      businessId: business.id,
      name,
      roleTitle: roleTitle || null,
      workingHours: defaultHours,
      active: true,
    },
  });

  revalidateAdmin(business.slug);
}

export async function updateStaff(formData: FormData) {
  await requireAdmin();
  const biz = bizFromForm(formData);
  const business = await getDemoBusiness(biz);
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const roleTitle = String(formData.get("roleTitle") ?? "").trim();
  const active =
    formData.get("active") === "on" || formData.get("active") === "true";
  const start = String(formData.get("weekdayStart") ?? "09:00");
  const end = String(formData.get("weekdayEnd") ?? "18:00");
  const saturday = formData.get("saturday") === "on";

  if (!id || !name) throw new Error("Invalid staff data");

  const hours: WorkingHours = {
    "0": [],
    "1": [[start, end]],
    "2": [[start, end]],
    "3": [[start, end]],
    "4": [[start, end]],
    "5": [[start, end]],
    "6": saturday ? [["10:00", "16:00"]] : [],
  };

  const result = await prisma.staff.updateMany({
    where: { id, businessId: business.id },
    data: {
      name,
      roleTitle: roleTitle || null,
      active,
      workingHours: hours,
    },
  });
  if (result.count === 0) throw new Error("Staff not found");

  revalidateAdmin(business.slug);
}

export async function deleteStaff(formData: FormData) {
  await requireAdmin();
  const biz = bizFromForm(formData);
  const business = await getDemoBusiness(biz);
  const id = String(formData.get("id") ?? "");
  if (!id) throw new Error("Missing id");

  const result = await prisma.staff.updateMany({
    where: { id, businessId: business.id },
    data: { active: false },
  });
  if (result.count === 0) throw new Error("Staff not found");

  revalidateAdmin(business.slug);
}

export async function updateBookingStatus(formData: FormData) {
  await requireAdmin();
  const biz = bizFromForm(formData);
  const business = await getDemoBusiness(biz);
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (
    !id ||
    !["CONFIRMED", "CANCELLED", "COMPLETED", "PENDING"].includes(status)
  ) {
    throw new Error("Invalid booking status");
  }

  const result = await prisma.booking.updateMany({
    where: { id, businessId: business.id },
    data: {
      status: status as "CONFIRMED" | "CANCELLED" | "COMPLETED" | "PENDING",
    },
  });
  if (result.count === 0) throw new Error("Booking not found");

  revalidateAdmin(business.slug);
}
