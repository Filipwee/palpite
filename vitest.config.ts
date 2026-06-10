import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

/**
 * Config Vitest para testes de unidade da lógica pura (Etapa 3).
 * Ambiente `node` — scoring/room-code/validators/identity não precisam de DOM.
 * Alias `@/` espelha o `paths` do tsconfig para imports absolutos.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./", import.meta.url)),
    },
  },
});
