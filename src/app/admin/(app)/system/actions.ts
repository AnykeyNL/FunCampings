"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { checkForUpdates, requestUpdate, type UpdateCheck } from "@/lib/system/updates";

export async function checkAction(): Promise<UpdateCheck | { error: string }> {
  await requireUser("admin");
  try {
    return await checkForUpdates();
  } catch (e) {
    return { error: e instanceof Error ? e.message.split("\n")[0] : "Controleren mislukt" };
  }
}

export async function updateAction(): Promise<{ ok: boolean }> {
  await requireUser("admin");
  const ok = await requestUpdate();
  revalidatePath("/admin/system");
  return { ok };
}
