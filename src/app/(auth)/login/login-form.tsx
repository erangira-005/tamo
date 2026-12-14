"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { login, type AuthState } from "../actions";
import { FormAlert, PasswordInput } from "../auth-form-parts";

export function LoginForm({ next, linkError }: { next: string; linkError: boolean }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(login, {});
  return (
    <>
      <h1 className="text-3xl font-extrabold text-primary-dark">Welcome back</h1>
      <p className="mt-2 text-muted">Sign in to manage your campaigns.</p>
      <form action={action} className="mt-8 space-y-4" noValidate>
        <input type="hidden" name="next" value={next} />
        {linkError && <FormAlert tone="error">That link has expired or was already used. Please try again.</FormAlert>}
        {state.error && <FormAlert tone="error">{state.error}</FormAlert>}
        <Field label="Email" htmlFor="email" error={state.fieldErrors?.email}>
          <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} aria-invalid={Boolean(state.fieldErrors?.email)} />
        </Field>
        <Field label="Password" htmlFor="password" error={state.fieldErrors?.password}>
          <PasswordInput id="password" name="password" autoComplete="current-password" required aria-invalid={Boolean(state.fieldErrors?.password)} />
        </Field>
        <div className="text-right"><Link href="/forgot-password" className="text-sm font-semibold text-primary hover:underline">Forgot password?</Link></div>
        <Button type="submit" size="lg" className="w-full" loading={pending}>Sign in</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">New to Tamo? <Link href={`/register${next !== "/dashboard" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-primary hover:underline">Create an account</Link></p>
    </>
  );
}
