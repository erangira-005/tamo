"use client";

import Link from "next/link";
import { useActionState } from "react";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { register, type AuthState } from "../actions";
import { FormAlert, PasswordInput } from "../auth-form-parts";
import { PhoneSignIn } from "../phone-sign-in";
import { phoneSignInEnabled } from "@/config/site";

export function RegisterForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(register, {});
  if (state.success) {
    return (
      <div className="text-center">
        <div className="mx-auto grid size-14 place-items-center rounded-lg bg-sage text-primary"><MailCheck className="size-6" /></div>
        <h1 className="mt-5 text-2xl">Check your email</h1>
        <p className="mt-2 text-muted">{state.success}</p>
        <Button asChild variant="secondary" className="mt-6"><Link href="/login">Back to sign in</Link></Button>
      </div>
    );
  }
  const fe = state.fieldErrors ?? {};
  return (
    <>
      <h1 className="text-3xl text-primary-dark">Create your account</h1>
      <p className="mt-2 text-muted">Start your first campaign in minutes. It&apos;s free.</p>
      {phoneSignInEnabled && (
        <div className="mt-8">
          <PhoneSignIn mode="register" />
          <p className="mt-6 flex items-center gap-3 text-xs font-semibold tracking-wide text-muted uppercase"><span className="h-px flex-1 bg-line" />or with email<span className="h-px flex-1 bg-line" /></p>
        </div>
      )}
      <form action={action} className={phoneSignInEnabled ? "mt-6 space-y-4" : "mt-8 space-y-4"} noValidate>
        {state.error && <FormAlert tone="error">{state.error}</FormAlert>}
        <Field label="Full name" htmlFor="full_name" error={fe.full_name}>
          <Input id="full_name" name="full_name" autoComplete="name" required defaultValue={state.values?.full_name} aria-invalid={Boolean(fe.full_name)} />
        </Field>
        <Field label="Email" htmlFor="email" error={fe.email}>
          <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} aria-invalid={Boolean(fe.email)} />
        </Field>
        <Field label="Password" htmlFor="password" error={fe.password} hint="At least 8 characters, with a letter and a number.">
          <PasswordInput id="password" name="password" autoComplete="new-password" required aria-invalid={Boolean(fe.password)} />
        </Field>
        <Field label="Confirm password" htmlFor="confirm_password" error={fe.confirm_password}>
          <PasswordInput id="confirm_password" name="confirm_password" autoComplete="new-password" required aria-invalid={Boolean(fe.confirm_password)} />
        </Field>
        <div>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" name="accept_terms" className="mt-0.5 size-4 accent-[var(--brand-primary)]" />
            <span>I agree to the <Link href="/terms" className="font-semibold text-primary underline" target="_blank">Terms</Link> and <Link href="/privacy" className="font-semibold text-primary underline" target="_blank">Privacy policy</Link>.</span>
          </label>
          {fe.accept_terms && <p role="alert" className="mt-1.5 text-sm text-danger">{fe.accept_terms}</p>}
        </div>
        <Button type="submit" size="lg" className="w-full" loading={pending}>Create account</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">Already have an account? <Link href="/login" className="font-semibold text-primary hover:underline">Sign in</Link></p>
    </>
  );
}
