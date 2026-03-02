"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

const radiusOptions = [
  { value: "5", label: "5 miles" },
  { value: "10", label: "10 miles" },
  { value: "15", label: "15 miles" },
  { value: "25", label: "25 miles" },
  { value: "50", label: "50 miles" },
  { value: "100", label: "100 miles" },
];

const sportOptions = [{ value: "baseball", label: "Baseball" }];

export function HeroSearch() {
  const router = useRouter();
  const [location, setLocation] = React.useState("");
  const [radius, setRadius] = React.useState("25");
  const [sport, setSport] = React.useState("baseball");

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (location) params.set("location", location);
    params.set("radius", radius);
    params.set("sport", sport);
    router.push(`/search?${params.toString()}`);
  }

  return (
    <form onSubmit={handleSearch} className="w-full max-w-3xl">
      <div className="rounded-xl bg-white p-4 shadow-xl sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="hero-location"
              className="text-sm font-medium text-gray-700"
            >
              Location
            </label>
            <Input
              id="hero-location"
              type="text"
              placeholder="Enter your city or zip code"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="hero-radius"
              className="text-sm font-medium text-gray-700"
            >
              Distance
            </label>
            <Select
              id="hero-radius"
              options={radiusOptions}
              value={radius}
              onChange={(e) => setRadius(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="hero-sport"
              className="text-sm font-medium text-gray-700"
            >
              Sport
            </label>
            <Select
              id="hero-sport"
              options={sportOptions}
              value={sport}
              onChange={(e) => setSport(e.target.value)}
            />
          </div>
        </div>

        <Button type="submit" size="lg" className="mt-4 w-full gap-2">
          <Search className="h-5 w-5" />
          Search Coaches
        </Button>
      </div>
    </form>
  );
}
