import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createHash, randomUUID } from 'node:crypto';
import { env } from '../../config/env.js';
import { AuthRepository, UserRow } from './auth.repository.js';
import { JwtPayload, UserRole } from '../../middleware/auth.js';
import {
  ConflictError,
  UnauthorizedError,
  NotFoundError,
} from '../../utils/errors.js';
import type { RegisterDto, LoginDto } from './auth.schemas.js';

const BCRYPT_ROUNDS = 12;

function hashForStorage(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function addDuration(durationStr: string): Date {
  const match = durationStr.match(/^(\d+)([smhd])$/);
  if (!match) throw new Error(`Invalid duration: ${durationStr}`);
  const value = parseInt(match[1], 10);
  const unit  = match[2];
  const ms: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return new Date(Date.now() + value * ms[unit]);
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface UserProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  giftPointsBalance: number;
  createdAt: string;
}

function toUserProfile(row: UserRow): UserProfile {
  return {
    id: row.id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    role: row.role,
    giftPointsBalance: row.gift_points_balance,
    createdAt: row.created_at,
  };
}

function signAccessToken(user: UserRow): string {
  const payload: Omit<JwtPayload, 'iat' | 'exp'> = {
    sub: user.id,
    email: user.email,
    role: user.role,
  };
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN } as jwt.SignOptions);
}

export class AuthService {
  constructor(private readonly repo: AuthRepository) {}

  async register(dto: RegisterDto): Promise<{ tokens: TokenPair; user: UserProfile }> {
    const existing = this.repo.findUserByEmail(dto.email);
    if (existing) {
      throw new ConflictError('A user with this email address already exists.');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const id = randomUUID();

    const user = this.repo.createUser({
      id,
      email: dto.email,
      passwordHash,
      firstName: dto.firstName,
      lastName:  dto.lastName,
    });

    const tokens = await this.issueTokenPair(user);
    return { tokens, user: toUserProfile(user) };
  }

  async login(dto: LoginDto): Promise<{ tokens: TokenPair; user: UserProfile }> {
    const user = this.repo.findUserByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password.');
    }

    const valid = await bcrypt.compare(dto.password, user.password_hash);
    if (!valid) {
      throw new UnauthorizedError('Invalid email or password.');
    }

    const tokens = await this.issueTokenPair(user);
    return { tokens, user: toUserProfile(user) };
  }

  async refresh(refreshToken: string): Promise<TokenPair> {
    const tokenHash = hashForStorage(refreshToken);
    const stored = this.repo.findRefreshToken(tokenHash);

    if (!stored || stored.revoked || new Date(stored.expires_at) < new Date()) {
      throw new UnauthorizedError('Refresh token is invalid, revoked, or expired.');
    }

    const user = this.repo.findUserById(stored.user_id);
    if (!user) {
      throw new UnauthorizedError('User associated with token no longer exists.');
    }

    // Rotate: revoke old, issue new
    this.repo.revokeRefreshToken(tokenHash);
    return this.issueTokenPair(user);
  }

  logout(refreshToken: string): void {
    const tokenHash = hashForStorage(refreshToken);
    this.repo.revokeRefreshToken(tokenHash);
  }

  getProfile(userId: string): UserProfile {
    const user = this.repo.findUserById(userId);
    if (!user) throw new NotFoundError('User');
    return toUserProfile(user);
  }

  private async issueTokenPair(user: UserRow): Promise<TokenPair> {
    const accessToken  = signAccessToken(user);
    const refreshToken = randomUUID() + '-' + randomUUID(); // opaque token
    const tokenHash    = hashForStorage(refreshToken);
    const expiresAt    = addDuration(env.JWT_REFRESH_EXPIRES_IN);

    this.repo.createRefreshToken({
      id: randomUUID(),
      userId: user.id,
      tokenHash,
      expiresAt: expiresAt.toISOString(),
    });

    // Decode to get actual expiry (seconds until expiry)
    const decoded = jwt.decode(accessToken) as JwtPayload;
    const expiresIn = decoded.exp ? decoded.exp - Math.floor(Date.now() / 1000) : 900;

    return { accessToken, refreshToken, expiresIn };
  }
}
