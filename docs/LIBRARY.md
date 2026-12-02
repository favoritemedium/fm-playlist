# FM Library

FM Library is the production homepage experience for FM Playlist. It keeps the existing Next.js server data flow, approved-domain Clerk authorization, Postgres repositories, protected engagement APIs, and personal agent tokens.

## Experience

- Public, read-only browsing remains available; approved-domain members can share, like, comment, reply, save, and manage their own submissions.
- The archive selector includes every year/month present in the complete song collection, the current month, whole years, and all time. Search and list filters do not remove archive periods.
- Desktop uses a paginated track list beside a docked YouTube player. Mobile uses the same list with a mini-player and an expanded player dialog.
- Activity shows the global latest activity returned by `/api/activity`. Recap summarizes the selected archive period before search or saved/mine/playback filters are applied.
- Sharing uses `/api/youtube/preview` for debounced automatic metadata and duplicate checks, then `/api/songs` for the protected submission. The optional note retains the server's description limit.
- Account settings retain playback preferences, locale selection, sign-in/sign-out, and real personal agent-token management.

The visual system uses local shadcn/Radix components and the approved Nova/Neutral/Inter preset, with FM magenta `#E20078` and the official FM short logo at `public/images/fm_logo_short.svg`.

## Verification

Run:

```sh
npm run typecheck
npm run lint
npm run test
npm run build
```

Component-level browser checks can mock songs and API responses. They do not replace an authenticated staging check with real Clerk and Postgres credentials. Before deployment, verify approved-domain and rejected-account sign-in, duplicate submission, likes/bookmarks rollback, comments/replies/edit/delete, notifications, owner deletion, and agent-token create/revoke against staging.
