"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { str, type FormState } from "@/lib/admin/form";
import { removeUpload, storeUpload } from "@/lib/admin/images";
import { saveCamping } from "@/lib/admin/save";
import { requireUser } from "@/lib/auth/session";
import { CONTENT_TAG } from "@/lib/campings";
import { getDb } from "@/lib/db/client";
import { campings, candidates, photos, reviews } from "@/lib/db/schema";

const refresh = (id?: number) => {
  updateTag(CONTENT_TAG);
  revalidatePath("/admin/campings");
  if (id) revalidatePath(`/admin/campings/${id}`);
};

/** Saves the camping form (new or existing). A suggestion from the AI inbox is marked as approved. */
export async function saveCampingAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = Number(fd.get("id")) || null;
  const candidateId = Number(fd.get("candidateId")) || null;
  const saved = await saveCamping(fd, id);
  if ("error" in saved) return { error: saved.error };
  if (candidateId) {
    await getDb()!
      .update(candidates)
      .set({ status: "approved", reviewedBy: user.id, campingId: saved.id })
      .where(and(eq(candidates.id, candidateId), eq(candidates.status, "new")));
    revalidatePath("/admin/inbox");
  }
  refresh(saved.id);
  if (!id) redirect(`/admin/campings/${saved.id}?saved=1`);
  return { ok: "Opgeslagen." };
}

export async function deleteCampingAction(fd: FormData) {
  await requireUser("admin");
  const id = Number(fd.get("id"));
  const db = getDb()!;
  const files = await db.select({ url: photos.url }).from(photos).where(eq(photos.campingId, id));
  await db.delete(campings).where(eq(campings.id, id));
  await Promise.all(files.map((f) => removeUpload(f.url)));
  refresh();
  redirect("/admin/campings");
}

export async function addPhotosAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const campingId = Number(fd.get("campingId"));
  const db = getDb()!;
  const [camping] = await db.select({ id: campings.id }).from(campings).where(eq(campings.id, campingId));
  if (!camping) return { error: "Deze camping bestaat niet meer." };
  const files = fd.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) return { error: "Kies een of meer foto's." };
  if (files.length > 12) return { error: "Upload maximaal 12 foto's per keer." };
  const [{ next }] = await db.select({ next: sql<number>`coalesce(max(${photos.sortOrder}), 0)::int` }).from(photos).where(eq(photos.campingId, campingId));
  let added = 0;
  const errors: string[] = [];
  for (const file of files) {
    const stored = await storeUpload(file, "campings");
    if ("error" in stored) {
      errors.push(`${file.name}: ${stored.error}`);
      continue;
    }
    added++;
    await db.insert(photos).values({ campingId, ...stored, captionNl: str(fd, "captionNl"), captionEn: str(fd, "captionEn") || str(fd, "captionNl"), credit: str(fd, "credit"), sortOrder: next + added });
  }
  refresh(campingId);
  if (added === 0) return { error: errors.join(" ") };
  return { ok: `${added} foto${added === 1 ? "" : "'s"} toegevoegd.${errors.length ? ` Niet gelukt: ${errors.join(" ")}` : ""}` };
}

export async function deletePhotoAction(fd: FormData) {
  await requireUser();
  const [row] = await getDb()!
    .delete(photos)
    .where(eq(photos.id, Number(fd.get("id"))))
    .returning({ url: photos.url, campingId: photos.campingId });
  if (row) {
    await removeUpload(row.url);
    refresh(row.campingId);
  }
}

/** Puts a photo first: it becomes the picture at the top of the camping page. */
export async function coverPhotoAction(fd: FormData) {
  await requireUser();
  const db = getDb()!;
  const [row] = await db.select().from(photos).where(eq(photos.id, Number(fd.get("id"))));
  if (!row) return;
  const [{ min }] = await db.select({ min: sql<number>`coalesce(min(${photos.sortOrder}), 0)::int` }).from(photos).where(eq(photos.campingId, row.campingId));
  await db.update(photos).set({ sortOrder: min - 1 }).where(eq(photos.id, row.id));
  refresh(row.campingId);
}

export async function saveReviewAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const campingId = Number(fd.get("campingId"));
  const rating = Number(fd.get("rating"));
  const bodyNl = str(fd, "bodyNl");
  if (!(rating >= 1 && rating <= 5) || !Number.isInteger(rating)) return { error: "Kies 1 tot 5 tenten." };
  if (bodyNl.length < 10) return { error: "Schrijf de review (Nederlands)." };
  if (bodyNl.length > 5000 || str(fd, "bodyEn").length > 5000) return { error: "De review is te lang (maximaal 5000 tekens)." };
  const db = getDb()!;
  const [camping] = await db.select({ id: campings.id }).from(campings).where(eq(campings.id, campingId));
  if (!camping) return { error: "Deze camping bestaat niet meer." };
  await db.insert(reviews).values({
    campingId,
    rating,
    author: str(fd, "author").slice(0, 80),
    visited: str(fd, "visited").slice(0, 60),
    titleNl: str(fd, "titleNl").slice(0, 120),
    titleEn: str(fd, "titleEn").slice(0, 120) || str(fd, "titleNl").slice(0, 120),
    bodyNl,
    bodyEn: str(fd, "bodyEn") || bodyNl,
  });
  refresh(campingId);
  return { ok: "Review toegevoegd." };
}

export async function deleteReviewAction(fd: FormData) {
  await requireUser();
  const [row] = await getDb()!
    .delete(reviews)
    .where(eq(reviews.id, Number(fd.get("id"))))
    .returning({ campingId: reviews.campingId });
  if (row) refresh(row.campingId);
}

/** Rejects suggestions in the AI inbox. */
export async function rejectCandidatesAction(fd: FormData) {
  const user = await requireUser();
  const ids = fd.getAll("id").map(Number).filter(Boolean);
  if (ids.length) await getDb()!.update(candidates).set({ status: "rejected", reviewedBy: user.id }).where(and(inArray(candidates.id, ids), eq(candidates.status, "new")));
  revalidatePath("/admin/inbox");
  redirect("/admin/inbox");
}
