import js from '@eslint/js';
import { importX } from 'eslint-plugin-import-x';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'src/generated'] },
  {
    files: ['**/*.ts'],
    extends: [js.configs.recommended, ...tseslint.configs.strictTypeChecked],
    languageOptions: {
      globals: globals.node,
      parserOptions: { projectService: { allowDefaultProject: ['eslint.config.js'] } },
    },
    plugins: { 'import-x': importX },
    settings: { 'import-x/resolver-next': [importX.createNodeResolver()] },
    rules: {
      // Bắt buộc sơ đồ phụ thuộc một chiều giữa các module trong docs/ARCHITECTURE.md §2.
      'import-x/no-cycle': 'error',
      'no-restricted-properties': [
        'error',
        { object: 'prisma', property: '$queryRawUnsafe', message: 'Use tagged $queryRaw.' },
        { object: 'prisma', property: '$executeRawUnsafe', message: 'Use tagged $executeRaw.' },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
  {
    files: ['src/**/*.ts'],
    ignores: ['src/config/env.ts'],
    rules: {
      // Cấu hình chỉ được đọc qua config/env (rule backend/backend-architecture).
      'no-restricted-properties': [
        'error',
        { object: 'process', property: 'env', message: 'Import { env } from config/env.' },
        { object: 'prisma', property: '$queryRawUnsafe', message: 'Use tagged $queryRaw.' },
        { object: 'prisma', property: '$executeRawUnsafe', message: 'Use tagged $executeRaw.' },
      ],
    },
  },
  {
    files: ['tests/**/*.ts'],
    rules: {
      // supertest định kiểu body response là any; các assertion đã kiểm tra cấu trúc.
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
    },
  },
);
