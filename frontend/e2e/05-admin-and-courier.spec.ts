import { test, expect, createAndLoginUser } from "./fixtures"

test.describe("05 — Administrative Fleet Console, Notifications & Settings", () => {
  test("restricts non-admin from accessing fleet administrative operations", async ({
    page,
    captureScreenshot,
  }) => {
    // Login as a normal customer
    await createAndLoginUser(page, "CUSTOMER", "regular_user")

    // Attempt access to /admin
    await page.goto("/admin")
    await page.waitForLoadState("networkidle")

    // Verify access denied screen (enforced by ProtectedRoute RBAC)
    await expect(page.getByRole("heading", { level: 2 })).toContainText(/Access Restricted|Administrator Access Required/i)
    await expect(page.locator("body")).toContainText(/requires ADMIN privileges|restricted to users with the ADMIN role/i)

    await captureScreenshot("05_admin_forbidden_regular_user")
  })

  test("allows admin to access fleet operations, view shipments, and update assignments", async ({
    page,
    captureScreenshot,
    checkNoHorizontalOverflow,
  }) => {
    // Login as Admin
    await createAndLoginUser(page, "ADMIN", "super_admin")

    // Navigate to /admin
    await page.goto("/admin")
    await page.waitForLoadState("networkidle")

    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Fleet overview/i)
    await expect(page.locator("body")).toContainText(/Operations center/i)

    await checkNoHorizontalOverflow()
    await captureScreenshot("05_admin_fleet_console")

    // Test courier assignment interaction if shipments exist
    const courierSelect = page.locator("select").first()
    if (await courierSelect.isVisible()) {
      await courierSelect.selectOption({ index: 1 })
      const assignBtn = page.getByRole("button", { name: /^assign$/i }).first()
      if (await assignBtn.isVisible()) {
        await assignBtn.click()
        // Wait for potential toast or status update
        await page.waitForTimeout(1000)
      }
    }
  })

  test("loads notifications console and allows filter toggle", async ({
    page,
    captureScreenshot,
    checkNoHorizontalOverflow,
  }) => {
    await createAndLoginUser(page, "CUSTOMER", "notif_user")

    await page.goto("/notifications")
    await page.waitForLoadState("networkidle")

    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Notifications/i)
    await expect(page.locator("body")).toContainText(/Updates & alerts/i)

    // Toggle filter
    const unreadTab = page.getByRole("button", { name: /unread/i })
    if (await unreadTab.isVisible()) {
      await unreadTab.click()
    }

    await checkNoHorizontalOverflow()
    await captureScreenshot("05_notifications_console")
  })

  test("renders settings preferences and user profile view", async ({
    page,
    captureScreenshot,
    checkNoHorizontalOverflow,
  }) => {
    await createAndLoginUser(page, "CUSTOMER", "settings_user")

    await page.goto("/settings")
    await page.waitForLoadState("networkidle")

    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Settings/i)
    await expect(page.locator("body")).toContainText(/Profile/i)

    await checkNoHorizontalOverflow()
    await captureScreenshot("05_settings_profile")
  })
})
