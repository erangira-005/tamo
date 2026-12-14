"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { requestPasswordReset, type AuthState } from "../actions";
import { FormAlert } from "../auth-form-parts";

export default function ForgotPasswordPage() {
  const [state, action, pending] = useActionState<AuthState, FormData>(requestPasswordReset, {});
  return (
    <>
      <h1 className="text-3xl font-extrabold text-primary-dark">Reset your password</h1>
      <p className="mt-2 text-muted">Enter your email and we&apos;ll send you a link to choose a new password.</p>
      <form action={action} className="mt-8 space-y-4" noValidate>
        {state.error && <FormAlert tone="error">{state.error}</FormAlert>}
        {state.success && <FormAlert tone="success">{state.success}</FormAlert>}
        <Field label="Email" htmlFor="email" error={state.fieldErrors?.email}>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={pending}>Send reset link</Button>
      </form>
      <p className="mt-6 text-center text-sm"><Link href="/login" className="font-semibold text-primary hover:underline">Back to sign in</Link></p>
    </>
  );
}
