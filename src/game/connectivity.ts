/**
 * Connectivity gate for Ward 4.
 *
 * Gameplay requires an active internet connection. We combine navigator
 * online/offline events with a light periodic check against a same-origin
 * static resource. There is no backend or game-state dependency.
 */

export type ConnectivityListener = (online: boolean, reason: 'event' | 'check' | 'startup') => void;

export class ConnectivityMonitor {
  private online = true;
  private timer: number | null = null;
  private checking = false;
  private started = false;
  private readonly listeners = new Set<ConnectivityListener>();

  constructor(
    private readonly checkUrl = './connectivity.json',
    private readonly intervalMs = 8000,
  ) {}

  get isOnline(): boolean {
    return this.online;
  }

  onChange(listener: ConnectivityListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  start(): void {
    if (this.started || typeof window === 'undefined') return;
    this.started = true;
    window.addEventListener('online', this.onOnlineEvent);
    window.addEventListener('offline', this.onOfflineEvent);
    this.timer = window.setInterval(() => void this.check(), this.intervalMs);
    void this.check('startup');
  }

  stop(): void {
    if (!this.started) return;
    this.started = false;
    window.removeEventListener('online', this.onOnlineEvent);
    window.removeEventListener('offline', this.onOfflineEvent);
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }

  private onOnlineEvent = (): void => {
    // Do not trust the event alone: confirm with a real request.
    void this.check('event');
  };

  private onOfflineEvent = (): void => {
    this.set(false, 'event');
  };

  /** Force an immediate check (used after UI events and tests). */
  async check(reason: 'event' | 'check' | 'startup' = 'check'): Promise<boolean> {
    if (this.checking) return this.online;
    this.checking = true;
    try {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        this.set(false, reason);
        return false;
      }
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(`${this.checkUrl}?t=${Date.now()}`, { cache: 'no-store', signal: controller.signal });
        this.set(res.ok, reason);
      } catch {
        this.set(false, reason);
      } finally {
        window.clearTimeout(timeout);
      }
      return this.online;
    } finally {
      this.checking = false;
    }
  }

  private set(online: boolean, reason: 'event' | 'check' | 'startup'): void {
    if (this.online === online) return;
    this.online = online;
    for (const l of this.listeners) l(online, reason);
  }
}
