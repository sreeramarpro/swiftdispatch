import { test, expect } from "./fixtures"

test.describe("06 — Email Verification & Password Recovery Workflow", () => {
  test("navigates to forgot password from login page and displays confirmation screen", async ({
    page,
    captureScreenshot,
    checkNoHorizontalOverflow,
  }) => {
    await page.goto("/login")
    await page.waitForLoadState("networkidle")

    // Click Forgot password? link
    const forgotLink = page.getByRole("link", { name: /forgot password/i })
    await expect(forgotLink).toBeVisible()
    await forgotLink.click()

    await page.waitForURL("**/forgot-password")
    await expect(page.getByRole("heading", { name: /forgot password/i })).toBeVisible()

    // Fill email with unique test address to prevent rate limit contention across browsers
    const testEmail = `forgot_${Date.now()}_${Math.floor(Math.random() * 1000)}@example.com`
    await page.fill('input[type="email"]', testEmail)
    await captureScreenshot("06_forgot_password_form")

    // Submit
    await page.getByRole("button", { name: /send reset link/i }).click()

    // Verify confirmation screen
    await expect(page.getByRole("heading", { name: /check your email/i })).toBeVisible({ timeout: 10000 })
    await expect(page.locator("text=15 minutes")).toBeVisible()

    await checkNoHorizontalOverflow()
    await captureScreenshot("06_forgot_password_submitted")
  })

  test("displays clear error when reset password token is missing", async ({
    page,
    captureScreenshot,
  }) => {
    await page.goto("/reset-password")
    await page.waitForLoadState("networkidle")

    await expect(page.getByRole("heading", { name: /invalid or missing reset token/i })).toBeVisible()
    await expect(page.getByRole("link", { name: /request a new reset link/i })).toBeVisible()

    await captureScreenshot("06_reset_password_missing_token")
  })

  test("displays error and resend option when verification token is invalid", async ({
    page,
    captureScreenshot,
    diagnostics,
  }) => {
    diagnostics.allowedFailedUrls.push(/\/api\/auth\/verify-email/)

    // Invalid/dummy 64-char token
    await page.goto("/verify-email?token=0000000000000000000000000000000000000000000000000000000000000000")
    await page.waitForLoadState("networkidle")

    await expect(
      page.getByRole("heading", { name: /verification link expired or invalid/i })
    ).toBeVisible({ timeout: 10000 })

    const resendBtn = page.getByRole("link", { name: /resend verification email/i })
    await expect(resendBtn).toBeVisible()

    await captureScreenshot("06_verify_email_invalid_token")
  })

  test("resend verification screen accepts email and displays instructions", async ({
    page,
    captureScreenshot,
  }) => {
    await page.goto("/resend-verification")
    await page.waitForLoadState("networkidle")

    await expect(page.getByRole("heading", { name: /resend verification email/i })).toBeVisible()

    const resendEmail = `resend_${Date.now()}_${Math.floor(Math.random() * 1000)}@example.com`
    await page.fill('input[type="email"]', resendEmail)
    await page.getByRole("button", { name: /send verification link/i }).click()

    await expect(page.getByRole("heading", { name: /check your email/i })).toBeVisible({ timeout: 10000 })
    await expect(page.locator("text=24 hours")).toBeVisible()

    await captureScreenshot("06_resend_verification_submitted")
  })

  test("regression: unverified customer signup maintains verification gate across refresh and unlocks on verification", async ({
    page,
    captureScreenshot,
  }) => {
    const unique = Date.now()
    const email = `audit_reg_${unique}@example.com`
    const password = "ValidPassword123!"
    const name = `Audit User ${unique}`

    await page.goto("/login")
    await page.waitForLoadState("networkidle")

    // Switch to register mode
    const toggleToRegister = page.getByRole("button", { name: /create one|sign up/i })
    await toggleToRegister.click()
    await expect(page.getByRole("heading", { name: /get started with swiftdispatch/i })).toBeVisible()

    // Fill registration form
    await page.fill('input#name, input[placeholder="Alex Rodriguez"]', name)
    await page.fill('input[type="email"]', email)
    await page.fill('input[type="password"]', password)

    // Submit registration
    await page.getByRole("button", { name: /create account/i }).click()

    // Redirected to dashboard
    await page.waitForURL("**/dashboard", { timeout: 15000 })
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Operations overview|Dashboard/i)

    // Verify amber banner "Email verification required" is visible
    const banner = page.locator("text=Email verification required")
    await expect(banner).toBeVisible({ timeout: 10000 })

    await captureScreenshot("06_unverified_dashboard_banner")

    // CRITICAL: Refresh page to test session rehydration
    await page.reload()
    await page.waitForLoadState("networkidle")

    // After refresh, the verification gate MUST remain active!
    await expect(banner).toBeVisible({ timeout: 10000 })

    // Navigate to /book
    await page.goto("/book")
    await page.waitForLoadState("networkidle")

    // Verify warning banner on booking page
    await expect(page.locator("text=Email verification required to book")).toBeVisible()

    // Verify submit button is disabled with verification required message
    const submitBtn = page.getByRole("button", { name: /email verification required/i })
    await expect(submitBtn).toBeVisible()
    await expect(submitBtn).toBeDisabled()

    await captureScreenshot("06_booking_disabled_unverified")

    // Retrieve verification token from test SMTP server
    const emailRes = await page.request.get("http://127.0.0.1:1026/emails")
    const emails = await emailRes.json()
    const userMail = emails.find((m: any) => m.to.some((a: string) => a.includes(email)))
    expect(userMail).toBeTruthy()
    expect(userMail.token).toBeTruthy()

    // Navigate to verification link
    await page.goto(`/verify-email?token=${userMail.token}`)
    await page.waitForLoadState("networkidle")

    // Verify success confirmation
    await expect(page.getByRole("heading", { name: /email verified!/i })).toBeVisible({ timeout: 10000 })
    await captureScreenshot("06_verify_email_success")

    // Continue to dashboard
    await page.getByRole("link", { name: /continue to dashboard/i }).click()
    await page.waitForURL("**/dashboard", { timeout: 10000 })

    // On dashboard: banner must be gone
    await expect(page.locator("text=Email verification required")).not.toBeVisible()

    // Navigate back to /book
    await page.goto("/book")
    await page.waitForLoadState("networkidle")

    // Warning banner on /book must be gone
    await expect(page.locator("text=Email verification required to book")).not.toBeVisible()

    // Booking button must now be enabled
    const confirmBtn = page.getByRole("button", { name: /confirm booking/i })
    await expect(confirmBtn).toBeVisible()
    await expect(confirmBtn).toBeEnabled()

    await captureScreenshot("06_booking_enabled_after_verification")
  })
})
