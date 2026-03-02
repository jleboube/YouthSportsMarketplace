"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Users,
  DollarSign,
  Calendar,
  Star,
  Shield,
  MessageSquare,
  Loader2,
  ChevronRight,
  UserCheck,
  AlertTriangle,
  FileText,
} from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatsCard } from "@/components/dashboard/stats-card";
import { api } from "@/lib/api";
import type { User, CoachProfile, Review } from "@/types";

interface AdminStats {
  totalCoaches: number;
  totalParents: number;
  totalBookings: number;
  totalRevenue: number;
  pendingCoaches: number;
  flaggedReviews: number;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = React.useState(true);
  const [stats, setStats] = React.useState<AdminStats>({
    totalCoaches: 0,
    totalParents: 0,
    totalBookings: 0,
    totalRevenue: 0,
    pendingCoaches: 0,
    flaggedReviews: 0,
  });
  const [pendingCoaches, setPendingCoaches] = React.useState<CoachProfile[]>(
    []
  );
  const [recentReviews, setRecentReviews] = React.useState<
    (Review & { coachName?: string; reviewerName?: string })[]
  >([]);

  React.useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      router.push("/login");
      return;
    }
  }, [router]);

  React.useEffect(() => {
    document.title = "Admin Dashboard - CoachConnect";
  }, []);

  React.useEffect(() => {
    async function fetchAdminData() {
      setLoading(true);
      try {
        try {
          const statsData = await api.get<AdminStats>("/v1/admin/stats");
          setStats(statsData);
        } catch {
          // Stats may not be available
        }

        try {
          const coachesData = await api.get<{ coaches: CoachProfile[] }>(
            "/v1/admin/coaches?status=pending&limit=5"
          );
          setPendingCoaches(coachesData.coaches ?? []);
        } catch {
          // Pending coaches may not be available
        }

        try {
          const reviewsData = await api.get<{
            reviews: (Review & {
              coachName?: string;
              reviewerName?: string;
            })[];
          }>("/v1/admin/reviews?limit=5");
          setRecentReviews(reviewsData.reviews ?? []);
        } catch {
          // Reviews may not be available
        }
      } finally {
        setLoading(false);
      }
    }
    fetchAdminData();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex flex-1 items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-gray-400">Loading admin dashboard...</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1 bg-gray-50">
        <div className="mx-auto max-w-7xl px-4 py-8">
          <div className="mb-8 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Admin Dashboard
              </h1>
              <p className="mt-1 text-gray-500">
                Platform overview and management.
              </p>
            </div>
            <Badge className="bg-red-100 text-red-700">Admin</Badge>
          </div>

          {/* Stats */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatsCard
              title="Total Coaches"
              value={stats.totalCoaches}
              icon={Users}
            />
            <StatsCard
              title="Total Parents"
              value={stats.totalParents}
              icon={UserCheck}
            />
            <StatsCard
              title="Total Bookings"
              value={stats.totalBookings}
              icon={Calendar}
            />
            <StatsCard
              title="Total Revenue"
              value={`$${stats.totalRevenue.toLocaleString()}`}
              icon={DollarSign}
            />
          </div>

          {/* Alert Cards */}
          {(stats.pendingCoaches > 0 || stats.flaggedReviews > 0) && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {stats.pendingCoaches > 0 && (
                <Card className="border-yellow-200 bg-yellow-50">
                  <CardContent className="flex items-center gap-4 p-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-yellow-100">
                      <AlertTriangle className="h-5 w-5 text-yellow-600" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-yellow-800">
                        {stats.pendingCoaches} coach
                        {stats.pendingCoaches !== 1 ? "es" : ""} awaiting
                        approval
                      </p>
                    </div>
                    <Button asChild size="sm" variant="outline">
                      <Link href="/admin/coaches?status=pending">Review</Link>
                    </Button>
                  </CardContent>
                </Card>
              )}
              {stats.flaggedReviews > 0 && (
                <Card className="border-red-200 bg-red-50">
                  <CardContent className="flex items-center gap-4 p-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100">
                      <MessageSquare className="h-5 w-5 text-red-600" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-red-800">
                        {stats.flaggedReviews} review
                        {stats.flaggedReviews !== 1 ? "s" : ""} to moderate
                      </p>
                    </div>
                    <Button asChild size="sm" variant="outline">
                      <Link href="/admin/reviews">Review</Link>
                    </Button>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            {/* Pending Coaches */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg">
                  Recent Coach Signups
                </CardTitle>
                <Button asChild variant="ghost" size="sm" className="gap-1">
                  <Link href="/admin/coaches">
                    View All
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent>
                {pendingCoaches.length > 0 ? (
                  <div className="space-y-3">
                    {pendingCoaches.map((coach) => (
                      <div
                        key={coach.id}
                        className="flex items-center justify-between rounded-lg border border-gray-100 p-3"
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-50 text-xs font-semibold text-primary">
                            {coach.user.firstName[0]}
                            {coach.user.lastName[0]}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900">
                              {coach.user.firstName} {coach.user.lastName}
                            </p>
                            <p className="text-xs text-gray-400">
                              {coach.location?.city}, {coach.location?.state}
                            </p>
                          </div>
                        </div>
                        <Badge
                          className={
                            coach.backgroundCheckStatus === "pending"
                              ? "border-yellow-200 bg-yellow-50 text-yellow-700"
                              : "border-green-200 bg-green-50 text-green-700"
                          }
                        >
                          {coach.backgroundCheckStatus}
                        </Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-8 text-center">
                    <Shield className="mx-auto h-10 w-10 text-gray-300" />
                    <p className="mt-2 text-sm text-gray-500">
                      No pending coach signups.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recent Reviews */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg">Recent Reviews</CardTitle>
                <Button asChild variant="ghost" size="sm" className="gap-1">
                  <Link href="/admin/reviews">
                    View All
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent>
                {recentReviews.length > 0 ? (
                  <div className="space-y-3">
                    {recentReviews.map((review) => (
                      <div
                        key={review.id}
                        className="rounded-lg border border-gray-100 p-3"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-gray-500">
                            {review.reviewerName ?? "Anonymous"} -&gt;{" "}
                            {review.coachName ?? "Coach"}
                          </span>
                          <div className="flex items-center gap-1">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            <span className="font-medium">{review.rating}</span>
                          </div>
                        </div>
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
                      No recent reviews to moderate.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Navigation Cards */}
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Button
              asChild
              variant="outline"
              className="h-auto justify-start gap-3 p-4"
            >
              <Link href="/admin/coaches">
                <Shield className="h-5 w-5 text-primary" />
                <div className="text-left">
                  <p className="text-sm font-medium">Coach Management</p>
                  <p className="text-xs text-gray-400">
                    Approve, reject, manage coaches
                  </p>
                </div>
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-auto justify-start gap-3 p-4"
            >
              <Link href="/admin/reviews">
                <MessageSquare className="h-5 w-5 text-primary" />
                <div className="text-left">
                  <p className="text-sm font-medium">Review Moderation</p>
                  <p className="text-xs text-gray-400">
                    Moderate and manage reviews
                  </p>
                </div>
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-auto justify-start gap-3 p-4"
            >
              <Link href="/admin/blog">
                <FileText className="h-5 w-5 text-primary" />
                <div className="text-left">
                  <p className="text-sm font-medium">Blog CMS</p>
                  <p className="text-xs text-gray-400">
                    Create and manage blog posts
                  </p>
                </div>
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-auto justify-start gap-3 p-4"
            >
              <Link href="/dashboard">
                <Calendar className="h-5 w-5 text-primary" />
                <div className="text-left">
                  <p className="text-sm font-medium">User Dashboard</p>
                  <p className="text-xs text-gray-400">
                    Switch to user view
                  </p>
                </div>
              </Link>
            </Button>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
