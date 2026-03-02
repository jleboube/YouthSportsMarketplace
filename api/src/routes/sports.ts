import { Router, Request, Response, NextFunction } from 'express';
import { db } from '../config/database';
import { AppError } from '../middleware/errorHandler';

const router = Router();

/**
 * GET /sports
 * Returns all active sports with their associated skill trees.
 * Includes config_json and orders by display_order.
 */
router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const sports = await db('sports')
      .select(
        'id',
        'name',
        'slug',
        'icon_url',
        'description',
        'is_active',
        'display_order',
        'config_json',
        'created_at',
      )
      .where({ is_active: true })
      .orderBy('display_order', 'asc');

    // Fetch skill trees for all active sports in a single query
    const sportIds = sports.map((s) => s.id);
    const skills = sportIds.length
      ? await db('sport_skills')
          .select(
            'id',
            'sport_id',
            'name',
            'slug',
            'description',
            'parent_skill_id',
            'display_order',
          )
          .whereIn('sport_id', sportIds)
          .orderBy(['sport_id', 'display_order'])
      : [];

    // Group skills by sport_id for efficient lookup
    const skillsBySport = skills.reduce<Record<string, typeof skills>>(
      (acc, skill) => {
        const key = skill.sport_id;
        if (!acc[key]) acc[key] = [];
        acc[key].push(skill);
        return acc;
      },
      {},
    );

    const result = sports.map((sport) => ({
      ...sport,
      config_json:
        typeof sport.config_json === 'string'
          ? JSON.parse(sport.config_json)
          : sport.config_json,
      skills: skillsBySport[sport.id] || [],
    }));

    res.json({
      status: 'success',
      data: { sports: result },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /sports/:slug
 * Returns a single sport by slug with its full skill tree and config_json.
 */
router.get('/:slug', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { slug } = req.params;

    const sport = await db('sports')
      .select(
        'id',
        'name',
        'slug',
        'icon_url',
        'description',
        'is_active',
        'display_order',
        'config_json',
        'created_at',
      )
      .where({ slug })
      .first();

    if (!sport) {
      throw new AppError('Sport not found', 404);
    }

    const skills = await db('sport_skills')
      .select(
        'id',
        'sport_id',
        'name',
        'slug',
        'description',
        'parent_skill_id',
        'display_order',
      )
      .where('sport_id', sport.id)
      .orderBy('display_order', 'asc');

    const result = {
      ...sport,
      config_json:
        typeof sport.config_json === 'string'
          ? JSON.parse(sport.config_json)
          : sport.config_json,
      skills,
    };

    res.json({
      status: 'success',
      data: { sport: result },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
