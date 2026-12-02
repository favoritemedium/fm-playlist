"use client";

import { useEffect, useRef, useState } from "react";
import { SignInButton } from "@clerk/nextjs";
import { Check, Clipboard, Loader2, Music2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GoogleIcon } from "@/components/ui/GoogleIcon";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TrackThumbnail } from "@/components/library/TrackThumbnail";
import { ALLOWED_EMAIL_DOMAIN } from "@/lib/constants";
import { SONG_DESCRIPTION_MAX_LENGTH, YOUTUBE_URL_MAX_LENGTH } from "@/lib/song-limits";
import { extractYouTubeId } from "@/lib/youtube";
import type { Song } from "@/types/song";

interface TrackPreview {
  videoId: string;
  thumbnailUrl: string;
  title: string | null;
  artistName: string | null;
  available: boolean;
  duplicate: { id: string; title: string | null; artistName: string | null; submitterName: string } | null;
  youtubeUrl: string;
}

interface AddTrackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTrackAdded: (song: Song) => void;
  isLoggedIn: boolean;
}

export function AddTrackDialog({ open, onOpenChange, onTrackAdded, isLoggedIn }: AddTrackDialogProps) {
  const t = useTranslations("addTrack");
  const tAuth = useTranslations("auth");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto bg-white p-0 sm:max-w-xl max-sm:top-auto max-sm:bottom-0 max-sm:max-w-none max-sm:translate-y-0 max-sm:rounded-b-none">
        <DialogHeader className="p-5 pb-1">
          <DialogTitle className="text-2xl font-semibold tracking-tight">{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {!isLoggedIn ? (
          <div className="m-5 mt-3 rounded-xl border bg-muted/30 p-6 text-center">
            <p className="text-sm leading-relaxed text-muted-foreground">{t("signInToAddTrack", { domain: ALLOWED_EMAIL_DOMAIN })}</p>
            <SignInButton forceRedirectUrl="/" signUpForceRedirectUrl="/">
              <Button variant="outline" className="mt-4 h-10 bg-white"><GoogleIcon className="size-4" /> {tAuth("signIn")}</Button>
            </SignInButton>
          </div>
        ) : open && <AddTrackForm onTrackAdded={onTrackAdded} onOpenChange={onOpenChange} />}
      </DialogContent>
    </Dialog>
  );
}

function AddTrackForm({ onTrackAdded, onOpenChange }: { onTrackAdded: (song: Song) => void; onOpenChange: (open: boolean) => void }) {
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [description, setDescription] = useState("");
  const [preview, setPreview] = useState<TrackPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const requestId = useRef(0);
  const t = useTranslations("addTrack");
  const tLibrary = useTranslations("library");

  useEffect(() => {
    const normalizedUrl = youtubeUrl.trim();
    const currentRequest = ++requestId.current;
    setPreview(null);
    setAllowDuplicate(false);
    setError(null);
    if (!normalizedUrl) {
      setLoading(false);
      return;
    }
    if (!extractYouTubeId(normalizedUrl)) {
      setLoading(false);
      setError(t("errors.invalidUrl"));
      return;
    }

    setLoading(true);
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/youtube/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ youtubeUrl: normalizedUrl }),
          signal: controller.signal,
        });
        const data = (await response.json()) as Omit<TrackPreview, "youtubeUrl"> & { error?: string };
        if (!response.ok || !data.videoId) throw new Error(data.error || t("errors.failedToPreview"));
        if (requestId.current === currentRequest) setPreview({ ...data, youtubeUrl: normalizedUrl });
      } catch (requestError) {
        if (!controller.signal.aborted && requestId.current === currentRequest) {
          setError(requestError instanceof Error ? requestError.message : t("errors.failedToPreview"));
        }
      } finally {
        if (requestId.current === currentRequest) setLoading(false);
      }
    }, 450);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [youtubeUrl, t]);

  async function pasteFromClipboard() {
    try {
      const value = await navigator.clipboard.readText();
      if (value) setYoutubeUrl(value);
    } catch {
      setError(t("errors.clipboardBlocked"));
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!preview || preview.youtubeUrl !== youtubeUrl.trim() || loading || submitting || (preview.duplicate && !allowDuplicate)) return;
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/songs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ youtubeUrl: youtubeUrl.trim(), description: description.trim(), allowDuplicate }),
      });
      const data = (await response.json()) as Song & { error?: string };
      if (!response.ok) throw new Error(data.error || t("errors.failedToAdd"));
      if (!data.id) throw new Error(t("errors.failedToRead"));
      onTrackAdded(data);
      onOpenChange(false);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : t("errors.somethingWentWrong"));
    } finally {
      setSubmitting(false);
    }
  }

  const previewIsCurrent = preview?.youtubeUrl === youtubeUrl.trim();

  return (
    <form onSubmit={submit}>
      <div className="space-y-4 px-5 pb-5">
        <div>
          <div className="mb-2 flex items-center justify-between gap-3"><label htmlFor="youtube-url" className="text-sm font-medium">{t("youtubeUrlLabel")}</label>{previewIsCurrent && <span className="flex items-center gap-1 text-xs font-medium text-emerald-700"><Check className="size-3.5" /> {t("linkReady")}</span>}</div>
          <div className="flex gap-2">
            <Input id="youtube-url" type="url" inputMode="url" autoComplete="off" value={youtubeUrl} onChange={(event) => setYoutubeUrl(event.target.value)} placeholder={t("youtubeUrlPlaceholder")} maxLength={YOUTUBE_URL_MAX_LENGTH} required className="h-11 flex-1" aria-describedby="youtube-url-help" aria-invalid={Boolean(error)} />
            <Button type="button" variant="outline" className="h-11" onClick={pasteFromClipboard}><Clipboard /> <span className="hidden sm:inline">{tLibrary("paste")}</span></Button>
          </div>
          <p id="youtube-url-help" className="mt-1.5 text-xs text-muted-foreground">{t("automaticPreview")}</p>
        </div>
        {loading && <div className="flex items-center gap-3 rounded-xl border bg-muted/40 p-4 text-sm text-muted-foreground" role="status"><Loader2 className="size-4 animate-spin" /> {t("previewingButton")}</div>}
        {previewIsCurrent && preview && (
          <div className="flex gap-3 rounded-xl border bg-muted/30 p-3">
            <div className="relative aspect-video w-32 shrink-0 overflow-hidden rounded-lg bg-muted sm:w-36"><TrackThumbnail videoId={preview.videoId} sizes="144px" unavailable={!preview.available} /></div>
            <div className="min-w-0 self-center"><p className="line-clamp-2 text-sm font-semibold">{preview.title || t("unknownTitle")}</p><p className="mt-1 truncate text-xs text-muted-foreground">{preview.artistName || tLibrary("unknownArtist")}</p><p className="mt-2 text-xs font-medium text-emerald-700">{t("previewLoaded")}</p></div>
          </div>
        )}
        {previewIsCurrent && preview && !preview.available && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{t("unavailableWarning")}</p>}
        {previewIsCurrent && preview?.duplicate && <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950"><input type="checkbox" className="mt-1 size-4 accent-[var(--chart-2)]" checked={allowDuplicate} onChange={(event) => setAllowDuplicate(event.target.checked)} /><span>{t("duplicateWarning", { name: preview.duplicate.submitterName })}</span></label>}
        <div>
          <div className="mb-2 flex items-center justify-between"><label htmlFor="description" className="text-sm font-medium">{tLibrary("noteLabel")}</label><span className="text-xs text-muted-foreground">{tLibrary("optional")}</span></div>
          <Textarea id="description" value={description} onChange={(event) => setDescription(event.target.value)} placeholder={t("descriptionPlaceholder")} maxLength={SONG_DESCRIPTION_MAX_LENGTH} rows={3} className="resize-none" />
          <p className="mt-1 text-right text-xs text-muted-foreground">{description.length} / {SONG_DESCRIPTION_MAX_LENGTH}</p>
        </div>
        {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      </div>
      <DialogFooter className="items-center px-5 py-4 max-sm:m-0 max-sm:flex-col max-sm:items-stretch sm:justify-end">
        <div className="flex w-full gap-2 sm:w-auto"><Button type="button" variant="outline" className="h-10 flex-1 sm:flex-none" disabled={submitting} onClick={() => onOpenChange(false)}>{tLibrary("cancel")}</Button><Button type="submit" className="h-10 flex-1 bg-[var(--chart-2)] text-white hover:bg-[var(--chart-2)]/90 sm:flex-none" disabled={!previewIsCurrent || loading || submitting || Boolean(preview?.duplicate && !allowDuplicate)} aria-busy={submitting}>{submitting ? <Loader2 className="animate-spin" /> : <Music2 />} {submitting ? t("submittingButton") : t("submitButton")}</Button></div>
      </DialogFooter>
    </form>
  );
}
