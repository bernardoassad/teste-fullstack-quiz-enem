import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Os testes de integração usam o mesmo banco de teste: rodam um arquivo por vez.
    fileParallelism: false,
    testTimeout: 15000,
    hookTimeout: 30000,
  },
});
