"use client";

import Link from "next/link";
import { MapPin, CheckCircle, Shield } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StarRating } from "@/components/reviews/star-rating";
import { cn } from "@/lib/utils";
import type { CoachProfile } from "@/types";

interface CoachCardProps {
  coach: CoachProfile;
  distance?: number;
}

const avatarColors = [
  "bg-blue-500",
  "bg-green-500",
  "bg-purple-500",
  "bg-orange-500",
  "bg-pink-500",
  "bg-teal-500",
  "bg-indigo-500",
  "bg-rose-500",
];

function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return avatarColors[Math.abs(hash) % avatarColors.length] ?? "bg-blue-500";
}

function getInitials(firstName: string, lastName: string): string {
  return `${firstName[0] ?? ""}${lastName[0] ?? ""}`.toUpperCase();
}

function getPriceRange(coach: CoachProfile): string {
  const activeSessionTypes = coach.sessionTypes.filter((st) => st.isActive);
  if (activeSessionTypes.length === 0) return "Contact for pricing";
  const prices = activeSessionTypes.map((st) => st.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  if (min === max) return `$${min}/session`;
  return `$${min}-$${max}/session`;
}

export function CoachCard({ coach, distance }: CoachCardProps) {
  const displayName = `${coach.user.firstName} ${coach.user.lastName}`;
  const initials = getInitials(coach.user.firstName, coach.user.lastName);
  const bgColor = getAvatarColor(displayName);

  return (
    <Card className="transition-shadow hover:shadow-md">
      <CardContent className="p-5">
        <div className="flex items-start gap-4">
          <div
            className={cn(
              "flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white",
              bgColor
            )}
          >
            {initials}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-base font-semibold text-gray-900">
                {displayName}
              </h3>
              {coach.backgroundCheckStatus === "approved" && (
                <CheckCircle
                  className="h-4 w-4 shrink-0 text-green-500"
                  aria-label="Verified coach"
                />
              )}
            </div>

            <div className="mt-1 flex flex-wrap gap-1.5">
              {coach.sports.map((sport) => (
                <Badge key={sport.sportId} variant="outline" className="text-xs">
                  {sport.sportName}
                </Badge>
              ))}
              {coach.sports
                .flatMap((s) => s.specialties)
                .slice(0, 3)
                .map((specialty) => (
                  <Badge
                    key={specialty}
                    variant="secondary"
                    className="text-xs"
                  >
                    {specialty}
                  </Badge>
                ))}
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between">
          <StarRating
            rating={coach.rating}
            size="sm"
            showCount
            count={coach.reviewCount}
          />
          {coach.backgroundCheckStatus === "approved" && (
            <div className="flex items-center gap-1 text-xs text-green-600">
              <Shield className="h-3.5 w-3.5" />
              <span>Background Checked</span>
            </div>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between text-sm">
          <span className="font-semibold text-primary">
            {getPriceRange(coach)}
          </span>
          {distance !== undefined && (
            <span className="flex items-center gap-1 text-gray-400">
              <MapPin className="h-3.5 w-3.5" />
              {distance.toFixed(1)} miles away
            </span>
          )}
          {distance === undefined && coach.location && (
            <span className="flex items-center gap-1 text-gray-400">
              <MapPin className="h-3.5 w-3.5" />
              {coach.location.city}, {coach.location.state}
            </span>
          )}
        </div>

        <Button asChild className="mt-4 w-full" variant="outline">
          <Link href={`/coaches/${coach.id}`}>View Profile</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
