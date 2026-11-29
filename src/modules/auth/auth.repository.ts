import { DatabaseSync } from 'node:sqlite';
import { UserRole } from '../../middleware/auth.js';

export interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  first_name: string;
  last_name: string;
  role: UserRole;
  gift_points_balance: number;
  is_deleted: number;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface RefreshTokenRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: string;
  revoked: number;
  created_at: string;
}

export class AuthRepository {
  constructor(private readonly db: DatabaseSync) {}

  findUserByEmail(email: string): UserRow | undefined {
    return this.db
      .prepare('SELECT * FROM users WHERE email = ? AND is_deleted = 0')
      .get(email) as UserRow | undefined;
  }

  findUserById(id: string): UserRow | undefined {
    return this.db
      .prepare('SELECT * FROM users WHERE id = ? AND is_deleted = 0')
      .get(id) as UserRow | undefined;
  }

  createUser(user: {
    id: string;
    email: string;
    passwordHash: string;
    firstName: string;
    lastName: string;
  }): UserRow {
    this.db.prepare(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, role, gift_points_balance)
      VALUES (?, ?, ?, ?, ?, 'CUSTOMER', 0)
    `).run(user.id, user.email, user.passwordHash, user.firstName, user.lastName);

    return this.findUserById(user.id) as UserRow;
  }

  createRefreshToken(token: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: string;
  }): void {
    this.db.prepare(`
      INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at)
      VALUES (?, ?, ?, ?)
    `).run(token.id, token.userId, token.tokenHash, token.expiresAt);
  }

  findRefreshToken(tokenHash: string): RefreshTokenRow | undefined {
    return this.db
      .prepare('SELECT * FROM refresh_tokens WHERE token_hash = ?')
      .get(tokenHash) as RefreshTokenRow | undefined;
  }

  revokeRefreshToken(tokenHash: string): void {
    this.db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE token_hash = ?')
      .run(tokenHash);
  }

  revokeAllUserRefreshTokens(userId: string): void {
    this.db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE user_id = ?')
      .run(userId);
  }
}
