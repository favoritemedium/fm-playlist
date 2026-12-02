"use client";

import { Activity, Heart, MessageSquare, Music2, Play, Sparkles, Trophy, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { TrackThumbnail } from "./TrackThumbnail";
import type { ActivityItem, Song } from "@/types/song";

export function ActivityFeed({ items, songs, status = "ready", onSelect }: {
  items: ActivityItem[];
  songs: Song[];
  status?: "loading" | "ready" | "error";
  onSelect: (song: Song) => void;
}) {
  const t = useTranslations("activity");
  const tLibrary = useTranslations("library");
  const locale = useLocale();
  if (status !== "loading" && !items.length) {
    return <EmptyPanel icon={Activity} title={t("title")} description={status === "error" ? t("unavailable") : t("empty")} />;
  }

  return (
    <Card className="overflow-hidden py-0 shadow-sm">
      <div className="flex items-center justify-between border-b px-5 py-4">
        <div><h2 className="text-base font-semibold">{t("title")}</h2><p className="mt-0.5 text-xs text-muted-foreground">{tLibrary("activityDescription")}</p></div>
        <Badge variant="secondary" className="gap-1.5"><span className="size-1.5 rounded-full bg-emerald-500" /> {t("livePulse")}</Badge>
      </div>
      {status === "loading" ? <p className="p-5 text-sm text-muted-foreground" role="status">{tLibrary("loading")}</p> : (
        <div className="divide-y">
          {items.map((item) => {
            const song = songs.find((candidate) => candidate.id === item.songId);
            const Icon = item.type === "like" ? Heart : item.type === "comment" || item.type === "reply" ? MessageSquare : Music2;
            return (
              <button key={item.id} type="button" disabled={!song} onClick={() => song && onSelect(song)} className="group flex w-full items-center gap-4 px-4 py-4 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-default sm:px-5">
                <span className={`grid size-9 shrink-0 place-items-center rounded-full ${item.type === "like" ? "bg-[color-mix(in_oklch,var(--chart-2)_10%,var(--background))] text-[var(--chart-2)]" : "bg-secondary text-foreground"}`}><Icon className={`size-4 ${item.type === "like" ? "fill-current" : ""}`} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm leading-relaxed group-hover:text-[var(--chart-2)]">{t(item.type, { name: item.actorName, title: item.songTitle || t("untitled") })}</span>
                  <time className="mt-1 block text-xs text-muted-foreground">{new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(item.occurredAt))}</time>
                </span>
                {song && <Play className="size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />}
              </button>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export function RecapPanel({ songs, onSelect }: { songs: Song[]; onSelect: (song: Song) => void }) {
  const t = useTranslations("recap");
  const tLibrary = useTranslations("library");
  if (!songs.length) return <EmptyPanel icon={Sparkles} title={t("title")} description={tLibrary("emptyRecap")} />;

  const likes = songs.reduce((sum, song) => sum + song.likeCount, 0);
  const comments = songs.reduce((sum, song) => sum + song.commentCount, 0);
  const contributors = new Map<string, { name: string; count: number; likes: number }>();
  songs.forEach((song) => {
    const current = contributors.get(song.submitterName) || { name: song.submitterName, count: 0, likes: 0 };
    current.count += 1;
    current.likes += song.likeCount;
    contributors.set(song.submitterName, current);
  });
  const leaderboard = [...contributors.values()].sort((a, b) => b.count - a.count || b.likes - a.likes).slice(0, 5);
  const topTrack = [...songs].sort((a, b) => b.likeCount - a.likeCount)[0];
  const maxShares = Math.max(...leaderboard.map((entry) => entry.count), 1);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={Music2} label={t("tracks")} value={songs.length} />
        <Stat icon={Users} label={t("contributors")} value={contributors.size} />
        <Stat icon={Heart} label={t("likes")} value={likes} />
        <Stat icon={MessageSquare} label={t("comments")} value={comments} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="py-0 shadow-sm"><CardContent className="p-5">
          <div className="flex items-center gap-2"><Trophy className="size-4 text-amber-500" /><h2 className="text-sm font-semibold">{t("topTrackLabel")}</h2></div>
          <button type="button" onClick={() => onSelect(topTrack)} className="group mt-4 flex w-full items-center gap-4 rounded-xl border bg-muted/30 p-3 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg bg-neutral-900 sm:w-40"><TrackThumbnail videoId={topTrack.youtubeVideoId} sizes="160px" /><span className="absolute inset-0 grid place-items-center bg-black/15"><span className="grid size-9 place-items-center rounded-full bg-[var(--chart-2)] text-white"><Play className="ml-0.5 size-4 fill-current" /></span></span></span>
            <span className="min-w-0"><span className="line-clamp-2 text-sm font-semibold group-hover:text-[var(--chart-2)]">{topTrack.songTitle || t("untitled")}</span><span className="mt-1 block truncate text-xs text-muted-foreground">{topTrack.artistName || tLibrary("unknownArtist")}</span><span className="mt-3 flex items-center gap-1 text-xs font-medium text-[var(--chart-2)]"><Heart className="size-3.5 fill-current" /> {t("likeCount", { count: topTrack.likeCount })}</span></span>
          </button>
        </CardContent></Card>
        <Card className="py-0 shadow-sm"><CardContent className="p-5"><h2 className="text-sm font-semibold">{t("topSubmitters")}</h2><div className="mt-4 space-y-4">
          {leaderboard.map((entry, index) => <div key={entry.name}><div className="flex items-center gap-3 text-xs"><span className="w-4 text-muted-foreground">{index + 1}</span><span className="min-w-0 flex-1 truncate font-medium">{entry.name}</span><span className="text-muted-foreground">{t("submissionCount", { count: entry.count })}</span></div><div className="ml-7 mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-[var(--chart-2)]" style={{ width: `${Math.max(12, (entry.count / maxShares) * 100)}%` }} /></div></div>)}
        </div></CardContent></Card>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value }: { icon: typeof Music2; label: string; value: number }) {
  return <Card className="py-0 shadow-sm"><CardContent className="flex items-center gap-3 p-4"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[color-mix(in_oklch,var(--chart-2)_9%,var(--background))] text-[var(--chart-2)]"><Icon className="size-4" /></span><span><span className="block text-xl font-semibold tracking-tight">{value}</span><span className="block text-xs text-muted-foreground">{label}</span></span></CardContent></Card>;
}

function EmptyPanel({ icon: Icon, title, description }: { icon: typeof Activity; title: string; description: string }) {
  return <Card className="border-dashed py-0 shadow-none"><CardContent className="grid place-items-center px-5 py-16 text-center"><span className="grid size-11 place-items-center rounded-full bg-secondary"><Icon className="size-5 text-muted-foreground" /></span><h2 className="mt-4 text-base font-semibold">{title}</h2><p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p></CardContent></Card>;
}
