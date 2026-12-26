# Feedforthought

A TypeScript developer news reader on Cloudflare Workers, D1, static assets and two Cron Triggers. The reader and illustrations work without API keys. Optional summaries use OpenRouter’s free models. Choose Newspaper, Encarta or Terminal from the masthead. Open the command palette with Cmd/Ctrl+K, `/` or the floating button on phones; the reading style, dark mode and saved articles are stored locally in the browser.

## Local preview

Use Node 24 and npm.

```sh
npm ci
npm run dev
```

Open [localhost:8787](http://localhost:8787). The command builds the client, migrates local D1, imports the catalogue and starts Wrangler. Rebuild with `npm run build` after client edits. The checked-in local preview contains dated excerpts and health results from the fallback feeds on 23 December 2026, not simulated articles. It does not ship in the Worker. If the starter is older than a week or a custom CSV is present, the first uncached local run fetches the feeds. Refresh the local snapshot with `npm run refresh`.

Wrangler does not run the production schedule automatically in local development. Trigger one batch while the preview is running:

```sh
curl 'http://127.0.0.1:8787/cdn-cgi/handler/scheduled?cron=*+*+*+*+*'
```

## OpenRouter summaries

1. Get an [OpenRouter key](https://openrouter.ai/settings/keys). Set `OPENROUTER_API_KEY` in the ignored `.dev.vars` file (copy `.dev.vars.example` if needed). Never use a `VITE_` prefix.
2. After the initial local preview has populated D1, run `npm run summarize` for one batch or `npm run summarize -- --all` for up to 40 batches, stopping if no summaries are saved. Refresh the page afterwards; cached responses can take up to a minute to expire. Local Wrangler does not run cron automatically.
3. For Cloudflare, apply the D1 migrations and deploy as below. Run `npx wrangler secret put OPENROUTER_API_KEY` and paste the key at the prompt. This sets the remote secret independently of the local file.

The half-hourly job submits at most 16 items to `openrouter/free` in a single call. It sends each article’s ID, title, source, release version and feed excerpt. It does not crawl or send full articles. New and existing articles are eligible. The maximum scheduled throughput is 768 articles a day before failures or rate limits; backlogs can accumulate. The publisher text is retained separately. Missing keys, failed requests, invalid responses and rate limits leave the feed excerpt available. Incomplete items become eligible for another attempt after 25 minutes. Page views never invoke OpenRouter.

The API returns the selected text as `summary` and labels its origin with `summarySource` (`publisher` or `openrouter`). Cached summaries are shared by the reader, syndication feeds and MCP. Story details credit generated text. The local SVG illustration library combines project marks with engraved computers, disks and chips; `node scripts/marks.mjs` rebuilds the mark catalogue from Simple Icons.

## Source catalogue

The original attachment was unavailable during development. [data/sources.csv](data/sources.csv) is an independently assembled fallback of 309 feeds. Put **JVM Wire expanded sources.csv** at the repository root or under `data/` to give it priority. The expected UTF-8 header is:

```csv
category,name,ecosystem,feed_type,feed_url,github_repo
```

The importer understands quoted fields, a BOM, duplicate URLs, repo-derived GitHub tag/release URLs and common API hosts. It skips AI categories and the excluded publishers, with exceptions for Spring AI, LangChain4j and MCP projects. The filter operates on feeds; general engineering outlets can still mention AI. Invalid URLs are flagged without being fetched.

On a fresh database, starting with the file in place is sufficient. **If switching this preview from the fallback to your CSV**, stop Wrangler and run:

```sh
npm run sources -- --local --replace "JVM Wire expanded sources.csv"
npm run dev
```

Without `--replace` the import is additive. With it, sources absent from the chosen catalogue **and their articles** are removed from that database. Changed feed definitions reset their conditional request metadata. To check every endpoint independently, use `npm run validate` (writes `data/validation.json`). Append `-- --local` or `-- --remote` to record those results in the corresponding database.

## Cloudflare deployment

1. Run `npx wrangler login` and `npx wrangler d1 create feedforthought` in your free account.
2. Replace the zero database ID in [wrangler.jsonc](wrangler.jsonc) with the ID from that command. Keep a single binding named `DB`.
3. Place the preferred CSV as described above and run:

```sh
npx wrangler d1 migrations apply DB --remote
npm run sources -- --remote
npm run deploy
```

The first scheduled pass validates and ingests each pending feed. Production starts with empty article tables. Open `/sources` to monitor it. A 404/410 is marked dead and retried daily; timeouts, blocked requests, invalid feeds and other failures back off for 15 minutes to 12 hours. Success resets failures. Subsequent requests send ETag and Last-Modified validators when available.

The minute trigger selects up to three due feeds, isolating CISA KEV. With 309 sources, the initial pass takes about 104 minutes at full throughput. News/API feeds become eligible after 15 minutes, GitHub after 105 minutes and CISA after three hours; actual timing depends on the backlog. This does **not** poll every feed every 15 minutes. Polling is deliberately bounded to the most recent 10 XML or 12 JSON items per feed, with byte caps and a 12-second timeout. Fast feeds can drop items between checks. Queries exclude articles older than 90 days; each run purges up to 100 expired rows.

Page requests use D1 only for content. Each Cloudflare location caches article responses and syndication feeds for 60 seconds and source health for five minutes, so new stories can appear that much later; `/mcp` is not cached. `public/_headers` sets the lifetimes for static files. A shared URL, identifier (CVE/GHSA/JEP), recognised version announcement or normalised title links articles into a cluster. Related coverage boosts the score; ranked views use recency as well, within the most recent 600 matches. Search is a case-insensitive substring scan. Monitor D1 row reads/writes and Worker CPU in Cloudflare after deployment: actual usage depends on traffic, response size and feed churn. A local dry run does not verify the 10 ms CPU limit.

## Interfaces

- The Community sidebar links to `/community/hacker-news` and `/community/lobsters`. The poller reads Hacker News front-page stories via Algolia and the Lobsters hottest JSON feed. Scores and comment counts are snapshots, updated when a story reappears. Apply migration `0004_community.sql` before deploying the updated Worker. It upgrades the two default feed URLs and preserves custom subscriptions.
- `/api/articles` returns `{articles, hasMore}`. Parameters: `view` (news, releases, security, brief, jdk, community, radar), `q`, `sourceSlug`, `category`, `topic`, `primaryTopic`, `clusterId`, `sort=top`, `limit` (1–50), `offset`.
- `/api/sources` returns public feed definitions and health. `/rss.xml` and `/atom.xml` syndicate the latest 20 items.
- The footer’s **MCP** link opens `/mcp-info` with client-specific setup instructions. Copy the server URL from the guide into your client; no API key is required.
- `/mcp` is a stateless Streamable HTTP JSON-RPC POST endpoint. Tools: `get_latest_news`, `search_news` (query), `get_story_cluster` (clusterId), `get_release_radar` (optional category), `list_sources`, `get_security_advisories`. Resources: `news://brief/today` and `news://releases/latest`.

## Search engines

`src/pages.ts` holds the title, description and heading of every page, and the Worker writes them into the HTML before sending it. Add new pages there: any address it does not know is served with a 404 status. `/sitemap.xml` lists the projects, technologies and sections that currently have stories. Saved, search, story coverage and empty project pages ask not to be indexed.

Pages run the Worker, so page views count towards its daily request limit.

## Installed app

The site can be installed from the browser. `public/sw.js` keeps the app shell available offline, along with saved articles, which are stored as excerpts. The news itself always comes from the network.

## Checks

`npm test` uses isolated SQLite and mock feed responses. `npm run check:deploy` typechecks and bundles the frontend and Worker without publishing. For the browser smoke test, start the local fallback preview, run `npx playwright install chromium` once, then `npm run test:browser`. Alternatively set `CHROME_BIN` to an installed Chromium executable.

The spot illustration is original SVG. Fonts are bundled via Fontsource; project marks come from Simple Icons, the [Antigravity icon](https://antigravity.google/favicon.svg) from Google, and the ChatGPT and Codex icons from [LobeHub](public/marks/lobehub-license.txt). Interface icons come from Lucide. Article links, excerpts, names and marks belong to their respective publishers.

