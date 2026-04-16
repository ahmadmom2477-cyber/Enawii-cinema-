const STORAGE_KEY = "enawi_watch_history";
const MAX_ITEMS = 24;
const TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export interface WatchHistoryItem {
  imdbId: string;
  title: string;
  poster: string | null;
  type: string;
  year: string | null;
  season?: string;
  episode?: string;
  watchedAt: number;
}

function load(): WatchHistoryItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const items: WatchHistoryItem[] = JSON.parse(raw);
    const cutoff = Date.now() - TTL_MS;
    return items.filter((i) => i.watchedAt > cutoff);
  } catch {
    return [];
  }
}

function save(items: WatchHistoryItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_ITEMS)));
  } catch { /* ignore quota errors */ }
}

export function addToWatchHistory(item: Omit<WatchHistoryItem, "watchedAt">): void {
  const items = load().filter((i) => i.imdbId !== item.imdbId);
  save([{ ...item, watchedAt: Date.now() }, ...items]);
}

export function removeFromWatchHistory(imdbId: string): void {
  save(load().filter((i) => i.imdbId !== imdbId));
}

export function getWatchHistory(): WatchHistoryItem[] {
  return load();
}
