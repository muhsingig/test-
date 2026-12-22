import js from '@eslint/js';
import ts from 'typescript-eslint';

export default ts.config(
  { ignores: ['dist', 'public', 'node_modules', '.vite', '.shots', '.wt', 'src/generated', 'test-results', 'playwright-report', '.lighthouse'] },
  js.configs.recommended, ...ts.configs.strict,
  { rules: { '@typescript-eslint/no-non-null-assertion': 'off', '@typescript-eslint/no-explicit-any': 'off', '@typescript-eslint/no-unused-expressions': 'off', 'no-irregular-whitespace': 'off' } },
  { files: ['**/*.mjs', '**/*.js'], languageOptions: { globals: { process: 'readonly', console: 'readonly', window: 'readonly', document: 'readonly', fetch: 'readonly', setTimeout: 'readonly', URL: 'readonly', innerHeight: 'readonly', scrollY: 'readonly', scrollTo: 'readonly', performance: 'readonly', requestAnimationFrame: 'readonly', location: 'readonly', Buffer: 'readonly' } } },
);
