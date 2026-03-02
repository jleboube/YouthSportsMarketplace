"use client";

import Link from "next/link";
import { Calendar, Clock, DollarSign, User } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Booking } from "@/types";

interface BookingCardProps {
  booking: Booking;
  onCancel?: (bookingId: string) => void;
  onReview?: (bookingId: string) => void;
  hasReview?: boolean;
}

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

export function BookingCard({
  booking,
  onCancel,
  onReview,
  hasReview = false,
}: BookingCardProps) {
  const config = statusConfig[booking.status];
  const startDate = new Date(booking.startTime);
  const endDate = new Date(booking.endTime);

  const formattedDate = startDate.toLocaleDateString("en-US", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  const formattedStartTime = startDate.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  const formattedEndTime = endDate.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  const coachName = booking.coach?.user
    ? `${booking.coach.user.firstName} ${booking.coach.user.lastName}`
    : "Coach";

  const isUpcoming =
    booking.status === "confirmed" || booking.status === "pending";
  const isCompleted = booking.status === "completed";

  return (
    <Card className="transition-shadow hover:shadow-md">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-base font-semibold text-gray-900">
                {booking.sessionType?.name ?? "Session"}
              </h3>
              <Badge className={cn("shrink-0", config.className)}>
                {config.label}
              </Badge>
            </div>

            <div className="mt-3 space-y-1.5">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <User className="h-4 w-4 shrink-0 text-gray-400" />
                <span>{coachName}</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Calendar className="h-4 w-4 shrink-0 text-gray-400" />
                <span>{formattedDate}</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Clock className="h-4 w-4 shrink-0 text-gray-400" />
                <span>
                  {formattedStartTime} - {formattedEndTime}
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <DollarSign className="h-4 w-4 shrink-0 text-gray-400" />
                <span className="font-medium">
                  ${booking.totalPrice.toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <Button asChild variant="outline" size="sm" className="flex-1">
            <Link href={`/bookings/${booking.id}`}>View Details</Link>
          </Button>
          {isUpcoming && onCancel && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => onCancel(booking.id)}
            >
              Cancel
            </Button>
          )}
          {isCompleted && !hasReview && onReview && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onReview(booking.id)}
            >
              Leave Review
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
