"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Save,
  Loader2,
  Upload,
  ArrowLeft,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { CoachProfile } from "@/types";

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

export default function EditCoachProfilePage() {
  const router = useRouter();

  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(
    null
  );

  const [displayName, setDisplayName] = React.useState("");
  const [headline, setHeadline] = React.useState("");
  const [bio, setBio] = React.useState("");
  const [yearsExperience, setYearsExperience] = React.useState("");
  const [selectedSpecialties, setSelectedSpecialties] = React.useState<
    string[]
  >([]);
  const [selectedLevels, setSelectedLevels] = React.useState<string[]>([]);
  const [selectedAgeGroups, setSelectedAgeGroups] = React.useState<string[]>(
    []
  );
  const [certifications, setCertifications] = React.useState<string[]>([]);
  const [newCertification, setNewCertification] = React.useState("");
  const [city, setCity] = React.useState("");
  const [state, setState] = React.useState("");
  const [zipCode, setZipCode] = React.useState("");

  React.useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      router.push("/login");
      return;
    }
  }, [router]);

  React.useEffect(() => {
    document.title = "Edit Profile - CoachConnect";
  }, []);

  React.useEffect(() => {
    async function fetchProfile() {
      setLoading(true);
      try {
        const data = await api.get<CoachProfile>("/v1/coaches/me");
        setDisplayName(
          `${data.user.firstName} ${data.user.lastName}`
        );
        setHeadline(data.headline ?? "");
        setBio(data.bio ?? "");
        setYearsExperience(data.experience?.toString() ?? "");
        setCertifications(data.certifications ?? []);

        if (data.sports.length > 0) {
          const firstSport = data.sports[0];
          if (firstSport) {
            setSelectedSpecialties(firstSport.specialties ?? []);
            setSelectedLevels(
              firstSport.skillLevel ? [firstSport.skillLevel] : []
            );
            setSelectedAgeGroups(firstSport.ageGroups ?? []);
          }
        }

        if (data.location) {
          setCity(data.location.city ?? "");
          setState(data.location.state ?? "");
          setZipCode(data.location.zipCode ?? "");
        }
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : "Failed to load profile.";
        setError(message);
      } finally {
        setLoading(false);
      }
    }
    fetchProfile();
  }, []);

  function toggleSpecialty(s: string) {
    setSelectedSpecialties((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    );
  }

  function toggleLevel(l: string) {
    setSelectedLevels((prev) =>
      prev.includes(l) ? prev.filter((x) => x !== l) : [...prev, l]
    );
  }

  function toggleAgeGroup(g: string) {
    setSelectedAgeGroups((prev) =>
      prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]
    );
  }

  function addCertification() {
    if (newCertification.trim()) {
      setCertifications((prev) => [...prev, newCertification.trim()]);
      setNewCertification("");
    }
  }

  function removeCertification(index: number) {
    setCertifications((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccessMessage(null);

    try {
      await api.put("/v1/coaches/me", {
        headline,
        bio,
        experience: parseInt(yearsExperience, 10) || 0,
        certifications,
        sports: [
          {
            sportName: "Baseball",
            specialties: selectedSpecialties,
            skillLevel:
              selectedLevels.length > 0 ? selectedLevels[0] : "all_levels",
            ageGroups: selectedAgeGroups,
          },
        ],
        location: { city, state, zipCode },
      });
      setSuccessMessage("Profile updated successfully.");
    } catch {
      setError("Failed to save profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex flex-1 items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-gray-400">Loading profile...</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1 bg-gray-50">
        <div className="mx-auto max-w-3xl px-4 py-8">
          <Button
            variant="ghost"
            size="sm"
            className="mb-6 gap-1"
            asChild
          >
            <Link href="/dashboard">
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Link>
          </Button>

          <h1 className="text-2xl font-bold text-gray-900">Edit Profile</h1>
          <p className="mt-1 text-gray-500">
            Update your coaching profile information.
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {successMessage && (
            <div className="mt-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
              {successMessage}
            </div>
          )}

          <form onSubmit={handleSave} className="mt-6 space-y-6">
            {/* Basic Info */}
            <Card>
              <CardContent className="p-6 space-y-4">
                <h2 className="text-lg font-semibold text-gray-900">
                  Basic Information
                </h2>

                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-gray-700">
                    Display Name
                  </label>
                  <Input value={displayName} disabled className="bg-gray-50" />
                  <p className="text-xs text-gray-400">
                    Name changes require contacting support.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="headline"
                    className="text-sm font-medium text-gray-700"
                  >
                    Headline
                  </label>
                  <Input
                    id="headline"
                    placeholder="e.g., Former D1 Pitcher | 10+ Years Coaching"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-bio"
                    className="text-sm font-medium text-gray-700"
                  >
                    Bio
                  </label>
                  <textarea
                    id="edit-bio"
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
                  <div className="flex items-center justify-center rounded-lg border-2 border-dashed border-gray-300 px-6 py-8 text-center">
                    <div className="flex flex-col items-center">
                      <Upload className="h-6 w-6 text-gray-400" />
                      <p className="mt-2 text-sm text-gray-500">
                        Photo upload coming soon
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-experience"
                    className="text-sm font-medium text-gray-700"
                  >
                    Years Experience
                  </label>
                  <Input
                    id="edit-experience"
                    type="number"
                    value={yearsExperience}
                    onChange={(e) => setYearsExperience(e.target.value)}
                    min="0"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Specialties */}
            <Card>
              <CardContent className="p-6 space-y-4">
                <h2 className="text-lg font-semibold text-gray-900">
                  Specialties
                </h2>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Skills
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {SPECIALTIES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => toggleSpecialty(s)}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                          selectedSpecialties.includes(s)
                            ? "border-primary bg-primary text-white"
                            : "border-gray-300 bg-white text-gray-600 hover:border-primary"
                        )}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Experience Levels
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {EXPERIENCE_LEVELS.map((l) => (
                      <button
                        key={l.value}
                        type="button"
                        onClick={() => toggleLevel(l.value)}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                          selectedLevels.includes(l.value)
                            ? "border-secondary bg-secondary text-white"
                            : "border-gray-300 bg-white text-gray-600 hover:border-secondary"
                        )}
                      >
                        {l.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Age Groups
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {AGE_GROUPS.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => toggleAgeGroup(g)}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                          selectedAgeGroups.includes(g)
                            ? "border-primary bg-primary-50 text-primary"
                            : "border-gray-300 bg-white text-gray-600 hover:border-primary"
                        )}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Certifications */}
            <Card>
              <CardContent className="p-6 space-y-4">
                <h2 className="text-lg font-semibold text-gray-900">
                  Certifications
                </h2>

                {certifications.length > 0 && (
                  <ul className="space-y-2">
                    {certifications.map((cert, i) => (
                      <li
                        key={i}
                        className="flex items-center justify-between rounded-md border border-gray-200 px-3 py-2 text-sm"
                      >
                        <span className="text-gray-700">{cert}</span>
                        <button
                          type="button"
                          onClick={() => removeCertification(i)}
                          className="text-red-500 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="flex gap-2">
                  <Input
                    placeholder="Add certification..."
                    value={newCertification}
                    onChange={(e) => setNewCertification(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCertification();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={addCertification}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Location */}
            <Card>
              <CardContent className="p-6 space-y-4">
                <h2 className="text-lg font-semibold text-gray-900">
                  Location
                </h2>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="edit-city"
                      className="text-sm font-medium text-gray-700"
                    >
                      City
                    </label>
                    <Input
                      id="edit-city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="edit-state"
                      className="text-sm font-medium text-gray-700"
                    >
                      State
                    </label>
                    <Input
                      id="edit-state"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      maxLength={2}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="edit-zip"
                      className="text-sm font-medium text-gray-700"
                    >
                      ZIP Code
                    </label>
                    <Input
                      id="edit-zip"
                      value={zipCode}
                      onChange={(e) => setZipCode(e.target.value)}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Button type="submit" disabled={saving} className="w-full gap-2">
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save Changes
                </>
              )}
            </Button>
          </form>
        </div>
      </main>

      <Footer />
    </div>
  );
}
