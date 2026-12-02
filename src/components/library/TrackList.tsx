"use client";

import { Bookmark, Bot, Check, Heart, MessageSquare, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { ALLOWED_EMAIL_DOMAIN } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import type { Song } from "@/types/song";
import { TrackThumbnail } from "./TrackThumbnail";

interface TrackListProps {
  songs: Song[];
  activeId: string | null;
  playedIds: Set<string>;
  pendingLikeSongIds: Set<string>;
  pendingBookmarkSongIds: Set<string>;
  isLoggedIn: boolean;
  onSelect: (song: Song) => void;
  onLike: (song: Song) => void;
  onBookmark: (song: Song) => void;
  onComments: (song: Song) => void;
}

export function TrackList({
  songs,
  activeId,
  playedIds,
  pendingLikeSongIds,
  pendingBookmarkSongIds,
  isLoggedIn,
  onSelect,
  onLike,
  onBookmark,
  onComments,
}: TrackListProps) {
  const t = useTranslations("playlist");
  const tPlayer = useTranslations("videoPlayer");
  const tLibrary = useTranslations("library");

  return (
    <div className="divide-y divide-border/80">
      {songs.map((song) => {
        const active = song.id === activeId;
        const played = playedIds.has(song.id);
        const title = song.songTitle || t("card.untitled");
        const artist = song.artistName || tLibrary("unknownArtist");
        return (
          <div
            key={song.id}
            className={`group relative flex min-h-[76px] items-center gap-1 px-2 py-2 transition-colors sm:px-3 ${active ? "bg-[color-mix(in_oklch,var(--chart-2)_8%,var(--background))] before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-[var(--chart-2)]" : "hover:bg-muted/60"}`}
          >
            <button
              type="button"
              onClick={() => onSelect(song)}
              aria-current={active ? "true" : undefined}
              aria-label={tLibrary(active ? "nowPlayingTrack" : "playTrack", { title, artist })}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="relative aspect-video w-[74px] shrink-0 overflow-hidden rounded-md bg-neutral-900 sm:w-[88px]">
                <TrackThumbnail videoId={song.youtubeVideoId} sizes="(max-width: 640px) 74px, 88px" />
                {active && (
                  <span className="absolute inset-0 grid place-items-center bg-black/30">
                    <span className="grid size-7 place-items-center rounded-full bg-[var(--chart-2)] text-white shadow-lg"><Play className="ml-0.5 size-3.5 fill-current" /></span>
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-[13px] font-semibold text-foreground sm:text-sm">{title}</span>
                  {song.submittedVia && <Bot className="size-3.5 shrink-0 text-muted-foreground" aria-label={t("card.viaAgent", { agent: song.submittedVia })} />}
                  {played && !active && <Check className="size-3.5 shrink-0 text-emerald-600" aria-label={t("view.played")} />}
                </span>
                <span className="mt-1 block truncate text-xs text-muted-foreground">
                  {artist}<span className="lg:hidden"> · {song.submitterName}</span>
                </span>
              </span>
              <span className="hidden w-36 shrink-0 truncate text-xs text-muted-foreground lg:block xl:w-44">
                {t("card.sharedBy", { name: song.submitterName })}
              </span>
            </button>

            <div className="flex shrink-0 items-center gap-0.5">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className={`size-9 ${song.userLiked ? "text-[var(--chart-2)]" : "text-muted-foreground"}`}
                disabled={pendingLikeSongIds.has(song.id)}
                onClick={() => onLike(song)}
                aria-label={song.userLiked ? tPlayer("unlike") : tPlayer("like")}
                aria-pressed={song.userLiked}
                title={!isLoggedIn ? tPlayer("signInToLike", { domain: ALLOWED_EMAIL_DOMAIN }) : undefined}
              >
                <Heart className={song.userLiked ? "fill-current" : ""} />
                <span className="sr-only">{song.likeCount}</span>
              </Button>
              <span className="-ml-1 w-4 text-left text-[11px] text-muted-foreground">{song.likeCount}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="hidden size-9 text-muted-foreground sm:inline-flex"
                onClick={() => onComments(song)}
                aria-label={`${tPlayer("openComments")}: ${title}`}
              >
                <MessageSquare />
              </Button>
              <span className="-ml-1 hidden w-4 text-left text-[11px] text-muted-foreground sm:block">{song.commentCount}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className={`size-9 ${song.bookmarked ? "text-[var(--chart-2)]" : "text-muted-foreground sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"}`}
                disabled={pendingBookmarkSongIds.has(song.id)}
                onClick={() => onBookmark(song)}
                aria-label={song.bookmarked ? t("card.removeSaved") : t("card.save")}
                aria-pressed={song.bookmarked}
              >
                <Bookmark className={song.bookmarked ? "fill-current" : ""} />
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
