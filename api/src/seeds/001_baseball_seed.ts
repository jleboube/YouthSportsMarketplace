import type { Knex } from 'knex';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';

// Pre-generate all UUIDs so cross-references work reliably
const IDS = {
  // Sport
  baseball: uuidv4(),

  // Sport skills (baseball)
  skillHitting: uuidv4(),
  skillPitching: uuidv4(),
  skillCatching: uuidv4(),
  skillInfield: uuidv4(),
  skillOutfield: uuidv4(),
  skillBaseRunning: uuidv4(),
  skillSpeedAgility: uuidv4(),
  skillStrengthConditioning: uuidv4(),
  skillMentalGame: uuidv4(),
  skillRecruitingPrep: uuidv4(),

  // Admin user
  adminUser: uuidv4(),

  // Coach users
  coachUser1: uuidv4(),
  coachUser2: uuidv4(),
  coachUser3: uuidv4(),
  coachUser4: uuidv4(),
  coachUser5: uuidv4(),
  coachUser6: uuidv4(),
  coachUser7: uuidv4(),
  coachUser8: uuidv4(),
  coachUser9: uuidv4(),
  coachUser10: uuidv4(),

  // Coach profiles
  coachProfile1: uuidv4(),
  coachProfile2: uuidv4(),
  coachProfile3: uuidv4(),
  coachProfile4: uuidv4(),
  coachProfile5: uuidv4(),
  coachProfile6: uuidv4(),
  coachProfile7: uuidv4(),
  coachProfile8: uuidv4(),
  coachProfile9: uuidv4(),
  coachProfile10: uuidv4(),

  // Parent users
  parentUser1: uuidv4(),
  parentUser2: uuidv4(),
  parentUser3: uuidv4(),
  parentUser4: uuidv4(),
  parentUser5: uuidv4(),

  // Session types (will be generated dynamically, but pre-alloc a batch)
  sessionTypes: Array.from({ length: 30 }, () => uuidv4()),

  // Bookings
  bookings: Array.from({ length: 15 }, () => uuidv4()),

  // Reviews
  reviews: Array.from({ length: 10 }, () => uuidv4()),
};

const SALT_ROUNDS = 10;

// Baseball config_json matching the PRD specification
const baseballConfig = {
  skill_categories: [
    'Hitting',
    'Pitching',
    'Catching',
    'Infield',
    'Outfield',
    'Base Running',
    'Speed & Agility',
    'Strength & Conditioning',
    'Mental Game',
    'Recruiting Prep',
  ],
  session_type_templates: [
    { name: '1-on-1 Hitting', duration_minutes: 60, default_capacity: 1 },
    { name: '1-on-1 Pitching', duration_minutes: 60, default_capacity: 1 },
    { name: 'Catching Session', duration_minutes: 60, default_capacity: 1 },
    { name: 'Fielding Workout', duration_minutes: 45, default_capacity: 1 },
    { name: 'Full Skills Assessment', duration_minutes: 90, default_capacity: 1 },
    { name: 'Group Hitting', duration_minutes: 60, default_capacity: 6 },
    { name: 'Recruiting Video Session', duration_minutes: 90, default_capacity: 1 },
  ],
  equipment_tags: [
    'Batting cage',
    'Pitching mound',
    'Bullpen access',
    'Open field',
    'Indoor facility',
    'Player brings own',
    'Equipment provided',
  ],
  certification_types: ['USA Baseball', 'ABCA', 'NFHS', 'CPR/First Aid'],
  experience_levels: [
    'Tee-Ball/Intro (4-6)',
    'Youth Rec (7-10)',
    'Travel Ball (9-14)',
    'High School JV/Varsity',
    'Showcase/Recruit',
    'College',
    'Professional',
  ],
  review_sub_criteria: [
    'Technical Knowledge',
    'Communication with Athlete',
    'Communication with Parent',
    'Session Preparation',
    'Drill Quality',
    'Value for Price',
  ],
};

// Coming-soon sports
const comingSoonSports = [
  { name: 'Basketball', slug: 'basketball' },
  { name: 'Soccer', slug: 'soccer' },
  { name: 'Football', slug: 'football' },
  { name: 'Softball', slug: 'softball' },
  { name: 'Tennis', slug: 'tennis' },
  { name: 'Golf', slug: 'golf' },
  { name: 'Swimming', slug: 'swimming' },
  { name: 'Volleyball', slug: 'volleyball' },
  { name: 'Lacrosse', slug: 'lacrosse' },
  { name: 'Hockey', slug: 'hockey' },
  { name: 'Track & Field', slug: 'track-and-field' },
  { name: 'Wrestling', slug: 'wrestling' },
  { name: 'Gymnastics', slug: 'gymnastics' },
];

// Coach data -- realistic profiles around Evansville, IN (37.97, -87.56)
interface CoachSeedData {
  userId: string;
  profileId: string;
  firstName: string;
  lastName: string;
  email: string;
  displayName: string;
  bio: string;
  yearsExperience: number;
  lat: number;
  lng: number;
  city: string;
  state: string;
  zip: string;
  skillIds: string[];
  experienceLevels: string[];
  ageGroups: string[];
  totalSessions: number;
}

const coaches: CoachSeedData[] = [
  {
    userId: IDS.coachUser1,
    profileId: IDS.coachProfile1,
    firstName: 'Marcus',
    lastName: 'Thompson',
    email: 'marcus.thompson@example.com',
    displayName: 'Coach Marcus Thompson',
    bio: 'Former Division I pitcher at the University of Southern Indiana. 12 years of coaching experience specializing in pitching mechanics and arm care. I focus on building a strong foundation while keeping it fun for young athletes.',
    yearsExperience: 12,
    lat: 37.9716,
    lng: -87.5711,
    city: 'Evansville',
    state: 'IN',
    zip: '47708',
    skillIds: [IDS.skillPitching, IDS.skillStrengthConditioning],
    experienceLevels: ['Travel Ball (9-14)', 'High School JV/Varsity', 'Showcase/Recruit'],
    ageGroups: ['9-14', '14-18'],
    totalSessions: 245,
  },
  {
    userId: IDS.coachUser2,
    profileId: IDS.coachProfile2,
    firstName: 'Sarah',
    lastName: 'Mitchell',
    email: 'sarah.mitchell@example.com',
    displayName: 'Coach Sarah Mitchell',
    bio: 'Hitting instructor with a passion for developing young ballplayers. Played college softball at Murray State and transitioned into baseball coaching. My approach combines video analysis with drill-based training.',
    yearsExperience: 8,
    lat: 37.9886,
    lng: -87.5340,
    city: 'Evansville',
    state: 'IN',
    zip: '47715',
    skillIds: [IDS.skillHitting, IDS.skillMentalGame],
    experienceLevels: ['Youth Rec (7-10)', 'Travel Ball (9-14)', 'High School JV/Varsity'],
    ageGroups: ['7-10', '9-14', '14-18'],
    totalSessions: 187,
  },
  {
    userId: IDS.coachUser3,
    profileId: IDS.coachProfile3,
    firstName: 'Derek',
    lastName: 'Williamson',
    email: 'derek.williamson@example.com',
    displayName: 'Coach Derek Williamson',
    bio: 'All-around skills coach who played minor league ball for 4 seasons. I bring a professional perspective to youth development and specialize in preparing athletes for the next level. Private and small group sessions available.',
    yearsExperience: 15,
    lat: 37.9300,
    lng: -87.6100,
    city: 'Evansville',
    state: 'IN',
    zip: '47712',
    skillIds: [IDS.skillHitting, IDS.skillInfield, IDS.skillBaseRunning, IDS.skillRecruitingPrep],
    experienceLevels: ['Travel Ball (9-14)', 'High School JV/Varsity', 'Showcase/Recruit', 'College'],
    ageGroups: ['9-14', '14-18', '18+'],
    totalSessions: 412,
  },
  {
    userId: IDS.coachUser4,
    profileId: IDS.coachProfile4,
    firstName: 'Michael',
    lastName: 'Rivera',
    email: 'michael.rivera@example.com',
    displayName: 'Coach Mike Rivera',
    bio: 'Catching specialist with 10 years of coaching experience. I work on receiving, blocking, throwing mechanics, and game calling. My goal is to make your catcher the leader behind the plate.',
    yearsExperience: 10,
    lat: 38.0400,
    lng: -87.5200,
    city: 'Newburgh',
    state: 'IN',
    zip: '47630',
    skillIds: [IDS.skillCatching, IDS.skillHitting],
    experienceLevels: ['Youth Rec (7-10)', 'Travel Ball (9-14)', 'High School JV/Varsity'],
    ageGroups: ['7-10', '9-14', '14-18'],
    totalSessions: 156,
  },
  {
    userId: IDS.coachUser5,
    profileId: IDS.coachProfile5,
    firstName: 'Jason',
    lastName: 'Parker',
    email: 'jason.parker@example.com',
    displayName: 'Coach Jason Parker',
    bio: 'Speed and agility trainer who works with baseball players of all ages. Certified strength and conditioning specialist. I help athletes get faster, more explosive, and reduce injury risk on the diamond.',
    yearsExperience: 7,
    lat: 37.8300,
    lng: -87.4900,
    city: 'Boonville',
    state: 'IN',
    zip: '47601',
    skillIds: [IDS.skillSpeedAgility, IDS.skillStrengthConditioning, IDS.skillBaseRunning],
    experienceLevels: ['Travel Ball (9-14)', 'High School JV/Varsity', 'Showcase/Recruit'],
    ageGroups: ['9-14', '14-18'],
    totalSessions: 98,
  },
  {
    userId: IDS.coachUser6,
    profileId: IDS.coachProfile6,
    firstName: 'Brian',
    lastName: 'Cooper',
    email: 'brian.cooper@example.com',
    displayName: 'Coach Brian Cooper',
    bio: 'Outfield and hitting coach with experience coaching at the high school varsity level for 9 years. I teach proper routes, communication, and how to make plays in the gap. Also run group hitting sessions.',
    yearsExperience: 9,
    lat: 38.0100,
    lng: -87.6800,
    city: 'Mt. Vernon',
    state: 'IN',
    zip: '47620',
    skillIds: [IDS.skillOutfield, IDS.skillHitting],
    experienceLevels: ['Youth Rec (7-10)', 'Travel Ball (9-14)', 'High School JV/Varsity'],
    ageGroups: ['7-10', '9-14', '14-18'],
    totalSessions: 203,
  },
  {
    userId: IDS.coachUser7,
    profileId: IDS.coachProfile7,
    firstName: 'Tyler',
    lastName: 'Henderson',
    email: 'tyler.henderson@example.com',
    displayName: 'Coach Tyler Henderson',
    bio: 'Youth development specialist focusing on tee-ball through travel ball ages. I believe in making baseball fun first. Every drill has a purpose, and every kid leaves feeling like they accomplished something.',
    yearsExperience: 5,
    lat: 37.9500,
    lng: -87.4500,
    city: 'Chandler',
    state: 'IN',
    zip: '47610',
    skillIds: [IDS.skillHitting, IDS.skillInfield, IDS.skillOutfield],
    experienceLevels: ['Tee-Ball/Intro (4-6)', 'Youth Rec (7-10)', 'Travel Ball (9-14)'],
    ageGroups: ['4-6', '7-10', '9-14'],
    totalSessions: 134,
  },
  {
    userId: IDS.coachUser8,
    profileId: IDS.coachProfile8,
    firstName: 'Robert',
    lastName: 'Grant',
    email: 'robert.grant@example.com',
    displayName: 'Coach Rob Grant',
    bio: 'Mental game and recruiting prep coach. Former college recruiter who now helps high school athletes navigate the recruiting process. I also work on the mental side -- confidence, focus, and competing under pressure.',
    yearsExperience: 18,
    lat: 37.7700,
    lng: -87.6100,
    city: 'Henderson',
    state: 'KY',
    zip: '42420',
    skillIds: [IDS.skillMentalGame, IDS.skillRecruitingPrep],
    experienceLevels: ['High School JV/Varsity', 'Showcase/Recruit', 'College'],
    ageGroups: ['14-18', '18+'],
    totalSessions: 310,
  },
  {
    userId: IDS.coachUser9,
    profileId: IDS.coachProfile9,
    firstName: 'Kevin',
    lastName: 'Nguyen',
    email: 'kevin.nguyen@example.com',
    displayName: 'Coach Kevin Nguyen',
    bio: 'Pitching and infield coach with a background in kinesiology. I use data-driven methods to improve mechanics and reduce injury risk. Rapsodo and video analysis available for serious pitchers.',
    yearsExperience: 6,
    lat: 38.0800,
    lng: -87.5700,
    city: 'Newburgh',
    state: 'IN',
    zip: '47630',
    skillIds: [IDS.skillPitching, IDS.skillInfield],
    experienceLevels: ['Travel Ball (9-14)', 'High School JV/Varsity', 'Showcase/Recruit'],
    ageGroups: ['9-14', '14-18'],
    totalSessions: 89,
  },
  {
    userId: IDS.coachUser10,
    profileId: IDS.coachProfile10,
    firstName: 'Anthony',
    lastName: 'Barnes',
    email: 'anthony.barnes@example.com',
    displayName: 'Coach Anthony Barnes',
    bio: 'Full-service baseball instructor offering hitting, fielding, and base running lessons. 20 years of playing and coaching experience including high school head coach for 8 seasons. I develop complete ballplayers.',
    yearsExperience: 20,
    lat: 37.9100,
    lng: -87.7000,
    city: 'Princeton',
    state: 'IN',
    zip: '47670',
    skillIds: [IDS.skillHitting, IDS.skillInfield, IDS.skillBaseRunning, IDS.skillOutfield],
    experienceLevels: ['Tee-Ball/Intro (4-6)', 'Youth Rec (7-10)', 'Travel Ball (9-14)', 'High School JV/Varsity'],
    ageGroups: ['4-6', '7-10', '9-14', '14-18'],
    totalSessions: 520,
  },
];

// Session type templates per coach -- index into IDS.sessionTypes
interface SessionTypeSeed {
  id: string;
  coachProfileId: string;
  name: string;
  description: string;
  durationMinutes: number;
  priceCents: number;
  capacity: number;
}

function buildSessionTypes(): SessionTypeSeed[] {
  let idx = 0;
  const types: SessionTypeSeed[] = [];

  // Coach 1 - Pitching specialist
  types.push(
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile1, name: '1-on-1 Pitching', description: 'Private pitching lesson focusing on mechanics, velocity, and command.', durationMinutes: 60, priceCents: 7500, capacity: 1 },
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile1, name: 'Arm Care & Conditioning', description: 'Arm health session with band work, long toss progression, and recovery protocols.', durationMinutes: 45, priceCents: 5000, capacity: 1 },
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile1, name: 'Bullpen Session', description: 'Full bullpen with pitch sequencing and situational work.', durationMinutes: 60, priceCents: 8000, capacity: 1 },
  );

  // Coach 2 - Hitting + Mental
  types.push(
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile2, name: '1-on-1 Hitting', description: 'Private hitting lesson with tee work, soft toss, and live BP.', durationMinutes: 60, priceCents: 6500, capacity: 1 },
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile2, name: 'Video Analysis Hitting', description: 'Swing breakdown using video analysis with a personalized improvement plan.', durationMinutes: 60, priceCents: 8500, capacity: 1 },
  );

  // Coach 3 - All-around
  types.push(
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile3, name: 'Full Skills Assessment', description: 'Comprehensive evaluation of hitting, fielding, throwing, and base running.', durationMinutes: 90, priceCents: 12000, capacity: 1 },
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile3, name: '1-on-1 Hitting', description: 'Private hitting session focusing on swing mechanics and approach.', durationMinutes: 60, priceCents: 8000, capacity: 1 },
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile3, name: 'Recruiting Video Session', description: 'Film a recruiting video with coaching on presentation and measurables.', durationMinutes: 90, priceCents: 15000, capacity: 1 },
  );

  // Coach 4 - Catching
  types.push(
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile4, name: 'Catching Session', description: 'Complete catching workout covering receiving, blocking, throwing, and footwork.', durationMinutes: 60, priceCents: 7000, capacity: 1 },
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile4, name: 'Catcher Hitting Combo', description: 'Catching fundamentals plus hitting work tailored for catchers.', durationMinutes: 90, priceCents: 10000, capacity: 1 },
  );

  // Coach 5 - Speed & Agility
  types.push(
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile5, name: 'Speed & Agility Training', description: 'Baseball-specific speed work including sprint mechanics, first-step quickness, and lateral movement.', durationMinutes: 60, priceCents: 6000, capacity: 1 },
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile5, name: 'Base Running Clinic', description: 'Reads, leads, slides, and situational base running in a group setting.', durationMinutes: 45, priceCents: 4000, capacity: 4 },
  );

  // Coach 6 - Outfield + Hitting
  types.push(
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile6, name: 'Outfield Workout', description: 'Routes, communication, throwing mechanics, and situational fly ball work.', durationMinutes: 45, priceCents: 5500, capacity: 1 },
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile6, name: 'Group Hitting', description: 'Small group hitting session with stations and competitive drills.', durationMinutes: 60, priceCents: 3500, capacity: 6 },
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile6, name: '1-on-1 Hitting', description: 'Private hitting session with cage work and analysis.', durationMinutes: 60, priceCents: 7000, capacity: 1 },
  );

  // Coach 7 - Youth development
  types.push(
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile7, name: 'Intro to Baseball', description: 'Fun-first session for beginners covering throwing, catching, and hitting basics.', durationMinutes: 45, priceCents: 4000, capacity: 1 },
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile7, name: 'Youth Skills Session', description: 'Age-appropriate skill building for rec and travel ball players.', durationMinutes: 60, priceCents: 5500, capacity: 1 },
  );

  // Coach 8 - Mental game + Recruiting
  types.push(
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile8, name: 'Mental Performance Session', description: 'Work on focus, confidence, and competing under pressure.', durationMinutes: 60, priceCents: 9000, capacity: 1 },
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile8, name: 'Recruiting Consultation', description: 'Full recruiting strategy session covering timeline, film, camps, and communication with coaches.', durationMinutes: 90, priceCents: 12500, capacity: 1 },
  );

  // Coach 9 - Pitching + Infield
  types.push(
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile9, name: '1-on-1 Pitching', description: 'Data-driven pitching session with Rapsodo metrics and video analysis.', durationMinutes: 60, priceCents: 8500, capacity: 1 },
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile9, name: 'Infield Workout', description: 'Ground balls, double plays, bare hand drills, and throwing accuracy.', durationMinutes: 45, priceCents: 5500, capacity: 1 },
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile9, name: 'Pitcher Fielding Practice', description: 'PFPs, comebackers, bunt coverage, and holding runners.', durationMinutes: 45, priceCents: 5000, capacity: 1 },
  );

  // Coach 10 - Complete ballplayer
  types.push(
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile10, name: '1-on-1 Hitting', description: 'Private hitting lesson covering swing mechanics, approach, and bat speed.', durationMinutes: 60, priceCents: 7000, capacity: 1 },
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile10, name: 'Fielding Workout', description: 'Infield or outfield drills based on athlete position.', durationMinutes: 45, priceCents: 5000, capacity: 1 },
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile10, name: 'Full Skills Assessment', description: 'Head-to-toe evaluation with written report and development plan.', durationMinutes: 90, priceCents: 11000, capacity: 1 },
    { id: IDS.sessionTypes[idx++], coachProfileId: IDS.coachProfile10, name: 'Group Hitting', description: 'Small group hitting workout with competition-style rounds.', durationMinutes: 60, priceCents: 3000, capacity: 6 },
  );

  return types;
}

export async function seed(knex: Knex): Promise<void> {
  // Clear tables in reverse dependency order for idempotency
  await knex('schedule_exceptions').del().catch(() => {}); // May not exist yet
  await knex('blog_posts').del();
  await knex('messages').del();
  await knex('credentials').del();
  await knex('notifications').del();
  await knex('reviews').del();
  await knex('bookings').del();
  await knex('coach_weekly_availability').del();
  await knex('availability_cache').del();
  await knex('session_types').del();
  await knex('coach_sports').del();
  await knex('coach_profiles').del();
  await knex('sport_skills').del();
  await knex('sports').del();
  await knex('users').del();

  // Hash passwords once up front
  const adminHash = await bcrypt.hash('admin123', SALT_ROUNDS);
  const coachHash = await bcrypt.hash('coach123', SALT_ROUNDS);
  const parentHash = await bcrypt.hash('parent123', SALT_ROUNDS);

  // ---- 1. Sports ----
  await knex('sports').insert([
    {
      id: IDS.baseball,
      name: 'Baseball',
      slug: 'baseball',
      description: 'America\'s pastime -- find expert baseball coaches for every position and skill level.',
      is_active: true,
      display_order: 1,
      config_json: JSON.stringify(baseballConfig),
    },
    ...comingSoonSports.map((sport, i) => ({
      id: uuidv4(),
      name: sport.name,
      slug: sport.slug,
      is_active: false,
      display_order: i + 2,
      config_json: '{}',
    })),
  ]);

  // ---- 2. Baseball sport skills ----
  const skills = [
    { id: IDS.skillHitting, name: 'Hitting', slug: 'hitting', description: 'Swing mechanics, bat speed, approach, and situational hitting.', display_order: 1 },
    { id: IDS.skillPitching, name: 'Pitching', slug: 'pitching', description: 'Pitching mechanics, velocity, command, pitch development, and arm care.', display_order: 2 },
    { id: IDS.skillCatching, name: 'Catching', slug: 'catching', description: 'Receiving, blocking, throwing, footwork, and game calling.', display_order: 3 },
    { id: IDS.skillInfield, name: 'Infield', slug: 'infield', description: 'Ground balls, double plays, footwork, throwing accuracy, and positioning.', display_order: 4 },
    { id: IDS.skillOutfield, name: 'Outfield', slug: 'outfield', description: 'Routes, fly balls, communication, throwing, and wall play.', display_order: 5 },
    { id: IDS.skillBaseRunning, name: 'Base Running', slug: 'base-running', description: 'Leads, reads, slides, and situational base running.', display_order: 6 },
    { id: IDS.skillSpeedAgility, name: 'Speed & Agility', slug: 'speed-agility', description: 'Sprint mechanics, first-step quickness, and lateral movement.', display_order: 7 },
    { id: IDS.skillStrengthConditioning, name: 'Strength & Conditioning', slug: 'strength-conditioning', description: 'Baseball-specific strength training, mobility, and injury prevention.', display_order: 8 },
    { id: IDS.skillMentalGame, name: 'Mental Game', slug: 'mental-game', description: 'Focus, confidence, pressure management, and competitive mindset.', display_order: 9 },
    { id: IDS.skillRecruitingPrep, name: 'Recruiting Prep', slug: 'recruiting-prep', description: 'Recruiting timelines, video production, camp selection, and coach outreach.', display_order: 10 },
  ];

  await knex('sport_skills').insert(
    skills.map((s) => ({
      ...s,
      sport_id: IDS.baseball,
    }))
  );

  // ---- 3. Admin user ----
  await knex('users').insert({
    id: IDS.adminUser,
    email: 'admin@coachconnect.com',
    password_hash: adminHash,
    role: 'admin',
    first_name: 'Admin',
    last_name: 'User',
    timezone: 'America/Indiana/Vincennes',
    email_verified: true,
  });

  // ---- 4. Coach users ----
  await knex('users').insert(
    coaches.map((c) => ({
      id: c.userId,
      email: c.email,
      password_hash: coachHash,
      role: 'coach',
      first_name: c.firstName,
      last_name: c.lastName,
      phone: `812-555-${String(coaches.indexOf(c) + 1).padStart(4, '0')}`,
      timezone: 'America/Indiana/Vincennes',
      email_verified: true,
      location: knex.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [c.lng, c.lat]),
    }))
  );

  // ---- 5. Coach profiles ----
  await knex('coach_profiles').insert(
    coaches.map((c) => ({
      id: c.profileId,
      user_id: c.userId,
      display_name: c.displayName,
      bio: c.bio,
      years_experience: c.yearsExperience,
      service_radius_miles: 25,
      scheduling_mode: 'native',
      background_check_status: 'passed',
      is_active: true,
      is_verified: true,
      total_sessions: c.totalSessions,
      completion_rate: 98.5,
      location: knex.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [c.lng, c.lat]),
      location_city: c.city,
      location_state: c.state,
      location_zip: c.zip,
    }))
  );

  // ---- 6. Coach-sport entries ----
  await knex('coach_sports').insert(
    coaches.map((c) => ({
      id: uuidv4(),
      coach_profile_id: c.profileId,
      sport_id: IDS.baseball,
      skill_ids: knex.raw('?::uuid[]', [`{${c.skillIds.join(',')}}`]),
      experience_levels: knex.raw('?::text[]', [`{${c.experienceLevels.map((e) => `"${e}"`).join(',')}}`]),
      age_groups: knex.raw('?::text[]', [`{${c.ageGroups.join(',')}}`]),
    }))
  );

  // ---- 7. Session types ----
  const sessionTypes = buildSessionTypes();
  await knex('session_types').insert(
    sessionTypes.map((st) => ({
      id: st.id,
      coach_profile_id: st.coachProfileId,
      sport_id: IDS.baseball,
      name: st.name,
      description: st.description,
      duration_minutes: st.durationMinutes,
      price_cents: st.priceCents,
      capacity: st.capacity,
      is_active: true,
    }))
  );

  // ---- 8. Coach weekly availability (Mon-Sat for all coaches) ----
  const availabilityRows: Array<{
    id: string;
    coach_profile_id: string;
    day_of_week: number;
    start_time: string;
    end_time: string;
    is_active: boolean;
  }> = [];

  for (const coach of coaches) {
    // Monday(1) through Saturday(6)
    for (let day = 1; day <= 6; day++) {
      // Morning block
      availabilityRows.push({
        id: uuidv4(),
        coach_profile_id: coach.profileId,
        day_of_week: day,
        start_time: day === 6 ? '08:00' : '09:00',
        end_time: '12:00',
        is_active: true,
      });
      // Afternoon/evening block
      availabilityRows.push({
        id: uuidv4(),
        coach_profile_id: coach.profileId,
        day_of_week: day,
        start_time: day === 6 ? '13:00' : '15:00',
        end_time: day === 6 ? '17:00' : '20:00',
        is_active: true,
      });
    }
  }

  // Insert in batches to avoid parameter limits
  const BATCH_SIZE = 50;
  for (let i = 0; i < availabilityRows.length; i += BATCH_SIZE) {
    await knex('coach_weekly_availability').insert(
      availabilityRows.slice(i, i + BATCH_SIZE)
    );
  }

  // ---- 9. Parent users ----
  const parents = [
    { id: IDS.parentUser1, firstName: 'Jennifer', lastName: 'Adams', email: 'jennifer.adams@example.com' },
    { id: IDS.parentUser2, firstName: 'David', lastName: 'Clark', email: 'david.clark@example.com' },
    { id: IDS.parentUser3, firstName: 'Lisa', lastName: 'Morgan', email: 'lisa.morgan@example.com' },
    { id: IDS.parentUser4, firstName: 'Chris', lastName: 'Taylor', email: 'chris.taylor@example.com' },
    { id: IDS.parentUser5, firstName: 'Amanda', lastName: 'Foster', email: 'amanda.foster@example.com' },
  ];

  await knex('users').insert(
    parents.map((p) => ({
      id: p.id,
      email: p.email,
      password_hash: parentHash,
      role: 'parent',
      first_name: p.firstName,
      last_name: p.lastName,
      phone: `812-555-${String(parents.indexOf(p) + 20).padStart(4, '0')}`,
      timezone: 'America/Indiana/Vincennes',
      email_verified: true,
      location: knex.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [-87.56, 37.97]),
    }))
  );

  // ---- 10. Sample bookings (15 completed across different coaches) ----
  // Pick session types spread across coaches for realistic variety
  const bookingData: Array<{
    id: string;
    sessionTypeId: string;
    coachProfileId: string;
    clientUserId: string;
    scheduledAt: string;
    durationMinutes: number;
    priceCents: number;
    status: string;
  }> = [
    { id: IDS.bookings[0], sessionTypeId: sessionTypes[0].id, coachProfileId: IDS.coachProfile1, clientUserId: IDS.parentUser1, scheduledAt: '2025-12-10T10:00:00Z', durationMinutes: 60, priceCents: 7500, status: 'completed' },
    { id: IDS.bookings[1], sessionTypeId: sessionTypes[3].id, coachProfileId: IDS.coachProfile2, clientUserId: IDS.parentUser1, scheduledAt: '2025-12-12T15:00:00Z', durationMinutes: 60, priceCents: 6500, status: 'completed' },
    { id: IDS.bookings[2], sessionTypeId: sessionTypes[5].id, coachProfileId: IDS.coachProfile3, clientUserId: IDS.parentUser2, scheduledAt: '2025-12-14T09:00:00Z', durationMinutes: 90, priceCents: 12000, status: 'completed' },
    { id: IDS.bookings[3], sessionTypeId: sessionTypes[8].id, coachProfileId: IDS.coachProfile4, clientUserId: IDS.parentUser2, scheduledAt: '2025-12-15T16:00:00Z', durationMinutes: 60, priceCents: 7000, status: 'completed' },
    { id: IDS.bookings[4], sessionTypeId: sessionTypes[10].id, coachProfileId: IDS.coachProfile5, clientUserId: IDS.parentUser3, scheduledAt: '2025-12-18T10:00:00Z', durationMinutes: 60, priceCents: 6000, status: 'completed' },
    { id: IDS.bookings[5], sessionTypeId: sessionTypes[12].id, coachProfileId: IDS.coachProfile6, clientUserId: IDS.parentUser3, scheduledAt: '2025-12-20T11:00:00Z', durationMinutes: 45, priceCents: 5500, status: 'completed' },
    { id: IDS.bookings[6], sessionTypeId: sessionTypes[15].id, coachProfileId: IDS.coachProfile7, clientUserId: IDS.parentUser4, scheduledAt: '2026-01-05T09:00:00Z', durationMinutes: 45, priceCents: 4000, status: 'completed' },
    { id: IDS.bookings[7], sessionTypeId: sessionTypes[17].id, coachProfileId: IDS.coachProfile8, clientUserId: IDS.parentUser4, scheduledAt: '2026-01-08T14:00:00Z', durationMinutes: 60, priceCents: 9000, status: 'completed' },
    { id: IDS.bookings[8], sessionTypeId: sessionTypes[19].id, coachProfileId: IDS.coachProfile9, clientUserId: IDS.parentUser5, scheduledAt: '2026-01-10T10:00:00Z', durationMinutes: 60, priceCents: 8500, status: 'completed' },
    { id: IDS.bookings[9], sessionTypeId: sessionTypes[22].id, coachProfileId: IDS.coachProfile10, clientUserId: IDS.parentUser5, scheduledAt: '2026-01-12T16:00:00Z', durationMinutes: 60, priceCents: 7000, status: 'completed' },
    { id: IDS.bookings[10], sessionTypeId: sessionTypes[1].id, coachProfileId: IDS.coachProfile1, clientUserId: IDS.parentUser2, scheduledAt: '2026-01-15T09:00:00Z', durationMinutes: 45, priceCents: 5000, status: 'completed' },
    { id: IDS.bookings[11], sessionTypeId: sessionTypes[6].id, coachProfileId: IDS.coachProfile3, clientUserId: IDS.parentUser3, scheduledAt: '2026-01-18T15:00:00Z', durationMinutes: 60, priceCents: 8000, status: 'completed' },
    { id: IDS.bookings[12], sessionTypeId: sessionTypes[14].id, coachProfileId: IDS.coachProfile6, clientUserId: IDS.parentUser1, scheduledAt: '2026-01-20T10:00:00Z', durationMinutes: 60, priceCents: 7000, status: 'completed' },
    { id: IDS.bookings[13], sessionTypeId: sessionTypes[18].id, coachProfileId: IDS.coachProfile8, clientUserId: IDS.parentUser5, scheduledAt: '2026-02-01T14:00:00Z', durationMinutes: 90, priceCents: 12500, status: 'completed' },
    { id: IDS.bookings[14], sessionTypeId: sessionTypes[24].id, coachProfileId: IDS.coachProfile10, clientUserId: IDS.parentUser4, scheduledAt: '2026-02-05T11:00:00Z', durationMinutes: 90, priceCents: 11000, status: 'completed' },
  ];

  const PLATFORM_FEE_PERCENT = 15;

  await knex('bookings').insert(
    bookingData.map((b) => {
      const platformFee = Math.round(b.priceCents * (PLATFORM_FEE_PERCENT / 100));
      return {
        id: b.id,
        session_type_id: b.sessionTypeId,
        coach_profile_id: b.coachProfileId,
        client_user_id: b.clientUserId,
        status: b.status,
        scheduled_at: b.scheduledAt,
        duration_minutes: b.durationMinutes,
        price_cents: b.priceCents,
        platform_fee_cents: platformFee,
        coach_payout_cents: b.priceCents - platformFee,
      };
    })
  );

  // ---- 11. Sample reviews for completed bookings ----
  const reviewData = [
    {
      id: IDS.reviews[0],
      bookingId: IDS.bookings[0],
      reviewerUserId: IDS.parentUser1,
      coachProfileId: IDS.coachProfile1,
      overallRating: 5.0,
      text: 'Marcus is outstanding. My son\'s pitching mechanics have improved dramatically after just three sessions. He explains concepts clearly and keeps the energy high throughout.',
      subRatings: { 'Technical Knowledge': 5, 'Communication with Athlete': 5, 'Communication with Parent': 5, 'Session Preparation': 5, 'Drill Quality': 5, 'Value for Price': 4 },
    },
    {
      id: IDS.reviews[1],
      bookingId: IDS.bookings[1],
      reviewerUserId: IDS.parentUser1,
      coachProfileId: IDS.coachProfile2,
      overallRating: 4.5,
      text: 'Sarah did a great job breaking down my daughter\'s swing. The video analysis was really helpful for understanding what to work on at home. Will definitely book again.',
      subRatings: { 'Technical Knowledge': 5, 'Communication with Athlete': 4, 'Communication with Parent': 5, 'Session Preparation': 4, 'Drill Quality': 5, 'Value for Price': 4 },
    },
    {
      id: IDS.reviews[2],
      bookingId: IDS.bookings[2],
      reviewerUserId: IDS.parentUser2,
      coachProfileId: IDS.coachProfile3,
      overallRating: 5.0,
      text: 'The full skills assessment was exactly what we needed. Derek gave us a clear picture of where our son stands and a detailed plan for improvement. Worth every penny.',
      subRatings: { 'Technical Knowledge': 5, 'Communication with Athlete': 5, 'Communication with Parent': 5, 'Session Preparation': 5, 'Drill Quality': 5, 'Value for Price': 5 },
    },
    {
      id: IDS.reviews[3],
      bookingId: IDS.bookings[3],
      reviewerUserId: IDS.parentUser2,
      coachProfileId: IDS.coachProfile4,
      overallRating: 4.0,
      text: 'Mike is knowledgeable about catching. My son learned proper receiving technique and improved his pop time. Good session overall.',
      subRatings: { 'Technical Knowledge': 4, 'Communication with Athlete': 4, 'Communication with Parent': 4, 'Session Preparation': 4, 'Drill Quality': 4, 'Value for Price': 4 },
    },
    {
      id: IDS.reviews[4],
      bookingId: IDS.bookings[4],
      reviewerUserId: IDS.parentUser3,
      coachProfileId: IDS.coachProfile5,
      overallRating: 4.5,
      text: 'Jason\'s speed training is legit. My son dropped his 60-yard dash time noticeably after working with him. The drills are intense but fun.',
      subRatings: { 'Technical Knowledge': 5, 'Communication with Athlete': 4, 'Communication with Parent': 4, 'Session Preparation': 5, 'Drill Quality': 5, 'Value for Price': 4 },
    },
    {
      id: IDS.reviews[5],
      bookingId: IDS.bookings[6],
      reviewerUserId: IDS.parentUser4,
      coachProfileId: IDS.coachProfile7,
      overallRating: 5.0,
      text: 'Perfect for our 5-year-old! Tyler made everything into a game and my son was actually sad when the session was over. That tells you everything you need to know.',
      subRatings: { 'Technical Knowledge': 5, 'Communication with Athlete': 5, 'Communication with Parent': 5, 'Session Preparation': 5, 'Drill Quality': 5, 'Value for Price': 5 },
    },
    {
      id: IDS.reviews[6],
      bookingId: IDS.bookings[7],
      reviewerUserId: IDS.parentUser4,
      coachProfileId: IDS.coachProfile8,
      overallRating: 4.5,
      text: 'Rob helped our son build a much better mental approach at the plate. The confidence building techniques have been game-changing. Highly recommend for older players.',
      subRatings: { 'Technical Knowledge': 5, 'Communication with Athlete': 5, 'Communication with Parent': 4, 'Session Preparation': 4, 'Drill Quality': 4, 'Value for Price': 4 },
    },
    {
      id: IDS.reviews[7],
      bookingId: IDS.bookings[8],
      reviewerUserId: IDS.parentUser5,
      coachProfileId: IDS.coachProfile9,
      overallRating: 4.5,
      text: 'The Rapsodo data was eye-opening. Kevin showed us exactly what pitches are working and what needs adjustment. Very professional and data-driven approach.',
      subRatings: { 'Technical Knowledge': 5, 'Communication with Athlete': 4, 'Communication with Parent': 5, 'Session Preparation': 5, 'Drill Quality': 4, 'Value for Price': 4 },
    },
    {
      id: IDS.reviews[8],
      bookingId: IDS.bookings[9],
      reviewerUserId: IDS.parentUser5,
      coachProfileId: IDS.coachProfile10,
      overallRating: 4.0,
      text: 'Anthony covers all the bases -- literally. Good fundamental instruction for a complete player. My son got solid work on hitting and fielding in one session.',
      subRatings: { 'Technical Knowledge': 4, 'Communication with Athlete': 4, 'Communication with Parent': 4, 'Session Preparation': 4, 'Drill Quality': 4, 'Value for Price': 4 },
    },
    {
      id: IDS.reviews[9],
      bookingId: IDS.bookings[12],
      reviewerUserId: IDS.parentUser1,
      coachProfileId: IDS.coachProfile6,
      overallRating: 4.5,
      text: 'Brian\'s hitting session was exactly what my son needed. Great energy, solid drills, and he gave us homework to keep improving between sessions.',
      subRatings: { 'Technical Knowledge': 5, 'Communication with Athlete': 4, 'Communication with Parent': 5, 'Session Preparation': 4, 'Drill Quality': 5, 'Value for Price': 4 },
    },
  ];

  await knex('reviews').insert(
    reviewData.map((r) => ({
      id: r.id,
      booking_id: r.bookingId,
      reviewer_user_id: r.reviewerUserId,
      coach_profile_id: r.coachProfileId,
      overall_rating: r.overallRating,
      sub_ratings: JSON.stringify(r.subRatings),
      text: r.text,
    }))
  );
}
