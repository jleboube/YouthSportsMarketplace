import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { db } from '../config/database';
import { authenticate, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { AppError } from '../middleware/errorHandler';

const router = Router();

// ---------------------------------------------------------------------------
// Helper: generate a URL-safe slug from a title
// ---------------------------------------------------------------------------

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// ---------------------------------------------------------------------------
// Validation Schemas
// ---------------------------------------------------------------------------

const createPostSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255),
  slug: z.string().max(255).optional(),
  excerpt: z.string().max(500).optional(),
  content: z.string().min(1, 'Content is required'),
  cover_image_url: z.string().url().optional().or(z.literal('')),
  status: z.enum(['draft', 'published']).optional(),
});

const updatePostSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  slug: z.string().max(255).optional(),
  excerpt: z.string().max(500).optional().or(z.literal('')),
  content: z.string().min(1).optional(),
  cover_image_url: z.string().url().optional().or(z.literal('')),
  status: z.enum(['draft', 'published']).optional(),
});

// ===========================================================================
// PUBLIC ROUTES (no auth required)
// ===========================================================================

// ---------------------------------------------------------------------------
// GET /blog -- List published posts (paginated, newest first)
// ---------------------------------------------------------------------------

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string, 10) || 12));
    const offset = (page - 1) * limit;

    const query = db('blog_posts as bp')
      .join('users as u', 'u.id', 'bp.author_user_id')
      .where('bp.status', 'published')
      .whereNotNull('bp.published_at')
      .select(
        'bp.id',
        'bp.title',
        'bp.slug',
        'bp.excerpt',
        'bp.cover_image_url',
        'bp.published_at',
        'bp.created_at',
        'u.first_name as author_first_name',
        'u.last_name as author_last_name',
      );

    const countQuery = query.clone().clearSelect().count('bp.id as count').first();
    const { count: total } = (await countQuery) as { count: string };

    const posts = await query
      .orderBy('bp.published_at', 'desc')
      .limit(limit)
      .offset(offset);

    res.json({
      status: 'success',
      data: {
        posts,
        pagination: {
          page,
          limit,
          total: Number(total),
          total_pages: Math.ceil(Number(total) / limit),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// GET /blog/:slug -- Single published post by slug
// ---------------------------------------------------------------------------

router.get('/:slug', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { slug } = req.params;

    // Skip if the slug looks like "admin" to avoid conflicts
    if (slug === 'admin') {
      return next();
    }

    const post = await db('blog_posts as bp')
      .join('users as u', 'u.id', 'bp.author_user_id')
      .where('bp.slug', slug)
      .andWhere('bp.status', 'published')
      .select(
        'bp.id',
        'bp.title',
        'bp.slug',
        'bp.excerpt',
        'bp.content',
        'bp.cover_image_url',
        'bp.published_at',
        'bp.created_at',
        'bp.updated_at',
        'u.first_name as author_first_name',
        'u.last_name as author_last_name',
      )
      .first();

    if (!post) {
      throw new AppError('Blog post not found', 404);
    }

    res.json({
      status: 'success',
      data: { post },
    });
  } catch (err) {
    next(err);
  }
});

// ===========================================================================
// ADMIN ROUTES (require authentication + admin role)
// ===========================================================================

router.use('/admin', authenticate, requireRole('admin'));

// ---------------------------------------------------------------------------
// GET /blog/admin -- List ALL posts (any status, paginated)
// ---------------------------------------------------------------------------

router.get('/admin', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = req.query.status as string | undefined;
    const search = req.query.search as string | undefined;
    const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string, 10) || 20));
    const offset = (page - 1) * limit;

    let query = db('blog_posts as bp')
      .join('users as u', 'u.id', 'bp.author_user_id')
      .select(
        'bp.id',
        'bp.title',
        'bp.slug',
        'bp.excerpt',
        'bp.status',
        'bp.cover_image_url',
        'bp.published_at',
        'bp.created_at',
        'bp.updated_at',
        'u.first_name as author_first_name',
        'u.last_name as author_last_name',
      );

    if (status === 'draft' || status === 'published') {
      query = query.where('bp.status', status);
    }

    if (search) {
      const searchTerm = `%${search}%`;
      query = query.where(function () {
        this.whereILike('bp.title', searchTerm).orWhereILike('bp.excerpt', searchTerm);
      });
    }

    const countQuery = query.clone().clearSelect().count('bp.id as count').first();
    const { count: total } = (await countQuery) as { count: string };

    const posts = await query
      .orderBy('bp.created_at', 'desc')
      .limit(limit)
      .offset(offset);

    res.json({
      status: 'success',
      data: {
        posts,
        pagination: {
          page,
          limit,
          total: Number(total),
          total_pages: Math.ceil(Number(total) / limit),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// GET /blog/admin/:id -- Single post by id (any status)
// ---------------------------------------------------------------------------

router.get('/admin/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const post = await db('blog_posts as bp')
      .join('users as u', 'u.id', 'bp.author_user_id')
      .where('bp.id', req.params.id)
      .select(
        'bp.id',
        'bp.title',
        'bp.slug',
        'bp.excerpt',
        'bp.content',
        'bp.cover_image_url',
        'bp.status',
        'bp.published_at',
        'bp.created_at',
        'bp.updated_at',
        'u.first_name as author_first_name',
        'u.last_name as author_last_name',
      )
      .first();

    if (!post) {
      throw new AppError('Blog post not found', 404);
    }

    res.json({
      status: 'success',
      data: { post },
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// POST /blog/admin -- Create a new blog post
// ---------------------------------------------------------------------------

router.post(
  '/admin',
  validate(createPostSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { title, slug, excerpt, content, cover_image_url, status } = req.body;
      const authorId = (req as any).user.userId;

      const finalSlug = slug ? slugify(slug) : slugify(title);

      // Check slug uniqueness
      const existing = await db('blog_posts').where('slug', finalSlug).first();
      if (existing) {
        throw new AppError(`A post with slug "${finalSlug}" already exists`, 409);
      }

      const postStatus = status || 'draft';
      const publishedAt = postStatus === 'published' ? new Date() : null;

      const [post] = await db('blog_posts')
        .insert({
          author_user_id: authorId,
          title,
          slug: finalSlug,
          excerpt: excerpt || null,
          content,
          cover_image_url: cover_image_url || null,
          status: postStatus,
          published_at: publishedAt,
        })
        .returning('*');

      res.status(201).json({
        status: 'success',
        data: { post },
        message: 'Blog post created',
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// PUT /blog/admin/:id -- Update a blog post
// ---------------------------------------------------------------------------

router.put(
  '/admin/:id',
  validate(updatePostSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const postId = req.params.id;

      const existing = await db('blog_posts').where('id', postId).first();
      if (!existing) {
        throw new AppError('Blog post not found', 404);
      }

      const updates: Record<string, unknown> = {};
      const { title, slug, excerpt, content, cover_image_url, status } = req.body;

      if (title !== undefined) updates.title = title;
      if (content !== undefined) updates.content = content;
      if (excerpt !== undefined) updates.excerpt = excerpt || null;
      if (cover_image_url !== undefined) updates.cover_image_url = cover_image_url || null;

      if (slug !== undefined) {
        const finalSlug = slugify(slug);
        const slugConflict = await db('blog_posts')
          .where('slug', finalSlug)
          .whereNot('id', postId)
          .first();
        if (slugConflict) {
          throw new AppError(`A post with slug "${finalSlug}" already exists`, 409);
        }
        updates.slug = finalSlug;
      }

      if (status !== undefined) {
        updates.status = status;
        if (status === 'published' && !existing.published_at) {
          updates.published_at = new Date();
        } else if (status === 'draft') {
          updates.published_at = null;
        }
      }

      if (Object.keys(updates).length === 0) {
        throw new AppError('No valid fields to update', 400);
      }

      updates.updated_at = new Date();

      const [post] = await db('blog_posts')
        .where('id', postId)
        .update(updates)
        .returning('*');

      res.json({
        status: 'success',
        data: { post },
        message: 'Blog post updated',
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// PATCH /blog/admin/:id/publish -- Toggle publish/unpublish
// ---------------------------------------------------------------------------

router.patch(
  '/admin/:id/publish',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const postId = req.params.id;

      const existing = await db('blog_posts').where('id', postId).first();
      if (!existing) {
        throw new AppError('Blog post not found', 404);
      }

      const newStatus = existing.status === 'published' ? 'draft' : 'published';
      const publishedAt = newStatus === 'published' ? new Date() : null;

      const [post] = await db('blog_posts')
        .where('id', postId)
        .update({
          status: newStatus,
          published_at: publishedAt,
          updated_at: new Date(),
        })
        .returning('*');

      res.json({
        status: 'success',
        data: { post },
        message: newStatus === 'published' ? 'Post published' : 'Post unpublished',
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// DELETE /blog/admin/:id -- Delete a blog post
// ---------------------------------------------------------------------------

router.delete(
  '/admin/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const postId = req.params.id;

      const existing = await db('blog_posts').where('id', postId).first();
      if (!existing) {
        throw new AppError('Blog post not found', 404);
      }

      await db('blog_posts').where('id', postId).del();

      res.json({
        status: 'success',
        message: 'Blog post deleted',
      });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
