import { defineConfig } from "vitest/config"

// The site's own configuration copies files and builds a service worker, which
// tests don't need.
export default defineConfig({
  test: { environment: "happy-dom", include: ["src/**/*.test.{ts,tsx}"] },
})
