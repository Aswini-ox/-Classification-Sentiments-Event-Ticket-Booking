/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Tests render dates in UTC so assertions do not depend on the machine time zone.
process.env.TZ = "UTC";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // The API runs separately (default :8000, override with API_URL); /api is forwarded to it.
    proxy: { "/api": process.env.API_URL ?? "http://localhost:8000" },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    coverage: { include: ["src/**/*.{ts,tsx}"], exclude: ["src/main.tsx", "src/test/**"] },
  },
});
