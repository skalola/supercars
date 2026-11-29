type JsonFetcher = (url: string, init: RequestInit) => Promise<Response>;

type PendingRequest = {
  controller: AbortController;
  promise: Promise<unknown>;
  subscribers: number;
};

/** Coalesces concurrent private reads only. Settled responses are never cached. */
export function createPrivateViewerRequests(fetchJson: JsonFetcher = (url, init) => fetch(url, init)) {
  const pending = new Map<string, PendingRequest>();
  const keyFor = (userId: string, url: string) => JSON.stringify([userId, url]);

  function acquire<T>(userId: string, url: string) {
    const key = keyFor(userId, url);
    let request = pending.get(key);
    if (!request) {
      const controller = new AbortController();
      const entry: PendingRequest = {
        controller,
        subscribers: 0,
        promise: Promise.resolve(null),
      };
      entry.promise = Promise.resolve()
        .then(() => {
          controller.signal.throwIfAborted();
          return fetchJson(url, { credentials: "same-origin", cache: "no-store", signal: controller.signal });
        })
        .then(async (response) => {
          if (response.status === 401 || response.status === 403) return null;
          if (!response.ok) throw new Error("Unable to load private viewer data.");
          const data: unknown = await response.json();
          controller.signal.throwIfAborted();
          return data;
        })
        .finally(() => {
          if (pending.get(key) === entry) pending.delete(key);
        });
      pending.set(key, entry);
      request = entry;
    }

    const entry = request;
    entry.subscribers += 1;
    let released = false;
    return {
      promise: entry.promise as Promise<T | null>,
      release() {
        if (released) return;
        released = true;
        entry.subscribers -= 1;
        // React Strict Mode can immediately re-subscribe to the same request.
        queueMicrotask(() => {
          if (entry.subscribers === 0 && pending.get(key) === entry) {
            pending.delete(key);
            entry.controller.abort();
          }
        });
      },
    };
  }

  function invalidate(userId: string, url: string) {
    const key = keyFor(userId, url);
    const request = pending.get(key);
    if (!request) return;
    pending.delete(key);
    request.controller.abort();
  }

  return { acquire, invalidate };
}
