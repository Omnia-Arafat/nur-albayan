import type { Pool, PoolClient } from "pg";
import { describe, expect, it } from "vitest";

import { poolerFull, RETRY_MS, retryWhenFull } from "@/db/retry";

const FULL = new Error(
  "(EMAXCONNSESSION) max clients reached in session mode - max clients are limited to pool_size: 15",
);

/** A pool whose first `fails` connections fail with `error`, then hand out a client. */
function fakePool(fails: number, error = FULL) {
  let calls = 0;
  const released: unknown[] = [];
  const client = { release: (r?: unknown) => released.push(r ?? "ok") } as unknown as PoolClient;
  const pool = {
    connect: async () => {
      calls++;
      if (calls <= fails) throw error;
      return client;
    },
  } as unknown as Pool;
  return { pool, client, released, calls: () => calls };
}

const noWait = async () => {};

describe("retry when the pooler is full", () => {
  it("knows the pooler's full error and nothing else", () => {
    expect(poolerFull(FULL)).toBe(true);
    expect(poolerFull(new Error("password authentication failed"))).toBe(false);
  });

  it("tries again and hands out the client (promise form)", async () => {
    const f = fakePool(2);
    retryWhenFull(f.pool, noWait);
    await expect(f.pool.connect()).resolves.toBe(f.client);
    expect(f.calls()).toBe(3);
  });

  it("tries again with the pool's own callback form, and its done releases the client", async () => {
    const f = fakePool(1);
    retryWhenFull(f.pool, noWait);
    const got = await new Promise<{ client?: PoolClient; done?: () => void }>((ok) =>
      (f.pool.connect as unknown as (cb: (e: Error | undefined, c?: PoolClient, d?: () => void) => void) => void)(
        (e, client, done) => ok({ client, done }),
      ),
    );
    expect(got.client).toBe(f.client);
    got.done?.();
    expect(f.released).toEqual(["ok"]);
  });

  it("gives up after the last try", async () => {
    const f = fakePool(99);
    retryWhenFull(f.pool, noWait);
    await expect(f.pool.connect()).rejects.toBe(FULL);
    expect(f.calls()).toBe(RETRY_MS.length + 1);
  });

  it("does not try again on another error", async () => {
    const other = new Error("password authentication failed");
    const f = fakePool(1, other);
    retryWhenFull(f.pool, noWait);
    await expect(f.pool.connect()).rejects.toBe(other);
    expect(f.calls()).toBe(1);
  });
});
