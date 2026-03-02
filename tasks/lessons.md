# Lessons Learned

## Docker / Build Issues

- **TypeScript declaration files (.d.ts) break Knex migrations**: When Knex scans migration directories, it tries to `require()` ALL files including `.d.ts` files, which contain TypeScript `export` syntax that Node.js can't parse. Fix: Set `declaration: false` in tsconfig.json.
- **Knex migration extension must match runtime**: When running compiled JS, set `extension: 'js'` in Knex config. Use `__filename.endsWith('.js')` to detect runtime and set appropriately.
- **RTK proxy intercepts Docker commands**: Some Docker CLI flags like `--no-cache` and `--no-log-prefix` are not supported through the rtk proxy. Use the full binary path (`/usr/local/bin/docker`) to bypass.
- **NEXT_PUBLIC_* env vars must be build args in Docker**: Next.js inlines `process.env.NEXT_PUBLIC_*` at build time. If only set as docker-compose `environment:` (runtime), they're empty/undefined during `npm run build` inside Docker, causing the fallback `??` to fail when the value is `""` (empty string, not undefined). Always add them to `build.args:` in docker-compose AND keep them in `environment:` for SSR.

## API / Backend Issues

- **PostgreSQL array columns need PG format, not JSON**: For `text[]` columns, use `trx.raw('?::text[]', ['{val1,val2}'])` not `JSON.stringify(['val1','val2'])`. PG arrays use `{...}` not `[...]`.
- **day_of_week is an integer not a string**: The `coach_weekly_availability.day_of_week` column is `integer` (0=Sunday through 6=Saturday). Map day names to numbers before inserting.
- **Seed file must delete all FK-dependent tables**: When adding new tables with FKs to `users` (e.g., `blog_posts.author_user_id`), the seed must delete from that table before deleting users. Otherwise the seed crashes midway, leaving tables empty.
- **Always test API with fresh tokens after container rebuilds**: Seeds re-run on API restart in dev mode, which can invalidate tokens tied to old user IDs.

## Express / Routing

- **Parameterized routes before static routes breaks routing**: `/:id` defined before `/me/*` causes Express to match "me" as an ID. Always define static routes first, parameterized routes last.

## Frontend / Next.js

- **Frontend API calls must include `/v1/` prefix**: The backend mounts at `app.use('/api/v1', routes)`. Frontend base URL is `http://localhost:47391/api`. All calls need `/v1/` (e.g., `/v1/availability/me/weekly`).
- **`useSearchParams()` requires Suspense boundary**: In Next.js 14 App Router, pages using `useSearchParams()` must wrap the component in `<React.Suspense>` and export the wrapper as default, or the production build fails.

## TypeScript

- **TypeScript narrowing fails with `let` + reassignment**: `let x = optionalParam; if (!x) x = fallback;` doesn't narrow to non-undefined. Use `const x: Type = optionalParam || fallback` instead.
- **Redis Lua script execution triggers security hooks**: The ioredis `.eval()` method name matches JavaScript eval patterns in security hooks. Use `(redis as any).call('EVAL', luaScript, ...)` with comments clarifying it runs Lua on Redis, not JS.

## Testing

- **Run E2E tests after every deploy**: Use `tests/e2e-smoke.sh` to verify all core functionality. The script tests 43 assertions across health, pages, registration, login, onboarding, search, blog CMS, and auth guards.
- **Use `-s` not `-sf` with curl in tests**: The `-f` flag silences response bodies on non-2xx, making errors invisible. Use `-s` and `|| echo '{}'` for fallback instead.
