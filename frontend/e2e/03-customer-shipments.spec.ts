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

    // Verify shipment appears in list and does not render 'Invalid Date'
    const shipmentCard = page.locator(`div:has-text("${trackingNumber}")`).first()
    await expect(shipmentCard).toBeVisible()
    await expect(shipmentCard).toContainText(/Processing/i)
    await expect(shipmentCard).not.toContainText(/Invalid Date/i)

    await checkNoHorizontalOverflow()
    await captureScreenshot("03_shipments_list_verified")
  })

  test("rejects past pickup dates with inline error message", async ({
    page,
    captureScreenshot,
  }) => {
    await createAndLoginUser(page, "CUSTOMER", "date_val_cust")

    await page.goto("/book")
    await page.waitForLoadState("networkidle")

    // Fill a past date
    await page.fill('input[type="date"]', "2020-01-01")

    // Expect inline error and disabled button
    await expect(page.locator("text=Pickup date cannot be in the past")).toBeVisible()
    const submitBtn = page.getByRole("button", { name: /confirm booking/i })
    await expect(submitBtn).toBeDisabled()

    await captureScreenshot("03_past_date_rejected")
  })

  test("calculates dynamic road-route distance and pricing breakdown", async ({
    page,
    captureScreenshot,
  }) => {
    await createAndLoginUser(page, "CUSTOMER", "quote_cust")

    await page.goto("/book")
    await page.waitForLoadState("networkidle")

    // Enter Mumbai and Hyderabad
    await page.fill('input[placeholder="e.g. Mumbai"]', "Mumbai Hub")
    await page.fill('input[placeholder="e.g. Hyderabad"]', "Hyderabad Depot")

    // Wait for road route distance and fare breakdown to populate
    await expect(page.locator("text=702.41 km").first()).toBeVisible({ timeout: 10000 })
    await expect(page.locator("text=Fare Breakdown")).toBeVisible()
    await expect(page.locator("text=Verified Road Price")).toBeVisible()
    await expect(page.locator("text=Authoritative Formula")).toBeVisible()
    await expect(page.locator("text=First 5 kg (@ ₹5/kg)")).toBeVisible()

    await captureScreenshot("03_route_pricing_breakdown")
  })

  test("rejects pickup dates beyond 1 year (e.g. 3096-10-22) with inline error and disabled submission", async ({
    page,
    captureScreenshot,
  }) => {
    await createAndLoginUser(page, "CUSTOMER", "future_date_cust")

    await page.goto("/book")
    await page.waitForLoadState("networkidle")

    // Fill far-future date
    await page.fill('input[type="date"]', "3096-10-22")

    // Expect inline error and disabled submit button
    await expect(
      page.locator("text=Pickup date cannot be more than 1 year in advance")
    ).toBeVisible()
    const submitBtn = page.getByRole("button", { name: /confirm booking/i })
    await expect(submitBtn).toBeDisabled()

    await captureScreenshot("03_far_future_date_rejected")
  })
})
