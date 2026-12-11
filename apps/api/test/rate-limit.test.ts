import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { setupTestApp } from './helpers';

let ctx: Awaited<ReturnType<typeof setupTestApp>>;

beforeAll(async () => {
  ctx = await setupTestApp({ RATE_LIMIT_ENABLED: true });
});
afterAll(async () => {
  await ctx?.close();
});

describe('rate limit', () => {
  it('bloqueia a 6ª tentativa de login no mesmo minuto (429)', async () => {
    const attempt = () =>
      ctx.app.inject({ method: 'POST', url: '/api/auth/login', payload: { email: 'a@b.com', password: 'x' } });

    for (let i = 0; i < 5; i++) {
      expect((await attempt()).statusCode).toBe(401);
    }
    const blocked = await attempt();
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json().error.code).toBe('TOO_MANY_REQUESTS');
  });

  it('não limita a leitura do quiz', async () => {
    for (let i = 0; i < 20; i++) {
      expect((await ctx.app.inject({ method: 'GET', url: '/api/quiz' })).statusCode).toBe(200);
    }
  });
});
