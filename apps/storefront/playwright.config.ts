import { existsSync } from "fs"
import { defineConfig } from "@playwright/test"

// Some machines come with a browser already installed.
const installed = "/opt/pw-browsers/chromium"

/** Expects the backend with the sample shop on 9000 and the website on 8000. */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: {
    baseURL: "http://localhost:8000",
    browserName: "chromium",
    launchOptions: existsSync(installed) ? { executablePath: installed } : {},
  },
  projects: [
    { name: "phone", use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
  ],
})
