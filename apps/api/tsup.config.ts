import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    server: 'src/server.ts',
    migrate: 'src/db/migrate.ts',
    seed: 'src/db/seed.ts',
    'seed-demo': 'src/db/seed-demo.ts',
  },
  format: ['esm'],
  target: 'node20',
  clean: true,
  sourcemap: true,
  // O pacote compartilhado é TypeScript puro: entra embutido no bundle.
  noExternal: ['@quiz/shared'],
});
