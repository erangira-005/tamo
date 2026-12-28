/**
 * SMS hook signature checks, SMS sending, and the reminder endpoint's
 * protection. No network: fetch is replaced with a fake.
 */
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const SECRET_BYTES = Buffer.from("a-test-secret-of-some-length-123");
const HOOK_SECRET = `v1,whsec_${SECRET_BYTES.toString("base64")}`;

function signed(body: string, opts: { secret?: Buffer; age?: number } = {}) {
  const id = "msg_1";
  const ts = String(Math.floor(Date.now() / 1000) - (opts.age ?? 0));
  const sig = createHmac("sha256", opts.secret ?? SECRET_BYTES).update(`${id}.${ts}.${body}`).digest("base64");
  return new Request("http://localhost/api/auth/sms-hook", {
    method: "POST", body,
    headers: { "webhook-id": id, "webhook-timestamp": ts, "webhook-signature": `v1,${sig}` },
  });
}

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue(new Response("{}", { status: 201 }));
  vi.stubGlobal("fetch", fetchMock);
  process.env.SEND_SMS_HOOK_SECRET = HOOK_SECRET;
  process.env.PINDO_API_TOKEN = "pindo-test-token";
  process.env.CRON_SECRET = "cron-test-secret";
});
afterEach(() => vi.unstubAllGlobals());

describe("Supabase send-SMS hook", async () => {
  const { POST } = await import("@/app/api/auth/sms-hook/route");
  const body = JSON.stringify({ user: { phone: "250781234567" }, sms: { otp: "123456" } });

  it("texts the code through Pindo when the signature is valid", async () => {
    const res = await POST(signed(body));
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.pindo.io/v1/sms/");
    expect(JSON.parse(init.body)).toMatchObject({ to: "+250781234567" });
    expect(JSON.parse(init.body).text).toContain("123456");
    expect(init.headers.authorization).toBe("Bearer pindo-test-token");
  });

  it("refuses a wrong signature, an old request, or a changed body", async () => {
    expect((await POST(signed(body, { secret: Buffer.from("someone-else") }))).status).toBe(401);
    expect((await POST(signed(body, { age: 600 }))).status).toBe(401);
    const tampered = signed(body);
    const forged = new Request(tampered.url, { method: "POST", headers: tampered.headers, body: body.replace("123456", "000000") });
    expect((await POST(forged)).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses numbers outside Rwanda", async () => {
    const res = await POST(signed(JSON.stringify({ user: { phone: "14155550100" }, sms: { otp: "123456" } })));
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports a failure when Pindo fails", async () => {
    fetchMock.mockResolvedValue(new Response("nope", { status: 500 }));
    expect((await POST(signed(body))).status).toBe(502);
  });
});

describe("SMS sending", async () => {
  const { sendSms } = await import("@/lib/notify/channels");
  it("does nothing without a token", async () => {
    delete process.env.PINDO_API_TOKEN;
    expect(await sendSms("+250781234567", "hi")).toMatchObject({ ok: false, channel: "none" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("never throws on network errors", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    expect(await sendSms("+250781234567", "hi")).toMatchObject({ ok: false, channel: "sms" });
  });
});

describe("reminder endpoint", async () => {
  const { GET } = await import("@/app/api/cron/reminders/route");
  it("refuses calls without the cron secret", async () => {
    expect((await GET(new Request("http://localhost/api/cron/reminders"))).status).toBe(401);
    expect((await GET(new Request("http://localhost/api/cron/reminders", { headers: { authorization: "Bearer wrong" } }))).status).toBe(401);
  });
});
