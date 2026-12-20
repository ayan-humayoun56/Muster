import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

/**
 * Vitest configuration.
 *
 * ## Why the alias is declared again here
 *
 * Vitest does not read `tsconfig.json` paths, so without this every test importing
 * `@/features/...` fails to resolve. Declaring it in both places is duplication, and
 * it is the duplication that matters: the tests are the one place a wrong path would
 * be invisible to `tsc`, because a test file can be excluded from the build and
 * still be a real test.
 *
 * `server-only` is stubbed to the identity function. The marker exists to make
 * Turbopack fail a build when a client component reaches a server module, and it does
 * nothing at runtime — so under Vitest it is aliased away rather than mocked, keeping
 * the tests running the same module graph the server does.
 *
 * Node environment, not jsdom: everything under test here is pure logic — the
 * permission matrix, the redirect sanitiser, the display-name ordering. A DOM
 * environment would add startup cost and hide the fact that these functions have no
 * browser dependency worth testing for.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./test/stubs/server-only.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    // `describe`/`it`/`expect` are imported explicitly, so globals stay off. That way
    // a test that forgets to import `expect` fails to compile instead of silently
    // resolving to a global that a future config change might remove.
    globals: false,
  },
});
