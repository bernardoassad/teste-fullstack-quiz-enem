import type { CookieSerializeOptions } from '@fastify/cookie';

/**
 * O token de login mora num cookie httpOnly:
 * - httpOnly: o JavaScript da página não consegue ler. Se um dia entrar um
 *   script malicioso (XSS), ele não rouba a sessão.
 * - secure 'auto': só trafega por HTTPS em produção (atrás do proxy do Railway);
 *   em http://localhost funciona normalmente.
 * - sameSite 'strict': o navegador não manda o cookie em requisições vindas de
 *   outro site, o que bloqueia CSRF (outro site "clicando" pelo admin).
 * - path '/api': o cookie só vai nas chamadas da API, não nas páginas.
 */
export const AUTH_COOKIE = 'quiz_admin';

export function authCookieOptions(maxAgeSeconds: number): CookieSerializeOptions {
  return {
    httpOnly: true,
    secure: 'auto',
    sameSite: 'strict',
    path: '/api',
    maxAge: maxAgeSeconds,
  };
}
