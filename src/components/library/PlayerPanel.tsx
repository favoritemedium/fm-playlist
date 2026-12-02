"use client";

import { useEffect } from "react";
import { Bookmark, ChevronUp, Heart, MessageSquare, Play, Share2, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ALLOWED_EMAIL_DOMAIN } from "@/lib/constants";
import { getYouTubeEmbedUrl } from "@/lib/youtube";
import { TrackThumbnail } from "./TrackThumbnail";
import type { Song } from "@/types/song";

interface PlayerPanelProps {
  song: Song;
  autoplay?: boolean;
  continuePlaying: boolean;
  onContinuePlayingChange: (value: boolean) => void;
  onEnded: () => void;
  onLike: (song: Song) => void;
  onBookmark: (song: Song) => void;
  onComments: (song: Song) => void;
  onShare: (song: Song) => void;
  onDelete?: (song: Song) => void;
  isLikePending?: boolean;
  isBookmarkPending?: boolean;
  isLoggedIn: boolean;
  compact?: boolean;
}

export function PlayerPanel({
  song,
  autoplay = false,
  continuePlaying,
  onContinuePlayingChange,
  onEnded,
  onLike,
  onBookmark,
  onComments,
  onShare,
  onDelete,
  isLikePending = false,
  isBookmarkPending = false,
  isLoggedIn,
  compact = false,
}: PlayerPanelProps) {
  const t = useTranslations("videoPlayer");
  const tPlaylist = useTranslations("playlist");
  const tLibrary = useTranslations("library");
  const tSettings = useTranslations("settings");
  const locale = useLocale();

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (!event.origin.match(/^https?:\/\/(www\.)?youtube(-nocookie)?\.com$/)) return;
      try {
        const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (data.event === "infoDelivery" && data.info?.playerState === 0) onEnded();
      } catch {
        // Ignore non-YouTube messages.
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [onEnded, song.id]);

  const title = song.songTitle || tPlaylist("card.untitled");
  const artist = song.artistName || tLibrary("unknownArtist");

  return (
    <Card className="overflow-hidden py-0 shadow-sm">
      <div className="relative aspect-video bg-black">
        <iframe
          key={song.id}
          src={getYouTubeEmbedUrl(song.youtubeVideoId, autoplay)}
          title={t("iframeTitle")}
          className="absolute inset-0 size-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          onLoad={(event) => {
            event.currentTarget.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*");
          }}
        />
      </div>
      <CardContent className={compact ? "p-4" : "p-5"}>
        <Badge variant="secondary" className="mb-3 bg-[color-mix(in_oklch,var(--chart-2)_10%,var(--secondary))] text-[var(--chart-2)]">
          <span className="flex items-end gap-0.5" aria-hidden="true"><span className="h-1.5 w-0.5 bg-current" /><span className="h-3 w-0.5 bg-current" /><span className="h-2 w-0.5 bg-current" /></span>
          {tLibrary("nowPlaying")}
        </Badge>
        <h2 className={`${compact ? "text-lg" : "text-xl"} font-semibold leading-tight tracking-tight`}>{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{artist}</p>
        <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-secondary font-semibold text-foreground">{initials(song.submitterName)}</span>
          <span className="min-w-0">{tPlaylist("card.sharedBy", { name: song.submitterName })} · {formatDate(song.submittedDate, locale)}</span>
        </div>
        {song.submittedVia && <p className="mt-2 text-xs text-muted-foreground">{t("viaAgent", { agent: song.submittedVia })}</p>}
        {song.description && <blockquote className="mt-4 border-l-2 border-[var(--chart-2)] pl-3 text-sm leading-relaxed text-foreground/80">“{song.description}”</blockquote>}
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t pt-4">
          <Button type="button" variant={song.userLiked ? "secondary" : "outline"} className={`h-9 ${song.userLiked ? "text-[var(--chart-2)]" : ""}`} disabled={isLikePending} onClick={() => onLike(song)} aria-pressed={song.userLiked} aria-label={song.userLiked ? t("unlike") : t("like")} title={!isLoggedIn ? t("signInToLike", { domain: ALLOWED_EMAIL_DOMAIN }) : undefined}>
            <Heart className={song.userLiked ? "fill-current" : ""} /> {song.likeCount}
          </Button>
          <Button type="button" variant="outline" className="h-9" onClick={() => onComments(song)} aria-label={`${t("openComments")}: ${title}`}>
            <MessageSquare /> {song.commentCount}
          </Button>
          <Button type="button" variant="ghost" size="icon-lg" className={song.bookmarked ? "text-[var(--chart-2)]" : ""} disabled={isBookmarkPending} onClick={() => onBookmark(song)} aria-label={song.bookmarked ? t("removeSaved") : t("save")} aria-pressed={song.bookmarked}>
            <Bookmark className={song.bookmarked ? "fill-current" : ""} />
          </Button>
          <Button type="button" variant="ghost" size="icon-lg" onClick={() => onShare(song)} aria-label={t("share")} title={t("share")}>
            <Share2 />
          </Button>
          {onDelete && <Button type="button" variant="ghost" size="icon-lg" className="text-destructive" onClick={() => onDelete(song)} aria-label={t("delete")} title={t("delete")}><Trash2 /></Button>}
        </div>
        <div className="mt-3 flex items-center justify-between gap-4 text-xs text-muted-foreground">
          <span>{tSettings("playback.continuePlaying.label")}</span>
          <button
            type="button"
            role="switch"
            aria-checked={continuePlaying}
            aria-label={tSettings("playback.continuePlaying.label")}
            onClick={() => onContinuePlayingChange(!continuePlaying)}
            className={`relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${continuePlaying ? "bg-[var(--chart-2)]" : "bg-input"}`}
          >
            <span className={`absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform ${continuePlaying ? "translate-x-5" : "translate-x-0"}`} />
          </button>
        </div>
      </CardContent>
    </Card>
  );
}

export function MiniPlayer({ song, onOpen }: { song: Song; onOpen: () => void }) {
  const t = useTranslations("library");
  const tPlaylist = useTranslations("playlist");
  const title = song.songTitle || tPlaylist("card.untitled");
  return (
    <div className="fixed inset-x-3 bottom-3 z-40 lg:hidden">
      <div className="mx-auto flex max-w-xl items-center gap-3 rounded-xl border border-white/10 bg-neutral-900 p-2.5 text-white shadow-2xl">
        <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" aria-label={t("openPlayer", { title })}>
          <span className="relative aspect-video w-16 shrink-0 overflow-hidden rounded-md bg-neutral-800"><TrackThumbnail videoId={song.youtubeVideoId} sizes="64px" /></span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold">{title}</span>
            <span className="mt-1 block truncate text-[11px] text-white/60">{song.artistName || t("unknownArtist")} · {song.submitterName}</span>
          </span>
        </button>
        <Button type="button" variant="ghost" size="icon" className="text-white/70 hover:bg-white/10 hover:text-white" onClick={onOpen} aria-label={t("expandPlayer")}><ChevronUp /></Button>
        <Button type="button" size="icon-lg" className="rounded-full bg-[var(--chart-2)] text-white hover:bg-[var(--chart-2)]/85" onClick={onOpen} aria-label={t("playVideo")}><Play className="fill-current" /></Button>
      </div>
    </div>
  );
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function formatDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`));
}
