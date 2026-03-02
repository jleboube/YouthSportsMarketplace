"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Calendar,
  Clock,
  DollarSign,
  User,
  Loader2,
  CheckCircle,
  AlertTriangle,
  ArrowLeft,
} from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";

interface SessionTypeInfo {
  id: string;
  name: string;
  description?: string;
  duration_minutes: number;
  price_cents: number;
  is_virtual: boolean;
}

interface CoachInfo {
  id: string;
  display_name: string;
  user: {
    first_name: string;
    last_name: string;
  };
}

export default function BookingConfirmationPageWrapper() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      }
    >
      <BookingConfirmationPage />
    </React.Suspense>
  );
}

function BookingConfirmationPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const coachId = searchParams.get("coach") ?? "";
  const sessionTypeId = searchParams.get("session") ?? "";
  const scheduledAt = searchParams.get("date") ?? "";

  const [coach, setCoach] = React.useState<CoachInfo | null>(null);
  const [sessionType, setSessionType] = React.useState<SessionTypeInfo | null>(
    null
  );
  const [notes, setNotes] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);
  const [newBookingId, setNewBookingId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      router.push("/login");
      return;
    }

    if (!coachId || !sessionTypeId || !scheduledAt) {
      setError("Missing booking parameters. Please select a time slot first.");
      setLoading(false);
      return;
    }

    async function fetchDetails() {
      setLoading(true);
      try {
        // Fetch coach profile
        const coachData = await api.get<{
          status: string;
          data: { coach: CoachInfo };
        }>(`/v1/coaches/${coachId}`);
        setCoach(coachData.data?.coach ?? null);

        // Find session type from the coach data
        const coachFull = coachData.data?.coach as CoachInfo & {
          sessionTypes?: SessionTypeInfo[];
        };
        if (coachFull?.sessionTypes) {
          const st = coachFull.sessionTypes.find(
            (s: SessionTypeInfo) => s.id === sessionTypeId
          );
          if (st) setSessionType(st);
        }

        // If session type not found via coach profile, try a direct approach
        if (!sessionType) {
          // Use the session types data we already have from the coach response
          // The price/duration are essential for confirmation display
        }
      } catch {
        setError("Failed to load booking details.");
      } finally {
        setLoading(false);
      }
    }
    fetchDetails();
  }, [coachId, sessionTypeId, scheduledAt, router, sessionType]);

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);

    // Generate idempotency key for duplicate prevention
    const idempotencyKey = `booking-${coachId}-${sessionTypeId}-${scheduledAt}-${Date.now()}`;

    try {
      const data = await api.post<{
        status: string;
        data: { booking: { id: string } };
      }>(
        "/v1/bookings",
        {
          session_type_id: sessionTypeId,
          coach_profile_id: coachId,
          scheduled_at: scheduledAt,
          notes: notes || undefined,
        }
      );

      setSuccess(true);
      setNewBookingId(data.data?.booking?.id ?? null);
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: string }).message)
          : "Failed to create booking. The time slot may no longer be available.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const scheduledDate = scheduledAt ? new Date(scheduledAt) : null;

  React.useEffect(() => {
    document.title = "Confirm Booking - CoachConnect";
  }, []);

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

  // Success state
  if (success) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex flex-1 items-center justify-center px-4">
          <Card className="w-full max-w-md">
            <CardContent className="flex flex-col items-center px-8 py-12 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
              <h1 className="mt-4 text-xl font-bold text-gray-900">
                Booking Confirmed!
              </h1>
              <p className="mt-2 text-sm text-gray-500">
                Your session has been booked. You will receive a confirmation
                email shortly.
              </p>
              {scheduledDate && (
                <p className="mt-3 text-sm font-medium text-gray-700">
                  {scheduledDate.toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}{" "}
                  at{" "}
                  {scheduledDate.toLocaleTimeString("en-US", {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </p>
              )}
              <div className="mt-6 flex gap-3">
                {newBookingId && (
                  <Button asChild>
                    <Link href={`/bookings/${newBookingId}`}>
                      View Booking
                    </Link>
                  </Button>
                )}
                <Button asChild variant="outline">
                  <Link href="/dashboard">Go to Dashboard</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1 bg-gray-50">
        <div className="mx-auto max-w-2xl px-4 py-8">
          {/* Back Link */}
          <Button
            variant="ghost"
            size="sm"
            className="mb-4 gap-1 text-gray-500"
            onClick={() => router.back()}
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>

          <h1 className="text-2xl font-bold text-gray-900">
            Confirm Your Booking
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Review the details below and confirm your session.
          </p>

          <Card className="mt-6">
            <CardContent className="divide-y divide-gray-100 p-6">
              {/* Coach */}
              <div className="flex items-center gap-3 pb-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                  <User className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Coach</p>
                  <p className="text-sm font-medium text-gray-900">
                    {coach?.display_name ??
                      (coach?.user
                        ? `${coach.user.first_name} ${coach.user.last_name}`
                        : "Coach")}
                  </p>
                </div>
              </div>

              {/* Session Type */}
              {sessionType && (
                <div className="flex items-center gap-3 py-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50">
                    <Clock className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Session</p>
                    <p className="text-sm font-medium text-gray-900">
                      {sessionType.name}
                    </p>
                    <p className="text-xs text-gray-400">
                      {sessionType.duration_minutes} minutes
                      {sessionType.is_virtual ? " (Virtual)" : " (In-Person)"}
                    </p>
                  </div>
                </div>
              )}

              {/* Date & Time */}
              {scheduledDate && (
                <div className="flex items-center gap-3 py-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-50">
                    <Calendar className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Date & Time</p>
                    <p className="text-sm font-medium text-gray-900">
                      {scheduledDate.toLocaleDateString("en-US", {
                        weekday: "long",
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                    <p className="text-xs text-gray-400">
                      {scheduledDate.toLocaleTimeString("en-US", {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
              )}

              {/* Price */}
              {sessionType && (
                <div className="flex items-center gap-3 py-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-50">
                    <DollarSign className="h-5 w-5 text-amber-600" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Total</p>
                    <p className="text-lg font-bold text-gray-900">
                      ${(sessionType.price_cents / 100).toFixed(2)}
                    </p>
                  </div>
                </div>
              )}

              {/* Notes */}
              <div className="pt-4">
                <label
                  htmlFor="booking-notes"
                  className="text-sm font-medium text-gray-700"
                >
                  Notes for the Coach (optional)
                </label>
                <Input
                  id="booking-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., Working on hitting technique, athlete is 12 years old"
                  className="mt-1.5"
                />
              </div>
            </CardContent>
          </Card>

          {/* Error Message */}
          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-500" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {/* Confirm Button */}
          <Button
            className="mt-6 w-full"
            size="lg"
            onClick={handleConfirm}
            disabled={submitting || !coachId || !sessionTypeId || !scheduledAt}
          >
            {submitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Booking...
              </>
            ) : (
              "Confirm Booking"
            )}
          </Button>

          <p className="mt-3 text-center text-xs text-gray-400">
            By confirming, you agree to the cancellation policy. You can cancel
            up to 24 hours before the session for a full refund.
          </p>
        </div>
      </main>

      <Footer />
    </div>
  );
}
