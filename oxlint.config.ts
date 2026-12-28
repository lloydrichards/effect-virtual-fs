import { effectNative, strict } from "@effect/tsgo/oxlint-presets"
import { defineConfig } from "oxlint"
import compiler from "./packages/config-typescript/base.json" with { type: "json" }

import { policies } from "./tools/checks/repository.mjs"
import { ratchet } from "./tools/oxlint/ratchet.ts"

const [languageService] = compiler.compilerOptions.plugins

if (languageService === undefined) throw new Error("Missing shared Effect language-service policy")

// Native rule names use kebab-case; the language service uses camelCase.
const diagnosticRules = (severities: Record<string, string>) => {
  const entries: Array<[string, "off" | "error"]> = Object.entries(severities).map(([name, severity]) => [
    `effecttsgo/${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`,
    severity === "error" ? "error" : "off"
  ])

  return Object.fromEntries(entries)
}

const presetErrors = Object.fromEntries(
  Object.entries({ ...strict.rules, ...effectNative.rules })
    .filter(([, severity]) => severity === "warn")
    .map(([rule]) => [rule, "error"])
)

export default defineConfig({
  "extends": [
    strict,
    effectNative
  ],
  "options": {
    "denyWarnings": true,
    "reportUnusedDisableDirectives": "error"
  },
  "jsPlugins": [
    { "name": "landmines", "specifier": "./tools/oxlint/anti-slop/vendor/landmines/index.ts" },
    { "name": "ai-guard", "specifier": "./tools/oxlint/anti-slop/vendor/ai-guard/index.ts" },
    { "name": "effect", "specifier": "./tools/oxlint/anti-slop/vendor/effect-oxlint/index.ts" },
    {
      "name": "anti-slop",
      "specifier": "./tools/oxlint/anti-slop/index.ts"
    },
    {
      "name": "anti-slop-effect",
      "specifier": "./tools/oxlint/anti-slop/effect/index.ts"
    }
  ],
  "rules": {
    ...presetErrors,
    ...diagnosticRules(languageService.diagnosticSeverity),
    "typescript/consistent-type-imports": [
      "error",
      {
        "fixStyle": "inline-type-imports"
      }
    ],
    "typescript/no-import-type-side-effects": "error",
    "typescript/no-misused-promises": "error",
    "import/no-duplicates": "error",
    "import/no-self-import": "error",
    "import/no-empty-named-blocks": "error",
    "typescript/no-unnecessary-type-assertion": "error",
    "typescript/no-unnecessary-type-constraint": "error",
    "typescript/no-useless-empty-export": "error",
    "eslint/no-console": "error",
    "eslint/no-var": "error",
    "eslint/no-useless-constructor": "error",
    "unicorn/no-abusive-eslint-disable": "error",
    "eslint/no-unneeded-ternary": "error",
    "eslint/no-useless-concat": "error",
    "oxc/misrefactored-assign-op": "error",
    "unicorn/prefer-array-flat-map": "error",
    "unicorn/no-accessor-recursion": "error",
    "typescript/array-type": [
      "error",
      {
        "default": "generic",
        "readonly": "generic"
      }
    ],
    "typescript/no-unused-vars": [
      "error",
      {
        "argsIgnorePattern": "^_",
        "varsIgnorePattern": "^_"
      }
    ],
    "oxc/no-map-spread": "off",
    "eslint/object-shorthand": "off",
    "eslint/no-shadow": "off",
    "eslint/no-unused-vars": "off",
    "eslint/require-yield": "off",
    "eslint/no-fallthrough": "off",
    "eslint/no-await-in-loop": "off",
    "eslint/no-underscore-dangle": "off",
    "unicorn/no-new-array": "off",
    "unicorn/consistent-function-scoping": "off",
    "unicorn/no-array-sort": "off",
    "unicorn/no-array-reverse": "off",
    "unicorn/require-post-message-target-origin": "off",
    "unicorn/prefer-add-event-listener": "off",
    "unicorn/prefer-set-has": "off",
    "typescript/no-explicit-any": "off",
    "typescript/no-empty-interface": "off",
    "typescript/ban-ts-comment": "off",
    "typescript/no-namespace": "off",
    "typescript/no-non-null-assertion": "off",
    "typescript/no-dynamic-delete": "off",
    "typescript/no-invalid-void-type": "off",
    "typescript/no-unsafe-function-type": "off",
    "typescript/unified-signatures": "off",
    "typescript/no-empty-object-type": "off",
    "typescript/no-confusing-non-null-assertion": "off",
    "oxc/no-accumulating-spread": "error",
    "anti-slop/no-reduce-accumulator-copy": "error",
    "anti-slop/no-chained-type-assertions": "error",
    "anti-slop/no-module-mocking": "error",
    "anti-slop/no-object-parameters": "error",
    "anti-slop/no-reflect-apply": "error",
    "anti-slop/require-public-effect-fn-signature": "error",
    "anti-slop/require-public-internal-alias-type": "error",
    "anti-slop/no-unknown-returns": "error",
    "anti-slop/no-unknown-type-aliases": "error",
    "anti-slop/no-unsafe-dictionary-type": "error",
    ...ratchet.rules,
    "anti-slop/require-readable-spacing": "error",
    "anti-slop/require-safety-comment-for-type-assertion": "error",
    "anti-slop-effect/no-manual-effect-error-tag": "error",
    "anti-slop-effect/no-manual-tag-comparison": "error",
    "anti-slop-effect/no-manual-tagged-construction": "error",
    "typescript/no-unsafe-type-assertion": "off",
    "typescript/consistent-return": "off",
    "import/no-unassigned-import": [
      "error",
      {
        "allow": [
          "**/*.css"
        ]
      }
    ]
  },
  "overrides": [
    {
      "files": Object.entries(policies).flatMap(([workspace, policy]) =>
        policy.kind === "library" ? [`${workspace}/src/**/*.{ts,tsx}`] : []
      ),
      "rules": {
        "anti-slop-effect/no-package-spans": "error",
        "typescript/no-unnecessary-condition": ["error", { "allowConstantLoopConditions": "only-allowed-literals" }],
        "typescript/no-unsafe-argument": "error",
        "typescript/no-unsafe-assignment": "error",
        "typescript/no-unsafe-call": "error",
        "typescript/no-unsafe-member-access": "error",
        "typescript/no-unsafe-return": "error",
        "typescript/switch-exhaustiveness-check": "error"
      }
    },
    {
      "files": [
        "packages/persistence/src/**/*.ts",
        "packages/persistence/test/SqliteLiveImageStore.test.ts",
        "packages/persistence/test/fixtures/live-restart.ts"
      ],
      "rules": {
        "effecttsgo/node-builtin-import": "error",
        "eslint/no-restricted-imports": [
          "error",
          {
            "paths": [
              "bun:sqlite"
            ],
            "patterns": [
              "node:*"
            ]
          }
        ]
      }
    },
    {
      "files": [
        "apps/**"
      ],
      "rules": {
        "anti-slop/require-public-effect-fn-signature": "off",
        "anti-slop/require-public-internal-alias-type": "off"
      }
    },
    {
      "files": [
        "**/{test,typetest,examples,benchmark,bundle,scripts,scratchpad}/**"
      ],
      "rules": {
        "eslint/no-console": "off",
        "anti-slop-effect/no-package-spans": "off"
      }
    },
    {
      "files": [
        "**/*.test.ts",
        "**/*.test.tsx",
        "**/*.spec.ts",
        "**/*.spec.tsx",
        "**/test/**/*.ts",
        "**/test/**/*.tsx"
      ],
      "rules": {
        "anti-slop-effect/no-manual-tagged-construction": "off",
        "anti-slop-effect/no-package-spans": "off"
      }
    },
    {
      "files": [
        "apps/virtual-build/test/VirtualBuild.test.ts",
        "packages/persistence/test/Restart.test.ts"
      ],
      "rules": {
        "effecttsgo/node-builtin-import": "off"
      }
    },
    {
      "files": [
        "apps/docs/scripts/check-docs.ts",
        "apps/docs/scripts/check-examples.ts"
      ],
      "rules": {
        "effecttsgo/async-function": "off",
        "effecttsgo/global-console": "off",
        "effecttsgo/node-builtin-import": "off"
      }
    },
    {
      "files": [
        "apps/docs/scripts/generate-api-docs.ts"
      ],
      "rules": {
        "effecttsgo/global-console": "off",
        "effecttsgo/global-date": "off",
        "effecttsgo/node-builtin-import": "off",
        "effecttsgo/process-env": "off"
      }
    },
    {
      "files": [
        "apps/docs/vite.config.ts"
      ],
      "rules": {
        "effecttsgo/node-builtin-import": "off"
      }
    },
    {
      "files": [
        "apps/docs/app/components/copy-button.tsx"
      ],
      "rules": {
        "effecttsgo/global-timers": "off"
      }
    },
    {
      "files": [
        "**/internal/**",
        "**/{test,typetest,benchmarks,compatibility,scripts}/**",
        "tools/**"
      ],
      "rules": {
        "anti-slop/require-public-effect-fn-signature": "off",
        "anti-slop/require-public-internal-alias-type": "off"
      }
    },
    {
      "files": [
        "scripts/**",
        "apps/docs/scripts/**",
        "tools/checks/**",
        "tools/oxlint/test/**"
      ],
      "rules": {
        "effecttsgo/node-builtin-import": "off",
        "effecttsgo/global-console": "off",
        "effecttsgo/async-function": "off",
        "eslint/no-console": "off"
      }
    },
    ...ratchet.overrides
  ],
  "ignorePatterns": [
    "packages/effect-preview/src/**",
    "packages/effect-preview/test/**",
    "packages/effect-preview/typetest/**",
    "packages/core/contracts/ApiTypes.ts",
    "tools/oxlint/test/cases.mjs",
    ".agent/**",
    ".agents/**",
    ".claude/**",
    ".codex/**",
    ".continue/**",
    ".cursor/**",
    ".gemini/**",
    ".opencode/**",
    ".pi/**",
    ".roo/**",
    ".windsurf/**",
    "tools/oxlint/anti-slop/**"
  ],
  "plugins": [
    "effecttsgo",
    "typescript",
    "import",
    "oxc",
    "eslint",
    "unicorn",
    "node"
  ],
  "categories": {
    "correctness": "error",
    "suspicious": "error",
    "perf": "error"
  }
})
