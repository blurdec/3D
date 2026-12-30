# Palisle Open Beta readiness

This is the earlier 38-item product checklist. See [OPEN-BETA-CHECKLIST.md](OPEN-BETA-CHECKLIST.md) for the current Final Polish verification, Cloudflare findings and release gate. The results below describe the earlier audit. This checklist distinguishes release checks from feature existence. PASS applies to the evidence described. FAIL means a required check is blocked or a required part is absent. NOT TESTED means there is no verification for the requested scope.

| # | Check | Result | Evidence and remaining work |
|---|---|---|---|
| 1 | Custom domain and user access | FAIL | Direct test network gets 403 for home, play and sitemap. robots.txt and workers.dev return 200. Earlier Cloudflare Trace returns 200. Security Events identified the OpenAI personal AI agent rule for the matched requests. Cloudflare also recorded HTTP 200 for the homepage and game from Thailand. Controlled real-device and real-network checks remain. WAF stayed enabled. |
| 2 | Midnight labels and levels | PASS | Radio uses the existing Mixer Midnight mix with night 45% and library 40%. Removed preset-like Midnight Focus suggestion for new playlists. User playlists kept. |
| 3 | Play presets without music or Focus | PASS | Radio keeps explicitly started ambience independently of its popover. Stop control and sleep can end the mix. See browser log below. |
| 4 | Navigation and import | PASS | Four top-level groups. Playlists, favorites and recent are inside the library. Import stays on the opening view. |
| 5 | Listen to all 15 recordings | NOT TESTED | Prior machine/browser checks decoded, started and stopped all 15. Tool audio isn't available to this model. Human listening and loop perception remain. |
| 6 | Login, migration, sync and recovery | FAIL | Local two Chromium contexts with Google stand-in and D1 synced a Guest class. Real Google, account recovery and physical cross-device journeys pending. |
| 7 | Academic features | NOT TESTED | Main has configurable Today, tasks, schedule (including alternating weeks and exports), exam plans, GPA and flashcard decks. Unit coverage and earlier mobile smoke exist. The academic branch adds file/calendar imports, OCR, flashcard attachments and related views. The WebKit Radio storage fix was integrated separately. Full interaction matrix pending. |
| 8 | Study Together | PASS | Two local guest sessions exercised join, ready, timer, reactions, history and both PNG exports. After an offline toggle and reload, the same browser rejoined and received a fresh reaction over WebSocket. Real accounts and uninterrupted automatic reconnect still need separate tests. |
| 9 | Islander ID and Story | NOT TESTED | Existing passport and story renderers, group export 1080×1920 tested. Every template, Thai glyphs and names require a full export review. |
| 10 | Early Islander, shells and achievements | PASS | Launch configured for 27 Dec 2026 through 26 Feb 2027 Thai time. Server tests cover award uniqueness and boundaries. Existing bell, island, economy and achievement suites cover core logic. |
| 11 | Premium and entitlements | PASS | Existing D1 tests exercise allowlist, price authority, expiry, refund and simulated renewals. Production sales flag remains off. |
| 12 | PWA, offline, low-power, physical mobile | NOT TESTED | Existing SW, graphics quality and fallback are present. The cached game shell reloaded offline in local Chromium at 390px. Physical Safari, Android and battery evidence remain. |
| 13 | SEO and indexing | FAIL | All 70 URLs in local Sitemap match canonical and contain unique titles, description and one H1. Live custom sitemap access and Google Indexing unverified. |
| 14 | Admin, feedback, notifications, privacy, security, backups | NOT TESTED | Existing protected endpoints and unit/integration coverage. Backup envelope validation tightened. Full role, privacy and restore flow matrix pending. |
| 15 | Optional Focus tools | NOT TESTED | Existing timer start and weekly stats reused. Templates, in-game reminders and Custom Home passed targeted Chromium tests. See #20, #21 and #25. |
| 16 | Every screen, button and user flow | NOT TESTED | Targeted core testing only. See #5–#14. |
| 17 | Refresh progress documents | PASS | FEATURE-AUDIT, PROJECT-PROGRESS and REMAINING updated against inspected source. |
| 18 | Focus Recovery and deduplication | PASS | Chromium at 390px preserved the running deadline across reloads and wrote one round after returning past the deadline. Power loss and cross-device replay still need verification. |
| 19 | Quick Focus | PASS | Chromium at 390px verified startup via /play?go=start, removal of the intent and preservation of an existing deadline. |
| 20 | Smart Reminder and Quiet Hours | PASS | In-game inbox reminders cover imminent classes, due work and upcoming exams. Time can cross midnight. Automatic notification when the game is closed remains out of scope for this implementation. |
| 21 | Focus Templates | PASS | Timer settings store and restore the combined template, including local music reference, mix and island view. Music files remain local. |
| 22 | Study Insights | NOT TESTED | Existing period/subject statistics and recap use real focus logs. Time-of-day trend and interpretation coverage pending. |
| 23 | Weekly Review | PASS | Weekly stats now suggest a goal based on recent minutes. Accepted goals become active next Monday. Existing recap Story stays available. |
| 24 | Island Backup | PASS | Existing export/restore validates version and envelope before merging, keeps active timer and deduplicates rounds in tests. |
| 25 | Custom Home | PASS | Start view and app toolbar order persist in existing Things sync. Deep links and existing rounds take precedence. |
| 26 | Shareable Room | PASS | Member sees invitation QR and preview link. Local browser verified QR visible, preview shows Open Graph image, noindex and explicit join. Physical QR camera scan and third-party embed remain untested. |
| 27 | UX polish everywhere | NOT TESTED | Targeted Radio and backup work only. |
| 28 | Keyboard, safe area and single-hand use | NOT TESTED | Chromium viewports and screenshots for Radio only. Native keyboards and physical safe areas pending. |
| 29 | Slow, offline and API errors | NOT TESTED | Radio now shows loading/failure states. Whole-site error matrix and service worker updates pending. |
| 30 | Email onboarding and recovery | FAIL | Firebase registration, verification, password login and reset routes are implemented behind a Worker binding. Disabled-route behavior tested. No approved Firebase project connected and email delivery unverified. See docs/EMAIL-AUTH.md. |
| 31 | Lightweight Mode | PASS | Prior Chromium tests with disabled WebGL show island art and companion states. Physical hardware still pending. |
| 32 | Radio first-use and presets | PASS | Instrumented browser checks and responsive screenshots below. Real device listening and every settings state pending. |
| 33 | PWA Update | NOT TESTED | Service worker exists. Version-to-version cache update and storage-preservation matrix pending. |
| 34 | Legal and asset rights | NOT TESTED | Privacy/Terms/Rules and audio license file exist. Current policy and model/font/illustration provenance not fully audited. |
| 35 | Monitoring and rollback | NOT TESTED | Health, fault reporting, counters, admin settings, deployment history and D1 Time Travel are present. Alert delivery and rollback drill pending. |
| 36 | First-use studies | NOT TESTED | No first-time participants available. Local automation cannot substitute for the requested 5–10 uncoached users. |
| 37 | Deckii comparison | PASS | Public page at 390px explains schedule, homework and exams together and demonstrates a single-screen Today. Palisle already has Today and now takes the same low-friction approach to finding import and presets. Signed-in comparison untested. |
| 38 | Additional issues | PASS | Rejected incomplete or unsupported backup files before restore. This is a targeted check. |

## Shell Club (rewards)

| Part | Result | Evidence and remaining work |
|---|---|---|
| Codes, letters with gifts, beach shells, companion gifts, daily and weekly missions, first-time rewards, events | PASS on the test site, closed in production | Every part is off until the owner opens it. Ledger `club_pays` with a UNIQUE key, server time in Asia/Bangkok, receipts from a browser are dropped. See [docs/SHELL-CLUB.md](docs/SHELL-CLUB.md). |
| Reward office | PASS on the test site | Preview, count, confirmation, schedule, stop, history with the giver, account search, CSV, adjustable rates, audit book. Owner only. |
| Real accounts, phones and players | NOT TESTED | Codes and letters have not been given on production. Open one part at a time and watch the overview. |
| Balance for light readers | OPEN DECISION | Under about 90 minutes a day the extras can exceed focus income when everything is open. The daily cap is adjustable. |

## Release gate

- Hold Open Beta promotion while direct custom-domain access and Google Indexing are unresolved.
- Keep payments off. D1 schema is unchanged in this pass.
- Record build, tests, screenshots, browser probes and deployment below.

## Browser evidence

- Chromium on Linux. Radio at 320, 390, 768 and 1440px had no document overflow. All five presets started real AudioBufferSource loops while Focus was idle and the personal library was empty. Midnight's night and library tracks continued after the panel closed and stopped via the preset stop action.
- Screenshots of the four Radio sizes are in the workspace downloads folder `palisle-beta`.
- 390px Quick Focus preserved the exact deadline when the shortcut re-opened. Round recovery wrote one log entry after expiry across two reloads. The cached game shell reopened offline.
- Local D1 and Google stand-in verified a guest class across two browser sessions. Two 375px Chromium guest sessions confirmed ready, Shared Timer, one reaction, stopped-round history and the two image exports.
- SEO results describe local canonical HTML. Production custom domain and genuine crawler coverage are separate release gates. Firebase Spark is an option for email only after project configuration and verification. No paid service or production security setting was changed.

## Open Beta observation

Give 5–10 first-time participants only the site URL. Ask them to start a study session, find local music import, play a recommended sound without a personal track, find an assignment, and invite a friend. Record completion, first click, requests for help and whether the intended sound was audible. Run on their own devices and collect OS/browser with their consent.

## Release result

Build and Typecheck passed and all 638 Vitest tests passed. Worker `cd9364bb` receives 100% traffic. Radio passed on the deployed workers.dev endpoint at 390px. A local simulated audio file 503 produced a visible error and recovered on retry. The custom domain root, play and sitemap still returned 403 from this test network, while robots.txt and workers.dev returned 200. Selling remains off.

## Study tools follow-up

Local Chromium 320/390 confirmed saving and applying a Focus template, Quiet Hours settings, remembered app home and menu order, and the next-week goal action. 390px group browser showed a QR and invite URL, verified metadata and confirmed the visitor still has to opt in. Scheduled study reminders are in-app. Push delivery while the game is closed remains separate. Email is inactive until a provider is connected.
