import { localize } from "./localize";
import { CardConfig, HomeAssistant } from "./types";

/**
 * Minutes from now until `timestamp`, rounded down the way a station clock
 * counts: 0 while the departure is less than a minute away, negative once it
 * has passed.
 *
 * The sensor's own minute counts are computed when the coordinator polls and
 * then stand still, while this card re-renders every ten seconds — so counting
 * from the timestamp keeps the countdown moving between polls (issue #17).
 * Without a usable timestamp (an older integration) the fallback is returned.
 */
export function minutesUntil(timestamp: string | null | undefined, fallback: number): number {
  if (timestamp) {
    const at = Date.parse(timestamp);
    if (!Number.isNaN(at)) {
      return Math.floor((at - Date.now()) / 60000);
    }
  }
  return fallback;
}

/**
 * A countdown in words: "now", "in 1 min", "in 24 min", and from an hour on
 * "in 2 h 46 min" or "in 3 h" — a bare "in 166 min" has to be divided by 60
 * before it means anything (issue #22).
 */
export function formatCountdown(lang: string, mins: number): string {
  if (mins <= 0) return localize(lang, "now");
  if (mins === 1) return localize(lang, "in_1_min");
  if (mins < 60) return localize(lang, "in_min", { min: mins });
  const h = Math.floor(mins / 60);
  const min = mins % 60;
  return min ? localize(lang, "in_h_min", { h, min }) : localize(lang, "in_h", { h });
}

/** The compact chips' short form: 24', and from an hour on 2h 46' or 3h. */
export function formatCountdownShort(lang: string, mins: number): string {
  if (mins <= 0) return localize(lang, "now");
  if (mins < 60) return `${mins}'`;
  const h = Math.floor(mins / 60);
  const min = mins % 60;
  return min ? `${h}h ${min}'` : `${h}h`;
}

/**
 * How long ago `timestamp` was, in the viewer's language and with its plurals:
 * "20 seconds ago", "vor 8 Minuten". Seconds below a minute, minutes below an
 * hour, hours after that. Returns null when there is no usable timestamp, so a
 * caller shows nothing rather than an age it does not know (issue #18).
 */
export function formatAge(lang: string, timestamp: string | null | undefined): string | null {
  if (!timestamp) return null;
  const at = Date.parse(timestamp);
  if (Number.isNaN(at)) return null;

  // A clock a little ahead of the server's must not read as "in 3 seconds".
  const seconds = Math.max(0, Math.round((Date.now() - at) / 1000));
  const [value, unit]: [number, Intl.RelativeTimeFormatUnit] =
    seconds < 60
      ? [seconds, "second"]
      : seconds < 3600
        ? [Math.floor(seconds / 60), "minute"]
        : [Math.floor(seconds / 3600), "hour"];

  try {
    return new Intl.RelativeTimeFormat(lang || "en", { numeric: "always" }).format(-value, unit);
  } catch {
    const short = unit === "second" ? "s" : unit === "minute" ? "min" : "h";
    return `${value} ${short}`;
  }
}

/** Whether a locale's own convention is the 12-hour clock (en-US: yes, de: no). */
function localeUses12h(lang?: string): boolean {
  try {
    // hourCycle is missing from older TypeScript lib typings, not from browsers.
    const options = new Intl.DateTimeFormat(lang || undefined, { hour: "numeric" }).resolvedOptions() as {
      hourCycle?: string;
    };
    const cycle = options.hourCycle;
    return cycle === "h11" || cycle === "h12";
  } catch {
    return false;
  }
}

/**
 * Whether the card shows 12-hour times (issue #28). The card setting wins;
 * `auto` follows the time format in the user's Home Assistant profile, and
 * that one's "language"/"system" follow the language or the browser.
 */
export function uses12h(hass: HomeAssistant | undefined, config?: Pick<CardConfig, "time_format">): boolean {
  const setting = config?.time_format ?? "auto";
  if (setting === "12h") return true;
  if (setting === "24h") return false;
  switch (hass?.locale?.time_format) {
    case "12":
      return true;
    case "24":
      return false;
    case "system":
      return localeUses12h(undefined);
    default:
      return localeUses12h(hass?.locale?.language || hass?.language);
  }
}

/**
 * A provider's "HH:MM" time in the chosen clock: "13:05" stays as it is for
 * 24 hours and becomes "1:05 PM" (in the viewer's language) for 12 hours.
 * Anything that is not a plain time of day is returned unchanged.
 */
export function formatClock(time: string | null | undefined, twelveHour: boolean, lang?: string): string {
  const value = time || "";
  if (!twelveHour) return value;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return value;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return value;
  const at = new Date(2000, 0, 1, hours, minutes);
  try {
    return at.toLocaleTimeString(lang || "en", { hour: "numeric", minute: "2-digit", hour12: true });
  } catch {
    const h = hours % 12 || 12;
    return `${h}:${match[2]} ${hours < 12 ? "AM" : "PM"}`;
  }
}
