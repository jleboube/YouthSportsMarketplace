"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Settings, CalendarDays } from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { CoachCalendar } from "@/components/scheduling/CoachCalendar";
import { api } from "@/lib/api";
import {
  format,
  startOfWeek,
  endOfWeek,
} from "date-fns";

interface BookingEvent {
  id: string;
  scheduled_at: string;
  duration_minutes: number;
  status: string;
  session_type_name?: string;
  client_first_name?: string;
  client_last_name?: string;
  price_cents?: number;
}

interface BookingsApiResponse {
  status: string;
  data: {
    bookings: BookingEvent[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      total_pages: number;
    };
  };
}

export default function CoachCalendarPage() {
  const router = useRouter();
  const [bookings, setBookings] = React.useState<BookingEvent[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [dateRange, setDateRange] = React.useState(() => {
    const start = startOfWeek(new Date(), { weekStartsOn: 0 });
    const end = endOfWeek(start, { weekStartsOn: 0 });
    return {
      start: format(start, "yyyy-MM-dd"),
      end: format(end, "yyyy-MM-dd"),
    };
  });

  React.useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      router.push("/login");
    }
  }, [router]);

  React.useEffect(() => {
    document.title = "Calendar - CoachConnect";
  }, []);

  // Fetch bookings for the displayed week
  React.useEffect(() => {
    async function fetchBookings() {
      setLoading(true);
      try {
        const data = await api.get<BookingsApiResponse>(
          `/v1/bookings?limit=50`
        );
        setBookings(data.data?.bookings ?? []);
      } catch {
        setBookings([]);
      } finally {
        setLoading(false);
      }
    }
    fetchBookings();
  }, [dateRange]);

  const handleDateChange = (start: string, end: string) => {
    setDateRange({ start, end });
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1 bg-gray-50">
        <div className="mx-auto max-w-7xl px-4 py-8">
          {/* Page Header */}
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                <CalendarDays className="h-6 w-6 text-primary" />
                My Calendar
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                View and manage your booked sessions
              </p>
            </div>
            <Button asChild variant="outline" className="gap-2">
              <Link href="/coach/availability">
                <Settings className="h-4 w-4" />
                Manage Availability
              </Link>
            </Button>
          </div>

          {/* Calendar */}
          {loading ? (
            <div className="flex items-center justify-center py-24">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <span className="ml-3 text-gray-500">Loading calendar...</span>
            </div>
          ) : (
            <CoachCalendar
              bookings={bookings}
              onDateChange={handleDateChange}
              onEventClick={(bookingId) =>
                router.push(`/bookings/${bookingId}`)
              }
            />
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
