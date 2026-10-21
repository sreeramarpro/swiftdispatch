import { test, expect, createAndLoginUser } from "./fixtures"

test.describe("03 — Customer Shipment Lifecycle & Booking", () => {
  test("allows customer to book shipment and displays confirmation", async ({
    page,
    captureScreenshot,
    checkNoHorizontalOverflow,
  }) => {
    await createAndLoginUser(page, "CUSTOMER", "booking_cust")

    // Navigate to /book
    await page.goto("/book")
    await page.waitForLoadState("networkidle")
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Book a shipment/i)

    // Fill booking form
    await page.fill('input[placeholder="Your name"]', "Alice Sender")
    await page.fill('input[placeholder="Recipient name"]', "Bob Receiver")
    await page.fill('input[placeholder="e.g. Mumbai"]', "Mumbai Hub Terminal 1")
    await page.fill('input[placeholder="e.g. Hyderabad"]', "Hyderabad Central Delivery")
    await page.fill('input[type="date"]', "2026-10-25")

    await checkNoHorizontalOverflow()
    await captureScreenshot("03_book_shipment_form")

    // Submit booking
    await page.getByRole("button", { name: /confirm booking/i }).click()

    // Verify confirmation view
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Your shipment is ready/i, {
      timeout: 15000,
    })
    const trackingElem = page.locator("p.font-semibold:has-text('SD-')").first()
    await expect(trackingElem).toBeVisible()

    const trackingNumber = (await trackingElem.textContent())?.trim() || ""
    expect(trackingNumber).toMatch(/^SD-\d+$/)

    await captureScreenshot("03_booking_confirmation")

    // Navigate to /shipments
    await page.goto("/shipments")
    await page.waitForLoadState("networkidle")

    // Search for newly created shipment
    await page.fill('input[placeholder*="Search tracking number"]', trackingNumber)

    // Verify shipment appears in list
    const shipmentCard = page.locator(`div:has-text("${trackingNumber}")`).first()
    await expect(shipmentCard).toBeVisible()
    await expect(shipmentCard).toContainText(/Processing/i)

    await checkNoHorizontalOverflow()
    await captureScreenshot("03_shipments_list_verified")
  })
})
