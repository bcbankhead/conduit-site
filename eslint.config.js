import js from '@eslint/js'
import astro from 'eslint-plugin-astro'
import globals from 'globals'

export default [
  // WHY: generated or vendored output; linting it reports nothing the source does not.
  { ignores: ['dist/', '.astro/', 'node_modules/', 'src/styles/theme.css'] },
  {
    files: ['**/*.{js,mjs}'],
    ...js.configs.recommended,
    // WHY: `const { x: _dropped, ...rest } = obj` is the idiom for omitting a key.
    rules: { ...js.configs.recommended.rules, 'no-unused-vars': ['error', { ignoreRestSiblings: true }] },
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.node, ...globals.browser },
    },
  },
  ...astro.configs.recommended,
  {
    files: ['**/*.astro'],
    languageOptions: {
      parserOptions: {
        // WHY: frontmatter declares `interface Props`. typescript-eslint cannot serve it, because it needs the TypeScript 6 JS API and this repo is on TypeScript 7, which has none.
        parser: '@babel/eslint-parser',
        requireConfigFile: false,
        babelOptions: { parserOpts: { plugins: ['typescript', 'jsx'] } },
        extraFileExtensions: ['.astro'],
      },
    },
  },
]
