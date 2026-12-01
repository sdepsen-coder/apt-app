const { defineConfig, globalIgnores } = require('eslint/config');
const expo = require('eslint-config-expo/flat');
const prettier = require('eslint-config-prettier/flat');

module.exports = defineConfig([
  globalIgnores(['dist/*', '.expo/*', 'node_modules/*', 'supabase/functions/*']),
  expo,
  prettier,
  {
    rules: {
      // Kural: UI katmanı doğrudan Supabase çağırmaz; yalnızca services/ ve lib/ çağırabilir.
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@/lib/supabase',
              message: 'Supabase client yalnızca services/ katmanından kullanılmalıdır.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['services/**/*.ts', 'lib/**/*.ts', 'features/**/*.store.ts', 'tests/**/*.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
]);
