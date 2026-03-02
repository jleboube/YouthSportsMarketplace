"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, ArrowLeft } from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { WeeklyScheduleEditor } from "@/components/scheduling/WeeklyScheduleEditor";
import { ExceptionManager } from "@/components/scheduling/ExceptionManager";

export default function CoachAvailabilityPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState<"weekly" | "exceptions">(
    "weekly"
  );

  React.useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      router.push("/login");
    }
  }, [router]);

  React.useEffect(() => {
    document.title = "Manage Availability - CoachConnect";
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1 bg-gray-50">
        <div className="mx-auto max-w-3xl px-4 py-8">
          {/* Back Link */}
          <Button
            variant="ghost"
            size="sm"
            className="mb-4 gap-1 text-gray-500"
            asChild
          >
            <Link href="/coach/calendar">
              <ArrowLeft className="h-4 w-4" />
              Back to Calendar
            </Link>
          </Button>

          {/* Page Header */}
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <CalendarDays className="h-6 w-6 text-primary" />
              Manage Availability
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Set your weekly schedule and manage day-off exceptions.
            </p>
          </div>

          {/* Tab Navigation */}
          <div className="mb-6 flex border-b border-gray-200">
            <button
              type="button"
              className={`px-4 py-2.5 text-sm font-medium transition-colors ${
                activeTab === "weekly"
                  ? "border-b-2 border-primary text-primary"
                  : "text-gray-500 hover:text-gray-700"
              }`}
              onClick={() => setActiveTab("weekly")}
            >
              Weekly Schedule
            </button>
            <button
              type="button"
              className={`px-4 py-2.5 text-sm font-medium transition-colors ${
                activeTab === "exceptions"
                  ? "border-b-2 border-primary text-primary"
                  : "text-gray-500 hover:text-gray-700"
              }`}
              onClick={() => setActiveTab("exceptions")}
            >
              Days Off / Exceptions
            </button>
          </div>

          {/* Tab Content */}
          {activeTab === "weekly" && <WeeklyScheduleEditor />}
          {activeTab === "exceptions" && <ExceptionManager />}
        </div>
      </main>

      <Footer />
    </div>
  );
}
