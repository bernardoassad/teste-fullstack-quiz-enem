import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/server.ts', 'src/db/migrate.ts', 'src/db/seed.ts'],
  format: ['esm'],
  target: 'node20',
  clean: true,
  sourcemap: true,
  // O pacote compartilhado é TypeScript puro: entra embutido no bundle.
  noExternal: ['@quiz/shared'],
});
