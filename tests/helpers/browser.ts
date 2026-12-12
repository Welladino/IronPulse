/* The few browser globals the app's modules touch (storage, window events), for tests in Node.
 * Import first, before any src/ module. */
class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
}
const g = globalThis as Record<string, unknown>;
if (!g.localStorage) {
  g.localStorage = new MemoryStorage();
  g.sessionStorage = new MemoryStorage();
  g.window = Object.assign(new EventTarget(), {
    setTimeout, clearTimeout, setInterval, clearInterval,
    location: { hash: "", origin: "http://localhost:3000", hostname: "localhost" },
    localStorage: g.localStorage,
    sessionStorage: g.sessionStorage,
  });
}
export const storage = { local: g.localStorage as MemoryStorage, session: g.sessionStorage as MemoryStorage };
