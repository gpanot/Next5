# Next5 for Claude and ChatGPT (MCP connector)

Two jobs: make a home video (Real Estate workspace), and plan a week of posts (post workspaces).

## Home videos

> "Make a video of this home: <Zillow link>" → a Next5 card with three questions, one at a time → the video starts
> (1 credit for 10 seconds, 2 for 20) and the card gives the average time → the card shows the links when it is ready.

> "Make a video of this home, I have my own photos" (the address is optional) → the same card, with a place to add photos after the
> first question. Without an address, each request adds a new home named "New home, Dec 31".

The questions, in order: do you represent this home (not for a `home_id`), length, format. The last answer starts
the video. There is no final confirmation.

| Tool | What it does | Cost |
|---|---|---|
| `make_home_video` | Takes a Zillow link, an address or a `home_id`, asks the questions, gets the photos (from Zillow or from the user), starts the video | 1 credit for 10 seconds, 2 for 20, given back if it fails |
| `add_home` | Adds a home by address without making a video (photos are then uploaded in Next5 at `home_url`) | free |
| `get_home_video` | Status, then the watch and download links | free |

- **Photos**: `make_home_video` runs the same photo check as "Suggest photos" in the app (`proVideo/batches.ts`) and uses its
  first set. The sets are kept (`proVideo/savedSets.ts`), so the home's page in Next5 shows them.
- Code: `homeTools.ts` (tools), `makeVideoFlow.ts` (the flow), `videoQuestions.ts` (questions and options),
  `videoTokens.ts` (signed state between calls) and `homeVideos.ts` (the work, on top of Pro Videos), in `src/server/mcp/`.
- **The card** is an [MCP App](https://claude.com/docs/connectors/building/mcp-apps/getting-started): a page of ours that the
  chat app shows in the conversation. Every option is a visible button, and the only choices are ours. It replaced Claude's
  own forms, which hide the options in a dropdown.
  - Source: `src/mcpCard/`. Run `npm run build:mcp-card` after a change: it writes `videoCardHtml.generated.ts`, and a test
    fails when that file is out of date.
  - Try it on `http://localhost:3000/dev/mcp-card` (sample answers, no credit used, not available in production).
  - The server must announce `io.modelcontextprotocol/ui` in its capabilities (`CARD_CAPABILITIES`). Claude saves the
    tool list: when it calls the tool but shows no card, remove the connector and add it again.
  - Its address, `ui://next5/home-video.html`, is saved by chat apps with the tool list. Never change it.
  - It starts the video by calling `make_home_video` with the `continue_token` and the answers, then checks
    `get_home_video` every 30 seconds. A timer counts from when the video started (`seconds_so_far`), next to the usual time. Opened again later, it finds the video it already started.
- **Chat apps without cards** (a terminal, for example) get the same questions as text with the `continue_token`, ask them in
  words, then call again.
- Nothing is made without a signed token that proves the questions were asked. It works for one user, for 7 days, so a chat
  opened again still finds its video.
- **No credits**: checked before the first question. The card has a button to `/app/brand/billing`. Other apps get the link.
- **Slow Zillow import** (over 30 s): the tool answers with a `continue_token`, and the next call keeps the answers.
- Options come from `PRO_DURATIONS` and `PRO_RATIOS` in `src/lib/proVideo.ts`. The app uses the same
  lengths and formats. Check the photo limit and the model's own limits when adding one. Quality is
  not asked: `museVideo.ts` always renders 720p.
- **The prompt** is always `PRO_DEFAULT_PROMPT` in `src/lib/proVideo.ts`, followed by the style when the user described one. Prompts
  saved in the app are not used here.
- The last choice is marked "Last time". It is read from the latest Pro Video of the workspace, made in chat or in the app.
- The tools always use the user's Real Estate workspace, whichever workspace the connection was made for.
- **The user's own photos**: photos attached to the chat message are not received, because Claude sends files
  only to connectors listed in its Connectors Directory that support
  [file transfers](https://claude.com/docs/connectors/building/files), never to one added by URL. The user adds them on the card instead (pick or drop), and they are saved on the home like photos uploaded in
  Next5. A home with fewer than 2 photos also gets this step.
  - The card makes each photo smaller (2048 px JPEG), then sends it to `POST /api/mcp/photos`, 4 at a time. It signs in with a
    pass for one user and one home, valid 2 hours (`uploadTokens.ts`). The card may only reach that address because
    `videoCard.ts` lists it in `connectDomains`.
  - When a chat app blocks that request, the card sends the photo through the `send_photo` tool. `open_photo_step` and
    `send_photo` are for the card only: chat apps hide them from the model.
  - The photo id comes from the photo itself, so the same photo sent twice is saved once (`listings/chatPhotos.ts`).
  - Limits: 60 photos per home, 300 per user per day. HEIC works only where the browser can read it (Safari). Elsewhere the
    card asks for JPG or PNG.
  - Apps without cards get the `home_url` link to add photos in Next5.

## Posts

Claude plans a week of posts, and the user approves them in Next5.

> "Give me 7 post ideas for next week, 5 videos and 2 slideshows." → Claude shows them → "Put them on my calendar" →
> Claude adds them (1 credit each) and returns the approval link → the user opens Next5 and taps **Approve & Publish All**.

Claude never publishes anything. There is no publish tool. Every post waits in the calendar's approval sheet, where
TikTok's Direct Post choices (privacy, music consent) are made by a person, as TikTok requires.

## Connect (users)

Fastest: the "Connect to Claude" button on `/real-estate/mcp`. It opens Claude's add window with the name and address filled
in (`CLAUDE_INSTALL_URL` in `src/lib/mcpInstall.ts`). Use the same link in emails and DMs. By hand:

1. In Claude (web or desktop): **Settings → Connectors → Add custom connector**.
2. URL: `https://next5.giinger.com/api/mcp`. Leave the advanced settings empty.
3. Claude opens the connect screen, with one email box.
   - New email: **Connect** accepts the terms, creates the account and its Real Estate workspace, and goes back to Claude.
     No email to open (`src/server/mcp/connectByEmail.ts`). We do not check that they own the address, like `/start/brand`.
   - Existing account: we email a 6-digit code, typed on the same screen (`src/server/auth/emailCode.ts`), then **Allow**.
     They pick a workspace only when they have several.
   - Already signed in to Next5 in this browser: straight to **Allow**. An expired session goes back to the email box.
   - Personal emails (Gmail) are accepted, as in `/app`.
4. The connector is now available in Claude on the web, desktop and mobile.

Claude Code: `claude mcp add --transport http next5 https://next5.giinger.com/api/mcp`, then `/mcp` to sign in.

## Tools

| Tool | What it does | Cost |
|---|---|---|
| `list_workspaces` | The user's workspaces and their connected accounts | – |
| `get_post_ideas` | Calendar ideas for a window (default: the 7 days from tomorrow). Writes a new batch when the window is short. | free |
| `request_slideshow_ideas` | 3 photo slideshow ideas, made in the background (1-2 min) | free until kept |
| `skip_ideas` | Skips ideas. A skipped video idea's day is refilled from the reserve. | free |
| `add_to_calendar` | Keeps the picked ideas and puts them on the calendar, waiting for approval. Can move them first. | 1 credit each |
| `get_calendar` | Posts already on the calendar and their status | – |
| `get_approval_link` | How many posts wait for approval, plus the link to the approval sheet | – |

All of this reuses the Content page's engine (`src/server/labs/calendarIdeas.ts`, `blitzSchedule.ts`). The one new piece
of engine code is `src/server/mcp/ideaRender.ts`, which builds a Blitz idea's render request on the server. That request
is built in the browser on the Content page (`deckRenderBody.ts`), so if you change one, change the other too.

## How it is built

- `app/api/mcp/route.ts`: a stateless MCP server over HTTP (JSON responses). It speaks MCP 2026-07-28 and older versions. Tools are in `src/server/mcp/server.ts`
  and the logic is in `src/server/mcp/planner.ts`.
- OAuth 2.1 authorization server, with what Claude requires
  ([docs](https://claude.com/docs/connectors/building/authentication)):
  - `/.well-known/oauth-protected-resource[/api/mcp]` and `/.well-known/oauth-authorization-server` are rewritten to
    `app/api/oauth/protected-resource` and `app/api/oauth/metadata` in `next.config.ts`.
  - An unauthenticated `/api/mcp` call gets a 401 with `WWW-Authenticate: Bearer resource_metadata=…`.
  - `POST /api/oauth/register`: Dynamic Client Registration (public clients, no secret). The allowed redirect URIs are
    https, or loopback http on any port (for Claude Code).
  - `/oauth/authorize`: the connect screen. Signed out, it posts to `/api/oauth/connect` (and `/api/oauth/connect/code`).
    Signed in, it posts to `/api/oauth/authorize`. Both issue
    a one-time code (10 min) bound to the client, the redirect URI, an S256 PKCE challenge and the chosen workspace.
  - `POST /api/oauth/token`: `authorization_code` (PKCE) and `refresh_token`. Access tokens last 1 hour and refresh
    tokens 90 days. Refresh tokens rotate on every use, and reusing an old refresh token revokes the connection.
  - `POST /api/oauth/revoke` (RFC 7009).
  - Tables: `mcp_oauth_clients`, `mcp_oauth_codes`, `mcp_oauth_tokens` (`db/migrations/20261128090000_mcp_oauth.sql`).
    Only SHA-256 hashes of codes and tokens are stored.
- Approval link: `/slideshow/<workspace>?view=list&approve=all&pins=<slideshowId>~<iso>,…`
  (`src/lib/approvalLink.ts`). The calendar (`useLinkedApproval.ts`) pins the slideshows made from ideas on their days
  (pins are stored per browser), then opens the approval sheet.
- The emailed code is never stored. The browser holds a signed challenge with a keyed hash of it, valid 10 minutes. The
  `rate_limits` table allows 5 tries and one use per code, and 5 emails an hour per address.

## Logo

- The server sends the "N" in `serverInfo.icons` (`src/server/mcp/icon.ts`).
- Claude's connector list does not use it. It asks Google for the favicon of the root domain, so a connector on
  `next5.giinger.com` shows giinger.com's icon (https://github.com/anthropics/claude-ai-mcp/issues/152). Showing the "N"
  there needs a domain of its own whose root site has the "N" favicon. The icon is kept when the connector is added, so
  remove it and add it again after a change.

## Env

- `NEXT_PUBLIC_APP_URL`: the base of the approval link (already set for email links).
- `MCP_PUBLIC_ORIGIN` (optional): the origin Claude reaches us on, if it differs from the request's own (proxies).

## Test

- `npx vitest run tests/server/mcp`: PKCE and redirect rules, dates, the approval link, the server-built render body,
  and the whole flow over HTTP with an in-memory DB (register → 401 discovery → consent → token → MCP
  initialize/tools/list/tools/call → refresh rotation).
- Live: `npx @modelcontextprotocol/inspector`, then connect to `https://<preview>/api/mcp` and complete the OAuth flow.
