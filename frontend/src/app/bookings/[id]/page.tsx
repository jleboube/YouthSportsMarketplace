"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  Calendar,
  Clock,
  DollarSign,
  MapPin,
  User,
  Loader2,
  ArrowLeft,
  Star,
} from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { StarRating } from "@/components/reviews/star-rating";
import { ReviewCard } from "@/components/reviews/review-card";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Booking, Review } from "@/types";

const statusConfig: Record<
  Booking["status"],
  { label: string; className: string }
> = {
  confirmed: {
    label: "Confirmed",
    className: "border-green-200 bg-green-50 text-green-700",
  },
  pending: {
    label: "Pending",
    className: "border-yellow-200 bg-yellow-50 text-yellow-700",
  },
  completed: {
    label: "Completed",
    className: "border-blue-200 bg-blue-50 text-blue-700",
  },
  cancelled: {
    label: "Cancelled",
    className: "border-red-200 bg-red-50 text-red-700",
  },
  no_show: {
    label: "No Show",
    className: "border-gray-200 bg-gray-50 text-gray-700",
  },
};

export default function BookingDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const bookingId = params.id as string;
  const showReviewForm = searchParams.get("review") === "true";

  const [booking, setBooking] = React.useState<Booking | null>(null);
  const [review, setReview] = React.useState<Review | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [reviewRating, setReviewRating] = React.useState(5);
  const [reviewTitle, setReviewTitle] = React.useState("");
  const [reviewComment, setReviewComment] = React.useState("");
  const [submittingReview, setSubmittingReview] = React.useState(false);
  const [reviewFormVisible, setReviewFormVisible] =
    React.useState(showReviewForm);

  React.useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      router.push("/login");
      return;
    }
  }, [router]);

  React.useEffect(() => {
    document.title = "Booking Details - CoachConnect";
  }, []);

  React.useEffect(() => {
    async function fetchBooking() {
      setLoading(true);
      setError(null);
      try {
        const data = await api.get<Booking>(`/v1/bookings/${bookingId}`);
        setBooking(data);
        try {
          const reviewData = await api.get<Review>(
            `/v1/bookings/${bookingId}/review`
          );
          setReview(reviewData);
        } catch {
          // No review yet
        }
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : typeof err === "object" &&
                err !== null &&
                "message" in err
              ? String((err as { message: string }).message)
              : "Failed to load booking details.";
        setError(message);
      } finally {
        setLoading(false);
      }
    }
    fetchBooking();
  }, [bookingId]);

  async function handleCancel() {
    if (!confirm("Are you sure you want to cancel this booking?")) return;
    try {
      await api.patch(`/v1/bookings/${bookingId}`, { status: "cancelled" });
      setBooking((prev) =>
        prev ? { ...prev, status: "cancelled" as const } : prev
      );
    } catch {
      alert("Failed to cancel booking. Please try again.");
    }
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!booking) return;
    setSubmittingReview(true);
    try {
      const newReview = await api.post<Review>(`/v1/reviews`, {
        bookingId: booking.id,
        coachId: booking.coachId,
        rating: reviewRating,
        title: reviewTitle,
        comment: reviewComment,
      });
      setReview(newReview);
      setReviewFormVisible(false);
    } catch {
      alert("Failed to submit review. Please try again.");
    } finally {
      setSubmittingReview(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex flex-1 items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-gray-400">Loading booking details...</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex flex-1 items-center justify-center px-4">
          <div className="text-center">
            <Calendar className="mx-auto h-16 w-16 text-gray-300" />
            <h1 className="mt-4 text-xl font-semibold text-gray-900">
              Booking Not Found
            </h1>
            <p className="mt-2 text-sm text-gray-500">
              {error ?? "This booking could not be loaded."}
            </p>
            <Button asChild className="mt-6" variant="outline">
              <Link href="/bookings">Back to Bookings</Link>
            </Button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const config = statusConfig[booking.status];
  const startDate = new Date(booking.startTime);
  const endDate = new Date(booking.endTime);
  const coachName = booking.coach?.user
    ? `${booking.coach.user.firstName} ${booking.coach.user.lastName}`
    : "Coach";

  const isUpcoming =
    (booking.status === "confirmed" || booking.status === "pending") &&
    startDate > new Date();
  const isCompleted = booking.status === "completed";
  const platformFee = booking.totalPrice * 0.1;
  const coachPayout = booking.totalPrice - platformFee;

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1 bg-gray-50">
        <div className="mx-auto max-w-3xl px-4 py-8">
          {/* Back button */}
          <Button
            variant="ghost"
            size="sm"
            className="mb-6 gap-1"
            asChild
          >
            <Link href="/bookings">
              <ArrowLeft className="h-4 w-4" />
              Back to Bookings
            </Link>
          </Button>

          {/* Booking Header */}
          <Card>
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div>
                  <h1 className="text-xl font-bold text-gray-900">
                    {booking.sessionType?.name ?? "Session"}
                  </h1>
                  <p className="mt-1 text-sm text-gray-500">
                    Booking #{booking.id.slice(0, 8)}
                  </p>
                </div>
                <Badge className={cn("text-sm", config.className)}>
                  {config.label}
                </Badge>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="flex items-center gap-3 text-sm text-gray-600">
                  <User className="h-5 w-5 shrink-0 text-gray-400" />
                  <div>
                    <p className="text-xs text-gray-400">Coach</p>
                    <Link
                      href={`/coaches/${booking.coachId}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {coachName}
                    </Link>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-sm text-gray-600">
                  <Calendar className="h-5 w-5 shrink-0 text-gray-400" />
                  <div>
                    <p className="text-xs text-gray-400">Date</p>
                    <p className="font-medium">
                      {startDate.toLocaleDateString("en-US", {
                        weekday: "long",
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-sm text-gray-600">
                  <Clock className="h-5 w-5 shrink-0 text-gray-400" />
                  <div>
                    <p className="text-xs text-gray-400">Time</p>
                    <p className="font-medium">
                      {startDate.toLocaleTimeString("en-US", {
                        hour: "numeric",
                        minute: "2-digit",
                      })}{" "}
                      -{" "}
                      {endDate.toLocaleTimeString("en-US", {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>

                {booking.location && (
                  <div className="flex items-center gap-3 text-sm text-gray-600">
                    <MapPin className="h-5 w-5 shrink-0 text-gray-400" />
                    <div>
                      <p className="text-xs text-gray-400">Location</p>
                      <p className="font-medium">{booking.location}</p>
                    </div>
                  </div>
                )}
              </div>

              {booking.athleteName && (
                <div className="mt-4 rounded-lg bg-gray-50 p-3 text-sm">
                  <p className="text-xs text-gray-400">Athlete</p>
                  <p className="font-medium text-gray-700">
                    {booking.athleteName}
                    {booking.athleteAge ? `, age ${booking.athleteAge}` : ""}
                  </p>
                </div>
              )}

              {booking.notes && (
                <div className="mt-4 rounded-lg bg-gray-50 p-3 text-sm">
                  <p className="text-xs text-gray-400">Notes</p>
                  <p className="mt-1 text-gray-600">{booking.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Payment Details */}
          <Card className="mt-4">
            <CardContent className="p-6">
              <h2 className="text-lg font-semibold text-gray-900">
                Payment Details
              </h2>
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">Session Price</span>
                  <span className="font-medium text-gray-900">
                    ${booking.totalPrice.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">Platform Fee (10%)</span>
                  <span className="text-gray-500">
                    ${platformFee.toFixed(2)}
                  </span>
                </div>
                <div className="border-t border-gray-200 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-gray-900">
                      Total Charged
                    </span>
                    <span className="text-lg font-bold text-gray-900">
                      ${booking.totalPrice.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Actions */}
          {isUpcoming && (
            <Card className="mt-4">
              <CardContent className="flex gap-3 p-6">
                <Button
                  variant="destructive"
                  className="flex-1"
                  onClick={handleCancel}
                >
                  Cancel Booking
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Review Section */}
          {isCompleted && (
            <Card className="mt-4">
              <CardContent className="p-6">
                <h2 className="text-lg font-semibold text-gray-900">Review</h2>

                {review ? (
                  <div className="mt-4">
                    <ReviewCard review={review} />
                  </div>
                ) : reviewFormVisible ? (
                  <form onSubmit={handleSubmitReview} className="mt-4 space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium text-gray-700">
                        Rating
                      </label>
                      <div className="flex items-center gap-2">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setReviewRating(star)}
                            className="focus:outline-none"
                          >
                            <Star
                              className={cn(
                                "h-6 w-6 transition-colors",
                                star <= reviewRating
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-gray-300"
                              )}
                            />
                          </button>
                        ))}
                        <span className="ml-2 text-sm text-gray-500">
                          {reviewRating}/5
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="review-title"
                        className="text-sm font-medium text-gray-700"
                      >
                        Title
                      </label>
                      <Input
                        id="review-title"
                        placeholder="Sum up your experience"
                        value={reviewTitle}
                        onChange={(e) => setReviewTitle(e.target.value)}
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="review-comment"
                        className="text-sm font-medium text-gray-700"
                      >
                        Your Review
                      </label>
                      <textarea
                        id="review-comment"
                        placeholder="Tell others about your experience..."
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        required
                        rows={4}
                        className="flex w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2"
                      />
                    </div>

                    <div className="flex gap-3">
                      <Button
                        type="submit"
                        disabled={submittingReview}
                        className="flex-1"
                      >
                        {submittingReview ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Submitting...
                          </>
                        ) : (
                          "Submit Review"
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setReviewFormVisible(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="mt-4">
                    <p className="text-sm text-gray-500">
                      How was your session? Share your experience to help other
                      families.
                    </p>
                    <Button
                      className="mt-3"
                      variant="secondary"
                      onClick={() => setReviewFormVisible(true)}
                    >
                      Write a Review
                    </Button>
                  </div>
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
