import { NextResponse } from "next/server";
import { sendReminders } from "@/lib/notify/alerts";

/**
 * GET /api/cron/reminders
 * Called once a day by Vercel Cron (see vercel.json). Reminds organizers
 * about gifts still waiting for confirmation after 24 hours.
 *
 * Vercel sends "Authorization: Bearer <CRON_SECRET>" when the CRON_SECRET
 * environment variable is set; anything else is refused.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  }
  try {
    const result = await sendReminders();
    return NextResponse.json(result);
  } catch (error) {
    console.error("[cron] reminders failed", error);
    return NextResponse.json({ error: "Reminders failed" }, { status: 500 });
  }
}
