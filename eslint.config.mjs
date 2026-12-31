import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

export default defineConfig([
    ...nextVitals,
    ...nextTypescript,
    {
        // CommonJS config files have to load modules with require().
        files: ["*.config.js"],
        rules: { "@typescript-eslint/no-require-imports": "off" },
    },
    globalIgnores([
        ".next/**",
        ".open-next/**",
        ".wrangler/**",
        "out/**",
        "build/**",
        "coverage/**",
        "next-env.d.ts",
        "cloudflare-env.d.ts",
    ]),
]);
