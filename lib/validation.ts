/**
 * Pure, dependency-free validation helpers.
 * Kept free of database / framework imports so they can be unit tested.
 */

export const EVENT_MODES = ["online", "offline", "hybrid"] as const;
export type EventMode = (typeof EVENT_MODES)[number];

const MODE_ALIASES: Record<string, EventMode> = {
  online: "online",
  virtual: "online",
  remote: "online",
  offline: "offline",
  "in-person": "offline",
  "in person": "offline",
  onsite: "offline",
  "on-site": "offline",
  hybrid: "hybrid",
};

/** Normalize a mode value (accepts legacy spellings, case-insensitive). */
export function normalizeMode(value: unknown): EventMode | null {
  if (typeof value !== "string") return null;
  return MODE_ALIASES[value.trim().toLowerCase()] ?? null;
}

/**
 * Turn a title into a URL slug. Accented characters are folded to their
 * ASCII base (é -> e); anything else non-alphanumeric is dropped.
 * Never returns an empty string.
 */
export function slugify(value: string): string {
  const slug = value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "event";
}

/**
 * Return `base` if free, otherwise `base-2`, `base-3`, ... until free.
 * `exists` checks whether a slug is already taken.
 */
export async function makeUniqueSlug(
  base: string,
  exists: (slug: string) => Promise<boolean>,
): Promise<string> {
  const root = slugify(base);
  if (!(await exists(root))) return root;
  for (let n = 2; ; n += 1) {
    const candidate = `${root}-${n}`;
    if (!(await exists(candidate))) return candidate;
  }
}

/** Normalize "9:00 AM" / "09:00" / "21:30" to 24h "HH:MM". Null if invalid. */
export function normalizeTime(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  const time24 = /^([01]\d|2[0-3]):([0-5]\d)$/;
  const time12 = /^(1[0-2]|0?[1-9]):([0-5]\d)\s*(am|pm)$/i;

  if (time24.test(trimmed)) return trimmed;

  const match = trimmed.match(time12);
  if (!match) return null;

  let hours = Number.parseInt(match[1], 10);
  const minutes = match[2];
  const meridiem = match[3].toLowerCase();
  if (meridiem === "pm" && hours < 12) hours += 12;
  if (meridiem === "am" && hours === 12) hours = 0;
  return `${hours.toString().padStart(2, "0")}:${minutes}`;
}

/**
 * Normalize a date to a sortable ISO string.
 * Date-only input ("2026-03-14") is kept as-is so no timezone shift occurs;
 * other parseable input becomes a full ISO timestamp. Null if invalid.
 */
export function normalizeDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnly) {
    const [, y, m, d] = dateOnly;
    const parsed = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
    if (
      parsed.getUTCFullYear() !== Number(y) ||
      parsed.getUTCMonth() !== Number(m) - 1 ||
      parsed.getUTCDate() !== Number(d)
    ) {
      return null;
    }
    return trimmed;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: unknown): value is string {
  return typeof value === "string" && EMAIL_REGEX.test(value.trim());
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * Parse a list field that may arrive as a real array, a JSON array string
 * ('["a","b"]'), or a comma/newline separated string ("a, b").
 * Returns null when a JSON-looking string is malformed or items are not
 * non-empty strings.
 */
export function parseStringArray(value: unknown): string[] | null {
  let items: unknown[];
  if (Array.isArray(value)) {
    items = value;
  } else if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (!Array.isArray(parsed)) return null;
        items = parsed;
      } catch {
        return null;
      }
    } else {
      items = trimmed.split(/[,\n]/);
    }
  } else if (value === undefined || value === null) {
    return [];
  } else {
    return null;
  }

  const cleaned: string[] = [];
  for (const item of items) {
    if (typeof item !== "string" || !item.trim()) return null;
    cleaned.push(item.trim());
  }
  return cleaned;
}

export interface EventInput {
  title: string;
  description: string;
  overview: string;
  venue: string;
  location: string;
  date: string;
  time: string;
  mode: EventMode;
  audience: string;
  agenda: string[];
  organizer: string;
  tags: string[];
  capacity?: number;
}

export type ValidationResult =
  | { ok: true; data: EventInput }
  | { ok: false; errors: string[] };

const REQUIRED_STRING_FIELDS = [
  "title",
  "description",
  "overview",
  "venue",
  "location",
  "audience",
  "organizer",
] as const;

/**
 * Validate + normalize raw event input (from form data or JSON).
 * Only whitelisted fields are read — anything else in `raw` is ignored.
 */
export function validateEventInput(
  raw: Record<string, unknown>,
): ValidationResult {
  const errors: string[] = [];
  const data = {} as Record<string, unknown>;

  for (const field of REQUIRED_STRING_FIELDS) {
    const value = raw[field];
    if (typeof value !== "string" || !value.trim()) {
      errors.push(`${field} is required`);
    } else {
      data[field] = value.trim();
    }
  }

  const date = normalizeDate(raw.date);
  if (!date) errors.push("date must be a valid date");
  else data.date = date;

  const time = normalizeTime(raw.time);
  if (!time) errors.push("time must be a valid time (e.g. 09:00 or 9:00 AM)");
  else data.time = time;

  const mode = normalizeMode(raw.mode);
  if (!mode) {
    errors.push(`mode must be one of: ${EVENT_MODES.join(", ")}`);
  } else {
    data.mode = mode;
  }

  const tags = parseStringArray(raw.tags);
  if (!tags || tags.length === 0) {
    errors.push("tags must be a non-empty list");
  } else {
    data.tags = tags;
  }

  const agenda = parseStringArray(raw.agenda);
  if (!agenda || agenda.length === 0) {
    errors.push("agenda must be a non-empty list");
  } else {
    data.agenda = agenda;
  }

  if (
    raw.capacity !== undefined &&
    raw.capacity !== null &&
    raw.capacity !== ""
  ) {
    const capacity =
      typeof raw.capacity === "number"
        ? raw.capacity
        : Number.parseInt(String(raw.capacity), 10);
    if (!Number.isInteger(capacity) || capacity < 1) {
      errors.push("capacity must be a positive whole number");
    } else {
      data.capacity = capacity;
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, data: data as unknown as EventInput };
}

/** Validate a partial update: only fields present in `raw` are checked. */
export function validateEventPatch(
  raw: Record<string, unknown>,
): { ok: true; data: Partial<EventInput> } | { ok: false; errors: string[] } {
  const present: Record<string, unknown> = {};
  const known = [
    ...REQUIRED_STRING_FIELDS,
    "date",
    "time",
    "mode",
    "tags",
    "agenda",
    "capacity",
  ];
  for (const field of known) {
    if (field in raw) present[field] = raw[field];
  }
  if (Object.keys(present).length === 0) {
    return { ok: false, errors: ["no updatable fields provided"] };
  }
  // Reuse the full validator by filling absent fields with valid dummies,
  // then keep only the fields that were actually present.
  const dummy: Record<string, unknown> = {
    title: "x",
    description: "x",
    overview: "x",
    venue: "x",
    location: "x",
    audience: "x",
    organizer: "x",
    date: "2026-01-01",
    time: "09:00",
    mode: "online",
    tags: ["x"],
    agenda: ["x"],
  };
  const result = validateEventInput({ ...dummy, ...present });
  if (!result.ok) return result;
  const data: Record<string, unknown> = {};
  for (const field of Object.keys(present)) {
    data[field] = (result.data as unknown as Record<string, unknown>)[field];
  }
  return { ok: true, data: data as Partial<EventInput> };
}
