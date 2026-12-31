"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { str, type FormState } from "@/lib/admin/form";
import { researchCamping } from "@/lib/ai/research";
import { requireUser } from "@/lib/auth/session";

/** Looks up a camping by name (web search) or reads a pasted link, and opens the suggestion. */
export async function researchAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const res = await researchCamping({ query: str(fd, "query"), pastedText: str(fd, "text") });
  if (!res.ok) return { error: res.error };
  revalidatePath("/admin/inbox");
  redirect(`/admin/inbox/${res.id}`);
}
