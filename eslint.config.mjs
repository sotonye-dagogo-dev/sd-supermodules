import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import globals from "globals";
import tseslint from "typescript-eslint";

const secretIdentifiers =
  "/^(apiKey|api_key|secretKey|secret_key|privateKey|private_key|webhookSecret|webhook_secret|accessToken|access_token|clientSecret|client_secret)$/i";

export default tseslint.config(
  {
    ignores: [
      "**/dist/**",
      "**/coverage/**",
      "**/node_modules/**",
      "**/.turbo/**",
      "ai-system/**",
      "analysis/**",
      "_central/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
  {
    files: ["**/*.{ts,tsx,js,mjs}"],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
    rules: {
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["apps/playground-cdn/src/**/*.js"],
    languageOptions: {
      globals: {
        ...globals.browser,
      },
    },
  },
  {
    files: ["**/client/**/*.{ts,tsx,js,jsx}", "**/*.client.{ts,tsx,js,jsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: `Identifier[name=${secretIdentifiers}]`,
          message: "Server secrets must not enter client code.",
        },
        {
          selector: `MemberExpression[property.name=${secretIdentifiers}]`,
          message: "Server secrets must not enter client code.",
        },
      ],
    },
  },
);
