"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Banknote, KeyRound, UserRound } from "lucide-react";
import type { Profile } from "@/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { SwitchRow } from "@/components/ui/switch";
import { toast } from "@/components/ui/toaster";
import { ImageUpload } from "@/components/dashboard/image-upload";
import { PasswordInput } from "@/app/(auth)/auth-form-parts";
import { changePassword, updateProfile } from "./actions";

export function SettingsForms({ userId, email, profile }: { userId: string; email: string; profile: Profile }) {
  const router = useRouter();
  const [p, setP] = useState({
    full_name: profile.full_name ?? "",
    phone: profile.phone ?? "",
    avatar_url: profile.avatar_url,
    preferred_language: profile.preferred_language as "en" | "rw" | "fr",
    notify_on_contribution: profile.notify_on_contribution,
    notify_by_email: profile.notify_by_email,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState({ password: "", confirm_password: "" });
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({});
  const [pwSaving, setPwSaving] = useState(false);

  async function saveProfile() {
    setSaving(true);
    const res = await updateProfile({ ...p, avatar_url: p.avatar_url ?? "" });
    setSaving(false);
    setErrors(res.fieldErrors ?? {});
    if (res.ok) { toast.success(res.message ?? "Saved"); router.refresh(); } else toast.error(res.message ?? "Could not save");
  }

  async function savePassword() {
    setPwSaving(true);
    const res = await changePassword(pw);
    setPwSaving(false);
    setPwErrors(res.fieldErrors ?? {});
    if (res.ok) { toast.success(res.message ?? "Password updated"); setPw({ password: "", confirm_password: "" }); } else if (res.message) toast.error(res.message);
  }

  return (
    <div className="grid max-w-3xl gap-6">
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><UserRound className="size-5 text-primary" /> Profile</CardTitle></CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center gap-5">
            <div className="w-24"><ImageUpload value={p.avatar_url} onChange={(url) => setP({ ...p, avatar_url: url })} userId={userId} label="Photo" aspect="aspect-square" /></div>
            <p className="text-sm text-muted">Your photo and name appear on your campaign pages as the organizer.</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Full name" htmlFor="full_name" error={errors.full_name}>
              <Input id="full_name" value={p.full_name} onChange={(e) => setP({ ...p, full_name: e.target.value })} />
            </Field>
            <Field label="Phone number" htmlFor="phone" optional error={errors.phone} hint="Private — never shown publicly.">
              <Input id="phone" type="tel" value={p.phone} onChange={(e) => setP({ ...p, phone: e.target.value })} placeholder="+250 78 123 4567" />
            </Field>
            <Field label="Email" htmlFor="email" hint="Contact support to change your sign-in email.">
              <Input id="email" value={email} disabled />
            </Field>
            <Field label="Language" htmlFor="language" hint="Kinyarwanda and French are coming soon.">
              <NativeSelect id="language" value={p.preferred_language} onChange={(e) => setP({ ...p, preferred_language: e.target.value as "en" })}>
                <option value="en">English</option>
                <option value="rw">Kinyarwanda (coming soon)</option>
                <option value="fr">Français (coming soon)</option>
              </NativeSelect>
            </Field>
          </div>
          <div className="divide-y divide-line rounded-lg border border-line px-4">
            <SwitchRow id="notify_contrib" label="Notify me about new contributions" description="In your dashboard notifications." checked={p.notify_on_contribution} onCheckedChange={(c) => setP({ ...p, notify_on_contribution: c })} />
            <SwitchRow id="notify_email" label="Email notifications" description="Coming soon — saved for when email delivery is enabled." checked={p.notify_by_email} onCheckedChange={(c) => setP({ ...p, notify_by_email: c })} />
          </div>
          <Button onClick={saveProfile} loading={saving}>Save profile</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><KeyRound className="size-5 text-primary" /> Password &amp; security</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="New password" htmlFor="new_password" error={pwErrors.password}>
              <PasswordInput id="new_password" autoComplete="new-password" value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} />
            </Field>
            <Field label="Confirm new password" htmlFor="confirm_new_password" error={pwErrors.confirm_password}>
              <PasswordInput id="confirm_new_password" autoComplete="new-password" value={pw.confirm_password} onChange={(e) => setPw({ ...pw, confirm_password: e.target.value })} />
            </Field>
          </div>
          <Button variant="secondary" onClick={savePassword} loading={pwSaving} disabled={!pw.password}>Change password</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Banknote className="size-5 text-primary" /> Payouts</CardTitle></CardHeader>
        <CardContent>
          <p className="text-sm text-muted">
            Payouts aren&apos;t available yet. When live payments launch, you&apos;ll connect a mobile money or bank account through our licensed payment
            partner&apos;s verification process. Impano will never ask for your PIN, and settlement details are never shown publicly.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
