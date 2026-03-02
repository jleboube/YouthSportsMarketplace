"use client";

import * as React from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  MapPin,
  SlidersHorizontal,
  Search,
  Loader2,
  ChevronLeft,
  ChevronRight,
  X,
  Info,
} from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { CoachCard } from "@/components/search/coach-card";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { CoachProfile } from "@/types";

const radiusOptions = [
  { value: "5", label: "5 miles" },
  { value: "10", label: "10 miles" },
  { value: "15", label: "15 miles" },
  { value: "25", label: "25 miles" },
  { value: "50", label: "50 miles" },
  { value: "100", label: "100 miles" },
];

const sportOptions = [{ value: "baseball", label: "Baseball" }];

const skillFocusOptions = [
  "Hitting",
  "Pitching",
  "Catching",
  "Fielding",
  "Base Running",
  "Strength & Conditioning",
];

const experienceLevelOptions = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
  { value: "all_levels", label: "All Levels" },
];

const ageGroupOptions = [
  "6-8",
  "9-10",
  "11-12",
  "13-14",
  "High School",
  "College",
  "Adult",
];

const PAGE_SIZE = 12;

interface SearchResponse {
  coaches: (CoachProfile & { distance?: number })[];
  total: number;
  page: number;
  pageSize: number;
}

function SearchContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const location = searchParams.get("location") ?? "";
  const radius = searchParams.get("radius") ?? "25";
  const sport = searchParams.get("sport") ?? "baseball";
  const lat = searchParams.get("lat") ?? "";
  const lng = searchParams.get("lng") ?? "";

  const [searchLocation, setSearchLocation] = React.useState(location);
  const [searchRadius, setSearchRadius] = React.useState(radius);
  const [searchSport, setSearchSport] = React.useState(sport);

  const [coaches, setCoaches] = React.useState<
    (CoachProfile & { distance?: number })[]
  >([]);
  const [totalResults, setTotalResults] = React.useState(0);
  const [currentPage, setCurrentPage] = React.useState(1);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const [selectedSkills, setSelectedSkills] = React.useState<string[]>([]);
  const [priceMin, setPriceMin] = React.useState("");
  const [priceMax, setPriceMax] = React.useState("");
  const [ratingFilter, setRatingFilter] = React.useState<string>("");
  const [selectedLevels, setSelectedLevels] = React.useState<string[]>([]);
  const [selectedAgeGroups, setSelectedAgeGroups] = React.useState<string[]>(
    []
  );

  const hasCoordinates = lat !== "" && lng !== "";

  const fetchCoaches = React.useCallback(
    async (page: number) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (hasCoordinates) {
          params.set("lat", lat);
          params.set("lng", lng);
          params.set("radius", searchRadius);
        }
        params.set("sport", searchSport);
        params.set("page", page.toString());
        params.set("pageSize", PAGE_SIZE.toString());
        if (priceMin) params.set("priceMin", priceMin);
        if (priceMax) params.set("priceMax", priceMax);
        if (ratingFilter) params.set("minRating", ratingFilter);

        const data = await api.get<SearchResponse>(
          `/v1/coaches/search?${params.toString()}`
        );
        setCoaches(data.coaches ?? []);
        setTotalResults(data.total ?? 0);
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : typeof err === "object" &&
                err !== null &&
                "message" in err
              ? String((err as { message: string }).message)
              : "Failed to load coaches. Please try again.";
        setError(message);
        setCoaches([]);
        setTotalResults(0);
      } finally {
        setLoading(false);
      }
    },
    [hasCoordinates, lat, lng, searchRadius, searchSport, priceMin, priceMax, ratingFilter]
  );

  React.useEffect(() => {
    fetchCoaches(currentPage);
  }, [fetchCoaches, currentPage]);

  React.useEffect(() => {
    document.title = "Find Coaches - CoachConnect";
  }, []);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchLocation) params.set("location", searchLocation);
    params.set("radius", searchRadius);
    params.set("sport", searchSport);
    if (lat) params.set("lat", lat);
    if (lng) params.set("lng", lng);
    router.push(`/search?${params.toString()}`);
    setCurrentPage(1);
  }

  function toggleSkill(skill: string) {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  }

  function toggleLevel(level: string) {
    setSelectedLevels((prev) =>
      prev.includes(level) ? prev.filter((l) => l !== level) : [...prev, level]
    );
  }

  function toggleAgeGroup(group: string) {
    setSelectedAgeGroups((prev) =>
      prev.includes(group)
        ? prev.filter((g) => g !== group)
        : [...prev, group]
    );
  }

  function clearFilters() {
    setSelectedSkills([]);
    setPriceMin("");
    setPriceMax("");
    setRatingFilter("");
    setSelectedLevels([]);
    setSelectedAgeGroups([]);
  }

  const hasActiveFilters =
    selectedSkills.length > 0 ||
    priceMin !== "" ||
    priceMax !== "" ||
    ratingFilter !== "" ||
    selectedLevels.length > 0 ||
    selectedAgeGroups.length > 0;

  const filteredCoaches = React.useMemo(() => {
    let result = coaches;

    if (selectedSkills.length > 0) {
      result = result.filter((coach) =>
        coach.sports.some((s) =>
          s.specialties.some((sp) => selectedSkills.includes(sp))
        )
      );
    }

    if (selectedLevels.length > 0) {
      result = result.filter((coach) =>
        coach.sports.some((s) => selectedLevels.includes(s.skillLevel))
      );
    }

    if (selectedAgeGroups.length > 0) {
      result = result.filter((coach) =>
        coach.sports.some((s) =>
          s.ageGroups.some((ag) => selectedAgeGroups.includes(ag))
        )
      );
    }

    if (ratingFilter) {
      const minRating = parseFloat(ratingFilter);
      result = result.filter((coach) => coach.rating >= minRating);
    }

    if (priceMin || priceMax) {
      result = result.filter((coach) => {
        const activePrices = coach.sessionTypes
          .filter((st) => st.isActive)
          .map((st) => st.price);
        if (activePrices.length === 0) return false;
        const min = Math.min(...activePrices);
        const max = Math.max(...activePrices);
        if (priceMin && max < parseFloat(priceMin)) return false;
        if (priceMax && min > parseFloat(priceMax)) return false;
        return true;
      });
    }

    return result;
  }, [
    coaches,
    selectedSkills,
    selectedLevels,
    selectedAgeGroups,
    ratingFilter,
    priceMin,
    priceMax,
  ]);

  const totalPages = Math.ceil(totalResults / PAGE_SIZE);

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1">
        {/* Search Header */}
        <div className="border-b border-gray-200 bg-white px-4 py-6">
          <form
            onSubmit={handleSearch}
            className="mx-auto max-w-7xl"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1.5">
                <label
                  htmlFor="search-location"
                  className="text-sm font-medium text-gray-700"
                >
                  Location
                </label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <Input
                    id="search-location"
                    type="text"
                    placeholder="Enter your city or zip code"
                    value={searchLocation}
                    onChange={(e) => setSearchLocation(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              <div className="w-full space-y-1.5 sm:w-40">
                <label
                  htmlFor="search-radius"
                  className="text-sm font-medium text-gray-700"
                >
                  Distance
                </label>
                <Select
                  id="search-radius"
                  options={radiusOptions}
                  value={searchRadius}
                  onChange={(e) => setSearchRadius(e.target.value)}
                />
              </div>

              <div className="w-full space-y-1.5 sm:w-40">
                <label
                  htmlFor="search-sport"
                  className="text-sm font-medium text-gray-700"
                >
                  Sport
                </label>
                <Select
                  id="search-sport"
                  options={sportOptions}
                  value={searchSport}
                  onChange={(e) => setSearchSport(e.target.value)}
                />
              </div>

              <Button type="submit" className="gap-2">
                <Search className="h-4 w-4" />
                Search
              </Button>
            </div>
          </form>
        </div>

        {/* Location note */}
        {searchLocation && !hasCoordinates && (
          <div className="border-b border-blue-100 bg-blue-50 px-4 py-3">
            <div className="mx-auto flex max-w-7xl items-center gap-2 text-sm text-blue-700">
              <Info className="h-4 w-4 shrink-0" />
              <p>
                Enter coordinates for location-based search or browse all
                coaches. Location autocomplete is not yet available.
              </p>
            </div>
          </div>
        )}

        {/* Content */}
        <div className="mx-auto max-w-7xl px-4 py-8">
          <div className="flex flex-col gap-8 lg:flex-row">
            {/* Filter Toggle - Mobile */}
            <div className="lg:hidden">
              <Button
                variant="outline"
                className="w-full gap-2"
                onClick={() => setFiltersOpen(!filtersOpen)}
              >
                <SlidersHorizontal className="h-4 w-4" />
                Filters
                {hasActiveFilters && (
                  <Badge variant="default" className="ml-1">
                    Active
                  </Badge>
                )}
              </Button>
            </div>

            {/* Filter Sidebar */}
            <aside
              className={cn(
                "w-full lg:block lg:w-64",
                filtersOpen ? "block" : "hidden"
              )}
            >
              <div className="rounded-lg border border-gray-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                    <SlidersHorizontal className="h-4 w-4" />
                    Filters
                  </div>
                  {hasActiveFilters && (
                    <button
                      onClick={clearFilters}
                      className="flex items-center gap-1 text-xs text-primary hover:underline"
                    >
                      <X className="h-3 w-3" />
                      Clear all
                    </button>
                  )}
                </div>

                <div className="mt-4 space-y-6">
                  {/* Skill Focus */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700">
                      Skill Focus
                    </h4>
                    <div className="mt-2 space-y-2">
                      {skillFocusOptions.map((skill) => (
                        <label
                          key={skill}
                          className="flex items-center gap-2 text-sm text-gray-600"
                        >
                          <input
                            type="checkbox"
                            checked={selectedSkills.includes(skill)}
                            onChange={() => toggleSkill(skill)}
                            className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary/50"
                          />
                          {skill}
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Price Range */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700">
                      Price Range
                    </h4>
                    <div className="mt-2 flex items-center gap-2">
                      <Input
                        type="number"
                        placeholder="Min"
                        value={priceMin}
                        onChange={(e) => setPriceMin(e.target.value)}
                        className="h-8 text-xs"
                        min="0"
                      />
                      <span className="text-gray-400">-</span>
                      <Input
                        type="number"
                        placeholder="Max"
                        value={priceMax}
                        onChange={(e) => setPriceMax(e.target.value)}
                        className="h-8 text-xs"
                        min="0"
                      />
                    </div>
                  </div>

                  {/* Rating */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700">
                      Minimum Rating
                    </h4>
                    <div className="mt-2 space-y-2">
                      {[
                        { value: "3", label: "3+ Stars" },
                        { value: "4", label: "4+ Stars" },
                        { value: "4.5", label: "4.5+ Stars" },
                      ].map((option) => (
                        <label
                          key={option.value}
                          className="flex items-center gap-2 text-sm text-gray-600"
                        >
                          <input
                            type="radio"
                            name="rating"
                            value={option.value}
                            checked={ratingFilter === option.value}
                            onChange={(e) => setRatingFilter(e.target.value)}
                            className="h-4 w-4 border-gray-300 text-primary focus:ring-primary/50"
                          />
                          {option.label}
                        </label>
                      ))}
                      {ratingFilter && (
                        <button
                          onClick={() => setRatingFilter("")}
                          className="text-xs text-primary hover:underline"
                        >
                          Clear rating filter
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Experience Level */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700">
                      Experience Level
                    </h4>
                    <div className="mt-2 space-y-2">
                      {experienceLevelOptions.map((level) => (
                        <label
                          key={level.value}
                          className="flex items-center gap-2 text-sm text-gray-600"
                        >
                          <input
                            type="checkbox"
                            checked={selectedLevels.includes(level.value)}
                            onChange={() => toggleLevel(level.value)}
                            className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary/50"
                          />
                          {level.label}
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Age Group */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700">
                      Age Group
                    </h4>
                    <div className="mt-2 space-y-2">
                      {ageGroupOptions.map((group) => (
                        <label
                          key={group}
                          className="flex items-center gap-2 text-sm text-gray-600"
                        >
                          <input
                            type="checkbox"
                            checked={selectedAgeGroups.includes(group)}
                            onChange={() => toggleAgeGroup(group)}
                            className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary/50"
                          />
                          {group}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </aside>

            {/* Results */}
            <div className="flex-1">
              <div className="mb-4 flex items-center justify-between">
                <h1 className="text-xl font-semibold text-gray-900">
                  {loading
                    ? "Searching..."
                    : `${filteredCoaches.length} Coach${filteredCoaches.length !== 1 ? "es" : ""} Found`}
                </h1>
                <div className="flex items-center gap-2">
                  {sport && (
                    <Badge variant="outline">
                      {sport.charAt(0).toUpperCase() + sport.slice(1)}
                    </Badge>
                  )}
                  {location && (
                    <Badge variant="outline">
                      {location} ({radius} mi)
                    </Badge>
                  )}
                </div>
              </div>

              {/* Loading */}
              {loading && (
                <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-200 bg-white px-8 py-16 text-center">
                  <Loader2 className="h-10 w-10 animate-spin text-primary" />
                  <p className="mt-4 text-sm text-gray-500">
                    Searching for coaches...
                  </p>
                </div>
              )}

              {/* Error */}
              {!loading && error && (
                <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-red-200 bg-red-50 px-8 py-16 text-center">
                  <Search className="h-12 w-12 text-red-300" />
                  <h2 className="mt-4 text-lg font-semibold text-gray-900">
                    Something went wrong
                  </h2>
                  <p className="mt-2 max-w-md text-sm text-gray-500">
                    {error}
                  </p>
                  <Button
                    className="mt-4"
                    variant="outline"
                    onClick={() => fetchCoaches(currentPage)}
                  >
                    Try Again
                  </Button>
                </div>
              )}

              {/* Empty State */}
              {!loading && !error && filteredCoaches.length === 0 && (
                <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-200 bg-white px-8 py-16 text-center">
                  <Search className="h-12 w-12 text-gray-300" />
                  <h2 className="mt-4 text-lg font-semibold text-gray-900">
                    No coaches found
                  </h2>
                  <p className="mt-2 max-w-md text-sm text-gray-500">
                    {hasActiveFilters
                      ? "No coaches match your current filters. Try adjusting or clearing your filters."
                      : "No coaches found for your search criteria. Try a different location or sport."}
                  </p>
                  {hasActiveFilters && (
                    <Button
                      className="mt-4"
                      variant="outline"
                      onClick={clearFilters}
                    >
                      Clear Filters
                    </Button>
                  )}
                </div>
              )}

              {/* Results Grid */}
              {!loading && !error && filteredCoaches.length > 0 && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {filteredCoaches.map((coach) => (
                      <CoachCard
                        key={coach.id}
                        coach={coach}
                        distance={coach.distance}
                      />
                    ))}
                  </div>

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="mt-8 flex items-center justify-center gap-4">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={currentPage <= 1}
                        onClick={() => setCurrentPage((p) => p - 1)}
                        className="gap-1"
                      >
                        <ChevronLeft className="h-4 w-4" />
                        Previous
                      </Button>
                      <span className="text-sm text-gray-500">
                        Page {currentPage} of {totalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={currentPage >= totalPages}
                        onClick={() => setCurrentPage((p) => p + 1)}
                        className="gap-1"
                      >
                        Next
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default function SearchPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen flex-col">
          <Header />
          <main className="flex flex-1 items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm text-gray-400">Loading search...</p>
            </div>
          </main>
          <Footer />
        </div>
      }
    >
      <SearchContent />
    </React.Suspense>
  );
}
