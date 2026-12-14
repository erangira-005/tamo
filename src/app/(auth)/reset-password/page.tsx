"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { updatePassword, type AuthState } from "../actions";
import { FormAlert, PasswordInput } from "../auth-form-parts";

/** Reached from the email link (via /auth/confirm, which signs the user in). */
export default function ResetPasswordPage() {
  const [state, action, pending] = useActionState<AuthState, FormData>(updatePassword, {});
  return (
    <>
      <h1 className="text-3xl font-extrabold text-primary-dark">Choose a new password</h1>
      <form action={action} className="mt-8 space-y-4" noValidate>
        {state.error && <FormAlert tone="error">{state.error}</FormAlert>}
        <Field label="New password" htmlFor="password" error={state.fieldErrors?.password} hint="At least 8 characters, with a letter and a number.">
          <PasswordInput id="password" name="password" autoComplete="new-password" required />
        </Field>
        <Field label="Confirm new password" htmlFor="confirm_password" error={state.fieldErrors?.confirm_password}>
          <PasswordInput id="confirm_password" name="confirm_password" autoComplete="new-password" required />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={pending}>Update password</Button>
      </form>
    </>
  );
}
