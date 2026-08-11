/**
 * Skeleton landing page: proves the app boots and can reach the backend.
 *
 * The health check runs on the server (this is a Server Component), so it works
 * even though the backend hasn't enabled CORS yet. Browser-side calls from the
 * real screens will need `app.enableCors()` on the backend first.
 *
 * Replace this once the auth screens exist — it is scaffolding, not a screen.
 */

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3000/api/v1";

type HealthState =
  | { ok: true; payload: string }
  | { ok: false; detail: string };

async function checkHealth(): Promise<HealthState> {
  try {
    const response = await fetch(`${API_BASE_URL}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    const body = await response.text();

    if (!response.ok) {
      return { ok: false, detail: `HTTP ${response.status} — ${body.slice(0, 200)}` };
    }
    return { ok: true, payload: body };
  } catch (error) {
    return {
      ok: false,
      detail: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export default async function Home() {
  const health = await checkHealth();

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-8 px-6 py-16">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Sift</h1>
        <p className="mt-2 text-sm text-black/60 dark:text-white/60">
          Frontend skeleton. No screens are built yet — see CLAUDE.md for what
          unlocks next.
        </p>
      </div>

      <section
        className="rounded-lg border border-black/10 p-4 dark:border-white/15"
        aria-live="polite"
      >
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className={`size-2 rounded-full ${health.ok ? "bg-green-500" : "bg-red-500"}`}
          />
          <h2 className="text-sm font-medium">
            Backend {health.ok ? "reachable" : "unreachable"}
          </h2>
        </div>

        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-black/50 dark:text-white/50">Endpoint</dt>
          <dd className="font-mono text-xs break-all">{API_BASE_URL}/health</dd>

          <dt className="text-black/50 dark:text-white/50">Response</dt>
          <dd className="font-mono text-xs break-all">
            {health.ok ? health.payload : health.detail}
          </dd>
        </dl>

        {!health.ok && (
          <p className="mt-3 text-xs text-black/60 dark:text-white/60">
            Start the backend with <code className="font-mono">npm run start:dev</code>{" "}
            in the sibling <code className="font-mono">backend/</code> repo.
          </p>
        )}
      </section>
    </main>
  );
}
