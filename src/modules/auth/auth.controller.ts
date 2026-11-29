import { Request, Response, NextFunction } from 'express';
import { AuthService } from './auth.service.js';
import { UnauthorizedError } from '../../utils/errors.js';

const COOKIE_NAME = 'refreshToken';
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env['NODE_ENV'] === 'production',
  sameSite: 'strict' as const,
  path: '/api/v1/auth/refresh',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
};

export class AuthController {
  constructor(private readonly service: AuthService) {}

  register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { tokens, user } = await this.service.register(req.body);
      res.cookie(COOKIE_NAME, tokens.refreshToken, COOKIE_OPTIONS);
      res.status(201).json({
        accessToken: tokens.accessToken,
        expiresIn:   tokens.expiresIn,
        tokenType:   'Bearer',
        user,
      });
    } catch (err) {
      next(err);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { tokens, user } = await this.service.login(req.body);
      res.cookie(COOKIE_NAME, tokens.refreshToken, COOKIE_OPTIONS);
      res.status(200).json({
        accessToken: tokens.accessToken,
        expiresIn:   tokens.expiresIn,
        tokenType:   'Bearer',
        user,
      });
    } catch (err) {
      next(err);
    }
  };

  refresh = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const refreshToken = req.cookies?.[COOKIE_NAME] as string | undefined;
      if (!refreshToken) {
        throw new UnauthorizedError('Refresh token cookie is missing.');
      }
      const tokens = await this.service.refresh(refreshToken);
      res.cookie(COOKIE_NAME, tokens.refreshToken, COOKIE_OPTIONS);
      res.status(200).json({
        accessToken: tokens.accessToken,
        expiresIn:   tokens.expiresIn,
        tokenType:   'Bearer',
      });
    } catch (err) {
      next(err);
    }
  };

  logout = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const refreshToken = req.cookies?.[COOKIE_NAME] as string | undefined;
      if (refreshToken) {
        this.service.logout(refreshToken);
      }
      res.clearCookie(COOKIE_NAME, { path: COOKIE_OPTIONS.path });
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  };

  me = (req: Request, res: Response, next: NextFunction): void => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const profile = this.service.getProfile(req.user.sub);
      res.status(200).json(profile);
    } catch (err) {
      next(err);
    }
  };
}
