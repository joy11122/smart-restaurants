import { expect, test } from "@playwright/test";

const menu = {
  restaurant: { name: "Demo Bistro", currency: "BDT" },
  branch: { name: "Main Branch" },
  table: { name: "T-01" },
  categories: [{ _id: "category-1", name: { en: "Main course" }, description: "" }],
  items: [{
    _id: "item-1", categoryId: "category-1", name: { en: "Chicken Rice" },
    description: "Freshly prepared", price: 250, imageUrl: "", dietaryTags: [], modifierGroups: [],
  }],
};

test("guest can load a QR menu and place an order", async ({ page }) => {
  let submittedOrder: { idempotencyKey?: string; items?: Array<{ itemId: string; quantity: number }> } | undefined;

  await page.route("**/api/public/menu/e2e-token", (route) => route.fulfill({ status: 200, json: menu }));
  await page.route("**/api/public/orders/e2e-token", async (route) => {
    submittedOrder = route.request().postDataJSON() as typeof submittedOrder;
    await route.fulfill({
      status: 201,
      json: { order: { orderNumber: "QR-E2E-001", total: 275, currency: "BDT" }, replayed: false },
    });
  });

  await page.goto("/q/e2e-token");
  await expect(page.getByRole("heading", { name: "Demo Bistro" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Chicken Rice" })).toBeVisible();
  await page.getByRole("button", { name: "Add to order" }).click();
  await expect(page.getByText("1 item(s)")).toBeVisible();
  await page.getByRole("button", { name: "Place order" }).click();

  await expect(page.getByRole("heading", { name: "Order received" })).toBeVisible();
  await expect(page.getByText("QR-E2E-001")).toBeVisible();
  expect(submittedOrder?.idempotencyKey).toBeTruthy();
  expect(submittedOrder?.items).toEqual([{ itemId: "item-1", quantity: 1, modifiers: [] }]);
});

test("guest sees a safe message when a QR menu is unavailable", async ({ page }) => {
  await page.route("**/api/public/menu/invalid-token", (route) => route.fulfill({
    status: 404,
    json: { error: "This table QR code is invalid or unavailable." },
  }));

  await page.goto("/q/invalid-token");
  await expect(page.getByRole("heading", { name: "Menu unavailable" })).toBeVisible();
  await expect(page.getByText("This table QR code is invalid or unavailable.")).toBeVisible();
});


test("public homepage provides clear sign-in and free-trial entry points", async ({ page }) => {
  await page.goto("/");
  const navigation = page.getByRole("navigation", { name: "Main navigation" });
  await expect(navigation.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
  await expect(navigation.getByRole("link", { name: "Start free trial" })).toHaveAttribute("href", "/register");
  await navigation.getByRole("link", { name: "Start free trial" }).click();
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
});


test("responsive navigation works on phones, tablets, and desktop", async ({ page }) => {
  await page.goto("/");
  for (const width of [320, 375, 430, 768, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    const menu = page.locator(".professional-navbar-mobile");
    await expect(menu).toBeVisible();
    await menu.locator("summary").click();
    await expect(menu.locator(".professional-navbar-panel")).toBeVisible();
    await expect(menu.locator(".professional-navbar-panel").getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
    await menu.locator("summary").click();
    await expect(menu.locator(".professional-navbar-panel")).toBeHidden();
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.locator(".professional-navbar-desktop")).toBeVisible();
  await expect(page.locator(".professional-navbar-mobile")).toBeHidden();
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 1280);
});
