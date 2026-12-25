import { defineConfig } from "vitest/config";

// Without this file, vitest picks up the client's vite.config.ts from the parent folder.
export default defineConfig({ test: { include: ["test/**/*.test.ts"] } });
