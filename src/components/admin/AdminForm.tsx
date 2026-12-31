"use client";

import { startTransition, useActionState } from "react";
import type { FormState } from "@/lib/admin/form";

export function AdminForm({
  action,
  children,
  submitLabel = "Opslaan",
  pendingLabel = "Bezig…",
  className = "",
}: {
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  children: React.ReactNode;
  submitLabel?: string;
  pendingLabel?: string;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  // Submit by hand instead of <form action>, so React does not clear the form
  // and an editor keeps what they typed when saving fails.
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  };
  return (
    <form onSubmit={onSubmit} className={`grid gap-4 ${className}`}>
      {children}
      {state?.error && (
        <p role="alert" className="rounded-xl bg-[#fde2e7] px-4 py-3 text-sm font-bold text-pink-ink">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="rounded-xl bg-[#dff3d8] px-4 py-3 text-sm font-bold text-[#2f6b1f]">
          {state.ok}
        </p>
      )}
      <div>
        <button
          type="submit"
          disabled={pending}
          className="min-h-12 rounded-full bg-ink px-6 font-bold text-cream pop disabled:opacity-60"
        >
          {pending ? pendingLabel : submitLabel}
        </button>
      </div>
    </form>
  );
}
