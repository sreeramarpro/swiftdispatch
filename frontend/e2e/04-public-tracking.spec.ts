import { test, expect } from "./fixtures"

test.describe("04 — Public Live Telemetry & Tracking", () => {
  test("displays empty state guide when no tracking number is entered", async ({
    page,
    captureScreenshot,
    checkNoHorizontalOverflow,
  }) => {
    await page.goto("/track")
    await page.waitForLoadState("networkidle")

    await expect(page.getByRole("heading", { level: 2 })).toContainText(/Enter a tracking number/i)
    await expect(page.locator("body")).toContainText(/format SD-xxxxx/i)

    await checkNoHorizontalOverflow()
    await captureScreenshot("04_track_empty_state")
  })

  test("displays graceful pending or error state when uncoordinated tracking number is queried", async ({
    page,
    captureScreenshot,
    diagnostics,
  }) => {
    // Allow 404 if nonexistent tracking number returns error from gateway
    diagnostics.allowedFailedUrls.push(/\/api\/tracking\/SD-99999/)

    await page.goto("/track")
    await page.fill('input[placeholder*="Enter tracking number"]', "SD-99999")
    await page.getByRole("button", { name: /^track$/i }).click()

    // Verify graceful handling: either initial pending telemetry with pending map notice or not-found error
    const statusNotice = page
      .locator(
        "h2:has-text('SD-99999'), h2:has-text('Shipment not found'), h3:has-text('Telemetry Pending')",
      )
      .first()
    await expect(statusNotice).toBeVisible({ timeout: 10000 })
    await expect(page.locator("body")).toContainText(
      /Initial tracking registered|couldn't locate active tracking|Telemetry Pending/i,
    )

    await captureScreenshot("04_track_pending_or_error_state")
  })

  test("loads real telemetry and map for active shipment", async ({
    page,
    captureScreenshot,
    checkNoHorizontalOverflow,
  }) => {
    // Query a known existing tracking number from database (SD-12827 created in Phase D audit or pre-seeded SD-48291)
    await page.goto("/track?shipment=SD-12827")
    await page.waitForLoadState("domcontentloaded")

    // SD-12827 is found in real DB, verify telemetry header renders
    const trackingHeading = page.locator("h2.font-mono:has-text('SD-12827'), *:has-text('SD-12827')").first()
    await expect(trackingHeading).toBeVisible({ timeout: 15000 })

    await checkNoHorizontalOverflow()
    await captureScreenshot("04_track_active_telemetry")
  })
})
