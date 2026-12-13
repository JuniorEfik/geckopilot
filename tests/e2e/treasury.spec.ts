import { test, expect } from "@playwright/test";

const wallet = "83astBRguLMdt2h5U1Tpdq5tjFoJ6noeGwaY3mDLVcri";

test("landing validates addresses and presents real integration boundaries", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Your Solana treasury/ })).toBeVisible();
  await expect(page.getByText(/Market data by/)).toBeVisible();
  await page.getByLabel("Public treasury address").fill("invalid");
  await page.getByRole("button", { name: "Analyze treasury" }).click();
  await expect(page.getByText("Enter a valid Solana public address.")).toBeVisible();
});

test("real treasury dashboard, assistant, investigation, and proposal flow", async ({ page }) => {
  await page.goto(`/treasury/${wallet}`);
  await expect(page.getByRole("heading", { name: "Treasury assets" })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("SOL", { exact: true }).first()).toBeVisible();
  const solLogo = page.locator(".asset-link").filter({ hasText: "Solana" }).locator("img");
  await expect(solLogo).toBeVisible();
  await expect.poll(() => solLogo.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  await expect(page.getByText(/Priced treasury value/)).toBeVisible();
  await page.screenshot({ path: "test-results/treasury-dashboard.png", fullPage: true });

  await page.goto(`/agent?wallet=${wallet}`);
  await page.getByRole("textbox", { name: "Question for the evidence desk" }).fill("Which asset contributes most to my portfolio risk?");
  await page.getByRole("button", { name: "Ask treasury assistant" }).click();
  const answerBadge = page.getByText(/AI answer|Deterministic tool answer/);
  await expect(answerBadge).toBeVisible({ timeout: 45_000 });
  const answerCard = page.locator(".answer-record");
  await expect(answerCard.getByText(/^Model:/)).toHaveCount(0);
  await expect(answerCard).toContainText(/SOL/);
  await expect(answerCard).toContainText(/largest priced holding|concentration/i);

  await page.goto(`/treasury/${wallet}`);
  await page.getByRole("button", { name: "Investigate evidence" }).first().click();
  await expect(page).toHaveURL(/\/agent\/[0-9a-f-]+/, { timeout: 120_000 });
  await expect(page.getByText("Traceable evidence", { exact: false })).toBeVisible();
  await expect(page.getByText(/^(ai|deterministic)$/).first()).toBeVisible();
  await expect(page.getByText("Confidence & limitations", { exact: false })).toBeVisible();
  await page.goto(`/proposals?wallet=${wallet}`);
  await expect(page.getByRole("heading", { name: "Action proposals" })).toBeVisible();
  await expect(page.getByText(/no automatic execution/i)).toBeVisible();
});

test("responsive navigation and treasury ledgers remain within the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link", { name: "Treasury" }).click();
  await expect(page).toHaveURL(/\/treasury$/);
  await expect(page.getByRole("heading", { name: "Inspect a public Solana treasury" })).toBeVisible();
  const touchTarget = await page.getByRole("button", { name: "Analyze treasury" }).boundingBox();
  expect(touchTarget?.height).toBeGreaterThanOrEqual(44);
  await page.goto(`/treasury/${wallet}`);
  await expect(page.getByRole("heading", { name: "Treasury assets" })).toBeVisible({ timeout: 60_000 });
  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  }
});

test("API validation and private notification boundaries are enforced", async ({ page, request }) => {
  const invalidJson = await request.post("/api/auth/challenge", { data: Buffer.from("{"), headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" } });
  expect(invalidJson.status()).toBe(400);
  expect((await invalidJson.json()).error.code).toBe("invalid_json");
  const invalidFields = await request.post("/api/auth/challenge", { data: { publicKey: "invalid" }, headers: { Origin: "http://localhost:3000" } });
  expect(invalidFields.status()).toBe(400);
  expect((await invalidFields.json()).error.code).toBe("invalid_input");
  const privateInbox = await request.get(`/api/notifications?wallet=${wallet}`);
  expect(privateInbox.status()).toBe(401);
  await page.goto(`/settings?wallet=${wallet}`);
  await expect(page.getByRole("heading", { name: "Settings & integrations" })).toBeVisible();
  await expect(page.getByText(/Sign in with this treasury wallet to view its private/)).toBeVisible();
});
