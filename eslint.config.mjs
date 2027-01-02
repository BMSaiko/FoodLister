// For more info, see https://github.com/storybookjs/eslint-plugin-storybook#configuration-flat-config-format
import storybook from "eslint-plugin-storybook";
import reactHooks from "eslint-plugin-react-hooks";
import nextPlugin from "@next/eslint-plugin-next";

import js from "@eslint/js";
import globals from "globals";
import typescriptEslint from "@typescript-eslint/eslint-plugin";
import typescriptParser from "@typescript-eslint/parser";

const navigationMessage = "Use useAppNavigation or next/link: this reloads the page.";
const locationObject = (path) =>
  `:matches([${path}.type='Identifier'][${path}.name='location'], [${path}.type='MemberExpression'][${path}.property.name='location'])`;

export default [// Ignore build output and other generated files
{
  ignores: [
    ".next/**",
    "playwright-report/**",
    "test-results/**",
    "**/node_modules/**",
    "out/**",
    "dist/**",
    "scripts/run-database-fixes.js",
    "snippets/**",
    "docs/agent/**",
    "__tests__/**",
    "agents/**",
    "instructions/**",
  ],
}, {
  plugins: {
    "@next/next": nextPlugin,
  },
}, {
  files: ["scripts/**/*.js"],
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: "script",
  },
  rules: {
    "no-console": "off",
  },
}, {
  files: ["**/*.{js,jsx}"],
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: "module",
    parserOptions: {
      ecmaFeatures: {
        jsx: true,
      },
    },
    globals: { ...globals.browser, ...globals.node },
  },
  rules: {
    "no-undef": "error",

    // React rules - off for Next.js 13+ (automatic JSX transform)
    "react/react-in-jsx-scope": "off",
    "react/prop-types": "off",

    // Variable usage - off to allow common patterns
    "no-unused-vars": "off",

    // Console statements - off for debugging
    "no-console": "off",
  },
}, {
  files: ["**/*.{ts,tsx}"],
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: "module",
    parser: typescriptParser,
    parserOptions: {
      ecmaFeatures: {
        jsx: true,
      },
      projectService: true,
    },
  },
  plugins: {
    "@typescript-eslint": typescriptEslint,
    "@next/next": nextPlugin,
    "react-hooks": reactHooks,
  },
  rules: {
    // TypeScript rules
    "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
    "@typescript-eslint/no-explicit-any": "warn",
    "@typescript-eslint/no-empty-interface": "off",

    // Prevent variable declarations in JSX text (bug #1 from dogfood)
    "no-restricted-syntax": [
      "error",
      {
        selector: "JSXText > VariableDeclaration",
        message: "Variable declarations are not allowed in JSX text. Move them to a script tag or component logic."
      }
    ],

    // Next.js core web vitals
    ...nextPlugin.configs.recommended.rules,
    ...nextPlugin.configs["core-web-vitals"].rules,
    ...reactHooks.configs.recommended.rules,
    // React hooks overrides — placed AFTER recommended to downgrade strict rules
    "react-hooks/set-state-in-effect": "warn",
    "react-hooks/refs": "warn",
    "react-hooks/static-components": "warn",
    "react-hooks/use-memo": "warn",
    "react-hooks/preserve-manual-memoization": "warn",
    "react-hooks/rules-of-hooks": "warn",
    "react-hooks/no-render-return-value": "off",
    "react-hooks/component-hook-factories": "warn",
    "react-hooks/immutability": "warn",
    "react-hooks/purity": "warn",
    "react-hooks/set-state-in-render": "warn",
    "react-hooks/error-boundaries": "warn",
    "react-hooks/globals": "warn",
    "react-hooks/gating": "warn",
    "react-hooks/config": "warn",
  },
}, {
  files: ["app/**/*.{ts,tsx,js,jsx}", "components/**/*.{ts,tsx,js,jsx}", "hooks/**/*.{ts,tsx,js,jsx}", "libs/**/*.{ts,tsx,js,jsx}", "contexts/**/*.{ts,tsx,js,jsx}"],
  ignores: ["app/pricing/page.tsx"],
  rules: {
    "no-restricted-syntax": [
      "error",
      {
        selector: `CallExpression[callee.property.name=/^(reload|assign|replace)$/]${locationObject("callee.object")}`,
        message: navigationMessage,
      },
      {
        selector: `AssignmentExpression[left.property.name='href']${locationObject("left.object")}`,
        message: navigationMessage,
      },
      {
        selector: "AssignmentExpression:matches([left.type='Identifier'][left.name='location'], [left.type='MemberExpression'][left.property.name='location'][left.object.name=/^(window|document|globalThis|self)$/])",
        message: navigationMessage,
      },
    ],
  },
}, {
  files: ["docs/mockups/refeicoes/**/*.js"],
  languageOptions: {
    globals: { DT: "readonly", MK: "readonly" },
  },
}, ...storybook.configs["flat/recommended"],
{
  files: ["components/pwa/UpdateNotice.tsx"],
  rules: { "no-restricted-syntax": "off" },
}
];
