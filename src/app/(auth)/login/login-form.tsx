"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { login, type AuthState } from "../actions";
import { FormAlert, PasswordInput } from "../auth-form-parts";
import { PhoneSignIn } from "../phone-sign-in";
import { phoneSignInEnabled } from "@/config/site";

export function LoginForm({ next, linkError }: { next: string; linkError: boolean }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(login, {});
  return (
    <>
      <h1 className="text-3xl text-primary-dark">Welcome back</h1>
      <p className="mt-2 text-muted">Sign in to manage your campaigns.</p>
      {phoneSignInEnabled && (
        <div className="mt-8">
          <PhoneSignIn mode="login" next={next} />
          <p className="mt-6 flex items-center gap-3 text-xs font-semibold tracking-wide text-muted uppercase"><span className="h-px flex-1 bg-line" />or with email<span className="h-px flex-1 bg-line" /></p>
        </div>
      )}
      <form action={action} className={phoneSignInEnabled ? "mt-6 space-y-4" : "mt-8 space-y-4"} noValidate>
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
      <p className="mt-6 text-center text-sm text-muted">New to Impano? <Link href={`/register${next !== "/dashboard" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-primary hover:underline">Create an account</Link></p>
    </>
  );
}
