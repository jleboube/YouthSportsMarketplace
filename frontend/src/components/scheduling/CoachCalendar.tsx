"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { DayPilotCalendar, DayPilot } from "@daypilot/daypilot-lite-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  format,
  startOfWeek,
  endOfWeek,
  addWeeks,
  subWeeks,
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

interface WeeklySchedule {
  [day: string]: Array<{ start: string; end: string }>;
}

interface CoachCalendarProps {
  bookings: BookingEvent[];
  weeklySchedule?: WeeklySchedule;
  onEventClick?: (bookingId: string) => void;
  onDateChange?: (start: string, end: string) => void;
}

const STATUS_COLORS: Record<string, { background: string; border: string }> = {
  confirmed: { background: "#dcfce7", border: "#16a34a" },
  pending: { background: "#fef9c3", border: "#ca8a04" },
  completed: { background: "#dbeafe", border: "#2563eb" },
  cancelled: { background: "#fee2e2", border: "#dc2626" },
};

export function CoachCalendar({
  bookings,
  weeklySchedule,
  onEventClick,
  onDateChange,
}: CoachCalendarProps) {
  const router = useRouter();
  const calendarRef = React.useRef<DayPilot.Calendar | null>(null);
  const [weekStart, setWeekStart] = React.useState(() =>
    startOfWeek(new Date(), { weekStartsOn: 0 })
  );

  const events: DayPilot.EventData[] = React.useMemo(() => {
    return bookings.map((b) => {
      const start = new Date(b.scheduled_at);
      const end = new Date(start.getTime() + b.duration_minutes * 60_000);
      const colors = (STATUS_COLORS[b.status] ?? STATUS_COLORS.confirmed)!;
      const clientName =
        b.client_first_name && b.client_last_name
          ? `${b.client_first_name} ${b.client_last_name}`
          : "Client";

      return {
        id: b.id,
        text: `${b.session_type_name ?? "Session"}\n${clientName}`,
        start: new DayPilot.Date(start.toISOString()),
        end: new DayPilot.Date(end.toISOString()),
        backColor: colors.background,
        borderColor: colors.border,
        barColor: colors.border,
        toolTip: `${b.session_type_name ?? "Session"} with ${clientName}\nStatus: ${b.status}\n${format(start, "h:mm a")} - ${format(end, "h:mm a")}`,
      };
    });
  }, [bookings]);

  const navigateWeek = React.useCallback(
    (direction: "prev" | "next") => {
      const newStart =
        direction === "prev"
          ? subWeeks(weekStart, 1)
          : addWeeks(weekStart, 1);
      setWeekStart(newStart);
      const newEnd = endOfWeek(newStart, { weekStartsOn: 0 });
      onDateChange?.(
        format(newStart, "yyyy-MM-dd"),
        format(newEnd, "yyyy-MM-dd")
      );
    },
    [weekStart, onDateChange]
  );

  const goToToday = React.useCallback(() => {
    const today = startOfWeek(new Date(), { weekStartsOn: 0 });
    setWeekStart(today);
    const end = endOfWeek(today, { weekStartsOn: 0 });
    onDateChange?.(format(today, "yyyy-MM-dd"), format(end, "yyyy-MM-dd"));
  }, [onDateChange]);

  const weekEnd = endOfWeek(weekStart, { weekStartsOn: 0 });
  const headerText = `${format(weekStart, "MMM d")} - ${format(weekEnd, "MMM d, yyyy")}`;

  return (
    <div className="space-y-4">
      {/* Navigation Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => navigateWeek("prev")}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={goToToday}>
            Today
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigateWeek("next")}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <h3 className="text-lg font-semibold text-gray-900">{headerText}</h3>
        <div className="flex items-center gap-3 text-xs">
          {Object.entries(STATUS_COLORS).map(([status, colors]) => (
            <div key={status} className="flex items-center gap-1">
              <span
                className="inline-block h-3 w-3 rounded"
                style={{ backgroundColor: colors.border }}
              />
              <span className="capitalize text-gray-600">{status}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Calendar */}
      <div className="rounded-lg border border-gray-200 bg-white overflow-hidden">
        <DayPilotCalendar
          viewType="Week"
          startDate={new DayPilot.Date(format(weekStart, "yyyy-MM-dd"))}
          events={events}
          headerDateFormat="ddd M/d"
          cellHeight={30}
          businessBeginsHour={6}
          businessEndsHour={22}
          eventMoveHandling="Disabled"
          eventResizeHandling="Disabled"
          timeRangeSelectedHandling="Disabled"
          onEventClick={(args: DayPilot.CalendarEventClickArgs) => {
            const bookingId = String(args.e.id());
            if (onEventClick) {
              onEventClick(bookingId);
            } else {
              router.push(`/bookings/${bookingId}`);
            }
          }}
          controlRef={(ref: DayPilot.Calendar) => {
            calendarRef.current = ref;
          }}
        />
      </div>
    </div>
  );
}
