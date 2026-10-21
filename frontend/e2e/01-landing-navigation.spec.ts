import { test, expect } from "./fixtures"

test.describe("01 — Landing Page & Navigation", () => {
  test("loads landing page with SwiftDispatch branding and responsive layout", async ({
    page,
    captureScreenshot,
    checkNoHorizontalOverflow,
    diagnostics,
  }) => {
    await page.goto("/")
    await page.waitForLoadState("networkidle")

    // Verify title and brand name
    await expect(page).toHaveTitle(/SwiftDispatch/i)
    await expect(page.locator("nav")).toContainText(/SwiftDispatch/i)

    // Verify hero text
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Every shipment/i)

    // Check no horizontal overflow
    await checkNoHorizontalOverflow()

    // Capture visual screenshot
    await captureScreenshot("01_landing_hero")

    // Verify diagnostics: no uncaught errors or unhandled request failures
    expect(diagnostics.pageErrors).toEqual([])
  })

  test("navigates from landing to public tracking page", async ({
    page,
    captureScreenshot,
    checkNoHorizontalOverflow,
  }) => {
    await page.goto("/")
    const trackLink = page.getByRole("link", { name: /track a shipment/i }).first()
    await trackLink.click()

    await page.waitForURL("**/track")
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Track your shipment/i)

    await checkNoHorizontalOverflow()
    await captureScreenshot("01_landing_to_track")
  })

  test("navigates from landing to login page", async ({
    page,
    captureScreenshot,
  }) => {
    await page.goto("/")
    // In mobile, "Sign in" might be hidden or in a hamburger; test both desktop link and direct
    const signInLink = page.getByRole("link", { name: /sign in/i })
    if (await signInLink.isVisible()) {
      await signInLink.click()
      await page.waitForURL("**/login")
      await expect(page.getByRole("heading", { name: /Welcome back|Sign in/i })).toBeVisible()
    } else {
      await page.goto("/login")
      await expect(page.getByRole("heading", { name: /Welcome back|Sign in/i })).toBeVisible()
    }

    await captureScreenshot("01_login_page")
  })
})
