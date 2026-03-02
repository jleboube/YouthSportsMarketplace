"use client";

import * as React from "react";
import { Plus, Trash2, Loader2, CalendarOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/api";
import { format, addMonths } from "date-fns";
import type { ScheduleException } from "@/types";

export function ExceptionManager() {
  const [exceptions, setExceptions] = React.useState<ScheduleException[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [adding, setAdding] = React.useState(false);
  const [message, setMessage] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // New exception form state
  const [newDate, setNewDate] = React.useState("");
  const [newReason, setNewReason] = React.useState("");
  const [newStartTime, setNewStartTime] = React.useState("");
  const [newEndTime, setNewEndTime] = React.useState("");
  const [isPartialDay, setIsPartialDay] = React.useState(false);

  const today = format(new Date(), "yyyy-MM-dd");
  const sixMonthsOut = format(addMonths(new Date(), 6), "yyyy-MM-dd");

  // Fetch existing exceptions
  React.useEffect(() => {
    async function fetchExceptions() {
      setLoading(true);
      try {
        const data = await api.get<{
          status: string;
          data: { exceptions: ScheduleException[] };
        }>(`/v1/availability/me/exceptions?start=${today}&end=${sixMonthsOut}`);
        setExceptions(data.data?.exceptions ?? []);
      } catch {
        setExceptions([]);
      } finally {
        setLoading(false);
      }
    }
    fetchExceptions();
  }, [today, sixMonthsOut]);

  const handleAdd = async () => {
    if (!newDate) return;
    setAdding(true);
    setMessage(null);
    try {
      const body: Record<string, unknown> = {
        date: newDate,
        is_available: false,
        reason: newReason || undefined,
      };
      if (isPartialDay && newStartTime && newEndTime) {
        body.start_time = newStartTime;
        body.end_time = newEndTime;
      }

      const data = await api.post<{
        status: string;
        data: { exception: ScheduleException };
      }>("/v1/availability/me/exceptions", body);

      if (data.data?.exception) {
        setExceptions((prev) => [...prev, data.data.exception]);
      }

      // Reset form
      setNewDate("");
      setNewReason("");
      setNewStartTime("");
      setNewEndTime("");
      setIsPartialDay(false);
      setMessage({ type: "success", text: "Exception added." });
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: string }).message)
          : "Failed to add exception.";
      setMessage({ type: "error", text: msg });
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (exceptionId: string) => {
    try {
      await api.delete(`/v1/availability/me/exceptions/${exceptionId}`);
      setExceptions((prev) => prev.filter((e) => e.id !== exceptionId));
      setMessage({ type: "success", text: "Exception removed." });
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: string }).message)
          : "Failed to remove exception.";
      setMessage({ type: "error", text: msg });
    }
  };

  return (
    <div className="space-y-6">
      {/* Add Exception Form */}
      <Card>
        <CardContent className="p-4">
          <h3 className="text-sm font-semibold text-gray-900">
            Add Day Off / Exception
          </h3>
          <div className="mt-3 space-y-3">
            <div className="flex flex-wrap gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-600">
                  Date
                </label>
                <Input
                  type="date"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  min={today}
                  className="w-44"
                />
              </div>
              <div className="space-y-1 flex-1">
                <label className="text-xs font-medium text-gray-600">
                  Reason (optional)
                </label>
                <Input
                  type="text"
                  value={newReason}
                  onChange={(e) => setNewReason(e.target.value)}
                  placeholder="e.g., Vacation, Personal day"
                  className="text-sm"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="partial-day"
                checked={isPartialDay}
                onChange={(e) => setIsPartialDay(e.target.checked)}
                className="rounded border-gray-300"
              />
              <label
                htmlFor="partial-day"
                className="text-xs text-gray-600"
              >
                Partial day (block specific hours only)
              </label>
            </div>

            {isPartialDay && (
              <div className="flex items-center gap-2">
                <Input
                  type="time"
                  value={newStartTime}
                  onChange={(e) => setNewStartTime(e.target.value)}
                  className="w-32 text-sm"
                />
                <span className="text-xs text-gray-400">to</span>
                <Input
                  type="time"
                  value={newEndTime}
                  onChange={(e) => setNewEndTime(e.target.value)}
                  className="w-32 text-sm"
                />
              </div>
            )}

            <Button
              size="sm"
              className="gap-1"
              onClick={handleAdd}
              disabled={adding || !newDate}
            >
              {adding ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Add Exception
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Message */}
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

      {/* Existing Exceptions List */}
      <div>
        <h3 className="text-sm font-semibold text-gray-900 mb-3">
          Upcoming Exceptions
        </h3>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </div>
        ) : exceptions.length === 0 ? (
          <div className="text-center py-8">
            <CalendarOff className="mx-auto h-10 w-10 text-gray-300" />
            <p className="mt-2 text-sm text-gray-500">
              No exceptions set. Your weekly schedule applies every week.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {exceptions.map((exc) => (
              <div
                key={exc.id}
                className="flex items-center justify-between rounded-lg border border-gray-200 bg-white p-3"
              >
                <div className="flex items-center gap-3">
                  <CalendarOff className="h-4 w-4 text-red-400" />
                  <div>
                    <p className="text-sm font-medium text-gray-900">
                      {format(
                        new Date(exc.exception_date + "T12:00:00"),
                        "EEEE, MMMM d, yyyy"
                      )}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      {exc.start_time && exc.end_time ? (
                        <span className="text-xs text-gray-500">
                          {exc.start_time.slice(0, 5)} -{" "}
                          {exc.end_time.slice(0, 5)}
                        </span>
                      ) : (
                        <Badge
                          variant="outline"
                          className="text-xs border-red-200 bg-red-50 text-red-600"
                        >
                          Full Day
                        </Badge>
                      )}
                      {exc.reason && (
                        <span className="text-xs text-gray-400">
                          — {exc.reason}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-red-500 hover:text-red-700 hover:bg-red-50"
                  onClick={() => handleDelete(exc.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
