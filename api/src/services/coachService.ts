import { Knex } from 'knex';
import { db } from '../config/database';
import { AppError } from '../middleware/errorHandler';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SearchCoachesParams {
  lat?: number;
  lng?: number;
  radius?: number;
  sport?: string;
  skill?: string;
  min_price?: number;
  max_price?: number;
  min_rating?: number;
  experience_level?: string;
  age_group?: string;
  session_type?: string;
  availability_day?: number;
  sort?: 'relevance' | 'distance' | 'rating' | 'price';
  page?: number;
  limit?: number;
}

export interface SearchCoachResult {
  id: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
  location_city: string | null;
  location_state: string | null;
  distance_miles: number | null;
  avg_rating: number | null;
  review_count: number;
  total_sessions: number;
  specialties: string[];
  price_range: { min_cents: number; max_cents: number } | null;
  is_verified: boolean;
  background_check_status: string;
  next_available: string | null;
}

export interface CoachProfile {
  id: string;
  user_id: string;
  display_name: string;
  bio: string | null;
  video_url: string | null;
  avatar_url: string | null;
  years_experience: number;
  service_radius_miles: number;
  scheduling_mode: string;
  external_booking_url: string | null;
  is_active: boolean;
  is_verified: boolean;
  background_check_status: string;
  response_time_avg: number | null;
  completion_rate: number;
  total_sessions: number;
  location_city: string | null;
  location_state: string | null;
  location_zip: string | null;
  avg_rating: number | null;
  review_count: number;
  sports: CoachSportEntry[];
  session_types: CoachSessionType[];
  credentials: CoachCredential[];
  created_at: string;
}

interface CoachSportEntry {
  sport_id: string;
  sport_name: string;
  sport_slug: string;
  skills: { id: string; name: string; slug: string }[];
  experience_levels: string[];
  age_groups: string[];
}

interface CoachSessionType {
  id: string;
  name: string;
  description: string | null;
  sport_id: string;
  sport_name: string;
  duration_minutes: number;
  price_cents: number;
  capacity: number;
  is_virtual: boolean;
  is_active: boolean;
}

interface CoachCredential {
  id: string;
  type: string;
  name: string;
  issuer: string | null;
  year: number | null;
  verification_status: string;
}

export interface AvailabilitySlot {
  start_time: string;
  end_time: string;
  session_type_ids: string[];
}

export interface AvailabilityDay {
  date: string;
  slots: AvailabilitySlot[];
}

// ---------------------------------------------------------------------------
// searchCoaches
// ---------------------------------------------------------------------------

export async function searchCoaches(
  params: SearchCoachesParams,
): Promise<{ coaches: SearchCoachResult[]; total: number }> {
  const {
    lat,
    lng,
    radius = 25,
    sport,
    skill,
    min_price,
    max_price,
    min_rating,
    experience_level,
    age_group,
    session_type,
    availability_day,
    sort = 'relevance',
    page = 1,
    limit = 20,
  } = params;

  const offset = (page - 1) * limit;
  const hasGeo = lat !== undefined && lng !== undefined;

  // Build the base query selecting from coach_profiles with user join
  let query = db('coach_profiles as cp')
    .join('users as u', 'u.id', 'cp.user_id')
    .where('cp.is_active', true)
    .select(
      'cp.id',
      'cp.display_name',
      'cp.bio',
      'u.avatar_url',
      'cp.location_city',
      'cp.location_state',
      'cp.is_verified',
      'cp.background_check_status',
      'cp.total_sessions',
    );

  // Distance calculation via PostGIS when coordinates provided
  if (hasGeo) {
    query = query
      .select(
        db.raw(
          'ST_Distance(cp.location, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography) / 1609.34 as distance_miles',
          [lng, lat],
        ),
      )
      .whereRaw(
        'ST_DWithin(cp.location, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography, ? * 1609.34)',
        [lng, lat, radius],
      );
  } else {
    query = query.select(db.raw('NULL::double precision as distance_miles'));
  }

  // Avg rating and review count as subquery columns
  query = query
    .select(
      db.raw(
        '(SELECT ROUND(AVG(r.overall_rating)::numeric, 1) FROM reviews r WHERE r.coach_profile_id = cp.id) as avg_rating',
      ),
    )
    .select(
      db.raw(
        '(SELECT COUNT(*)::int FROM reviews r WHERE r.coach_profile_id = cp.id) as review_count',
      ),
    );

  // Next available date from availability_cache
  query = query.select(
    db.raw(
      `(SELECT MIN(ac.date)::text FROM availability_cache ac WHERE ac.coach_profile_id = cp.id AND ac.date >= CURRENT_DATE) as next_available`,
    ),
  );

  // Sport filter -- join coach_sports and sports table
  if (sport) {
    query = query
      .join('coach_sports as cs', 'cs.coach_profile_id', 'cp.id')
      .join('sports as s', 's.id', 'cs.sport_id')
      .where('s.slug', sport);
  }

  // Skill filter -- check if skill UUID exists in the coach_sports skill_ids array
  if (skill) {
    if (!sport) {
      // Need the coach_sports join if sport filter didn't add it
      query = query.join('coach_sports as cs', 'cs.coach_profile_id', 'cp.id');
    }
    query = query.whereRaw('? = ANY(cs.skill_ids)', [skill]);
  }

  // Experience level filter
  if (experience_level) {
    const csAlias = sport || skill ? 'cs' : 'cs';
    if (!sport && !skill) {
      query = query.join('coach_sports as cs', 'cs.coach_profile_id', 'cp.id');
    }
    query = query.whereRaw(`? = ANY(${csAlias}.experience_levels)`, [experience_level]);
  }

  // Age group filter
  if (age_group) {
    if (!sport && !skill && !experience_level) {
      query = query.join('coach_sports as cs', 'cs.coach_profile_id', 'cp.id');
    }
    query = query.whereRaw('? = ANY(cs.age_groups)', [age_group]);
  }

  // Price range filter via session_types
  if (min_price !== undefined || max_price !== undefined || session_type) {
    query = query.whereExists(function () {
      const subq = this.select(db.raw('1'))
        .from('session_types as st')
        .whereRaw('st.coach_profile_id = cp.id')
        .andWhere('st.is_active', true);

      if (min_price !== undefined) {
        subq.andWhere('st.price_cents', '>=', min_price);
      }
      if (max_price !== undefined) {
        subq.andWhere('st.price_cents', '<=', max_price);
      }
      if (session_type) {
        subq.andWhereRaw('LOWER(st.name) LIKE ?', [`%${session_type.toLowerCase()}%`]);
      }
    });
  }

  // Min rating filter
  if (min_rating !== undefined) {
    query = query.havingRaw(
      '(SELECT AVG(r2.overall_rating) FROM reviews r2 WHERE r2.coach_profile_id = cp.id) >= ?',
      [min_rating],
    );
  }

  // Availability day filter (0=Sun, 6=Sat)
  if (availability_day !== undefined) {
    query = query.whereExists(function () {
      this.select(db.raw('1'))
        .from('coach_weekly_availability as cwa')
        .whereRaw('cwa.coach_profile_id = cp.id')
        .andWhere('cwa.day_of_week', availability_day)
        .andWhere('cwa.is_active', true);
    });
  }

  // We need to group by cp.id because of aggregate subqueries with HAVING
  query = query.groupBy(
    'cp.id',
    'u.avatar_url',
  );

  // Clone for count before applying sort/pagination
  const countQuery = query
    .clone()
    .clearSelect()
    .clearOrder()
    .select(db.raw('cp.id'))
    .as('counted');

  const countResult = await db
    .count('* as count')
    .from(countQuery) as unknown as { count: string | number }[];

  const total = Number(countResult[0]?.count ?? 0);

  // Sorting
  switch (sort) {
    case 'distance':
      if (hasGeo) {
        query = query.orderByRaw('distance_miles ASC NULLS LAST');
      }
      break;
    case 'rating':
      query = query.orderByRaw(
        '(SELECT AVG(r3.overall_rating) FROM reviews r3 WHERE r3.coach_profile_id = cp.id) DESC NULLS LAST',
      );
      break;
    case 'price':
      query = query.orderByRaw(
        '(SELECT MIN(st2.price_cents) FROM session_types st2 WHERE st2.coach_profile_id = cp.id AND st2.is_active = true) ASC NULLS LAST',
      );
      break;
    case 'relevance':
    default:
      // Relevance: verified first, then rating, then total sessions
      query = query
        .orderBy('cp.is_verified', 'desc')
        .orderByRaw(
          '(SELECT AVG(r4.overall_rating) FROM reviews r4 WHERE r4.coach_profile_id = cp.id) DESC NULLS LAST',
        )
        .orderBy('cp.total_sessions', 'desc');
      break;
  }

  query = query.offset(offset).limit(limit);

  const rows = await query;

  // For each coach, fetch specialties (skill names) and price range in batch
  const coachIds = rows.map((r: { id: string }) => r.id);

  // Batch fetch specialties
  const specialtiesRows = coachIds.length
    ? await db('coach_sports as cs')
        .join('sport_skills as ss', function () {
          this.on(db.raw('ss.id = ANY(cs.skill_ids)'));
        })
        .whereIn('cs.coach_profile_id', coachIds)
        .select('cs.coach_profile_id', 'ss.name')
    : [];

  const specialtiesByCoach: Record<string, string[]> = {};
  for (const row of specialtiesRows) {
    const key = row.coach_profile_id;
    if (!specialtiesByCoach[key]) specialtiesByCoach[key] = [];
    if (!specialtiesByCoach[key].includes(row.name)) {
      specialtiesByCoach[key].push(row.name);
    }
  }

  // Batch fetch price ranges
  const priceRows = coachIds.length
    ? await db('session_types')
        .whereIn('coach_profile_id', coachIds)
        .where('is_active', true)
        .groupBy('coach_profile_id')
        .select(
          'coach_profile_id',
          db.raw('MIN(price_cents) as min_cents'),
          db.raw('MAX(price_cents) as max_cents'),
        )
    : [];

  const priceByCoach: Record<string, { min_cents: number; max_cents: number }> = {};
  for (const row of priceRows) {
    priceByCoach[row.coach_profile_id] = {
      min_cents: Number(row.min_cents),
      max_cents: Number(row.max_cents),
    };
  }

  const coaches: SearchCoachResult[] = rows.map((r: Record<string, unknown>) => ({
    id: r.id as string,
    display_name: r.display_name as string,
    bio: r.bio as string | null,
    avatar_url: r.avatar_url as string | null,
    location_city: r.location_city as string | null,
    location_state: r.location_state as string | null,
    distance_miles: r.distance_miles !== null ? Number(Number(r.distance_miles).toFixed(1)) : null,
    avg_rating: r.avg_rating !== null ? Number(r.avg_rating) : null,
    review_count: Number(r.review_count),
    total_sessions: Number(r.total_sessions),
    specialties: specialtiesByCoach[r.id as string] || [],
    price_range: priceByCoach[r.id as string] || null,
    is_verified: r.is_verified as boolean,
    background_check_status: r.background_check_status as string,
    next_available: (r.next_available as string) || null,
  }));

  return { coaches, total };
}

// ---------------------------------------------------------------------------
// getCoachProfile
// ---------------------------------------------------------------------------

export async function getCoachProfile(coachProfileId: string): Promise<CoachProfile> {
  // Fetch main profile with user data
  const profile = await db('coach_profiles as cp')
    .join('users as u', 'u.id', 'cp.user_id')
    .where('cp.id', coachProfileId)
    .select(
      'cp.id',
      'cp.user_id',
      'cp.display_name',
      'cp.bio',
      'cp.video_url',
      'u.avatar_url',
      'cp.years_experience',
      'cp.service_radius_miles',
      'cp.scheduling_mode',
      'cp.external_booking_url',
      'cp.is_active',
      'cp.is_verified',
      'cp.background_check_status',
      'cp.response_time_avg',
      'cp.completion_rate',
      'cp.total_sessions',
      'cp.location_city',
      'cp.location_state',
      'cp.location_zip',
      'cp.created_at',
    )
    .first();

  if (!profile) {
    throw new AppError('Coach not found', 404);
  }

  // Fetch rating stats
  const ratingStats = await db('reviews')
    .where('coach_profile_id', coachProfileId)
    .select(
      db.raw('ROUND(AVG(overall_rating)::numeric, 1) as avg_rating'),
      db.raw('COUNT(*)::int as review_count'),
    )
    .first();

  // Fetch sports with skills
  const coachSportsRows = await db('coach_sports as cs')
    .join('sports as s', 's.id', 'cs.sport_id')
    .where('cs.coach_profile_id', coachProfileId)
    .select(
      'cs.sport_id',
      's.name as sport_name',
      's.slug as sport_slug',
      'cs.skill_ids',
      'cs.experience_levels',
      'cs.age_groups',
    );

  // Resolve skill IDs to names
  const allSkillIds: string[] = coachSportsRows.flatMap(
    (row: { skill_ids: string[] }) => row.skill_ids || [],
  );

  const skillRows = allSkillIds.length
    ? await db('sport_skills')
        .whereIn('id', allSkillIds)
        .select('id', 'name', 'slug')
    : [];

  const skillMap = new Map(skillRows.map((s: { id: string; name: string; slug: string }) => [s.id, s]));

  const sports: CoachSportEntry[] = coachSportsRows.map(
    (row: {
      sport_id: string;
      sport_name: string;
      sport_slug: string;
      skill_ids: string[];
      experience_levels: string[];
      age_groups: string[];
    }) => ({
      sport_id: row.sport_id,
      sport_name: row.sport_name,
      sport_slug: row.sport_slug,
      skills: (row.skill_ids || [])
        .map((id: string) => skillMap.get(id))
        .filter(Boolean) as { id: string; name: string; slug: string }[],
      experience_levels: row.experience_levels || [],
      age_groups: row.age_groups || [],
    }),
  );

  // Fetch session types with sport name
  const sessionTypes: CoachSessionType[] = await db('session_types as st')
    .join('sports as s', 's.id', 'st.sport_id')
    .where('st.coach_profile_id', coachProfileId)
    .select(
      'st.id',
      'st.name',
      'st.description',
      'st.sport_id',
      's.name as sport_name',
      'st.duration_minutes',
      'st.price_cents',
      'st.capacity',
      'st.is_virtual',
      'st.is_active',
    )
    .orderBy('st.price_cents', 'asc');

  // Fetch credentials
  const credentials: CoachCredential[] = await db('credentials')
    .where('coach_profile_id', coachProfileId)
    .select('id', 'type', 'name', 'issuer', 'year', 'verification_status')
    .orderBy('year', 'desc');

  return {
    id: profile.id,
    user_id: profile.user_id,
    display_name: profile.display_name,
    bio: profile.bio,
    video_url: profile.video_url,
    avatar_url: profile.avatar_url,
    years_experience: profile.years_experience,
    service_radius_miles: profile.service_radius_miles,
    scheduling_mode: profile.scheduling_mode,
    external_booking_url: profile.external_booking_url,
    is_active: profile.is_active,
    is_verified: profile.is_verified,
    background_check_status: profile.background_check_status,
    response_time_avg: profile.response_time_avg,
    completion_rate: Number(profile.completion_rate),
    total_sessions: profile.total_sessions,
    location_city: profile.location_city,
    location_state: profile.location_state,
    location_zip: profile.location_zip,
    avg_rating: ratingStats?.avg_rating ? Number(ratingStats.avg_rating) : null,
    review_count: ratingStats?.review_count || 0,
    sports,
    session_types: sessionTypes,
    credentials,
    created_at: profile.created_at,
  };
}

// ---------------------------------------------------------------------------
// getCoachAvailability
// ---------------------------------------------------------------------------

export async function getCoachAvailability(
  coachProfileId: string,
  startDate: string,
  endDate: string,
): Promise<AvailabilityDay[]> {
  // Verify coach exists
  const coach = await db('coach_profiles').where('id', coachProfileId).first();
  if (!coach) {
    throw new AppError('Coach not found', 404);
  }

  // Try the availability_cache first
  const cachedSlots = await db('availability_cache')
    .where('coach_profile_id', coachProfileId)
    .whereBetween('date', [startDate, endDate])
    .select('date', 'slots')
    .orderBy('date', 'asc');

  if (cachedSlots.length > 0) {
    return cachedSlots.map((row: { date: string; slots: AvailabilitySlot[] | string }) => ({
      date: row.date.toString().slice(0, 10),
      slots: typeof row.slots === 'string' ? JSON.parse(row.slots) : row.slots,
    }));
  }

  // No cache entries -- generate from weekly schedule
  return generateAvailabilityFromWeekly(coachProfileId, startDate, endDate);
}

// ---------------------------------------------------------------------------
// generateAvailabilityFromWeekly
// ---------------------------------------------------------------------------

export async function generateAvailabilityFromWeekly(
  coachProfileId: string,
  startDate: string,
  endDate: string,
): Promise<AvailabilityDay[]> {
  const weeklySlots = await db('coach_weekly_availability')
    .where('coach_profile_id', coachProfileId)
    .andWhere('is_active', true)
    .select('day_of_week', 'start_time', 'end_time')
    .orderBy(['day_of_week', 'start_time']);

  if (weeklySlots.length === 0) {
    return [];
  }

  // Group weekly slots by day_of_week
  const slotsByDay: Record<number, { start_time: string; end_time: string }[]> = {};
  for (const slot of weeklySlots) {
    if (!slotsByDay[slot.day_of_week]) {
      slotsByDay[slot.day_of_week] = [];
    }
    slotsByDay[slot.day_of_week].push({
      start_time: slot.start_time,
      end_time: slot.end_time,
    });
  }

  // Fetch session type IDs for this coach to include in slots
  const sessionTypeIds = await db('session_types')
    .where('coach_profile_id', coachProfileId)
    .andWhere('is_active', true)
    .pluck('id');

  // Iterate through the date range and build availability
  const result: AvailabilityDay[] = [];
  const current = new Date(startDate);
  const end = new Date(endDate);

  while (current <= end) {
    const dayOfWeek = current.getDay(); // JS Date: 0=Sun, 6=Sat
    const daySlots = slotsByDay[dayOfWeek];

    if (daySlots && daySlots.length > 0) {
      result.push({
        date: current.toISOString().slice(0, 10),
        slots: daySlots.map((s) => ({
          start_time: s.start_time,
          end_time: s.end_time,
          session_type_ids: sessionTypeIds,
        })),
      });
    }

    current.setDate(current.getDate() + 1);
  }

  return result;
}
