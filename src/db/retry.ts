import type { Pool, PoolClient } from "pg";

/** True for Supabase's session pooler turning a new client away because every slot is taken. */
export const poolerFull = (e: unknown) =>
  /EMAXCONNSESSION|max clients reached/i.test(e instanceof Error ? e.message : String(e));

/** Waits before each new try, in milliseconds: about a second and a half in all, then the error stands. */
export const RETRY_MS = [150, 400, 1000] as const;

type Done = (release?: boolean | Error) => void;
type Callback = (err: Error | undefined, client?: PoolClient, done?: Done) => void;

/**
 * When the pooler is full for a moment (a burst of server instances, often right after a deploy, can take all
 * 15 slots), a new connection is tried again a few times instead of failing the request. Any other error, and
 * the last try, fail as before. The pool's own queries ask for a client through `connect` with a callback, and
 * transactions with a promise, so both forms go through the retries.
 */
export function retryWhenFull(pool: Pool, wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))) {
  const connect = pool.connect.bind(pool) as () => Promise<PoolClient>;
  const attempt = async (): Promise<PoolClient> => {
    for (let i = 0; ; i++) {
      try {
        return await connect();
      } catch (e) {
        if (!poolerFull(e) || i >= RETRY_MS.length) throw e;
        await wait(RETRY_MS[i]);
      }
    }
  };
  const retrying = (cb?: Callback) => {
    if (!cb) return attempt();
    attempt().then(
      (client) => cb(undefined, client, (release) => client.release(release)),
      (e: unknown) => cb(e instanceof Error ? e : new Error(String(e))),
    );
    return undefined;
  };
  pool.connect = retrying as unknown as Pool["connect"];
  return pool;
}
