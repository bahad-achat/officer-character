module.exports = {
  root: true,
  env: { browser: true, es2020: true },
  extends: [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended",
    "plugin:react-hooks/recommended",
  ],
  // The old site is a frozen build.
  ignorePatterns: ["dist", "public", ".eslintrc.cjs"],
  parser: "@typescript-eslint/parser",
  rules: {
    "@typescript-eslint/no-unused-vars": [
      "error",
      {
        argsIgnorePattern: "^_",
        varsIgnorePattern: "^_",
        caughtErrorsIgnorePattern: "^(ignored|e)$",
        ignoreRestSiblings: true,
      },
    ],
    "no-empty": ["error", { allowEmptyCatch: true }],
    // Templates and saved documents have any shape. New code avoids it.
    "@typescript-eslint/no-explicit-any": "warn",
  },
}
