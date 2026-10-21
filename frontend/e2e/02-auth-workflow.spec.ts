import { test, expect, createAndLoginUser } from "./fixtures"

test.describe("02 — Authentication & Access Control Workflow", () => {
  test("displays error feedback on invalid login credentials", async ({
    page,
    captureScreenshot,
    diagnostics,
  }) => {
    // Allow 401 for bad login credentials test
    diagnostics.allowedFailedUrls.push(/\/api\/auth\/login/)

    await page.goto("/login")
    await page.waitForLoadState("networkidle")

    await page.fill('input[type="email"]', "nonexistent_user@example.com")
    await page.fill('input[type="password"]', "WrongPassword999!")

    await page.getByRole("button", { name: /sign in/i }).click()

    // Expect error feedback banner
    const errorBanner = page.locator(".bg-red-500\\/10, .text-red-400").first()
    await expect(errorBanner).toBeVisible({ timeout: 10000 })

    await captureScreenshot("02_login_invalid_credentials")
  })

  test("registers new customer, persists session, and handles reload", async ({
    page,
    captureScreenshot,
    checkNoHorizontalOverflow,
  }) => {
    const unique = `cust_${Date.now()}`
    const email = `${unique}@example.com`
    const password = "ValidPassword123!"
    const name = `Customer ${unique}`

    await page.goto("/login")

    // Switch to register mode
    const toggleToRegister = page.getByRole("button", { name: /create one|sign up/i })
    await toggleToRegister.click()
    await expect(page.getByRole("heading", { name: /Get started with SwiftDispatch/i })).toBeVisible()

    // Fill form
    await page.fill('input#name, input[placeholder="Alex Rodriguez"]', name)
    await page.fill('input[type="email"]', email)
    await page.fill('input[type="password"]', password)

    await captureScreenshot("02_register_form_filled")

    // Submit
    await page.getByRole("button", { name: /create account/i }).click()

    // Redirected to dashboard
    await page.waitForURL("**/dashboard", { timeout: 15000 })
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Operations overview|Dashboard/i)

    // Check localStorage contains token and user
    const token = await page.evaluate(
      () => localStorage.getItem("swiftdispatch_auth_token") || localStorage.getItem("token")
    )
    const user = await page.evaluate(
      () => localStorage.getItem("swiftdispatch_user") || localStorage.getItem("user")
    )
    expect(token).toBeTruthy()
    expect(user).toContain(email)

    // Reload page to verify session rehydration
    await page.reload()
    await page.waitForLoadState("networkidle")
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Operations overview|Dashboard/i)

    await checkNoHorizontalOverflow()
    await captureScreenshot("02_dashboard_session_rehydrated")
  })

  test("enforces protected route redirect when unauthenticated", async ({ page }) => {
    // Clear tokens
    await page.goto("/")
    await page.evaluate(() => {
      localStorage.clear()
      sessionStorage.clear()
    })

    // Attempt direct access to /dashboard
    await page.goto("/dashboard")
    await page.waitForURL("**/login**", { timeout: 10000 })

    // Attempt direct access to /shipments
    await page.goto("/shipments")
    await page.waitForURL("**/login**", { timeout: 10000 })
  })

  test("logs out cleanly and clears authenticated session", async ({ page, captureScreenshot }) => {
    await createAndLoginUser(page, "CUSTOMER", "logout_user")
    await expect(page.locator("h1")).toBeVisible()

    // Handle logout in mobile header vs desktop sidebar
    const openMenuBtn = page.locator('button[aria-label="Open menu"]').first()
    if (await openMenuBtn.isVisible()) {
      await openMenuBtn.click()
      await page.locator('aside.z-50 button[title="Sign out"]').click()
    } else {
      await page.locator('aside button[title="Sign out"]').first().click()
    }

    // Verify redirected to login or landing and tokens cleared
    await page.waitForURL((url) => url.pathname.includes("/login") || url.pathname === "/", { timeout: 10000 })
    const token = await page.evaluate(
      () => localStorage.getItem("swiftdispatch_auth_token") || localStorage.getItem("token")
    )
    expect(token).toBeNull()

    await captureScreenshot("02_logged_out")
  })
})
