"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  User,
  Dumbbell,
  Clock,
  Calendar,
  MapPin,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const STEPS = [
  { id: 1, title: "Personal Info", icon: User },
  { id: 2, title: "Sport & Specialties", icon: Dumbbell },
  { id: 3, title: "Session Types", icon: Clock },
  { id: 4, title: "Schedule", icon: Calendar },
  { id: 5, title: "Location", icon: MapPin },
];

const SPECIALTIES = [
  "Hitting",
  "Pitching",
  "Catching",
  "Fielding",
  "Base Running",
  "Strength & Conditioning",
  "Mental Game",
  "Game Strategy",
];

const AGE_GROUPS = [
  "6-8",
  "9-10",
  "11-12",
  "13-14",
  "High School",
  "College",
  "Adult",
];

const EXPERIENCE_LEVELS = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
  { value: "all_levels", label: "All Levels" },
];

const DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

const TIME_BLOCKS = [
  { label: "Morning (6am-12pm)", start: "06:00", end: "12:00" },
  { label: "Afternoon (12pm-5pm)", start: "12:00", end: "17:00" },
  { label: "Evening (5pm-9pm)", start: "17:00", end: "21:00" },
];

interface SessionTypeForm {
  name: string;
  description: string;
  duration: number;
  price: number;
  maxParticipants: number;
}

type DaySchedule = Record<string, boolean>;

export default function CoachOnboardingPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = React.useState(1);
  const [submitting, setSubmitting] = React.useState(false);

  // Step 1: Personal Info
  const [displayName, setDisplayName] = React.useState("");
  const [bio, setBio] = React.useState("");
  const [yearsExperience, setYearsExperience] = React.useState("");

  // Step 2: Sport & Specialties
  const [selectedSport] = React.useState("baseball");
  const [selectedSpecialties, setSelectedSpecialties] = React.useState<
    string[]
  >([]);
  const [selectedLevels, setSelectedLevels] = React.useState<string[]>([]);
  const [selectedAgeGroups, setSelectedAgeGroups] = React.useState<string[]>(
    []
  );

  // Step 3: Session Types
  const [sessionTypes, setSessionTypes] = React.useState<SessionTypeForm[]>([
    {
      name: "",
      description: "",
      duration: 60,
      price: 50,
      maxParticipants: 1,
    },
  ]);

  // Step 4: Schedule
  const [schedule, setSchedule] = React.useState<
    Record<string, DaySchedule>
  >(() => {
    const initial: Record<string, DaySchedule> = {};
    for (const day of DAYS) {
      const daySchedule: DaySchedule = {};
      for (const block of TIME_BLOCKS) {
        daySchedule[block.label] = false;
      }
      initial[day] = daySchedule;
    }
    return initial;
  });

  // Step 5: Location
  const [address, setAddress] = React.useState("");
  const [city, setCity] = React.useState("");
  const [state, setState] = React.useState("");
  const [zipCode, setZipCode] = React.useState("");
  const [serviceRadius, setServiceRadius] = React.useState("25");

  React.useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      router.push("/login");
    }
  }, [router]);

  React.useEffect(() => {
    document.title = "Coach Onboarding - CoachConnect";
  }, []);

  function toggleSpecialty(specialty: string) {
    setSelectedSpecialties((prev) =>
      prev.includes(specialty)
        ? prev.filter((s) => s !== specialty)
        : [...prev, specialty]
    );
  }

  function toggleLevel(level: string) {
    setSelectedLevels((prev) =>
      prev.includes(level)
        ? prev.filter((l) => l !== level)
        : [...prev, level]
    );
  }

  function toggleAgeGroup(group: string) {
    setSelectedAgeGroups((prev) =>
      prev.includes(group)
        ? prev.filter((g) => g !== group)
        : [...prev, group]
    );
  }

  function addSessionType() {
    setSessionTypes((prev) => [
      ...prev,
      {
        name: "",
        description: "",
        duration: 60,
        price: 50,
        maxParticipants: 1,
      },
    ]);
  }

  function removeSessionType(index: number) {
    setSessionTypes((prev) => prev.filter((_, i) => i !== index));
  }

  function updateSessionType(
    index: number,
    field: keyof SessionTypeForm,
    value: string | number
  ) {
    setSessionTypes((prev) =>
      prev.map((st, i) => (i === index ? { ...st, [field]: value } : st))
    );
  }

  function toggleScheduleBlock(day: string, blockLabel: string) {
    setSchedule((prev) => {
      const daySchedule = prev[day] ?? {};
      return {
        ...prev,
        [day]: {
          ...daySchedule,
          [blockLabel]: !daySchedule[blockLabel],
        },
      };
    });
  }

  function canProceed(): boolean {
    switch (currentStep) {
      case 1:
        return displayName.trim().length > 0 && bio.trim().length > 0;
      case 2:
        return selectedSpecialties.length > 0;
      case 3:
        return sessionTypes.every(
          (st) => st.name.trim().length > 0 && st.price > 0 && st.duration > 0
        );
      case 4:
        return Object.values(schedule).some((day) =>
          Object.values(day).some((v) => v)
        );
      case 5:
        return (
          city.trim().length > 0 &&
          state.trim().length > 0 &&
          zipCode.trim().length > 0
        );
      default:
        return false;
    }
  }

  async function handleComplete() {
    setSubmitting(true);

    const availability: Record<string, { start: string; end: string }[]> = {};
    for (const day of DAYS) {
      const slots: { start: string; end: string }[] = [];
      const daySchedule = schedule[day] ?? {};
      for (const block of TIME_BLOCKS) {
        if (daySchedule[block.label]) {
          slots.push({ start: block.start, end: block.end });
        }
      }
      availability[day] = slots;
    }

    const payload = {
      displayName,
      bio,
      experience: parseInt(yearsExperience, 10) || 0,
      sports: [
        {
          sportName: "Baseball",
          specialties: selectedSpecialties,
          skillLevel:
            selectedLevels.length > 0 ? selectedLevels[0] : "all_levels",
          ageGroups: selectedAgeGroups,
        },
      ],
      sessionTypes: sessionTypes.map((st) => ({
        name: st.name,
        description: st.description,
        duration: st.duration,
        price: st.price,
        maxParticipants: st.maxParticipants,
      })),
      availability,
      location: {
        address,
        city,
        state,
        zipCode,
        serviceRadius: parseInt(serviceRadius, 10),
      },
    };

    try {
      await api.post("/v1/coaches/onboarding", payload);
      router.push("/dashboard");
    } catch {
      alert("Failed to complete onboarding. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1 bg-gray-50">
        <div className="mx-auto max-w-3xl px-4 py-8">
          {/* Progress Bar */}
          <div className="mb-8">
            <div className="flex items-center justify-between">
              {STEPS.map((step, index) => (
                <React.Fragment key={step.id}>
                  <div className="flex flex-col items-center">
                    <div
                      className={cn(
                        "flex h-10 w-10 items-center justify-center rounded-full border-2 text-sm font-medium transition-colors",
                        currentStep > step.id
                          ? "border-green-500 bg-green-500 text-white"
                          : currentStep === step.id
                            ? "border-primary bg-primary text-white"
                            : "border-gray-300 bg-white text-gray-400"
                      )}
                    >
                      {currentStep > step.id ? (
                        <Check className="h-5 w-5" />
                      ) : (
                        <step.icon className="h-5 w-5" />
                      )}
                    </div>
                    <span
                      className={cn(
                        "mt-2 hidden text-xs font-medium sm:block",
                        currentStep >= step.id
                          ? "text-gray-900"
                          : "text-gray-400"
                      )}
                    >
                      {step.title}
                    </span>
                  </div>
                  {index < STEPS.length - 1 && (
                    <div
                      className={cn(
                        "h-0.5 flex-1 mx-2",
                        currentStep > step.id ? "bg-green-500" : "bg-gray-200"
                      )}
                    />
                  )}
                </React.Fragment>
              ))}
            </div>
            <p className="mt-4 text-center text-sm text-gray-500 sm:hidden">
              Step {currentStep} of {STEPS.length}:{" "}
              {STEPS[currentStep - 1]?.title}
            </p>
          </div>

          {/* Step Content */}
          <Card>
            <CardContent className="p-6 sm:p-8">
              {/* Step 1: Personal Info */}
              {currentStep === 1 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">
                      Personal Information
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                      Tell us about yourself so athletes can get to know you.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="display-name"
                      className="text-sm font-medium text-gray-700"
                    >
                      Display Name *
                    </label>
                    <Input
                      id="display-name"
                      placeholder="Coach Mike Johnson"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="bio"
                      className="text-sm font-medium text-gray-700"
                    >
                      Bio *
                    </label>
                    <textarea
                      id="bio"
                      placeholder="Tell potential clients about your coaching background, philosophy, and what makes you unique..."
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      rows={5}
                      className="flex w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-gray-700">
                      Profile Photo
                    </label>
                    <div className="flex items-center justify-center rounded-lg border-2 border-dashed border-gray-300 px-6 py-10 text-center">
                      <div className="flex flex-col items-center">
                        <Upload className="h-8 w-8 text-gray-400" />
                        <p className="mt-2 text-sm text-gray-500">
                          Photo upload coming soon
                        </p>
                        <p className="mt-1 text-xs text-gray-400">
                          PNG, JPG up to 5MB
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="experience"
                      className="text-sm font-medium text-gray-700"
                    >
                      Years of Coaching Experience
                    </label>
                    <Input
                      id="experience"
                      type="number"
                      placeholder="5"
                      value={yearsExperience}
                      onChange={(e) => setYearsExperience(e.target.value)}
                      min="0"
                      max="50"
                    />
                  </div>
                </div>
              )}

              {/* Step 2: Sport & Specialties */}
              {currentStep === 2 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">
                      Sport & Specialties
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                      Select your sport and areas of expertise.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-gray-700">
                      Sport
                    </label>
                    <div className="flex items-center gap-2 rounded-md border border-gray-200 bg-gray-50 p-3">
                      <Badge>Baseball</Badge>
                      <span className="text-xs text-gray-400">
                        (More sports coming soon)
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">
                      Skill Specialties *
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {SPECIALTIES.map((specialty) => (
                        <button
                          key={specialty}
                          type="button"
                          onClick={() => toggleSpecialty(specialty)}
                          className={cn(
                            "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                            selectedSpecialties.includes(specialty)
                              ? "border-primary bg-primary text-white"
                              : "border-gray-300 bg-white text-gray-600 hover:border-primary hover:text-primary"
                          )}
                        >
                          {specialty}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">
                      Experience Levels You Coach
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {EXPERIENCE_LEVELS.map((level) => (
                        <button
                          key={level.value}
                          type="button"
                          onClick={() => toggleLevel(level.value)}
                          className={cn(
                            "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                            selectedLevels.includes(level.value)
                              ? "border-secondary bg-secondary text-white"
                              : "border-gray-300 bg-white text-gray-600 hover:border-secondary hover:text-secondary"
                          )}
                        >
                          {level.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">
                      Age Groups
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {AGE_GROUPS.map((group) => (
                        <button
                          key={group}
                          type="button"
                          onClick={() => toggleAgeGroup(group)}
                          className={cn(
                            "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                            selectedAgeGroups.includes(group)
                              ? "border-primary bg-primary-50 text-primary"
                              : "border-gray-300 bg-white text-gray-600 hover:border-primary"
                          )}
                        >
                          {group}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Step 3: Session Types */}
              {currentStep === 3 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">
                      Session Types
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                      Define the types of sessions you offer and their pricing.
                    </p>
                  </div>

                  {sessionTypes.map((st, index) => (
                    <div
                      key={index}
                      className="rounded-lg border border-gray-200 p-4 space-y-4"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-gray-700">
                          Session Type {index + 1}
                        </h3>
                        {sessionTypes.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeSessionType(index)}
                            className="text-red-500 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-sm font-medium text-gray-700">
                          Name *
                        </label>
                        <Input
                          placeholder="e.g., Private Hitting Lesson"
                          value={st.name}
                          onChange={(e) =>
                            updateSessionType(index, "name", e.target.value)
                          }
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-sm font-medium text-gray-700">
                          Description
                        </label>
                        <textarea
                          placeholder="Describe what this session includes..."
                          value={st.description}
                          onChange={(e) =>
                            updateSessionType(
                              index,
                              "description",
                              e.target.value
                            )
                          }
                          rows={2}
                          className="flex w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-sm font-medium text-gray-700">
                            Duration (min) *
                          </label>
                          <Input
                            type="number"
                            value={st.duration}
                            onChange={(e) =>
                              updateSessionType(
                                index,
                                "duration",
                                parseInt(e.target.value, 10) || 0
                              )
                            }
                            min="15"
                            step="15"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-sm font-medium text-gray-700">
                            Price ($) *
                          </label>
                          <Input
                            type="number"
                            value={st.price}
                            onChange={(e) =>
                              updateSessionType(
                                index,
                                "price",
                                parseFloat(e.target.value) || 0
                              )
                            }
                            min="0"
                            step="5"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-sm font-medium text-gray-700">
                            Max Capacity
                          </label>
                          <Input
                            type="number"
                            value={st.maxParticipants}
                            onChange={(e) =>
                              updateSessionType(
                                index,
                                "maxParticipants",
                                parseInt(e.target.value, 10) || 1
                              )
                            }
                            min="1"
                          />
                        </div>
                      </div>
                    </div>
                  ))}

                  <Button
                    type="button"
                    variant="outline"
                    className="w-full gap-2"
                    onClick={addSessionType}
                  >
                    <Plus className="h-4 w-4" />
                    Add Another Session Type
                  </Button>
                </div>
              )}

              {/* Step 4: Schedule */}
              {currentStep === 4 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">
                      Weekly Schedule
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                      Select when you are available for coaching sessions.
                    </p>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr>
                          <th className="pb-3 text-left font-medium text-gray-700">
                            Day
                          </th>
                          {TIME_BLOCKS.map((block) => (
                            <th
                              key={block.label}
                              className="pb-3 text-center font-medium text-gray-700"
                            >
                              <span className="hidden sm:inline">
                                {block.label}
                              </span>
                              <span className="sm:hidden">
                                {block.label.split(" ")[0]}
                              </span>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {DAYS.map((day) => (
                          <tr key={day} className="border-t border-gray-100">
                            <td className="py-3 font-medium capitalize text-gray-700">
                              {day}
                            </td>
                            {TIME_BLOCKS.map((block) => {
                              const daySchedule = schedule[day] ?? {};
                              const isSelected = daySchedule[block.label] ?? false;
                              return (
                                <td key={block.label} className="py-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      toggleScheduleBlock(day, block.label)
                                    }
                                    className={cn(
                                      "inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors",
                                      isSelected
                                        ? "border-primary bg-primary text-white"
                                        : "border-gray-300 bg-white text-gray-400 hover:border-primary"
                                    )}
                                  >
                                    {isSelected && (
                                      <Check className="h-4 w-4" />
                                    )}
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Step 5: Location */}
              {currentStep === 5 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">
                      Your Location
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                      Where do you offer coaching services?
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="address"
                      className="text-sm font-medium text-gray-700"
                    >
                      Street Address
                    </label>
                    <Input
                      id="address"
                      placeholder="123 Main Street"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="city"
                        className="text-sm font-medium text-gray-700"
                      >
                        City *
                      </label>
                      <Input
                        id="city"
                        placeholder="Austin"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="state"
                        className="text-sm font-medium text-gray-700"
                      >
                        State *
                      </label>
                      <Input
                        id="state"
                        placeholder="TX"
                        value={state}
                        onChange={(e) => setState(e.target.value)}
                        maxLength={2}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="zip"
                        className="text-sm font-medium text-gray-700"
                      >
                        ZIP Code *
                      </label>
                      <Input
                        id="zip"
                        placeholder="78701"
                        value={zipCode}
                        onChange={(e) => setZipCode(e.target.value)}
                        maxLength={10}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="radius"
                      className="text-sm font-medium text-gray-700"
                    >
                      Service Radius (miles)
                    </label>
                    <Input
                      id="radius"
                      type="number"
                      placeholder="25"
                      value={serviceRadius}
                      onChange={(e) => setServiceRadius(e.target.value)}
                      min="1"
                      max="100"
                    />
                    <p className="text-xs text-gray-400">
                      How far are you willing to travel for sessions?
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Navigation Buttons */}
          <div className="mt-6 flex items-center justify-between">
            <Button
              variant="outline"
              onClick={() => setCurrentStep((s) => s - 1)}
              disabled={currentStep === 1}
              className="gap-1"
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </Button>

            {currentStep < STEPS.length ? (
              <Button
                onClick={() => setCurrentStep((s) => s + 1)}
                disabled={!canProceed()}
                className="gap-1"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                onClick={handleComplete}
                disabled={!canProceed() || submitting}
                className="gap-1"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Completing...
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" />
                    Complete Setup
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
