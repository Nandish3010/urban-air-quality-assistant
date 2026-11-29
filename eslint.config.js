'use strict';
const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  { ignores: ['node_modules/**', 'coverage/**'] },
  js.configs.recommended,
  { files: ['**/*.js'], languageOptions: { sourceType: 'commonjs', globals: globals.node } },
  { files: ['public/**/*.mjs'], languageOptions: { sourceType: 'module', globals: globals.browser } },
  { files: ['test/**/*.js'], languageOptions: { sourceType: 'commonjs', ecmaVersion: 2023, globals: globals.node } },
  { rules: { 'no-unused-vars': 'error', eqeqeq: 'error', 'prefer-const': 'error', 'no-var': 'error' } },
];
