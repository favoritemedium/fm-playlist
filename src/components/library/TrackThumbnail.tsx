"use client";

import { useState } from "react";
import Image from "next/image";
import { Music2 } from "lucide-react";
import { getYouTubeThumbnailUrl } from "@/lib/youtube";

export function TrackThumbnail({
  videoId,
  sizes,
  unavailable = false,
}: {
  videoId: string;
  sizes: string;
  unavailable?: boolean;
}) {
  const [failedId, setFailedId] = useState<string | null>(null);
  const showFallback = unavailable || failedId === videoId;

  if (showFallback) {
    return (
      <span className="absolute inset-0 grid place-items-center bg-neutral-800 text-white/50" aria-label="Video thumbnail unavailable">
        <Music2 className="size-5" />
      </span>
    );
  }

  return (
    <Image
      src={getYouTubeThumbnailUrl(videoId)}
      alt=""
      fill
      sizes={sizes}
      className="object-cover"
      unoptimized
      onError={() => setFailedId(videoId)}
    />
  );
}
