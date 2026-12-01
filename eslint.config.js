// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/*'],
  },
  {
    // En los simulacros de Jest, require() dentro de jest.mock es obligatorio
    files: ['jest.setup.tsx', '__tests__/**', 'test-utils/**'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
]);
