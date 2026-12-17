import { defineConfig, globalIgnores } from 'eslint/config';
import react from 'eslint-config-cheminfo-react/base';
import ts from 'eslint-config-cheminfo-typescript/base';
import unicorn from 'eslint-config-cheminfo-typescript/unicorn';

export default defineConfig(
  globalIgnores([
    'build',
    'coverage',
    'lib',
    'lib-internal',
    'node_modules',
    'playwright-report',
    'test-results',
    'public',
    '.yalc',
  ]),
  ts,
  unicorn,
  react,
  {
    files: ['**/*.{ts,tsx,cts,mts}'],
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/naming-convention': 'off',
      '@typescript-eslint/no-deprecated': 'error',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-implied-eval': 'off',
      '@typescript-eslint/no-misused-promises': 'off',
      '@typescript-eslint/no-useless-default-assignment': 'off',
      '@typescript-eslint/restrict-plus-operands': 'off',
      '@typescript-eslint/switch-exhaustiveness-check': 'off',
      'import/consistent-type-specifier-style': ['error', 'prefer-top-level'],
    },
  },
  {
    rules: {
      // TODO: review these rules and enable them one by one.
      '@eslint-react/dom-no-missing-iframe-sandbox': 'error',
      '@eslint-react/naming-convention-ref-name': 'off',
      '@eslint-react/no-children-count': 'off',
      '@eslint-react/no-children-map': 'off',
      '@eslint-react/no-children-to-array': 'off',
      '@eslint-react/no-clone-element': 'off',
      '@eslint-react/no-unstable-default-props': 'off',
      '@eslint-react/purity': 'off',
      '@eslint-react/refs': 'off',
      '@eslint-react/set-state-in-effect': 'off',
      '@eslint-react/static-components': 'off',
      '@eslint-react/use-state': 'off',
      'import/default': 'off',
      'import/no-unresolved': 'off',
      'react-you-might-not-need-an-effect/no-adjust-state-on-prop-change':
        'off',
      'react-you-might-not-need-an-effect/no-chain-state-updates': 'off',
      'react-you-might-not-need-an-effect/no-derived-state': 'off',
      'react-you-might-not-need-an-effect/no-event-handler': 'off',
      'react-you-might-not-need-an-effect/no-external-store-subscription':
        'off',
      'react-you-might-not-need-an-effect/no-pass-data-to-parent': 'off',
      'prefer-named-capture-group': 'off',
      'react-hooks/preserve-manual-memoization': 'off',
      'react-refresh/only-export-components': 'off',
      'unicorn/consistent-boolean-name': 'off',
      'unicorn/max-nested-calls': 'off',
      'unicorn/name-replacements': 'off',
      'unicorn/no-computed-property-existence-check': 'off',
      'unicorn/no-non-function-verb-prefix': 'off',
      'unicorn/no-unreadable-for-of-expression': 'off',
      'unicorn/no-unreadable-object-destructuring': 'off',
      'unicorn/no-unsafe-string-replacement': 'off',
      'unicorn/no-useless-else': 'off',
      'unicorn/prefer-await': 'off',
      'unicorn/prefer-combined-guards': 'off',
      'unicorn/prefer-continue': 'off',
      'unicorn/prefer-early-return': 'off',
      'unicorn/prefer-smaller-scope': 'off',
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'lodash',
              message:
                "Use a deep import instead, like for example 'lodash/merge.js'",
            },
            {
              name: '@simbathesailor/use-what-changed',
              message: 'Remove use-what-changed before committing the code',
            },
            {
              name: 'file-saver',
              message:
                'Use our internal utility at `src/component/utility/save_as.ts`',
            },
            {
              name: 'react-icons',
              message:
                "Use Blueprint icons from '@blueprintjs/icons' (e.g. TrashIcon). See https://blueprintjs.com/docs/#icons/icons-list",
            },
          ],
          patterns: [
            {
              group: ['react-icons/*'],
              message:
                "Use Blueprint icons from '@blueprintjs/icons' (e.g. TrashIcon). See https://blueprintjs.com/docs/#icons/icons-list",
            },
          ],
        },
      ],
    },
  },
);
