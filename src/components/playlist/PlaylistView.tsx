"use client";

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import Image from "next/image";
import { SignInButton, SignOutButton } from "@clerk/nextjs";
import { useLocale, useTranslations } from "next-intl";
import { Activity, AlertTriangle, Bell, Bot, Check, ChevronLeft, ChevronRight, Globe2, LibraryBig, ListFilter, ListMusic, LogOut, MessageSquare, Music2, Plus, Search, Settings2, SlidersHorizontal, Sparkles, UserRound, X } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { GoogleIcon } from "@/components/ui/GoogleIcon";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ActivityFeed, RecapPanel } from "@/components/library/LibraryPanels";
import { MiniPlayer, PlayerPanel } from "@/components/library/PlayerPanel";
import { TrackList } from "@/components/library/TrackList";
import { AddTrackDialog } from "./AddTrackDialog";
import { AgentAccessDialog } from "./AgentAccessDialog";
import { DeleteSongDialog } from "./DeleteSongDialog";
import { EngagementDialog } from "./EngagementDialog";
import { useEngagementEvents } from "./useEngagementEvents";
import { songMatchesMonthYearFilter, usePlaylistFiltering, type PlaylistSortMode, type PlaylistViewMode } from "./usePlaylistFiltering";
import { locales, type Locale } from "@/i18n/config";
import { ALL_FILTER_VALUE, ALLOWED_EMAIL_DOMAIN, getCurrentMonth, getCurrentYear, isAllFilterValue , type PlaylistFilterValue } from "@/lib/constants";
import { updateLikerInCache } from "@/lib/likers-cache";
import type { ActivityItem, AppNotification, Song, SongEngagementEvent, SongEngagementSummary } from "@/types/song";

const LIBRARY_PAGE_SIZE = 10;
const LANGUAGE_NAMES: Record<Locale, string> = { en: "English", ko: "한국어", id: "Bahasa Indonesia", si: "සිංහල", ta: "தமிழ்", vi: "Tiếng Việt" };

interface PlaylistViewProps {
  initialSongs: Song[];
  user?: {
    id?: string;
    name?: string;
    picture?: string;
    email?: string;
  } | null;
  isForbidden?: boolean;
}

interface SummaryResponse {
  summary: SongEngagementSummary;
}

const AUTOPLAY_STORAGE_KEY = "fm-playlist-autoplay-enabled";
const CONTINUE_PLAYING_STORAGE_KEY = "fm-playlist-continue-playing-enabled";
const PLAYED_SONGS_STORAGE_KEY = "fm-playlist-played-songs";

export function PlaylistView({ initialSongs, user, isForbidden = false }: PlaylistViewProps) {
  const [songs, setSongs] = useState<Song[]>(initialSongs);
  const [selectedYear, setSelectedYear] = useState<PlaylistFilterValue>(
    getCurrentYear()
  );
  const [selectedMonth, setSelectedMonth] = useState<PlaylistFilterValue>(
    getCurrentMonth()
  );
  const [sortMode, setSortMode] = useState<PlaylistSortMode>("newest");
  const [viewMode, setViewMode] = useState<PlaylistViewMode>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [playedSongIds, setPlayedSongIds] = useState<Set<string>>(() => new Set());
  const [activeVideo, setActiveVideo] = useState<Song | null>(null);
  const [engagementSongId, setEngagementSongId] = useState<string | null>(null);
  const [songPendingDeletion, setSongPendingDeletion] = useState<Song | null>(null);
  const [agentAccessOpen, setAgentAccessOpen] = useState(false);
  const agentAccessReturnFocusRef = useRef<HTMLButtonElement | null>(null);
  const [pendingLikeSongIds, setPendingLikeSongIds] = useState<Set<string>>(
    () => new Set()
  );
  const [pendingBookmarkSongIds, setPendingBookmarkSongIds] = useState<Set<string>>(() => new Set());
  const [engagementError, setEngagementError] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [urlStateReady, setUrlStateReady] = useState(false);
  const [requestedSongId, setRequestedSongId] = useState<string | null>(null);
  const [autoplayEnabled, setAutoplayEnabled] = useState(false);
  const [continuePlaying, setContinuePlaying] = useState(false);
  const [shouldAutoplayActiveVideo, setShouldAutoplayActiveVideo] =
    useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [authPromptOpen, setAuthPromptOpen] = useState(false);
  const [mobilePlayerOpen, setMobilePlayerOpen] = useState(false);
  const [tab, setTab] = useState("playlist");
  const [page, setPage] = useState(1);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [activityStatus, setActivityStatus] = useState<"loading" | "ready" | "error">("loading");
  const t = useTranslations("playlist");
  const tEngagement = useTranslations("engagement");
  const tHome = useTranslations("home");
  const tAuth = useTranslations("auth");
  const tLibrary = useTranslations("library");
  const tSettings = useTranslations("settings");
  const locale = useLocale() as Locale;
  const isLoggedIn = Boolean(user) && !isForbidden;

  const { filteredSongs } = usePlaylistFiltering({
    songs,
    searchQuery,
    selectedYear,
    selectedMonth,
    sortMode,
    viewMode,
    playedSongIds,
    currentUserId: user?.id,
  });

  const pageCount = Math.max(1, Math.ceil(filteredSongs.length / LIBRARY_PAGE_SIZE));

  useEffect(() => {
    try {
      const savedAutoplay = window.localStorage.getItem(AUTOPLAY_STORAGE_KEY);
      if (savedAutoplay !== null) {
        setAutoplayEnabled(savedAutoplay === "true");
      }
      const savedContinuePlaying = window.localStorage.getItem(CONTINUE_PLAYING_STORAGE_KEY);
      if (savedContinuePlaying !== null) {
        setContinuePlaying(savedContinuePlaying === "true");
      }
      const savedPlayedSongs = window.localStorage.getItem(PLAYED_SONGS_STORAGE_KEY);
      if (savedPlayedSongs) {
        const parsed = JSON.parse(savedPlayedSongs) as unknown;
        if (Array.isArray(parsed)) {
          setPlayedSongIds(new Set(parsed.filter((id): id is string => typeof id === "string")));
        }
      }
    } catch {
      // Ignore unavailable localStorage, such as private browsing restrictions.
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const yearParam = params.get("year");
    const monthParam = params.get("month");
    const year = Number(yearParam);
    const month = Number(monthParam);
    if (yearParam === ALL_FILTER_VALUE || (yearParam?.trim() && Number.isInteger(year) && year >= 2000 && year <= 2100)) {
      setSelectedYear(yearParam === ALL_FILTER_VALUE ? ALL_FILTER_VALUE : year);
    }
    if (monthParam === ALL_FILTER_VALUE || (monthParam?.trim() && Number.isInteger(month) && month >= 1 && month <= 12)) {
      setSelectedMonth(monthParam === ALL_FILTER_VALUE ? ALL_FILTER_VALUE : month);
    }
    const sort = params.get("sort");
    if (sort === "newest" || sort === "most-liked") setSortMode(sort);
    const view = params.get("view");
    if (["all", "saved", "mine", "played", "unplayed"].includes(view || "")) {
      setViewMode(view as PlaylistViewMode);
    }
    if (params.get("search")) setSearchQuery(params.get("search") || "");
    setRequestedSongId(params.get("song"));
    setUrlStateReady(true);
  }, []);

  useEffect(() => {
    if (!urlStateReady) return;
    const params = new URLSearchParams();
    params.set("year", selectedYear.toString());
    params.set("month", selectedMonth.toString());
    if (sortMode !== "newest") params.set("sort", sortMode);
    if (viewMode !== "all") params.set("view", viewMode);
    if (searchQuery.trim()) params.set("search", searchQuery.trim());
    if (activeVideo?.id || requestedSongId) params.set("song", activeVideo?.id || requestedSongId || "");
    window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
  }, [activeVideo?.id, requestedSongId, searchQuery, selectedMonth, selectedYear, sortMode, urlStateReady, viewMode]);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      return;
    }
    fetch("/api/notifications")
      .then((response) => response.json() as Promise<{ notifications?: AppNotification[] }>)
      .then((data) => setNotifications(data.notifications || []))
      .catch(() => undefined);
  }, [user]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/activity", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Activity unavailable");
        return response.json() as Promise<{ activity?: ActivityItem[] }>;
      })
      .then((data) => { setActivity(data.activity || []); setActivityStatus("ready"); })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setActivityStatus("error");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => { setPage(1); }, [searchQuery, selectedMonth, selectedYear, sortMode, viewMode]);
  useEffect(() => { if (page > pageCount) setPage(pageCount); }, [page, pageCount]);

  useEffect(() => {
    if (!requestedSongId) return;
    const requested = songs.find((song) => song.id === requestedSongId);
    if (requested) {
      const params = new URLSearchParams(window.location.search);
      if (!params.has("year")) setSelectedYear(requested.year);
      if (!params.has("month")) setSelectedMonth(requested.month);
      setActiveVideo(requested);
      setRequestedSongId(null);
    }
  }, [requestedSongId, songs]);

  // Auto-select first video when filter changes
  const currentActive = useMemo(() => {
    if (activeVideo) {
      const visibleActive = filteredSongs.find((s) => s.id === activeVideo.id);
      if (visibleActive) return visibleActive;
    }
    return filteredSongs[0] || null;
  }, [filteredSongs, activeVideo]);

  const periodSongs = useMemo(
    () => songs.filter((song) => songMatchesMonthYearFilter(song, selectedYear, selectedMonth)),
    [songs, selectedMonth, selectedYear]
  );
  const archivePeriods = useMemo(() => {
    const months = new Map<string, { year: number; month: number }>();
    songs.forEach((song) => months.set(`${song.year}-${song.month}`, { year: song.year, month: song.month }));
    months.set(`${getCurrentYear()}-${getCurrentMonth()}`, { year: getCurrentYear(), month: getCurrentMonth() });
    const sortedMonths = [...months.values()].sort((a, b) => a.year - b.year || a.month - b.month);
    const years = [...new Set(songs.map((song) => song.year).concat(getCurrentYear()))].sort((a, b) => b - a);
    return { months: sortedMonths, years };
  }, [songs]);
  const periodLabel = useMemo(() => {
    if (isAllFilterValue(selectedYear)) return tLibrary("allTime");
    if (isAllFilterValue(selectedMonth)) return String(selectedYear);
    return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(selectedYear, selectedMonth - 1, 1)));
  }, [locale, selectedMonth, selectedYear, tLibrary]);
  const periodValue = `${selectedYear}:${selectedMonth}`;
  const periodIndex = archivePeriods.months.findIndex((period) => period.year === selectedYear && period.month === selectedMonth);
  const contributorCount = new Set(periodSongs.map((song) => song.submitterName)).size;
  const visibleSongs = filteredSongs.slice((page - 1) * LIBRARY_PAGE_SIZE, page * LIBRARY_PAGE_SIZE);

  const engagementSong = useMemo(() => {
    if (!engagementSongId) return null;
    return songs.find((song) => song.id === engagementSongId) ?? null;
  }, [engagementSongId, songs]);

  const applyEngagementSummary = useCallback(
    (summary: SongEngagementSummary) => {
      setSongs((currentSongs) =>
        currentSongs.map((song) =>
          song.id === summary.songId
            ? song.likeCount === summary.likeCount &&
              song.commentCount === summary.commentCount &&
              song.userLiked === summary.userLiked
              ? song
              : {
                ...song,
                likeCount: summary.likeCount,
                commentCount: summary.commentCount,
                userLiked: summary.userLiked,
              }
            : song
        )
      );
    },
    []
  );

  const applyEngagementEvent = useCallback(
    (event: SongEngagementEvent) => {
      if (event.type === "song_engagement_updated") {
        setSongs((currentSongs) =>
          currentSongs.map((song) => {
            if (song.id !== event.songId) return song;

            const userLiked =
              event.actorUserId &&
              event.actorUserId === user?.id &&
              typeof event.actorLiked === "boolean"
                ? event.actorLiked
                : song.userLiked;

            return {
              ...song,
              likeCount: event.likeCount,
              commentCount: event.commentCount,
              userLiked,
            };
          })
        );
        return;
      }

      const notification: AppNotification = {
        id: Number(`${event.commentId}`),
        type: event.notificationType || "comment",
        songId: event.songId,
        commentId: event.commentId,
        songTitle: null,
        actorName: event.commenterName,
        createdAt: event.createdAt,
        readAt: null,
      };

      setNotifications((current) => {
        if (current.some((item) => item.commentId === notification.commentId && item.songId === notification.songId)) return current;
        return [notification, ...current].slice(0, 3);
      });
    },
    [user?.id]
  );

  useEngagementEvents(user ? applyEngagementEvent : null);

  const setBookmarkPending = useCallback((songId: string, pending: boolean) => {
    setPendingBookmarkSongIds((current) => {
      const next = new Set(current);
      if (pending) next.add(songId);
      else next.delete(songId);
      return next;
    });
  }, []);

  const handleBookmarkToggle = useCallback(async (song: Song) => {
    if (!isLoggedIn) {
      if (!user) setAuthPromptOpen(true);
      return;
    }
    if (pendingBookmarkSongIds.has(song.id)) return;
    const nextBookmarked = !song.bookmarked;
    setSongs((current) => current.map((item) => item.id === song.id ? { ...item, bookmarked: nextBookmarked } : item));
    setBookmarkPending(song.id, true);
    try {
      const response = await fetch(`/api/songs/${song.id}/bookmark`, { method: nextBookmarked ? "POST" : "DELETE" });
      if (!response.ok) throw new Error(t("errors.failedToSave"));
    } catch (error) {
      setSongs((current) => current.map((item) => item.id === song.id ? { ...item, bookmarked: song.bookmarked } : item));
      setEngagementError(error instanceof Error ? error.message : t("errors.failedToSave"));
    } finally {
      setBookmarkPending(song.id, false);
    }
  }, [isLoggedIn, pendingBookmarkSongIds, setBookmarkPending, t, user]);

  const setLikePending = useCallback((songId: string, pending: boolean) => {
    setPendingLikeSongIds((current) => {
      const next = new Set(current);
      if (pending) {
        next.add(songId);
      } else {
        next.delete(songId);
      }
      return next;
    });
  }, []);

  const handleLikeToggle = useCallback(
    async (song: Song) => {
      if (!isLoggedIn) {
        if (!user) setAuthPromptOpen(true);
        return;
      }
      if (pendingLikeSongIds.has(song.id)) return;

      const nextLiked = !song.userLiked;
      const previousSummary: SongEngagementSummary = {
        songId: song.id,
        likeCount: song.likeCount,
        commentCount: song.commentCount,
        userLiked: song.userLiked,
      };

      applyEngagementSummary({
        ...previousSummary,
        likeCount: Math.max(0, song.likeCount + (nextLiked ? 1 : -1)),
        userLiked: nextLiked,
      });

      if (user) {
        updateLikerInCache(
          song.id,
          {
            id: user.id || "",
            name: user.name || "",
            email: user.email || "",
            picture: user.picture || null,
          },
          nextLiked
        );
      }

      setLikePending(song.id, true);
      setEngagementError(null);

      try {
        const response = await fetch(`/api/songs/${song.id}/likes`, {
          method: nextLiked ? "POST" : "DELETE",
        });
        const data = (await response.json()) as unknown;

        if (!response.ok) {
          const message =
            data &&
            typeof data === "object" &&
            "error" in data &&
            typeof data.error === "string"
              ? data.error
              : "Failed to update like";
          throw new Error(message);
        }

        applyEngagementSummary((data as SummaryResponse).summary);
      } catch (err) {
        applyEngagementSummary(previousSummary);
        if (user) {
          updateLikerInCache(
            song.id,
            {
              id: user.id || "",
              name: user.name || "",
              email: user.email || "",
              picture: user.picture || null,
            },
            !nextLiked
          );
        }
        setEngagementError(
          err instanceof Error ? err.message : tEngagement("errors.failedToUpdateLike")
        );
      } finally {
        setLikePending(song.id, false);
      }
    },
    [applyEngagementSummary, isLoggedIn, pendingLikeSongIds, setLikePending, user, tEngagement]
  );

  useEffect(() => {
    if (!activeVideo) return;

    const activeVideoIsVisible = filteredSongs.some(
      (song) => song.id === activeVideo.id
    );

    if (!activeVideoIsVisible) {
      setShouldAutoplayActiveVideo(false);
    }
  }, [activeVideo, filteredSongs]);

  const handleAutoplayToggle = useCallback(() => {
    setAutoplayEnabled((currentValue) => {
      const nextValue = !currentValue;
      try {
        window.localStorage.setItem(
          AUTOPLAY_STORAGE_KEY,
          nextValue ? "true" : "false"
        );
      } catch {
        // Ignore unavailable localStorage, such as private browsing restrictions.
      }
      return nextValue;
    });
  }, []);

  const handleContinuePlayingToggle = useCallback(() => {
    setContinuePlaying((currentValue) => {
      const nextValue = !currentValue;
      try {
        window.localStorage.setItem(
          CONTINUE_PLAYING_STORAGE_KEY,
          nextValue ? "true" : "false"
        );
      } catch {
        // Ignore unavailable localStorage, such as private browsing restrictions.
      }
      return nextValue;
    });
  }, []);

  const handleVideoEnd = useCallback(() => {
    if (!continuePlaying || filteredSongs.length === 0) return;

    const currentIndex = filteredSongs.findIndex(
      (song) => song.id === currentActive?.id
    );

    if (currentIndex !== -1 && currentIndex + 1 < filteredSongs.length) {
      const nextSong = filteredSongs[currentIndex + 1];
      setActiveVideo(nextSong);
      setShouldAutoplayActiveVideo(true);
    }
  }, [continuePlaying, filteredSongs, currentActive]);


  const handleSongSelect = useCallback(
    (song: Song) => {
      setActiveVideo(song);
      setShouldAutoplayActiveVideo(autoplayEnabled);
      if (window.matchMedia("(max-width: 1023px)").matches) setMobilePlayerOpen(true);
      setPlayedSongIds((current) => {
        if (current.has(song.id)) return current;
        const next = new Set(current).add(song.id);
        try {
          window.localStorage.setItem(PLAYED_SONGS_STORAGE_KEY, JSON.stringify(Array.from(next).slice(-200)));
        } catch {
          // Ignore unavailable localStorage.
        }
        return next;
      });
    },
    [autoplayEnabled]
  );

  const handleTrackAdded = useCallback((song: Song) => {
    setSongs((prev) => [song, ...prev]);
    setSelectedYear(song.year);
    setSelectedMonth(song.month);
    setViewMode("all");
    setSearchQuery("");
    setTab("playlist");
    setPage(1);
    setActiveVideo(song);
    setShouldAutoplayActiveVideo(false);
  }, []);

  const handleDeleteSong = useCallback(
    async (song: Song) => {
      let message = t("errors.failedToDelete");
      try {
        const response = await fetch(`/api/songs/${song.id}`, { method: "DELETE" });
        if (!response.ok) {
          const data = (await response.json().catch(() => null)) as { error?: string } | null;
          if (data?.error) message = data.error;
          throw new Error(message);
        }
      } catch (error) {
        throw error instanceof Error ? error : new Error(message);
      }

      setSongs((current) => current.filter((item) => item.id !== song.id));
      setActiveVideo((current) => (current?.id === song.id ? null : current));
      setEngagementSongId((current) => (current === song.id ? null : current));
      setShareNotice(t("songDeleted"));
      window.setTimeout(() => setShareNotice(null), 2500);
    },
    [t]
  );

  const handleOpenEngagement = useCallback((song: Song) => {
    setEngagementSongId(song.id);
  }, []);

  const handleShare = useCallback(async (song: Song) => {
    const url = new URL(window.location.href);
    url.searchParams.set("song", song.id);
    try {
      if (navigator.share) await navigator.share({ title: song.songTitle || "FM Playlist", url: url.toString() });
      else await navigator.clipboard.writeText(url.toString());
      setShareNotice(t("shareCopied"));
      window.setTimeout(() => setShareNotice(null), 2500);
    } catch {
      // Ignore cancelled native shares.
    }
  }, [t]);

  const handleNotificationOpen = useCallback(
    (notification: AppNotification) => {
      const song = songs.find((item) => item.id === notification.songId);
      if (!song) return;

      setSelectedYear(song.year);
      setSelectedMonth(song.month);
      setActiveVideo(song);
      setShouldAutoplayActiveVideo(false);
      setEngagementSongId(song.id);
      void fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: notification.id }),
      });
      setNotifications((current) =>
        current.filter((item) => item.id !== notification.id)
      );
    },
    [songs]
  );

  const dismissNotification = useCallback((notificationId: number) => {
    void fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: notificationId }),
    });
    setNotifications((current) =>
      current.filter((notification) => notification.id !== notificationId)
    );
  }, []);

  const handlePeriodChange = useCallback((value: string) => {
    const [year, month] = value.split(":");
    setSelectedYear(year === ALL_FILTER_VALUE ? ALL_FILTER_VALUE : Number(year));
    setSelectedMonth(month === ALL_FILTER_VALUE ? ALL_FILTER_VALUE : Number(month));
    setActiveVideo(null);
    setShouldAutoplayActiveVideo(false);
    setMobilePlayerOpen(false);
  }, []);

  const movePeriod = useCallback((direction: -1 | 1) => {
    const next = archivePeriods.months[periodIndex + direction];
    if (next) handlePeriodChange(`${next.year}:${next.month}`);
  }, [archivePeriods.months, handlePeriodChange, periodIndex]);

  const selectFromPanel = useCallback((song: Song) => {
    setSelectedYear(song.year);
    setSelectedMonth(song.month);
    setViewMode("all");
    setSearchQuery("");
    setTab("playlist");
    setPage(1);
    handleSongSelect(song);
  }, [handleSongSelect]);

  const changeLanguage = useCallback((nextLocale: Locale) => {
    document.cookie = `NEXT_LOCALE=${nextLocale}; path=/; max-age=31536000; SameSite=Lax`;
    window.location.reload();
  }, []);

  const player = currentActive ? (
    <PlayerPanel
      song={currentActive}
      autoplay={shouldAutoplayActiveVideo && activeVideo?.id === currentActive.id}
      continuePlaying={continuePlaying}
      onContinuePlayingChange={(value) => { if (value !== continuePlaying) handleContinuePlayingToggle(); }}
      onEnded={handleVideoEnd}
      onLike={handleLikeToggle}
      onBookmark={handleBookmarkToggle}
      onComments={handleOpenEngagement}
      onShare={handleShare}
      onDelete={user?.id && !isForbidden && currentActive.submitterUserId === user.id ? setSongPendingDeletion : undefined}
      isLikePending={pendingLikeSongIds.has(currentActive.id)}
      isBookmarkPending={pendingBookmarkSongIds.has(currentActive.id)}
      isLoggedIn={isLoggedIn}
    />
  ) : null;

  return (
      <div className="fm-library min-h-screen bg-[#fafafa] pb-28 text-foreground lg:pb-0">
        <header className="sticky top-0 z-30 border-b bg-white/95 backdrop-blur-lg">
          <div className="mx-auto flex h-16 max-w-[1380px] items-center gap-3 px-4 sm:gap-6 sm:px-6 lg:px-8">
            <a href="#library-browser" className="flex shrink-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={tLibrary("home")}>
              <Image src="/images/fm_logo_short.svg" alt="" width={39} height={36} priority className="h-9 w-[39px] shrink-0" />
              <span className="hidden text-[17px] font-bold tracking-[-0.03em] min-[400px]:inline">FM Playlist</span>
            </a>
            <Tabs value={tab} onValueChange={setTab} className="hidden lg:block">
              <TabsList variant="line" className="h-16 gap-6">
                <TabsTrigger value="playlist" className="px-0 after:-bottom-[-22px]">{tLibrary("playlist")}</TabsTrigger>
                <TabsTrigger value="activity" className="px-0 after:-bottom-[-22px]">{tLibrary("activity")}</TabsTrigger>
                <TabsTrigger value="recap" className="px-0 after:-bottom-[-22px]">{tLibrary("recap")}</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
              <Button type="button" className="h-9 bg-[var(--chart-2)] px-3 text-white hover:bg-[var(--chart-2)]/90 sm:px-4" onClick={() => setShareOpen(true)}><Plus /><span className="sm:hidden">{tLibrary("share")}</span><span className="hidden sm:inline">{tLibrary("shareTrack")}</span></Button>
              {isLoggedIn && <DropdownMenu>
                <DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon" className="relative" aria-label={tLibrary("notifications")}><Bell />{notifications.length > 0 && <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-[var(--chart-2)] text-[9px] text-white">{Math.min(notifications.length, 9)}</span>}</Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-2">
                  <DropdownMenuLabel>{tLibrary("notifications")}</DropdownMenuLabel><DropdownMenuSeparator />
                  {notifications.length === 0 ? <p className="px-2 py-5 text-center text-xs text-muted-foreground">{tLibrary("noNotifications")}</p> : notifications.map((notification) => (
                    <div key={notification.id} className="flex items-start gap-1 rounded-md hover:bg-muted">
                      <DropdownMenuItem className="min-w-0 flex-1 items-start py-2.5" onSelect={() => handleNotificationOpen(notification)}><MessageSquare className="mt-0.5 shrink-0 text-[var(--chart-2)]" /><span className="min-w-0 text-xs font-medium">{notification.type === "reply" ? t("notification.newReply", { name: notification.actorName }) : t("notification.newComment", { name: notification.actorName })}</span></DropdownMenuItem>
                      <Button type="button" variant="ghost" size="icon-sm" className="mt-1 shrink-0" onClick={() => dismissNotification(notification.id)} aria-label={t("notification.dismissNotification")}><X /></Button>
                    </div>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button ref={agentAccessReturnFocusRef} type="button" variant="ghost" size="icon" className="rounded-full" aria-label={tLibrary("accountSettings")}>
                    {user?.picture ? <Image src={user.picture} alt="" width={32} height={32} className="size-8 rounded-full object-cover" /> : <span className="grid size-8 place-items-center rounded-full bg-secondary text-xs font-semibold">{user?.name ? user.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() : <UserRound className="size-4" />}</span>}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64 p-1.5">
                  <DropdownMenuLabel className="px-2 py-2"><span className="block truncate text-sm text-foreground">{user?.name || tLibrary("guest")}</span>{user?.email && <span className="mt-0.5 block truncate font-normal">{user.email}</span>}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="flex items-center gap-2"><Settings2 className="size-3.5" /> {tSettings("playback.sectionTitle")}</DropdownMenuLabel>
                  <DropdownMenuCheckboxItem checked={autoplayEnabled} onCheckedChange={() => handleAutoplayToggle()} onSelect={(event) => event.preventDefault()}>{tSettings("playback.autoPlay.label")}</DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem checked={continuePlaying} onCheckedChange={() => handleContinuePlayingToggle()} onSelect={(event) => event.preventDefault()}>{tSettings("playback.continuePlaying.label")}</DropdownMenuCheckboxItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger><Globe2 /> {tSettings("language.sectionTitle")} <span className="ml-auto text-xs uppercase text-muted-foreground">{locale}</span></DropdownMenuSubTrigger>
                    <DropdownMenuSubContent className="w-52"><DropdownMenuRadioGroup value={locale} onValueChange={(value) => changeLanguage(value as Locale)}>{locales.map((code) => <DropdownMenuRadioItem key={code} value={code}>{LANGUAGE_NAMES[code]}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup></DropdownMenuSubContent>
                  </DropdownMenuSub>
                  {isLoggedIn && <DropdownMenuItem onSelect={() => setAgentAccessOpen(true)}><Bot /> {tSettings("agentAccess")}</DropdownMenuItem>}
                  <DropdownMenuItem asChild><a href="/agent-api.md" target="_blank" rel="noreferrer"><ListMusic /> {tLibrary("agentApiGuide")}</a></DropdownMenuItem>
                  <DropdownMenuSeparator />
                  {user ? <SignOutButton><DropdownMenuItem variant="destructive"><LogOut /> {tAuth("signOut")}</DropdownMenuItem></SignOutButton> : <SignInButton forceRedirectUrl="/" signUpForceRedirectUrl="/"><DropdownMenuItem><GoogleIcon className="size-4" /> {tAuth("signIn")}</DropdownMenuItem></SignInButton>}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1380px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {isForbidden && <Alert variant="destructive" className="mb-5 flex items-start gap-3 border-destructive/30 bg-destructive/5"><AlertTriangle className="mt-0.5 size-4" /><div><AlertTitle>{tHome("auth.notAllowedTitle")}</AlertTitle><AlertDescription>{tHome("auth.notAllowedDescription", { domain: ALLOWED_EMAIL_DOMAIN })}</AlertDescription></div></Alert>}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{tLibrary("communityPlaylist")}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2 sm:gap-3">
                <h1 className="text-3xl font-semibold tracking-[-0.04em] sm:text-[34px]">{periodLabel}</h1>
                <div className="flex items-center gap-1 pt-1"><Button type="button" variant="outline" size="icon-sm" className="size-8" disabled={periodIndex <= 0} onClick={() => movePeriod(-1)} aria-label={tLibrary("previousMonth")}><ChevronLeft /></Button><Button type="button" variant="outline" size="icon-sm" className="size-8" disabled={periodIndex < 0 || periodIndex >= archivePeriods.months.length - 1} onClick={() => movePeriod(1)} aria-label={tLibrary("nextMonth")}><ChevronRight /></Button></div>
                <Select value={periodValue} onValueChange={handlePeriodChange}>
                  <SelectTrigger className="h-8 w-auto min-w-32" aria-label={tLibrary("archivePeriod")}><SelectValue /></SelectTrigger>
                  <SelectContent align="start" className="max-h-80">
                    <SelectItem value={`${ALL_FILTER_VALUE}:${ALL_FILTER_VALUE}`}>{tLibrary("allTime")}</SelectItem>
                    {archivePeriods.years.map((year) => <SelectItem key={`year-${year}`} value={`${year}:${ALL_FILTER_VALUE}`}>{tLibrary("allOfYear", { year })}</SelectItem>)}
                    {[...archivePeriods.months].reverse().map((period) => <SelectItem key={`${period.year}-${period.month}`} value={`${period.year}:${period.month}`}>{new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(period.year, period.month - 1, 1)))}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{tLibrary("periodStats", { tracks: periodSongs.length, contributors: contributorCount })}</p>
            </div>
            <div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex"><LibraryBig className="size-4" /> {tLibrary("tagline")}</div>
          </div>

          <Tabs value={tab} onValueChange={setTab} className="mt-5 lg:hidden"><TabsList variant="line" className="w-full justify-start gap-6 border-b"><TabsTrigger value="playlist" className="flex-none px-0"><ListMusic /> {tLibrary("playlist")}</TabsTrigger><TabsTrigger value="activity" className="flex-none px-0"><Activity /> {tLibrary("activity")}</TabsTrigger><TabsTrigger value="recap" className="flex-none px-0"><Sparkles /> {tLibrary("recap")}</TabsTrigger></TabsList></Tabs>

          <Tabs value={tab} onValueChange={setTab} className="mt-5">
            <TabsContent value="playlist" className="mt-0">
              <div id="library-browser" className="grid scroll-mt-24 items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(340px,0.85fr)] xl:grid-cols-[minmax(0,1.5fr)_minmax(380px,0.8fr)]">
                <section className="min-w-0 overflow-hidden rounded-xl border bg-white shadow-sm" aria-label={tLibrary("trackList", { period: periodLabel })}>
                  <div className="space-y-3 border-b p-3 sm:p-4">
                    <div className="flex gap-2"><div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder={t("search.placeholder")} aria-label={t("search.ariaLabel")} className="h-10 bg-muted/40 pl-9 pr-9" />{searchQuery && <Button type="button" variant="ghost" size="icon-sm" className="absolute right-1 top-1 size-8" onClick={() => setSearchQuery("")} aria-label={t("search.clearAriaLabel")}><X /></Button>}</div>
                      <DropdownMenu><DropdownMenuTrigger asChild><Button type="button" variant="outline" size="icon" className="relative size-10 shrink-0" aria-label={tLibrary("filterSort")}><SlidersHorizontal />{viewMode === "played" || viewMode === "unplayed" ? <span className="absolute right-1 top-1 size-1.5 rounded-full bg-[var(--chart-2)]" /> : null}</Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-56 p-1.5">
                        <DropdownMenuLabel className="flex items-center gap-2"><ListFilter /> {tLibrary("listeningProgress")}</DropdownMenuLabel><DropdownMenuRadioGroup value={viewMode === "played" || viewMode === "unplayed" ? viewMode : "all"} onValueChange={(value) => setViewMode(value as PlaylistViewMode)}><DropdownMenuRadioItem value="all">{t("view.all")}</DropdownMenuRadioItem><DropdownMenuRadioItem value="unplayed">{t("view.unplayed")}</DropdownMenuRadioItem><DropdownMenuRadioItem value="played">{t("view.played")}</DropdownMenuRadioItem></DropdownMenuRadioGroup>
                        <DropdownMenuSeparator /><DropdownMenuLabel>{t("sort.ariaLabel")}</DropdownMenuLabel><DropdownMenuRadioGroup value={sortMode} onValueChange={(value) => setSortMode(value as PlaylistSortMode)}><DropdownMenuRadioItem value="newest">{t("sort.newest")}</DropdownMenuRadioItem><DropdownMenuRadioItem value="most-liked">{t("sort.mostLiked")}</DropdownMenuRadioItem></DropdownMenuRadioGroup>
                      </DropdownMenuContent></DropdownMenu>
                    </div>
                    <div className="flex items-center justify-between gap-3"><div className="flex rounded-lg bg-muted p-1" role="group" aria-label={t("view.ariaLabel")}>{(["all", "saved", "mine"] as const).map((value) => <button key={value} type="button" onClick={() => setViewMode(value)} aria-pressed={viewMode === value} className={`h-7 rounded-md px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${viewMode === value ? "bg-foreground text-background shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>{t(`viewShort.${value}`)}</button>)}</div><span className="text-xs text-muted-foreground">{sortMode === "newest" ? t("sort.newest") : t("sort.mostLiked")}</span></div>
                  </div>
                  {visibleSongs.length ? <TrackList songs={visibleSongs} activeId={currentActive?.id || null} playedIds={playedSongIds} pendingLikeSongIds={pendingLikeSongIds} pendingBookmarkSongIds={pendingBookmarkSongIds} isLoggedIn={isLoggedIn} onSelect={handleSongSelect} onLike={handleLikeToggle} onBookmark={handleBookmarkToggle} onComments={handleOpenEngagement} /> : <div className="grid place-items-center px-5 py-16 text-center"><span className="grid size-11 place-items-center rounded-full bg-secondary"><Music2 className="size-5 text-muted-foreground" /></span><h2 className="mt-4 text-base font-semibold">{periodSongs.length ? t("empty.noMatchingTitle") : t("empty.noTracksTitle")}</h2><p className="mt-1 max-w-xs text-sm text-muted-foreground">{periodSongs.length ? t("empty.noMatchingDescription") : t("empty.noTracksDescription")}</p>{periodSongs.length ? <Button type="button" variant="outline" className="mt-4" onClick={() => { setSearchQuery(""); setViewMode("all"); }}>{tLibrary("clearFilters")}</Button> : <Button type="button" className="mt-4 bg-[var(--chart-2)] text-white" onClick={() => setShareOpen(true)}><Plus /> {tLibrary("shareTrack")}</Button>}</div>}
                  {filteredSongs.length > LIBRARY_PAGE_SIZE && <div className="flex items-center justify-between border-t px-4 py-3"><p className="text-xs text-muted-foreground">{tLibrary("showing", { from: (page - 1) * LIBRARY_PAGE_SIZE + 1, to: Math.min(page * LIBRARY_PAGE_SIZE, filteredSongs.length), total: filteredSongs.length })}</p><div className="flex items-center gap-1"><Button type="button" variant="outline" size="sm" className="h-8" disabled={page === 1} onClick={() => setPage((current) => current - 1)}><ChevronLeft /><span className="hidden sm:inline">{tLibrary("previous")}</span></Button><span className="px-2 text-xs text-muted-foreground">{page} / {pageCount}</span><Button type="button" variant="outline" size="sm" className="h-8" disabled={page === pageCount} onClick={() => setPage((current) => current + 1)}><span className="hidden sm:inline">{tLibrary("next")}</span><ChevronRight /></Button></div></div>}
                </section>
                <aside className="sticky top-24 hidden lg:block" aria-label={tLibrary("selectedPlayer")}>{player}</aside>
              </div>
            </TabsContent>
            <TabsContent value="activity" className="mt-0"><ActivityFeed items={activity} songs={songs} status={activityStatus} onSelect={selectFromPanel} /></TabsContent>
            <TabsContent value="recap" className="mt-0"><RecapPanel songs={periodSongs} onSelect={selectFromPanel} /></TabsContent>
          </Tabs>
          <footer className="mt-8 flex flex-col gap-2 border-t pt-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between"><p>{tLibrary("footer")}</p><p>{periodSongs.length} {t("footer.track", { count: periodSongs.length })} · {periodLabel}</p></footer>
        </main>

        {currentActive && <MiniPlayer song={currentActive} onOpen={() => setMobilePlayerOpen(true)} />}
        <Dialog open={mobilePlayerOpen} onOpenChange={setMobilePlayerOpen}><DialogContent className="max-h-[94vh] overflow-y-auto p-0 sm:max-w-2xl lg:hidden"><DialogHeader className="sr-only"><DialogTitle>{tLibrary("nowPlaying")}</DialogTitle><DialogDescription>{tLibrary("mobilePlayerDescription")}</DialogDescription></DialogHeader>{currentActive && <PlayerPanel song={currentActive} autoplay continuePlaying={continuePlaying} onContinuePlayingChange={(value) => { if (value !== continuePlaying) handleContinuePlayingToggle(); }} onEnded={handleVideoEnd} onLike={handleLikeToggle} onBookmark={handleBookmarkToggle} onComments={handleOpenEngagement} onShare={handleShare} onDelete={user?.id && !isForbidden && currentActive.submitterUserId === user.id ? setSongPendingDeletion : undefined} isLikePending={pendingLikeSongIds.has(currentActive.id)} isBookmarkPending={pendingBookmarkSongIds.has(currentActive.id)} isLoggedIn={isLoggedIn} compact />}</DialogContent></Dialog>

        <AddTrackDialog open={shareOpen} onOpenChange={setShareOpen} onTrackAdded={handleTrackAdded} isLoggedIn={isLoggedIn} />
        <AgentAccessDialog open={agentAccessOpen} onOpenChange={setAgentAccessOpen} returnFocusRef={agentAccessReturnFocusRef} />
        <DeleteSongDialog song={songPendingDeletion} onOpenChange={(open) => { if (!open) setSongPendingDeletion(null); }} onConfirm={handleDeleteSong} />
        <EngagementDialog song={engagementSong} open={Boolean(engagementSong)} isLikePending={engagementSong ? pendingLikeSongIds.has(engagementSong.id) : false} isLoggedIn={isLoggedIn} onOpenChange={(open) => { if (!open) setEngagementSongId(null); }} onLikeToggle={handleLikeToggle} onSummaryChange={applyEngagementSummary} />
        <Dialog open={authPromptOpen} onOpenChange={setAuthPromptOpen}><DialogContent className="bg-white sm:max-w-sm"><DialogHeader><DialogTitle>{tLibrary("signInTitle")}</DialogTitle><DialogDescription>{tHome("signInPrompt", { domain: ALLOWED_EMAIL_DOMAIN })}</DialogDescription></DialogHeader><SignInButton forceRedirectUrl="/" signUpForceRedirectUrl="/"><Button variant="outline" className="h-10 w-full"><GoogleIcon className="size-4" /> {tAuth("signIn")}</Button></SignInButton></DialogContent></Dialog>

        <div className="pointer-events-none fixed inset-x-4 top-20 z-[70] flex justify-center" aria-live="polite">{(engagementError || shareNotice) && <div className={`pointer-events-auto flex max-w-lg items-center gap-2 rounded-full px-4 py-2.5 text-xs font-medium shadow-xl ${engagementError ? "bg-destructive text-white" : "bg-neutral-900 text-white"}`}>{!engagementError && <Check className="size-3.5 text-emerald-400" />}{engagementError || shareNotice}<button type="button" className="ml-1 rounded-full p-0.5 hover:bg-white/10" onClick={() => { setEngagementError(null); setShareNotice(null); }} aria-label={t("notification.dismissNotification")}><X className="size-3" /></button></div>}</div>
      </div>

  );
}
