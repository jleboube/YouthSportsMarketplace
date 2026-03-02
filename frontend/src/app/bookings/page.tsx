"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Clock,
  CheckCircle,
  Loader2,
} from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { BookingCard } from "@/components/booking/booking-card";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Booking } from "@/types";

type TabKey = "upcoming" | "past" | "cancelled";

const tabs: { key: TabKey; label: string; icon: React.ElementType }[] = [
  { key: "upcoming", label: "Upcoming", icon: Calendar },
  { key: "past", label: "Past", icon: CheckCircle },
  { key: "cancelled", label: "Cancelled", icon: Clock },
];

export default function BookingsPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState<TabKey>("upcoming");
  const [bookings, setBookings] = React.useState<Booking[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      router.push("/login");
      return;
    }
  }, [router]);

  React.useEffect(() => {
    document.title = "My Bookings - CoachConnect";
  }, []);

  React.useEffect(() => {
    async function fetchBookings() {
      setLoading(true);
      setError(null);
      try {
        const data = await api.get<{ bookings: Booking[] }>("/v1/bookings");
        setBookings(data.bookings ?? []);
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : typeof err === "object" &&
                err !== null &&
                "message" in err
              ? String((err as { message: string }).message)
              : "Failed to load bookings.";
        setError(message);
      } finally {
        setLoading(false);
      }
    }
    fetchBookings();
  }, []);

  const filteredBookings = React.useMemo(() => {
    const now = new Date();
    switch (activeTab) {
      case "upcoming":
        return bookings.filter(
          (b) =>
            (b.status === "confirmed" || b.status === "pending") &&
            new Date(b.startTime) > now
        );
      case "past":
        return bookings.filter(
          (b) =>
            b.status === "completed" ||
            (b.status !== "cancelled" && new Date(b.endTime) < now)
        );
      case "cancelled":
        return bookings.filter((b) => b.status === "cancelled");
      default:
        return [];
    }
  }, [bookings, activeTab]);

  async function handleCancel(bookingId: string) {
    if (!confirm("Are you sure you want to cancel this booking?")) return;
    try {
      await api.patch(`/v1/bookings/${bookingId}`, { status: "cancelled" });
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId ? { ...b, status: "cancelled" as const } : b
        )
      );
    } catch {
      alert("Failed to cancel booking. Please try again.");
    }
  }

  function handleReview(bookingId: string) {
    router.push(`/bookings/${bookingId}?review=true`);
  }

  const emptyStateMessages: Record<TabKey, { title: string; message: string }> =
    {
      upcoming: {
        title: "No upcoming sessions",
        message:
          "You have no upcoming sessions scheduled. Find a coach and book your first session.",
      },
      past: {
        title: "No past sessions",
        message: "Your completed sessions will appear here.",
      },
      cancelled: {
        title: "No cancelled sessions",
        message: "You have no cancelled sessions.",
      },
    };

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1 bg-gray-50">
        <div className="mx-auto max-w-4xl px-4 py-8">
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-gray-900">My Bookings</h1>
            <p className="mt-1 text-gray-500">
              Manage your upcoming and past coaching sessions.
            </p>
          </div>

          {/* Tabs */}
          <div className="mb-6 flex border-b border-gray-200">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  "flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors",
                  activeTab === tab.key
                    ? "border-primary text-primary"
                    : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700"
                )}
              >
                <tab.icon className="h-4 w-4" />
                {tab.label}
              </button>
            ))}
          </div>

          {/* Loading */}
          {loading && (
            <div className="flex flex-col items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="mt-3 text-sm text-gray-400">
                Loading bookings...
              </p>
            </div>
          )}

          {/* Error */}
          {!loading && error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
              <p className="text-sm text-red-600">{error}</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => window.location.reload()}
              >
                Retry
              </Button>
            </div>
          )}

          {/* Content */}
          {!loading && !error && (
            <>
              {filteredBookings.length > 0 ? (
                <div className="space-y-4">
                  {filteredBookings.map((booking) => (
                    <BookingCard
                      key={booking.id}
                      booking={booking}
                      onCancel={handleCancel}
                      onReview={handleReview}
                    />
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-200 bg-white px-8 py-16 text-center">
                  <Calendar className="h-12 w-12 text-gray-300" />
                  <h2 className="mt-4 text-lg font-semibold text-gray-900">
                    {emptyStateMessages[activeTab].title}
                  </h2>
                  <p className="mt-2 max-w-md text-sm text-gray-500">
                    {emptyStateMessages[activeTab].message}
                  </p>
                  {activeTab === "upcoming" && (
                    <Button asChild className="mt-6">
                      <a href="/search">Find a Coach</a>
                    </Button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
