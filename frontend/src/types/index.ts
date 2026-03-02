export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: "parent" | "coach" | "admin";
  avatarUrl?: string;
  phone?: string;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CoachProfile {
  id: string;
  userId: string;
  user: User;
  bio: string;
  headline: string;
  sports: SportSkill[];
  sessionTypes: SessionType[];
  hourlyRate: number;
  experience: number;
  certifications: string[];
  backgroundCheckStatus: "pending" | "approved" | "rejected" | "not_submitted";
  location: {
    city: string;
    state: string;
    zipCode: string;
    latitude: number;
    longitude: number;
  };
  availability: WeeklyAvailability;
  rating: number;
  reviewCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Sport {
  id: string;
  name: string;
  slug: string;
  icon?: string;
  isActive: boolean;
}

export interface SportSkill {
  sportId: string;
  sportName: string;
  skillLevel: "beginner" | "intermediate" | "advanced" | "all_levels";
  ageGroups: string[];
  specialties: string[];
}

export interface SessionType {
  id: string;
  name: string;
  description: string;
  duration: number;
  price: number;
  maxParticipants: number;
  isActive: boolean;
}

export interface Booking {
  id: string;
  coachId: string;
  parentId: string;
  sessionTypeId: string;
  coach: CoachProfile;
  sessionType: SessionType;
  athleteName: string;
  athleteAge: number;
  startTime: string;
  endTime: string;
  status: "pending" | "confirmed" | "cancelled" | "completed" | "no_show";
  totalPrice: number;
  notes?: string;
  location?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  bookingId: string;
  coachId: string;
  parentId: string;
  rating: number;
  title: string;
  comment: string;
  coachResponse?: string;
  isVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WeeklyAvailability {
  monday: TimeSlot[];
  tuesday: TimeSlot[];
  wednesday: TimeSlot[];
  thursday: TimeSlot[];
  friday: TimeSlot[];
  saturday: TimeSlot[];
  sunday: TimeSlot[];
}

export interface TimeSlot {
  start: string;
  end: string;
}

// ---------------------------------------------------------------------------
// Scheduling types
// ---------------------------------------------------------------------------

export interface AvailabilitySlot {
  start: string; // ISO datetime
  end: string; // ISO datetime
  available: boolean;
  sessionTypeIds: string[];
}

export interface AvailabilityDay {
  date: string; // YYYY-MM-DD
  slots: AvailabilitySlot[];
}

export interface ScheduleException {
  id: string;
  coach_profile_id: string;
  exception_date: string;
  is_available: boolean;
  start_time?: string | null;
  end_time?: string | null;
  reason?: string | null;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Blog types
// ---------------------------------------------------------------------------

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt?: string;
  content: string;
  coverImageUrl?: string;
  status: "draft" | "published";
  authorFirstName: string;
  authorLastName: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
}
