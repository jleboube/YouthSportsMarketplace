"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MessageSquare,
  Star,
  CheckCircle,
  Trash2,
  Loader2,
  ArrowLeft,
  Search,
  AlertTriangle,
} from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { StarRating } from "@/components/reviews/star-rating";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Review } from "@/types";

interface AdminReview extends Review {
  coachName?: string;
  reviewerName?: string;
  flagged?: boolean;
}

export default function AdminReviewsPage() {
  const router = useRouter();
  const [reviews, setReviews] = React.useState<AdminReview[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [showFlaggedOnly, setShowFlaggedOnly] = React.useState(false);

  React.useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      router.push("/login");
    }
  }, [router]);

  React.useEffect(() => {
    document.title = "Review Moderation - CoachConnect Admin";
  }, []);

  React.useEffect(() => {
    async function fetchReviews() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (showFlaggedOnly) params.set("flagged", "true");
        const data = await api.get<{ reviews: AdminReview[] }>(
          `/v1/admin/reviews?${params.toString()}`
        );
        setReviews(data.reviews ?? []);
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : "Failed to load reviews.";
        setError(message);
      } finally {
        setLoading(false);
      }
    }
    fetchReviews();
  }, [showFlaggedOnly]);

  async function handleApprove(reviewId: string) {
    try {
      await api.patch(`/v1/admin/reviews/${reviewId}`, {
        flagged: false,
        isVerified: true,
      });
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId
            ? { ...r, flagged: false, isVerified: true }
            : r
        )
      );
    } catch {
      alert("Failed to approve review.");
    }
  }

  async function handleRemove(reviewId: string) {
    if (!confirm("Are you sure you want to remove this review?")) return;
    try {
      await api.delete(`/v1/admin/reviews/${reviewId}`);
      setReviews((prev) => prev.filter((r) => r.id !== reviewId));
    } catch {
      alert("Failed to remove review.");
    }
  }

  const filteredReviews = reviews.filter((review) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      (review.coachName?.toLowerCase().includes(query) ?? false) ||
      (review.reviewerName?.toLowerCase().includes(query) ?? false) ||
      review.comment.toLowerCase().includes(query) ||
      (review.title?.toLowerCase().includes(query) ?? false)
    );
  });

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex flex-1 items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-gray-400">Loading reviews...</p>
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
        <div className="mx-auto max-w-4xl px-4 py-8">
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
              Review Moderation
            </h1>
            <p className="mt-1 text-gray-500">
              Review and moderate user-submitted reviews.
            </p>
          </div>

          {/* Filters */}
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-2">
              <button
                onClick={() => setShowFlaggedOnly(false)}
                className={cn(
                  "rounded-md border px-3 py-1.5 text-sm font-medium transition-colors",
                  !showFlaggedOnly
                    ? "border-primary bg-primary text-white"
                    : "border-gray-300 bg-white text-gray-600 hover:border-primary"
                )}
              >
                All Reviews
              </button>
              <button
                onClick={() => setShowFlaggedOnly(true)}
                className={cn(
                  "flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors",
                  showFlaggedOnly
                    ? "border-red-500 bg-red-500 text-white"
                    : "border-gray-300 bg-white text-gray-600 hover:border-red-500"
                )}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Flagged Only
              </button>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                placeholder="Search reviews..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* Review List */}
          {filteredReviews.length > 0 ? (
            <div className="space-y-4">
              {filteredReviews.map((review) => (
                <Card
                  key={review.id}
                  className={cn(
                    review.flagged && "border-red-200"
                  )}
                >
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <StarRating rating={review.rating} size="sm" />
                          {review.flagged && (
                            <Badge className="gap-1 border-red-200 bg-red-50 text-red-700 text-xs">
                              <AlertTriangle className="h-3 w-3" />
                              Flagged
                            </Badge>
                          )}
                          {review.isVerified && (
                            <Badge className="gap-1 border-green-200 bg-green-50 text-green-700 text-xs">
                              <CheckCircle className="h-3 w-3" />
                              Verified
                            </Badge>
                          )}
                        </div>

                        <div className="mt-2 flex items-center gap-4 text-xs text-gray-500">
                          <span>
                            By:{" "}
                            <span className="font-medium text-gray-700">
                              {review.reviewerName ?? "Anonymous"}
                            </span>
                          </span>
                          <span>
                            Coach:{" "}
                            <Link
                              href={`/coaches/${review.coachId}`}
                              className="font-medium text-primary hover:underline"
                            >
                              {review.coachName ?? "Unknown"}
                            </Link>
                          </span>
                          <span>
                            {new Date(review.createdAt).toLocaleDateString()}
                          </span>
                        </div>

                        {review.title && (
                          <h3 className="mt-2 text-sm font-semibold text-gray-900">
                            {review.title}
                          </h3>
                        )}

                        <p className="mt-1 text-sm leading-relaxed text-gray-600">
                          {review.comment}
                        </p>

                        {review.coachResponse && (
                          <div className="mt-3 rounded-md bg-gray-50 p-3">
                            <p className="text-xs font-medium text-gray-500">
                              Coach Response:
                            </p>
                            <p className="mt-1 text-sm text-gray-600">
                              {review.coachResponse}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="flex shrink-0 gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleApprove(review.id)}
                          className="gap-1"
                          title="Approve"
                        >
                          <CheckCircle className="h-3.5 w-3.5 text-green-500" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleRemove(review.id)}
                          className="gap-1"
                          title="Remove"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="flex flex-col items-center justify-center px-8 py-16 text-center">
                <MessageSquare className="h-12 w-12 text-gray-300" />
                <h2 className="mt-4 text-lg font-semibold text-gray-900">
                  No reviews found
                </h2>
                <p className="mt-2 text-sm text-gray-500">
                  {showFlaggedOnly
                    ? "No flagged reviews to moderate."
                    : searchQuery
                      ? "No reviews match your search."
                      : "No reviews have been submitted yet."}
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
