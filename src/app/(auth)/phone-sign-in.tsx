"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { FormAlert } from "./auth-form-parts";

const toE164 = (raw: string) => {
  const m = raw.replace(/[\s-]/g, "").match(/^(?:\+?250|0)?(7[2389]\d{7})$/);
  return m ? `+250${m[1]}` : null;
};
const safeNext = (next: string) => (next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");

/**
 * Sign in or sign up with a phone number and a 6-digit code sent by SMS.
 * No password, no email needed — which suits most people in Rwanda.
 */
export function PhoneSignIn({ mode, next = "/dashboard" }: { mode: "login" | "register"; next?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [terms, setTerms] = useState(false);
  const [code, setCode] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!open) {
    return (
      <Button type="button" variant="secondary" size="lg" className="w-full" onClick={() => setOpen(true)}>
        <Smartphone aria-hidden /> {mode === "login" ? "Sign in with your phone number" : "Sign up with your phone number"}
      </Button>
    );
  }

  const sendCode = () => start(async () => {
    setError(null);
    const e164 = toE164(phone);
    if (!e164) return setError("Enter an MTN or Airtel number like 078 123 4567.");
    if (mode === "register" && name.trim().length < 2) return setError("Enter your name.");
    if (mode === "register" && !terms) return setError("Please accept the Terms and Privacy policy.");
    const { error } = await createClient().auth.signInWithOtp({
      phone: e164,
      options: { shouldCreateUser: mode === "register", data: mode === "register" ? { full_name: name.trim() } : undefined },
    });
    if (error) {
      return setError(/signups not allowed|not found/i.test(error.message)
        ? "There's no account with this number yet. Create one instead."
        : /rate|too many|seconds/i.test(error.message) ? "Please wait a minute before asking for another code." : "We couldn't send a code. Please try again.");
    }
    setSentTo(e164);
  });

  const verify = () => start(async () => {
    setError(null);
    if (!sentTo || !/^\d{6}$/.test(code)) return setError("Enter the 6-digit code from the text message.");
    const { error } = await createClient().auth.verifyOtp({ phone: sentTo, token: code, type: "sms" });
    if (error) return setError("That code isn't right or has expired. Try again or send a new one.");
    router.replace(safeNext(next));
    router.refresh();
  });

  return (
    <div className="space-y-4 rounded-lg border border-line p-4">
      {error && <FormAlert tone="error">{error}</FormAlert>}
      {sentTo ? (
        <>
          <p className="text-sm">We texted a 6-digit code to <strong>{sentTo.replace(/^\+250/, "0")}</strong>.</p>
          <Field label="Code" htmlFor="otp">
            <Input id="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className="text-center text-xl tracking-[0.4em]" />
          </Field>
          <Button type="button" size="lg" className="w-full" loading={pending} onClick={verify}>
            {mode === "login" ? "Sign in" : "Create account"}
          </Button>
          <button type="button" className="w-full text-sm font-semibold text-primary hover:underline" onClick={() => { setSentTo(null); setCode(""); }}>
            Use a different number or send a new code
          </button>
        </>
      ) : (
        <>
          {mode === "register" && (
            <Field label="Full name" htmlFor="phone_name">
              <Input id="phone_name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
          )}
          <Field label="Phone number" htmlFor="phone" hint="MTN or Airtel. We'll text you a code.">
            <Input id="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="078 123 4567" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          {mode === "register" && (
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-0.5 size-4 accent-[var(--brand-primary)]" />
              <span>I agree to the <Link href="/terms" className="font-semibold text-primary underline" target="_blank">Terms</Link> and <Link href="/privacy" className="font-semibold text-primary underline" target="_blank">Privacy policy</Link>.</span>
            </label>
          )}
          <Button type="button" size="lg" className="w-full" loading={pending} onClick={sendCode}>Text me a code</Button>
        </>
      )}
    </div>
  );
}
