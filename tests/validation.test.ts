import { describe, expect, it } from "vitest";
import {
  isValidEmail,
  makeUniqueSlug,
  normalizeDate,
  normalizeMode,
  normalizeTime,
  parseStringArray,
  slugify,
  validateEventInput,
  validateEventPatch,
} from "@/lib/validation";

describe("slugify", () => {
  it("lowercases and hyphenates", () => {
    expect(slugify("React Summit 2025")).toBe("react-summit-2025");
  });

  it("folds accented characters", () => {
    expect(slugify("Conférence Développeurs à Paris")).toBe(
      "conference-developpeurs-a-paris",
    );
  });

  it("never returns an empty slug", () => {
    expect(slugify("!!!")).toBe("event");
    expect(slugify("   ")).toBe("event");
  });

  it("trims stray hyphens", () => {
    expect(slugify("--Hello-- World--")).toBe("hello-world");
  });
});

describe("makeUniqueSlug", () => {
  it("returns the base slug when free", async () => {
    await expect(makeUniqueSlug("My Event", async () => false)).resolves.toBe(
      "my-event",
    );
  });

  it("appends -2, -3 on collisions", async () => {
    const taken = new Set(["my-event", "my-event-2"]);
    await expect(
      makeUniqueSlug("My Event", async (s) => taken.has(s)),
    ).resolves.toBe("my-event-3");
  });
});

describe("normalizeTime", () => {
  it("accepts 24h time", () => {
    expect(normalizeTime("09:30")).toBe("09:30");
    expect(normalizeTime("21:05")).toBe("21:05");
  });

  it("converts 12h time", () => {
    expect(normalizeTime("9:00 AM")).toBe("09:00");
    expect(normalizeTime("6:30 pm")).toBe("18:30");
    expect(normalizeTime("12:00 AM")).toBe("00:00");
    expect(normalizeTime("12:00 PM")).toBe("12:00");
  });

  it("rejects invalid times", () => {
    expect(normalizeTime("25:00")).toBeNull();
    expect(normalizeTime("9:60")).toBeNull();
    expect(normalizeTime("noon")).toBeNull();
    expect(normalizeTime(900)).toBeNull();
  });
});

describe("normalizeDate", () => {
  it("keeps date-only input as-is", () => {
    expect(normalizeDate("2026-03-14")).toBe("2026-03-14");
  });

  it("rejects impossible dates", () => {
    expect(normalizeDate("2026-02-30")).toBeNull();
    expect(normalizeDate("not a date")).toBeNull();
  });

  it("normalizes full timestamps to ISO", () => {
    expect(normalizeDate("2026-03-14T10:00:00.000Z")).toBe(
      "2026-03-14T10:00:00.000Z",
    );
  });
});

describe("normalizeMode", () => {
  it("accepts canonical and legacy spellings case-insensitively", () => {
    expect(normalizeMode("Online")).toBe("online");
    expect(normalizeMode("in-person")).toBe("offline");
    expect(normalizeMode("HYBRID")).toBe("hybrid");
  });

  it("rejects unknown modes", () => {
    expect(normalizeMode("carrier pigeon")).toBeNull();
  });
});

describe("isValidEmail", () => {
  it("accepts normal addresses", () => {
    expect(isValidEmail("dev@example.com")).toBe(true);
  });

  it("rejects malformed addresses", () => {
    expect(isValidEmail("dev@")).toBe(false);
    expect(isValidEmail("dev example.com")).toBe(false);
    expect(isValidEmail("")).toBe(false);
    expect(isValidEmail(undefined)).toBe(false);
  });
});

describe("parseStringArray", () => {
  it("parses JSON arrays", () => {
    expect(parseStringArray('["react","nextjs"]')).toEqual([
      "react",
      "nextjs",
    ]);
  });

  it("parses comma and newline separated strings", () => {
    expect(parseStringArray("react, nextjs")).toEqual(["react", "nextjs"]);
    expect(parseStringArray("Welcome\nKeynote")).toEqual([
      "Welcome",
      "Keynote",
    ]);
  });

  it("rejects malformed JSON and non-string items", () => {
    expect(parseStringArray('["react",')).toBeNull();
    expect(parseStringArray([1, 2])).toBeNull();
    expect(parseStringArray(["ok", "  "])).toBeNull();
  });
});

const validInput = {
  title: "React Summit",
  description: "A conference",
  overview: "Long overview",
  venue: "RAI",
  location: "Amsterdam",
  date: "2026-06-13",
  time: "9:00 AM",
  mode: "Offline",
  audience: "Frontend developers",
  agenda: "Welcome\nKeynote",
  organizer: "React Team",
  tags: "react, conference",
};

describe("validateEventInput", () => {
  it("accepts and normalizes valid input", () => {
    const result = validateEventInput(validInput);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.time).toBe("09:00");
      expect(result.data.mode).toBe("offline");
      expect(result.data.tags).toEqual(["react", "conference"]);
      expect(result.data.agenda).toEqual(["Welcome", "Keynote"]);
    }
  });

  it("ignores unknown fields (no mass assignment)", () => {
    const result = validateEventInput({
      ...validInput,
      slug: "hacked",
      isAdmin: true,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).not.toHaveProperty("slug");
      expect(result.data).not.toHaveProperty("isAdmin");
    }
  });

  it("collects errors for missing and invalid fields", () => {
    const result = validateEventInput({ title: "", date: "nope" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.length).toBeGreaterThan(3);
    }
  });

  it("validates capacity when present", () => {
    expect(validateEventInput({ ...validInput, capacity: "50" }).ok).toBe(
      true,
    );
    expect(validateEventInput({ ...validInput, capacity: "0" }).ok).toBe(
      false,
    );
    expect(validateEventInput({ ...validInput, capacity: "abc" }).ok).toBe(
      false,
    );
  });
});

describe("validateEventPatch", () => {
  it("only returns provided fields", () => {
    const result = validateEventPatch({ title: "New Title", slug: "x" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toEqual({ title: "New Title" });
    }
  });

  it("rejects empty patches and invalid values", () => {
    expect(validateEventPatch({}).ok).toBe(false);
    expect(validateEventPatch({ mode: "telepathy" }).ok).toBe(false);
  });
});
