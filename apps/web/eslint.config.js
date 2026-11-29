import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      // Fetch-on-mount screens set their loading flag synchronously at the top
      // of an effect. The compiler-oriented rule treats that as a cascading
      // render risk; it is the intended pattern here, so keep it visible as a
      // warning instead of failing the build.
      'react-hooks/set-state-in-effect': 'warn',
      // Context modules (auth, theme) export a provider plus its hook by design.
      'react-refresh/only-export-components': 'warn',
    },
  },
])
