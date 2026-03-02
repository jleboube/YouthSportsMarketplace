"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Users,
  Star,
  DollarSign,
  Heart,
  Clock,
  Settings,
  UserCircle,
  Loader2,
  ChevronRight,
} from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatsCard } from "@/components/dashboard/stats-card";
import { StarRating } from "@/components/reviews/star-rating";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { User, Booking, Review, CoachProfile } from "@/types";

interface DashboardStats {
  totalEarnings?: number;
  upcomingSessions?: number;
  totalReviews?: number;
  averageRating?: number;
  totalSessions?: number;
  favoriteCoaches?: number;
}

export default function DashboardPage() {
  const router = useRouter();

  const [user, setUser] = React.useState<User | null>(null);
  const [stats, setStats] = React.useState<DashboardStats>({});
  const [upcomingBookings, setUpcomingBookings] = React.useState<Booking[]>([]);
  const [recentReviews, setRecentReviews] = React.useState<Review[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      router.push("/login");
      return;
    }
  }, [router]);

  React.useEffect(() => {
    document.title = "Dashboard - CoachConnect";
  }, []);

  React.useEffect(() => {
    async function fetchDashboard() {
      setLoading(true);
      try {
        const userData = await api.get<User>("/v1/users/me");
        setUser(userData);

        try {
          const statsData = await api.get<DashboardStats>(
            "/v1/dashboard/stats"
          );
          setStats(statsData);
        } catch {
          // Stats endpoint may not exist yet
        }

        try {
          const bookingsData = await api.get<{ bookings: Booking[] }>(
            "/v1/bookings?status=upcoming&limit=5"
          );
          setUpcomingBookings(bookingsData.bookings ?? []);
        } catch {
          // Bookings may not be available
        }

        try {
          const reviewsData = await api.get<{ reviews: Review[] }>(
            "/v1/reviews?limit=5"
          );
          setRecentReviews(reviewsData.reviews ?? []);
        } catch {
          // Reviews may not be available
        }
      } catch {
        // If user fetch fails, redirect to login
        router.push("/login");
      } finally {
        setLoading(false);
      }
    }
    fetchDashboard();
  }, [router]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex flex-1 items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-gray-400">Loading dashboard...</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const isCoach = user?.role === "coach";
  const isParent = user?.role === "parent";

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1 bg-gray-50">
        <div className="mx-auto max-w-7xl px-4 py-8">
          <div className="mb-8 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Welcome back, {user?.firstName ?? "User"}
              </h1>
              <p className="mt-1 text-gray-500">
                {isCoach
                  ? "Manage your coaching business."
                  : "Track your sessions and find new coaches."}
              </p>
            </div>
            <Badge variant="outline" className="text-xs uppercase">
              {user?.role}
            </Badge>
          </div>

          {/* Coach Dashboard */}
          {isCoach && (
            <>
              {/* Stats */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatsCard
                  title="Total Earnings"
                  value={`$${(stats.totalEarnings ?? 0).toLocaleString()}`}
                  icon={DollarSign}
                  trend={{
                    value: 12,
                    label: "this month",
                    direction: "up",
                  }}
                />
                <StatsCard
                  title="Upcoming Sessions"
                  value={stats.upcomingSessions ?? 0}
                  icon={Calendar}
                />
                <StatsCard
                  title="Total Reviews"
                  value={stats.totalReviews ?? 0}
                  icon={Star}
                />
                <StatsCard
                  title="Average Rating"
                  value={
                    stats.averageRating
                      ? stats.averageRating.toFixed(1)
                      : "--"
                  }
                  icon={Star}
                />
              </div>

              {/* Quick Actions */}
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Button
                  asChild
                  variant="outline"
                  className="h-auto justify-start gap-3 p-4"
                >
                  <Link href="/coach/session-types">
                    <Settings className="h-5 w-5 text-primary" />
                    <div className="text-left">
                      <p className="text-sm font-medium">
                        Manage Session Types
                      </p>
                      <p className="text-xs text-gray-400">
                        Add or edit your offerings
                      </p>
                    </div>
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="h-auto justify-start gap-3 p-4"
                >
                  <Link href="/coach/profile/edit">
                    <UserCircle className="h-5 w-5 text-primary" />
                    <div className="text-left">
                      <p className="text-sm font-medium">Update Profile</p>
                      <p className="text-xs text-gray-400">
                        Edit bio, photos, certifications
                      </p>
                    </div>
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="h-auto justify-start gap-3 p-4"
                >
                  <Link href="/coach/calendar">
                    <Calendar className="h-5 w-5 text-primary" />
                    <div className="text-left">
                      <p className="text-sm font-medium">View Calendar</p>
                      <p className="text-xs text-gray-400">
                        See all your sessions
                      </p>
                    </div>
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="h-auto justify-start gap-3 p-4"
                >
                  <Link href="/coach/availability">
                    <Clock className="h-5 w-5 text-primary" />
                    <div className="text-left">
                      <p className="text-sm font-medium">Manage Availability</p>
                      <p className="text-xs text-gray-400">
                        Set your weekly schedule
                      </p>
                    </div>
                  </Link>
                </Button>
              </div>

              {/* Upcoming Sessions */}
              <Card className="mt-6">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-lg">
                    Upcoming Sessions (Next 7 Days)
                  </CardTitle>
                  <Button asChild variant="ghost" size="sm" className="gap-1">
                    <Link href="/bookings">
                      View All
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent>
                  {upcomingBookings.length > 0 ? (
                    <div className="space-y-3">
                      {upcomingBookings.map((booking) => {
                        const start = new Date(booking.startTime);
                        return (
                          <Link
                            key={booking.id}
                            href={`/bookings/${booking.id}`}
                            className="flex items-center justify-between rounded-lg border border-gray-100 p-3 transition-colors hover:bg-gray-50"
                          >
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-50">
                                <Calendar className="h-5 w-5 text-primary" />
                              </div>
                              <div>
                                <p className="text-sm font-medium text-gray-900">
                                  {booking.sessionType?.name ?? "Session"}
                                </p>
                                <p className="text-xs text-gray-500">
                                  {booking.athleteName} -{" "}
                                  {start.toLocaleDateString("en-US", {
                                    weekday: "short",
                                    month: "short",
                                    day: "numeric",
                                  })}{" "}
                                  at{" "}
                                  {start.toLocaleTimeString("en-US", {
                                    hour: "numeric",
                                    minute: "2-digit",
                                  })}
                                </p>
                              </div>
                            </div>
                            <Badge
                              className={cn(
                                "text-xs",
                                booking.status === "confirmed"
                                  ? "border-green-200 bg-green-50 text-green-700"
                                  : "border-yellow-200 bg-yellow-50 text-yellow-700"
                              )}
                            >
                              {booking.status}
                            </Badge>
                          </Link>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="py-8 text-center">
                      <Calendar className="mx-auto h-10 w-10 text-gray-300" />
                      <p className="mt-2 text-sm text-gray-500">
                        No upcoming sessions in the next 7 days.
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Recent Reviews */}
              <Card className="mt-6">
                <CardHeader>
                  <CardTitle className="text-lg">Recent Reviews</CardTitle>
                </CardHeader>
                <CardContent>
                  {recentReviews.length > 0 ? (
                    <div className="space-y-4">
                      {recentReviews.map((review) => (
                        <div
                          key={review.id}
                          className="rounded-lg border border-gray-100 p-3"
                        >
                          <div className="flex items-center justify-between">
                            <StarRating
                              rating={review.rating}
                              size="sm"
                            />
                            <span className="text-xs text-gray-400">
                              {new Date(review.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          {review.title && (
                            <p className="mt-1 text-sm font-medium text-gray-900">
                              {review.title}
                            </p>
                          )}
                          <p className="mt-1 text-sm text-gray-600 line-clamp-2">
                            {review.comment}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-8 text-center">
                      <Star className="mx-auto h-10 w-10 text-gray-300" />
                      <p className="mt-2 text-sm text-gray-500">
                        No reviews yet. They will appear here once you complete
                        sessions.
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          )}

          {/* Parent Dashboard */}
          {isParent && (
            <>
              {/* Stats */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <StatsCard
                  title="Total Sessions"
                  value={stats.totalSessions ?? 0}
                  icon={Calendar}
                />
                <StatsCard
                  title="Favorite Coaches"
                  value={stats.favoriteCoaches ?? 0}
                  icon={Heart}
                />
                <StatsCard
                  title="Upcoming Sessions"
                  value={stats.upcomingSessions ?? 0}
                  icon={Clock}
                />
              </div>

              {/* Quick Actions */}
              <div className="mt-6">
                <Button asChild className="gap-2">
                  <Link href="/search">Find a Coach</Link>
                </Button>
              </div>

              {/* Upcoming Bookings */}
              <Card className="mt-6">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-lg">Upcoming Sessions</CardTitle>
                  <Button asChild variant="ghost" size="sm" className="gap-1">
                    <Link href="/bookings">
                      View All
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent>
                  {upcomingBookings.length > 0 ? (
                    <div className="space-y-3">
                      {upcomingBookings.map((booking) => {
                        const start = new Date(booking.startTime);
                        const coachName = booking.coach?.user
                          ? `${booking.coach.user.firstName} ${booking.coach.user.lastName}`
                          : "Coach";
                        return (
                          <Link
                            key={booking.id}
                            href={`/bookings/${booking.id}`}
                            className="flex items-center justify-between rounded-lg border border-gray-100 p-3 transition-colors hover:bg-gray-50"
                          >
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-50">
                                <Calendar className="h-5 w-5 text-primary" />
                              </div>
                              <div>
                                <p className="text-sm font-medium text-gray-900">
                                  {booking.sessionType?.name ?? "Session"} with{" "}
                                  {coachName}
                                </p>
                                <p className="text-xs text-gray-500">
                                  {start.toLocaleDateString("en-US", {
                                    weekday: "short",
                                    month: "short",
                                    day: "numeric",
                                  })}{" "}
                                  at{" "}
                                  {start.toLocaleTimeString("en-US", {
                                    hour: "numeric",
                                    minute: "2-digit",
                                  })}
                                </p>
                              </div>
                            </div>
                            <ChevronRight className="h-4 w-4 text-gray-400" />
                          </Link>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="py-8 text-center">
                      <Calendar className="mx-auto h-10 w-10 text-gray-300" />
                      <p className="mt-2 text-sm text-gray-500">
                        No upcoming sessions. Find a coach to get started.
                      </p>
                      <Button asChild className="mt-4" size="sm">
                        <Link href="/search">Find a Coach</Link>
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Recent Completed (with review prompt) */}
              <Card className="mt-6">
                <CardHeader>
                  <CardTitle className="text-lg">
                    Recent Sessions
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {recentReviews.length > 0 ? (
                    <div className="space-y-3">
                      {recentReviews.map((review) => (
                        <div
                          key={review.id}
                          className="flex items-center justify-between rounded-lg border border-gray-100 p-3"
                        >
                          <div>
                            <StarRating rating={review.rating} size="sm" />
                            <p className="mt-1 text-sm text-gray-600 line-clamp-1">
                              {review.comment}
                            </p>
                          </div>
                          <span className="text-xs text-gray-400">
                            {new Date(review.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-8 text-center">
                      <Users className="mx-auto h-10 w-10 text-gray-300" />
                      <p className="mt-2 text-sm text-gray-500">
                        Your completed sessions will appear here.
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          )}

          {/* Default view for admin or unknown roles */}
          {!isCoach && !isParent && (
            <Card>
              <CardContent className="flex flex-col items-center justify-center px-8 py-16 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-50">
                  <Calendar className="h-8 w-8 text-primary" />
                </div>
                <h2 className="mt-4 text-lg font-semibold text-gray-900">
                  Dashboard
                </h2>
                <p className="mt-2 max-w-md text-sm text-gray-500">
                  {user?.role === "admin"
                    ? "Go to the admin panel to manage the platform."
                    : "Your dashboard will be customized based on your role."}
                </p>
                {user?.role === "admin" && (
                  <Button asChild className="mt-4">
                    <Link href="/admin">Go to Admin Panel</Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
