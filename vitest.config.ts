import { configDefaults, defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tests/unit/**/*.test.ts'], exclude: [...configDefaults.exclude, 'tests/unit/sounds.test.ts'], /* Audio suite deferred at Pete's request, 2026-12-30. */ coverage: { include: ['src/game/**/*.ts'] } } });
