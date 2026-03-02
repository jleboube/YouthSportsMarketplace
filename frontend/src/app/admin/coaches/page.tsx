"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Users,
  Shield,
  CheckCircle,
  XCircle,
  Loader2,
  ArrowLeft,
  Search,
  Eye,
} from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { CoachProfile } from "@/types";

type StatusFilter = "all" | "active" | "pending" | "inactive";

const statusFilters: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "pending", label: "Pending" },
  { value: "inactive", label: "Inactive" },
];

const bgCheckLabels: Record<
  CoachProfile["backgroundCheckStatus"],
  { label: string; className: string }
> = {
  approved: {
    label: "Approved",
    className: "border-green-200 bg-green-50 text-green-700",
  },
  pending: {
    label: "Pending",
    className: "border-yellow-200 bg-yellow-50 text-yellow-700",
  },
  rejected: {
    label: "Rejected",
    className: "border-red-200 bg-red-50 text-red-700",
  },
  not_submitted: {
    label: "Not Submitted",
    className: "border-gray-200 bg-gray-50 text-gray-500",
  },
};

function AdminCoachesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialStatus =
    (searchParams.get("status") as StatusFilter) ?? "all";

  const [coaches, setCoaches] = React.useState<CoachProfile[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [statusFilter, setStatusFilter] =
    React.useState<StatusFilter>(initialStatus);
  const [searchQuery, setSearchQuery] = React.useState("");

  React.useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      router.push("/login");
    }
  }, [router]);

  React.useEffect(() => {
    document.title = "Coach Management - CoachConnect Admin";
  }, []);

  React.useEffect(() => {
    async function fetchCoaches() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (statusFilter !== "all") params.set("status", statusFilter);
        const data = await api.get<{ coaches: CoachProfile[] }>(
          `/v1/admin/coaches?${params.toString()}`
        );
        setCoaches(data.coaches ?? []);
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : "Failed to load coaches.";
        setError(message);
      } finally {
        setLoading(false);
      }
    }
    fetchCoaches();
  }, [statusFilter]);

  async function handleApprove(coachId: string) {
    try {
      await api.patch(`/v1/admin/coaches/${coachId}`, {
        backgroundCheckStatus: "approved",
        isActive: true,
      });
      setCoaches((prev) =>
        prev.map((c) =>
          c.id === coachId
            ? { ...c, backgroundCheckStatus: "approved" as const, isActive: true }
            : c
        )
      );
    } catch {
      alert("Failed to approve coach.");
    }
  }

  async function handleReject(coachId: string) {
    if (!confirm("Are you sure you want to reject this coach?")) return;
    try {
      await api.patch(`/v1/admin/coaches/${coachId}`, {
        backgroundCheckStatus: "rejected",
        isActive: false,
      });
      setCoaches((prev) =>
        prev.map((c) =>
          c.id === coachId
            ? { ...c, backgroundCheckStatus: "rejected" as const, isActive: false }
            : c
        )
      );
    } catch {
      alert("Failed to reject coach.");
    }
  }

  const filteredCoaches = coaches.filter((coach) => {
    if (!searchQuery) return true;
    const name =
      `${coach.user.firstName} ${coach.user.lastName}`.toLowerCase();
    const email = coach.user.email.toLowerCase();
    const query = searchQuery.toLowerCase();
    return name.includes(query) || email.includes(query);
  });

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1 bg-gray-50">
        <div className="mx-auto max-w-5xl px-4 py-8">
          <Button
            variant="ghost"
            size="sm"
            className="mb-6 gap-1"
            asChild
          >
            <Link href="/admin">
              <ArrowLeft className="h-4 w-4" />
              Back to Admin
            </Link>
          </Button>

          <div className="mb-6">
            <h1 className="text-2xl font-bold text-gray-900">
              Coach Management
            </h1>
            <p className="mt-1 text-gray-500">
              Review and manage coach accounts on the platform.
            </p>
          </div>

          {/* Filters */}
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-2">
              {statusFilters.map((filter) => (
                <button
                  key={filter.value}
                  onClick={() => setStatusFilter(filter.value)}
                  className={cn(
                    "rounded-md border px-3 py-1.5 text-sm font-medium transition-colors",
                    statusFilter === filter.value
                      ? "border-primary bg-primary text-white"
                      : "border-gray-300 bg-white text-gray-600 hover:border-primary"
                  )}
                >
                  {filter.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                placeholder="Search coaches..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          {/* Loading */}
          {loading && (
            <div className="flex flex-col items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="mt-3 text-sm text-gray-400">Loading coaches...</p>
            </div>
          )}

          {/* Error */}
          {!loading && error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          {/* Coach List */}
          {!loading && !error && (
            <>
              {filteredCoaches.length > 0 ? (
                <div className="space-y-4">
                  {filteredCoaches.map((coach) => {
                    const bgCheck =
                      bgCheckLabels[coach.backgroundCheckStatus];
                    return (
                      <Card key={coach.id}>
                        <CardContent className="p-5">
                          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex items-center gap-4">
                              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-50 text-sm font-bold text-primary">
                                {coach.user.firstName[0]}
                                {coach.user.lastName[0]}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <h3 className="text-sm font-semibold text-gray-900">
                                    {coach.user.firstName}{" "}
                                    {coach.user.lastName}
                                  </h3>
                                  <Badge
                                    className={cn(
                                      "text-xs",
                                      coach.isActive
                                        ? "border-green-200 bg-green-50 text-green-700"
                                        : "border-gray-200 bg-gray-50 text-gray-500"
                                    )}
                                  >
                                    {coach.isActive ? "Active" : "Inactive"}
                                  </Badge>
                                </div>
                                <p className="text-xs text-gray-500">
                                  {coach.user.email}
                                </p>
                                <div className="mt-1 flex items-center gap-3 text-xs text-gray-400">
                                  {coach.location && (
                                    <span>
                                      {coach.location.city},{" "}
                                      {coach.location.state}
                                    </span>
                                  )}
                                  <span>
                                    Joined{" "}
                                    {new Date(
                                      coach.createdAt
                                    ).toLocaleDateString()}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-3">
                              <Badge className={cn("text-xs", bgCheck.className)}>
                                <Shield className="mr-1 h-3 w-3" />
                                {bgCheck.label}
                              </Badge>

                              <div className="flex gap-2">
                                <Button
                                  asChild
                                  variant="ghost"
                                  size="sm"
                                >
                                  <Link href={`/coaches/${coach.id}`}>
                                    <Eye className="h-4 w-4" />
                                  </Link>
                                </Button>
                                {coach.backgroundCheckStatus === "pending" && (
                                  <>
                                    <Button
                                      size="sm"
                                      onClick={() => handleApprove(coach.id)}
                                      className="gap-1 bg-green-600 hover:bg-green-700"
                                    >
                                      <CheckCircle className="h-3.5 w-3.5" />
                                      Approve
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="destructive"
                                      onClick={() => handleReject(coach.id)}
                                      className="gap-1"
                                    >
                                      <XCircle className="h-3.5 w-3.5" />
                                      Reject
                                    </Button>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              ) : (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center px-8 py-16 text-center">
                    <Users className="h-12 w-12 text-gray-300" />
                    <h2 className="mt-4 text-lg font-semibold text-gray-900">
                      No coaches found
                    </h2>
                    <p className="mt-2 text-sm text-gray-500">
                      {searchQuery
                        ? "No coaches match your search."
                        : "No coaches with the selected status."}
                    </p>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default function AdminCoachesPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen flex-col">
          <Header />
          <main className="flex flex-1 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </main>
          <Footer />
        </div>
      }
    >
      <AdminCoachesContent />
    </React.Suspense>
  );
}
