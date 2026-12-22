import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_" }],
    },
  },
  {
    // Links go through the site's own link, which does not load pages nobody asked for.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/components/app/link.tsx"],
    rules: {
      "no-restricted-imports": ["error", { paths: [{ name: "next/link", message: "Use @/components/app/link." }] }],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    // Copied byte for byte from nur-albayan-dataset by `pnpm book:import-dataset`, not this repo's code.
    "public/nur-bayan/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "db/migrations/**",
  ]),
]);

export default eslintConfig;
