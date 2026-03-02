"use client";

import { StarRating } from "@/components/reviews/star-rating";
import { Card, CardContent } from "@/components/ui/card";
import { MessageSquare } from "lucide-react";
import type { Review } from "@/types";

interface ReviewCardProps {
  review: Review;
  reviewerName?: string;
}

export function ReviewCard({ review, reviewerName }: ReviewCardProps) {
  const formattedDate = new Date(review.createdAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-50 text-sm font-semibold text-primary">
              {reviewerName
                ? reviewerName
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .toUpperCase()
                    .slice(0, 2)
                : "U"}
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-900">
                {reviewerName ?? "Anonymous"}
              </p>
              <p className="text-xs text-gray-400">{formattedDate}</p>
            </div>
          </div>
          <StarRating rating={review.rating} size="sm" />
        </div>

        {review.title && (
          <h4 className="mt-3 text-sm font-semibold text-gray-900">
            {review.title}
          </h4>
        )}

        <p className="mt-2 text-sm leading-relaxed text-gray-600">
          {review.comment}
        </p>

        {review.coachResponse && (
          <div className="mt-4 rounded-lg bg-gray-50 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-gray-700">
              <MessageSquare className="h-3.5 w-3.5" />
              Coach Response
            </div>
            <p className="mt-2 text-sm text-gray-600">{review.coachResponse}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
