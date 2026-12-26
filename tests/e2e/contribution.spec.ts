import { expect, test } from "@playwright/test";

/**
 * The core journey for a contributor: open a shared link, contribute with
 * the demo provider, get a receipt, and see the total go up.
 * Uses the seeded demo campaign "aline-and-eric-wedding".
 */
const slug = "aline-and-eric-wedding";

async function raisedOnPage(page: import("@playwright/test").Page) {
  await page.goto(`/campaign/${slug}`);
  const text = await page.locator(".figure").first().innerText();
  return Number(text.replace(/[^\d]/g, ""));
}

test("a successful demo contribution increases the total", async ({ page }) => {
  const before = await raisedOnPage(page);
  await page.goto(`/campaign/${slug}/checkout`);
  await page.getByRole("button", { name: "RWF 5,000" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("radio", { name: /The whole list/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("textbox", { name: "Your name" }).fill("E2E Tester");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel(/MoMo number/).fill("0781234567");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("radio", { name: "Success" }).click();
  await page.getByRole("button", { name: /Simulate payment/ }).click();
  await expect(page).toHaveURL(/\/payment\/success/);
  await expect(page.getByText("Demo receipt")).toBeVisible();
  expect(await raisedOnPage(page)).toBe(before + 5000);
});

test("a failed demo payment does not change the total", async ({ page }) => {
  const before = await raisedOnPage(page);
  await page.goto(`/campaign/${slug}/checkout`);
  await page.getByRole("button", { name: "RWF 10,000" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("textbox", { name: "Your name" }).fill("E2E Tester");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel(/MoMo number/).fill("0781234567");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("radio", { name: "Failure" }).click();
  await page.getByRole("button", { name: /Simulate payment/ }).click();
  await expect(page).toHaveURL(/\/payment\/failed/);
  expect(await raisedOnPage(page)).toBe(before);
});

test("the dashboard requires sign-in", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});
