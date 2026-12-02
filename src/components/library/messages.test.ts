import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { locales } from "@/i18n/config";

function messages(locale: string) {
  return JSON.parse(readFileSync(new URL(`../../../messages/${locale}.json`, import.meta.url), "utf8"));
}

describe("FM Library localization", () => {
  it("provides the same Library message keys in every locale", () => {
    const expected = Object.keys(messages("en").library).sort();
    expect(expected).toEqual([
      "accountSettings", "activity", "activityDescription", "agentApiGuide", "allOfYear", "allTime",
      "archivePeriod", "cancel", "clearFilters", "communityPlaylist", "emptyRecap", "expandPlayer",
      "filterSort", "footer", "guest", "home", "listeningProgress", "loading", "mobilePlayerDescription",
      "next", "nextMonth", "noNotifications", "noteLabel", "notifications", "nowPlaying", "nowPlayingTrack",
      "openPlayer", "optional", "paste", "periodStats", "playTrack", "playVideo", "playlist", "previous",
      "previousMonth", "recap", "selectedPlayer", "share", "shareTrack", "showing", "signInTitle", "tagline",
      "trackList", "unknownArtist",
    ]);
    for (const locale of locales) {
      expect(Object.keys(messages(locale).library).sort(), locale).toEqual(expected);
    }
  });

  it("provides the new sharing and short filter messages in every locale", () => {
    for (const locale of locales) {
      const value = messages(locale);
      expect(Object.keys(value.playlist.viewShort).sort(), locale).toEqual(["all", "mine", "saved"]);
      expect(value.addTrack.automaticPreview, locale).toBeTruthy();
      expect(value.addTrack.linkReady, locale).toBeTruthy();
      expect(value.addTrack.previewLoaded, locale).toBeTruthy();
      expect(value.addTrack.errors.invalidUrl, locale).toBeTruthy();
      expect(value.addTrack.errors.clipboardBlocked, locale).toBeTruthy();
      expect(value.engagement.like, locale).toBeTruthy();
      expect(value.engagement.unlike, locale).toBeTruthy();
    }
  });
});
