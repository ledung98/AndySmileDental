import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  // 1. Khai báo các thư mục bỏ qua (Thay cho globalIgnores cũ)
  { ignores: ['dist'] },

  // 2. Cấu hình cơ bản từ ESLint gốc và TypeScript-ESLint
  js.configs.recommended,
  ...tseslint.configs.recommended,

  // 3. Cấu hình riêng cho các file TS/TSX và React
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      // Kế thừa các rules khuyến nghị của React Hooks
      ...reactHooks.configs.recommended.rules,
      
      // Cấu hình luật cho React Refresh (Vite)
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
    },
  }
)
