"use client";

import * as React from "react";
import { Plus, Trash2, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { api } from "@/lib/api";
import type { WeeklyAvailability, TimeSlot } from "@/types";

const DAYS: (keyof WeeklyAvailability)[] = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

const DAY_LABELS: Record<string, string> = {
  sunday: "Sunday",
  monday: "Monday",
  tuesday: "Tuesday",
  wednesday: "Wednesday",
  thursday: "Thursday",
  friday: "Friday",
  saturday: "Saturday",
};

export function WeeklyScheduleEditor() {
  const [schedule, setSchedule] = React.useState<WeeklyAvailability>({
    sunday: [],
    monday: [],
    tuesday: [],
    wednesday: [],
    thursday: [],
    friday: [],
    saturday: [],
  });
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [message, setMessage] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Fetch current schedule
  React.useEffect(() => {
    async function fetchSchedule() {
      setLoading(true);
      try {
        const data = await api.get<{
          status: string;
          data: { schedule: WeeklyAvailability };
        }>("/v1/availability/me/weekly");
        if (data.data?.schedule) {
          setSchedule(data.data.schedule);
        }
      } catch {
        // Use default empty schedule
      } finally {
        setLoading(false);
      }
    }
    fetchSchedule();
  }, []);

  const addSlot = (day: keyof WeeklyAvailability) => {
    setSchedule((prev) => ({
      ...prev,
      [day]: [...prev[day], { start: "09:00", end: "17:00" }],
    }));
    setMessage(null);
  };

  const removeSlot = (day: keyof WeeklyAvailability, index: number) => {
    setSchedule((prev) => ({
      ...prev,
      [day]: prev[day].filter((_, i) => i !== index),
    }));
    setMessage(null);
  };

  const updateSlot = (
    day: keyof WeeklyAvailability,
    index: number,
    field: "start" | "end",
    value: string
  ) => {
    setSchedule((prev) => ({
      ...prev,
      [day]: prev[day].map((slot, i) =>
        i === index ? { ...slot, [field]: value } : slot
      ),
    }));
    setMessage(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      await api.put("/v1/availability/me/weekly", schedule);
      setMessage({ type: "success", text: "Weekly availability saved." });
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: string }).message)
          : "Failed to save availability.";
      setMessage({ type: "error", text: msg });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <span className="ml-2 text-sm text-gray-500">Loading schedule...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {DAYS.map((day) => (
        <Card key={day}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-900">
                {DAY_LABELS[day]}
              </h3>
              <Button
                variant="ghost"
                size="sm"
                className="gap-1 text-xs"
                onClick={() => addSlot(day)}
              >
                <Plus className="h-3.5 w-3.5" />
                Add Slot
              </Button>
            </div>

            {schedule[day].length === 0 ? (
              <p className="mt-2 text-xs text-gray-400">
                No availability set — day off
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {schedule[day].map((slot, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Input
                      type="time"
                      value={slot.start}
                      onChange={(e) =>
                        updateSlot(day, index, "start", e.target.value)
                      }
                      className="w-32 text-sm"
                    />
                    <span className="text-xs text-gray-400">to</span>
                    <Input
                      type="time"
                      value={slot.end}
                      onChange={(e) =>
                        updateSlot(day, index, "end", e.target.value)
                      }
                      className="w-32 text-sm"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-500 hover:text-red-700 hover:bg-red-50"
                      onClick={() => removeSlot(day, index)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ))}

      {message && (
        <div
          className={`rounded-md px-4 py-3 text-sm ${
            message.type === "success"
              ? "bg-green-50 text-green-700 border border-green-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {message.text}
        </div>
      )}

      <Button
        className="w-full gap-2"
        onClick={handleSave}
        disabled={saving}
      >
        {saving ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Save className="h-4 w-4" />
        )}
        Save Weekly Schedule
      </Button>
    </div>
  );
}
