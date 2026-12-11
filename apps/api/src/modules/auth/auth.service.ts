import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import jwt from 'jsonwebtoken';
import type { AdminUserDTO } from '@quiz/shared';
import type { Database } from '../../db/client';
import { adminUsers } from '../../db/schema';
import { AppError, unauthorized } from '../../lib/errors';

interface TokenPayload {
  sub: string;
  name: string;
  email: string;
}

// Hash "falso" usado quando o e-mail não existe: assim o tempo de resposta é
// parecido nos dois casos e ninguém descobre quais e-mails são de admin.
const DUMMY_HASH = bcrypt.hashSync('senha-que-nao-existe', 10);

export interface LoginResult {
  token: string;
  expiresIn: number;
  user: AdminUserDTO;
}

export async function login(
  db: Database,
  credentials: { email: string; password: string },
  secret: string,
  expiresIn: number,
): Promise<LoginResult> {
  const user = await db.query.adminUsers.findFirst({ where: eq(adminUsers.email, credentials.email) });
  const passwordOk = await bcrypt.compare(credentials.password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !passwordOk) {
    // Mesma mensagem para "e-mail não existe" e "senha errada".
    throw new AppError(401, 'INVALID_CREDENTIALS', 'E-mail ou senha incorretos.');
  }

  const payload: TokenPayload = { sub: String(user.id), name: user.name, email: user.email };
  const token = jwt.sign(payload, secret, { algorithm: 'HS256', expiresIn });

  return { token, expiresIn, user: { id: user.id, name: user.name, email: user.email } };
}

export function verifyToken(token: string, secret: string): AdminUserDTO {
  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] }) as TokenPayload;
    return { id: Number(payload.sub), name: payload.name, email: payload.email };
  } catch {
    throw unauthorized('Sessão inválida ou expirada. Faça login novamente.');
  }
}
