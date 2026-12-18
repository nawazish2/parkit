export function getDefaultWindow(): { startLocal: string; endLocal: string; startIso: string; endIso: string } {
  const now = new Date();
  const mins = Math.ceil(now.getMinutes() / 15) * 15;
  const start = new Date(now);
  start.setMinutes(mins, 0, 0);
  if (start.getTime() < now.getTime()) {
    start.setMinutes(start.getMinutes() + 15);
  }
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  return {
    startLocal: toLocalInputValue(start),
    endLocal: toLocalInputValue(end),
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}

export function toLocalInputValue(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

/** Converts a datetime-local value (browser local tz) into a strict ISO-8601 UTC string */
export function localInputToIso(localStr: string): string {
  const d = new Date(localStr);
  return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

export function formatShortTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function formatWindowCompact(startIso: string, endIso: string): string {
  const s = new Date(startIso);
  const day = s.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }).toUpperCase();
  return `${day} · ${formatShortTime(startIso)} → ${formatShortTime(endIso)}`;
}

export function formatCountdown(targetIso: string, nowMs = Date.now()): { text: string; expired: boolean; ms: number } {
  const diff = new Date(targetIso).getTime() - nowMs;
  if (diff <= 0) return { text: '00:00', expired: true, ms: 0 };
  const hours = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const text = hours > 0 ? `${pad(hours)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
  return { text, expired: false, ms: diff };
}
