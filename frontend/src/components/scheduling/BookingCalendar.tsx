"use client";

import * as React from "react";
import { DayPilotCalendar, DayPilot } from "@daypilot/daypilot-lite-react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import {
  format,
  startOfWeek,
  endOfWeek,
  addWeeks,
  subWeeks,
  isBefore,
  startOfDay,
} from "date-fns";
import type { AvailabilityDay, AvailabilitySlot } from "@/types";

interface BookingCalendarProps {
  coachProfileId: string;
  sessionDuration?: number;
  onSlotSelect: (slot: { start: string; end: string }) => void;
  selectedSlot?: { start: string; end: string } | null;
}

export function BookingCalendar({
  coachProfileId,
  sessionDuration,
  onSlotSelect,
  selectedSlot,
}: BookingCalendarProps) {
  const [weekStart, setWeekStart] = React.useState(() => {
    const today = new Date();
    return startOfWeek(today, { weekStartsOn: 0 });
  });
  const [availability, setAvailability] = React.useState<AvailabilityDay[]>([]);
  const [loading, setLoading] = React.useState(true);

  const weekEnd = endOfWeek(weekStart, { weekStartsOn: 0 });

  // Fetch availability for the current week
  React.useEffect(() => {
    async function fetchAvailability() {
      setLoading(true);
      try {
        const startStr = format(weekStart, "yyyy-MM-dd");
        const endStr = format(weekEnd, "yyyy-MM-dd");
        const durationParam = sessionDuration
          ? `&duration=${sessionDuration}`
          : "";
        const data = await api.get<{
          status: string;
          data: { availability: AvailabilityDay[] };
        }>(
          `/v1/availability/${coachProfileId}?start=${startStr}&end=${endStr}${durationParam}`
        );
        setAvailability(data.data?.availability ?? []);
      } catch {
        setAvailability([]);
      } finally {
        setLoading(false);
      }
    }
    fetchAvailability();
  }, [coachProfileId, weekStart, weekEnd, sessionDuration]);

  // Convert available slots to DayPilot events
  const events: DayPilot.EventData[] = React.useMemo(() => {
    const now = new Date();
    const result: DayPilot.EventData[] = [];

    for (const day of availability) {
      for (const slot of day.slots) {
        const slotStart = new Date(slot.start);

        // Skip past slots
        if (isBefore(slotStart, now)) continue;

        if (!slot.available) continue;

        const isSelected =
          selectedSlot?.start === slot.start &&
          selectedSlot?.end === slot.end;

        result.push({
          id: `${slot.start}_${slot.end}`,
          text: format(slotStart, "h:mm a"),
          start: new DayPilot.Date(slot.start),
          end: new DayPilot.Date(slot.end),
          backColor: isSelected ? "#2563eb" : "#dcfce7",
          borderColor: isSelected ? "#1d4ed8" : "#16a34a",
          barColor: isSelected ? "#1d4ed8" : "#16a34a",
          fontColor: isSelected ? "#ffffff" : "#15803d",
          toolTip: `Available: ${format(new Date(slot.start), "h:mm a")} - ${format(new Date(slot.end), "h:mm a")}`,
        });
      }
    }

    return result;
  }, [availability, selectedSlot]);

  const navigateWeek = React.useCallback(
    (direction: "prev" | "next") => {
      const newStart =
        direction === "prev"
          ? subWeeks(weekStart, 1)
          : addWeeks(weekStart, 1);

      // Don't allow navigating before current week
      if (
        direction === "prev" &&
        isBefore(newStart, startOfDay(startOfWeek(new Date(), { weekStartsOn: 0 })))
      ) {
        return;
      }

      setWeekStart(newStart);
    },
    [weekStart]
  );

  const goToToday = React.useCallback(() => {
    setWeekStart(startOfWeek(new Date(), { weekStartsOn: 0 }));
  }, []);

  const isPrevDisabled = isBefore(
    subWeeks(weekStart, 1),
    startOfDay(startOfWeek(new Date(), { weekStartsOn: 0 }))
  );

  const headerText = `${format(weekStart, "MMM d")} - ${format(weekEnd, "MMM d, yyyy")}`;

  return (
    <div className="space-y-4">
      {/* Navigation Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigateWeek("prev")}
            disabled={isPrevDisabled}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={goToToday}>
            Today
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigateWeek("next")}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <h3 className="text-sm font-semibold text-gray-900">{headerText}</h3>
      </div>

      {/* Calendar */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <span className="ml-2 text-sm text-gray-500">
            Loading availability...
          </span>
        </div>
      ) : (
        <div className="rounded-lg border border-gray-200 bg-white overflow-hidden">
          <DayPilotCalendar
            viewType="Week"
            startDate={new DayPilot.Date(format(weekStart, "yyyy-MM-dd"))}
            events={events}
            headerDateFormat="ddd M/d"
            cellHeight={25}
            businessBeginsHour={6}
            businessEndsHour={22}
            eventMoveHandling="Disabled"
            eventResizeHandling="Disabled"
            timeRangeSelectedHandling="Disabled"
            onEventClick={(args: DayPilot.CalendarEventClickArgs) => {
              const eventId = String(args.e.id());
              const [start, end] = eventId.split("_");
              if (start && end) {
                onSlotSelect({ start, end });
              }
            }}
          />
        </div>
      )}

      {events.length === 0 && !loading && (
        <p className="text-center text-sm text-gray-500 py-4">
          No available slots this week. Try navigating to the next week.
        </p>
      )}
    </div>
  );
}
