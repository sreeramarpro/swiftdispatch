import { test as base, expect, Page } from "@playwright/test"
import * as fs from "fs"
import * as path from "path"
import * as child_process from "child_process"

export interface PageDiagnostics {
  consoleErrors: string[]
  pageErrors: string[]
  failedRequests: { url: string; status: number }[]
  allowedFailedUrls: RegExp[]
}

type ExtendedTestFixtures = {
  diagnostics: PageDiagnostics
  captureScreenshot: (name: string) => Promise<string>
  checkNoHorizontalOverflow: () => Promise<void>
}

export const test = base.extend<ExtendedTestFixtures>({
  diagnostics: async ({ page }, use) => {
    const diag: PageDiagnostics = {
      consoleErrors: [],
      pageErrors: [],
      failedRequests: [],
      allowedFailedUrls: [],
    }

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        diag.consoleErrors.push(msg.text())
      }
    })

    page.on("pageerror", (err) => {
      diag.pageErrors.push(err.message || String(err))
    })

    page.on("response", (response) => {
      const url = response.url()
      const status = response.status()
      if (status >= 400) {
        const isAllowed = diag.allowedFailedUrls.some((re) => re.test(url))
        if (!isAllowed) {
          diag.failedRequests.push({ url, status })
        }
      }
    })

    await use(diag)
  },

  captureScreenshot: async ({ page }, use, testInfo) => {
    const screenshotDir = path.resolve(process.cwd(), "screenshots", testInfo.project.name)
    if (!fs.existsSync(screenshotDir)) {
      fs.mkdirSync(screenshotDir, { recursive: true })
    }

    const capture = async (name: string) => {
      const sanitized = name.replace(/[^a-zA-Z0-9_-]/g, "_")
      const filePath = path.join(screenshotDir, `${sanitized}.png`)
      await page.screenshot({ path: filePath, fullPage: true })
      return filePath
    }

    await use(capture)
  },

  checkNoHorizontalOverflow: async ({ page }, use) => {
    const checkOverflow = async () => {
      const hasOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > window.innerWidth
      })
      expect(hasOverflow, "Detected horizontal viewport overflow").toBe(false)
    }

    await use(checkOverflow)
  },
})

export { expect }

/**
 * Utility to register or login a clean user for browser E2E workflows
 */
export async function createAndLoginUser(
  page: Page,
  role: "CUSTOMER" | "ADMIN" | "COURIER",
  prefix = "testuser"
) {
  const unique = `${prefix}_${Date.now()}_${Math.floor(Math.random() * 1000)}`
  const email = `${unique}@example.com`
  const password = "TestPassword123!"
  const name = `${role} Test User`

  // Register user via backend API. Elevated roles require admin authorization.
  let headers: Record<string, string> = {}
  if (role !== "CUSTOMER") {
    let adminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD
    if (!adminPassword) {
      try {
        adminPassword = child_process
          .execFileSync(
            "powershell.exe",
            [
              "-NoProfile",
              "-Command",
              "[System.Environment]::GetEnvironmentVariable('BOOTSTRAP_ADMIN_PASSWORD', 'User')",
            ],
            { encoding: "utf8" }
          )
          .trim()
      } catch {
        adminPassword = ""
      }
    }

    if (!adminPassword) {
      throw new Error(
        "BOOTSTRAP_ADMIN_PASSWORD environment variable is required to authenticate administrator for privileged test fixtures."
      )
    }

    const adminEmail = process.env.BOOTSTRAP_ADMIN_EMAIL || process.env.ADMIN_EMAIL || "admin@swiftdispatch.com"
    const adminLoginRes = await page.request.post("http://localhost:8080/api/auth/login", {
      data: {
        email: adminEmail,
        password: adminPassword,
      },
    })
    expect(adminLoginRes.ok(), `Bootstrap admin login failed: ${adminLoginRes.status()}`).toBeTruthy()
    const adminData = await adminLoginRes.json()
    headers = { Authorization: `Bearer ${adminData.token}` }
  }

  const regResponse = await page.request.post("http://localhost:8080/api/auth/register", {
    headers,
    data: {
      name,
      email,
      password,
      role,
    },
  })
  expect(regResponse.ok(), `API Registration failed with status: ${regResponse.status()}`).toBeTruthy()

  // Use the UI to log in
  await page.goto("/login")
  await page.waitForLoadState("domcontentloaded")

  await page.fill('input[type="email"]', email)
  await page.fill('input[type="password"]', password)
  await page.getByRole("button", { name: /sign in/i }).click()

  // App navigates to dashboard on successful login
  await page.waitForURL("**/dashboard", { timeout: 15000 })

  return { email, password, name, role }
}
