"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  User,
  Calendar,
  Star,
  MapPin,
  CheckCircle,
  Shield,
  Clock,
  Award,
  Play,
  Loader2,
  ChevronDown,
} from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/select";
import { StarRating } from "@/components/reviews/star-rating";
import { ReviewCard } from "@/components/reviews/review-card";
import { BookingCalendar } from "@/components/scheduling/BookingCalendar";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { CoachProfile, Review, SessionType } from "@/types";

const avatarColors = [
  "bg-blue-500",
  "bg-green-500",
  "bg-purple-500",
  "bg-orange-500",
  "bg-pink-500",
  "bg-teal-500",
  "bg-indigo-500",
  "bg-rose-500",
];

function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return avatarColors[Math.abs(hash) % avatarColors.length] ?? "bg-blue-500";
}

interface ReviewsResponse {
  reviews: (Review & { reviewerName?: string })[];
  total: number;
}

export default function CoachProfilePage() {
  const params = useParams();
  const id = params.id as string;

  const [coach, setCoach] = React.useState<CoachProfile | null>(null);
  const [reviews, setReviews] = React.useState<
    (Review & { reviewerName?: string })[]
  >([]);
  const [totalReviews, setTotalReviews] = React.useState(0);
  const [reviewPage, setReviewPage] = React.useState(1);
  const [loadingCoach, setLoadingCoach] = React.useState(true);
  const [loadingReviews, setLoadingReviews] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [selectedSessionType, setSelectedSessionType] =
    React.useState<string>("");
  const [selectedSlot, setSelectedSlot] = React.useState<{
    start: string;
    end: string;
  } | null>(null);

  React.useEffect(() => {
    async function fetchCoach() {
      setLoadingCoach(true);
      setError(null);
      try {
        const data = await api.get<CoachProfile>(`/v1/coaches/${id}`);
        setCoach(data);
        if (data.sessionTypes.length > 0) {
          const firstActive = data.sessionTypes.find((st) => st.isActive);
          if (firstActive) {
            setSelectedSessionType(firstActive.id);
          }
        }
        document.title = `${data.user.firstName} ${data.user.lastName} - CoachConnect`;
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : typeof err === "object" &&
                err !== null &&
                "message" in err
              ? String((err as { message: string }).message)
              : "Failed to load coach profile.";
        setError(message);
      } finally {
        setLoadingCoach(false);
      }
    }
    fetchCoach();
  }, [id]);

  React.useEffect(() => {
    async function fetchReviews() {
      setLoadingReviews(true);
      try {
        const data = await api.get<ReviewsResponse>(
          `/v1/coaches/${id}/reviews?page=${reviewPage}&pageSize=5`
        );
        if (reviewPage === 1) {
          setReviews(data.reviews ?? []);
        } else {
          setReviews((prev) => [...prev, ...(data.reviews ?? [])]);
        }
        setTotalReviews(data.total ?? 0);
      } catch {
        // Reviews may not be available yet
      } finally {
        setLoadingReviews(false);
      }
    }
    fetchReviews();
  }, [id, reviewPage]);

  // Reset selected slot when session type changes
  React.useEffect(() => {
    setSelectedSlot(null);
  }, [selectedSessionType]);

  if (loadingCoach) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex flex-1 items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-gray-400">Loading coach profile...</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (error || !coach) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex flex-1 items-center justify-center px-4">
          <div className="text-center">
            <User className="mx-auto h-16 w-16 text-gray-300" />
            <h1 className="mt-4 text-xl font-semibold text-gray-900">
              Coach Not Found
            </h1>
            <p className="mt-2 text-sm text-gray-500">
              {error ?? "This coach profile could not be loaded."}
            </p>
            <Button asChild className="mt-6" variant="outline">
              <Link href="/search">Back to Search</Link>
            </Button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const displayName = `${coach.user.firstName} ${coach.user.lastName}`;
  const initials = `${coach.user.firstName[0] ?? ""}${coach.user.lastName[0] ?? ""}`.toUpperCase();
  const bgColor = getAvatarColor(displayName);
  const memberSince = new Date(coach.createdAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
  });

  const activeSessionTypes = coach.sessionTypes.filter((st) => st.isActive);
  const selectedSession = activeSessionTypes.find(
    (st) => st.id === selectedSessionType
  );

  const hasMoreReviews = reviews.length < totalReviews;

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 py-8">
          <div className="grid gap-8 lg:grid-cols-3">
            {/* Left Column */}
            <div className="lg:col-span-2 space-y-6">
              {/* Coach Header */}
              <Card>
                <CardContent className="p-8">
                  <div className="flex flex-col items-start gap-6 sm:flex-row">
                    <div
                      className={cn(
                        "flex h-24 w-24 shrink-0 items-center justify-center rounded-full text-2xl font-bold text-white",
                        bgColor
                      )}
                    >
                      {initials}
                    </div>
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-2xl font-bold text-gray-900">
                          {displayName}
                        </h1>
                        {coach.backgroundCheckStatus === "approved" && (
                          <CheckCircle
                            className="h-5 w-5 text-green-500"
                            aria-label="Verified"
                          />
                        )}
                      </div>

                      {coach.headline && (
                        <p className="mt-1 text-gray-600">{coach.headline}</p>
                      )}

                      <div className="mt-3 flex flex-wrap gap-2">
                        {coach.backgroundCheckStatus === "approved" && (
                          <Badge className="gap-1 border-green-200 bg-green-50 text-green-700">
                            <Shield className="h-3 w-3" />
                            Background Checked
                          </Badge>
                        )}
                        <Badge variant="outline" className="gap-1">
                          <Clock className="h-3 w-3" />
                          {coach.experience} years experience
                        </Badge>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-4 text-sm text-gray-500">
                        {coach.location && (
                          <span className="flex items-center gap-1">
                            <MapPin className="h-4 w-4" />
                            {coach.location.city}, {coach.location.state}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Star className="h-4 w-4 text-amber-400" />
                          <StarRating
                            rating={coach.rating}
                            size="sm"
                            showCount
                            count={coach.reviewCount}
                          />
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
                          Member since {memberSince}
                        </span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Video Intro */}
              {coach.bio && coach.bio.includes("video_url") && (
                <Card>
                  <CardContent className="p-6">
                    <h2 className="text-lg font-semibold text-gray-900">
                      Video Introduction
                    </h2>
                    <div className="mt-4 flex aspect-video items-center justify-center rounded-lg bg-gray-100">
                      <div className="flex flex-col items-center gap-2 text-gray-400">
                        <Play className="h-12 w-12" />
                        <p className="text-sm">Video player</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* About */}
              <Card>
                <CardContent className="p-6">
                  <h2 className="text-lg font-semibold text-gray-900">About</h2>
                  <p className="mt-3 whitespace-pre-line leading-relaxed text-gray-600">
                    {coach.bio || "This coach has not added a bio yet."}
                  </p>
                </CardContent>
              </Card>

              {/* Specialties */}
              {coach.sports.length > 0 && (
                <Card>
                  <CardContent className="p-6">
                    <h2 className="text-lg font-semibold text-gray-900">
                      Specialties
                    </h2>
                    <div className="mt-4 space-y-4">
                      {coach.sports.map((sport) => (
                        <div key={sport.sportId}>
                          <h3 className="text-sm font-semibold text-gray-700">
                            {sport.sportName}
                          </h3>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {sport.specialties.map((specialty) => (
                              <Badge key={specialty} variant="secondary">
                                {specialty}
                              </Badge>
                            ))}
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2 text-xs text-gray-500">
                            <span>
                              Level:{" "}
                              {sport.skillLevel
                                .replace("_", " ")
                                .replace(/\b\w/g, (l) => l.toUpperCase())}
                            </span>
                            {sport.ageGroups.length > 0 && (
                              <span>
                                Ages: {sport.ageGroups.join(", ")}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Credentials */}
              {coach.certifications.length > 0 && (
                <Card>
                  <CardContent className="p-6">
                    <h2 className="text-lg font-semibold text-gray-900">
                      Credentials
                    </h2>
                    <ul className="mt-4 space-y-3">
                      {coach.certifications.map((cert, index) => (
                        <li
                          key={index}
                          className="flex items-center gap-3 text-sm text-gray-600"
                        >
                          <Award className="h-4 w-4 shrink-0 text-primary" />
                          <span>{cert}</span>
                          <Badge
                            variant="outline"
                            className="ml-auto text-xs border-green-200 bg-green-50 text-green-700"
                          >
                            Verified
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}

              {/* Reviews */}
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-gray-900">
                      Reviews
                    </h2>
                    {coach.reviewCount > 0 && (
                      <div className="flex items-center gap-2">
                        <StarRating
                          rating={coach.rating}
                          size="md"
                          showCount
                          count={coach.reviewCount}
                        />
                      </div>
                    )}
                  </div>

                  {reviews.length > 0 ? (
                    <div className="mt-4 space-y-4">
                      {reviews.map((review) => (
                        <ReviewCard
                          key={review.id}
                          review={review}
                          reviewerName={review.reviewerName}
                        />
                      ))}

                      {hasMoreReviews && (
                        <Button
                          variant="outline"
                          className="w-full gap-2"
                          onClick={() => setReviewPage((p) => p + 1)}
                          disabled={loadingReviews}
                        >
                          {loadingReviews ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                          Load More Reviews
                        </Button>
                      )}
                    </div>
                  ) : (
                    <p className="mt-4 text-sm text-gray-500">
                      No reviews yet. Be the first to book a session and leave a
                      review.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Right Column - Booking Card */}
            <div>
              <Card className="sticky top-24">
                <CardContent className="p-6">
                  <h2 className="text-lg font-semibold text-gray-900">
                    Book a Session
                  </h2>

                  {activeSessionTypes.length > 0 ? (
                    <div className="mt-4 space-y-4">
                      {/* Session Type Selector */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="session-type"
                          className="text-sm font-medium text-gray-700"
                        >
                          Session Type
                        </label>
                        <Select
                          id="session-type"
                          options={activeSessionTypes.map((st) => ({
                            value: st.id,
                            label: `${st.name} - ${st.duration}min - $${st.price}`,
                          }))}
                          value={selectedSessionType}
                          onChange={(e) =>
                            setSelectedSessionType(e.target.value)
                          }
                        />
                      </div>

                      {selectedSession && (
                        <div className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
                          <p className="font-medium text-gray-900">
                            {selectedSession.name}
                          </p>
                          <p className="mt-1">{selectedSession.description}</p>
                          <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
                            <span>{selectedSession.duration} minutes</span>
                            <span>
                              Up to {selectedSession.maxParticipants}{" "}
                              participant
                              {selectedSession.maxParticipants > 1 ? "s" : ""}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Availability Calendar */}
                      <div className="space-y-1.5">
                        <label className="text-sm font-medium text-gray-700">
                          Select a Time
                        </label>
                        <BookingCalendar
                          coachProfileId={id}
                          sessionDuration={selectedSession?.duration}
                          selectedSlot={selectedSlot}
                          onSlotSelect={(slot) => setSelectedSlot(slot)}
                        />
                      </div>

                      {/* Selected Slot Display */}
                      {selectedSlot && (
                        <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-sm">
                          <p className="font-medium text-blue-900">
                            Selected Time
                          </p>
                          <p className="text-blue-700">
                            {new Date(selectedSlot.start).toLocaleDateString(
                              "en-US",
                              {
                                weekday: "long",
                                month: "long",
                                day: "numeric",
                              }
                            )}{" "}
                            at{" "}
                            {new Date(selectedSlot.start).toLocaleTimeString(
                              "en-US",
                              { hour: "numeric", minute: "2-digit" }
                            )}
                          </p>
                        </div>
                      )}

                      {/* Price */}
                      {selectedSession && (
                        <div className="flex items-center justify-between border-t border-gray-200 pt-4">
                          <span className="text-sm text-gray-500">
                            Session Price
                          </span>
                          <span className="text-lg font-bold text-gray-900">
                            ${selectedSession.price.toFixed(2)}
                          </span>
                        </div>
                      )}

                      <Button
                        className="w-full"
                        disabled={!selectedSessionType || !selectedSlot}
                        asChild={!!(selectedSessionType && selectedSlot)}
                      >
                        {selectedSessionType && selectedSlot ? (
                          <Link
                            href={`/bookings/new?coach=${id}&session=${selectedSessionType}&date=${encodeURIComponent(selectedSlot.start)}`}
                          >
                            Book Session
                          </Link>
                        ) : (
                          <span>Select a Time Slot</span>
                        )}
                      </Button>
                    </div>
                  ) : (
                    <div className="mt-4">
                      <p className="text-sm text-gray-500">
                        This coach has not set up session types yet. Check back
                        soon or contact them directly.
                      </p>
                      <Button className="mt-4 w-full" disabled>
                        No Sessions Available
                      </Button>
                    </div>
                  )}

                  {/* Coach Contact */}
                  {coach.user.phone && (
                    <div className="mt-4 border-t border-gray-200 pt-4">
                      <p className="text-xs font-medium text-gray-500">
                        Contact
                      </p>
                      <p className="mt-1 text-sm text-gray-700">
                        {coach.user.phone}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
