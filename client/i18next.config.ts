export default {
  locales: ["en", "fi"],
  extract: {
    input: "src/**/*.{ts,tsx}",
    ignore: ["src/**/*.test.{ts,tsx}", "src/setupTests.ts"],
    output: "src/locales/{{language}}/{{namespace}}.json",
    primaryLanguage: "en",
    // react-admin looks up resources.<name>.* keys dynamically; keep them.
    removeUnusedKeys: false,
  },
};
