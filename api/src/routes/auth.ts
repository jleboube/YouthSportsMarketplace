import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../config/database';
import { config } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { authenticate, JwtPayload } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------

const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must not exceed 128 characters'),
  first_name: z
    .string()
    .min(1, 'First name is required')
    .max(100, 'First name must not exceed 100 characters'),
  last_name: z
    .string()
    .min(1, 'Last name is required')
    .max(100, 'Last name must not exceed 100 characters'),
  role: z.enum(['parent', 'coach'], {
    errorMap: () => ({ message: 'Role must be either parent or coach' }),
  }),
});

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

const refreshSchema = z.object({
  refresh_token: z.string().min(1, 'Refresh token is required'),
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const SALT_ROUNDS = 12;

function generateAccessToken(payload: JwtPayload): string {
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn as jwt.SignOptions['expiresIn'],
  });
}

function generateRefreshToken(payload: JwtPayload): string {
  return jwt.sign(payload, config.jwt.refreshSecret, {
    expiresIn: config.jwt.refreshExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

function buildTokenPair(user: { id: string; email: string; role: string }) {
  const payload: JwtPayload = {
    userId: user.id,
    email: user.email,
    role: user.role,
  };

  return {
    access_token: generateAccessToken(payload),
    refresh_token: generateRefreshToken(payload),
    token_type: 'Bearer',
  };
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

/**
 * POST /auth/register
 * Creates a new user account and returns JWT tokens.
 */
router.post(
  '/register',
  validate(registerSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, password, first_name, last_name, role } = req.body;

      // Check for existing user
      const existing = await db('users').where({ email }).first();
      if (existing) {
        throw new AppError('Email already registered', 409);
      }

      const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
      const id = uuidv4();

      const [user] = await db('users')
        .insert({
          id,
          email,
          password_hash: hashedPassword,
          first_name,
          last_name,
          role,
          created_at: new Date(),
          updated_at: new Date(),
        })
        .returning(['id', 'email', 'first_name', 'last_name', 'role', 'created_at']);

      const tokens = buildTokenPair(user);

      res.status(201).json({
        status: 'success',
        data: {
          user: {
            id: user.id,
            email: user.email,
            first_name: user.first_name,
            last_name: user.last_name,
            role: user.role,
            created_at: user.created_at,
          },
          tokens,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /auth/login
 * Authenticates a user and returns JWT tokens.
 */
router.post(
  '/login',
  validate(loginSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, password } = req.body;

      const user = await db('users')
        .select('id', 'email', 'password_hash', 'first_name', 'last_name', 'role')
        .where({ email })
        .first();

      if (!user) {
        throw new AppError('Invalid email or password', 401);
      }

      const passwordValid = await bcrypt.compare(password, user.password_hash);
      if (!passwordValid) {
        throw new AppError('Invalid email or password', 401);
      }

      const tokens = buildTokenPair(user);

      res.json({
        status: 'success',
        data: {
          user: {
            id: user.id,
            email: user.email,
            first_name: user.first_name,
            last_name: user.last_name,
            role: user.role,
          },
          tokens,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /auth/refresh
 * Issues a new access token given a valid refresh token.
 */
router.post(
  '/refresh',
  validate(refreshSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { refresh_token } = req.body;

      let decoded: JwtPayload;
      try {
        decoded = jwt.verify(refresh_token, config.jwt.refreshSecret) as JwtPayload;
      } catch {
        throw new AppError('Invalid or expired refresh token', 401);
      }

      // Verify user still exists and is active
      const user = await db('users')
        .select('id', 'email', 'role')
        .where({ id: decoded.userId })
        .first();

      if (!user) {
        throw new AppError('User not found', 401);
      }

      const payload: JwtPayload = {
        userId: user.id,
        email: user.email,
        role: user.role,
      };

      res.json({
        status: 'success',
        data: {
          access_token: generateAccessToken(payload),
          token_type: 'Bearer',
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /auth/me
 * Returns the currently authenticated user's profile.
 */
router.get(
  '/me',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await db('users')
        .select(
          'id',
          'email',
          'first_name',
          'last_name',
          'role',
          'phone',
          'avatar_url',
          'created_at',
          'updated_at',
        )
        .where({ id: req.user!.userId })
        .first();

      if (!user) {
        throw new AppError('User not found', 404);
      }

      res.json({
        status: 'success',
        data: { user },
      });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
