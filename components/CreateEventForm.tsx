"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const inputClass =
  "bg-dark-200 text-light-100 w-full rounded-[6px] px-4 py-2.5";
const labelClass = "flex flex-col gap-2 text-sm";

export default function CreateEventForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPending(true);
    setErrors([]);

    const form = new FormData(e.currentTarget);
    const token = String(form.get("adminToken") ?? "").trim();
    form.delete("adminToken");

    // Client-side checks for the common mistakes; the server re-validates.
    const image = form.get("image");
    const localErrors: string[] = [];
    if (!(image instanceof File) || image.size === 0) {
      localErrors.push("Please choose an event image.");
    } else if (!image.type.startsWith("image/")) {
      localErrors.push("The image must be an image file.");
    } else if (image.size > 5 * 1024 * 1024) {
      localErrors.push("The image must be 5MB or smaller.");
    }
    if (localErrors.length > 0) {
      setErrors(localErrors);
      setPending(false);
      return;
    }

    try {
      const res = await fetch("/api/events", {
        method: "POST",
        body: form,
        headers: token ? { "x-admin-token": token } : undefined,
      });
      const data: {
        message?: string;
        errors?: string[];
        event?: { slug?: string };
      } = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrors(
          data.errors?.length
            ? data.errors
            : [data.message ?? "Failed to create the event."],
        );
        return;
      }
      router.push(
        data.event?.slug ? `/events/${data.event.slug}` : "/events",
      );
      router.refresh();
    } catch {
      setErrors(["Network error. Please try again."]);
    } finally {
      setPending(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto flex w-full max-w-2xl flex-col gap-5"
    >
      {errors.length > 0 && (
        <div
          role="alert"
          className="rounded-[6px] border border-red-500/50 px-4 py-3 text-sm text-red-300"
        >
          <ul className="list-inside list-disc">
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      <label className={labelClass}>
        Title
        <input name="title" required className={inputClass} />
      </label>
      <label className={labelClass}>
        Description
        <textarea name="description" required rows={2} className={inputClass} />
      </label>
      <label className={labelClass}>
        Overview
        <textarea name="overview" required rows={4} className={inputClass} />
      </label>
      <label className={labelClass}>
        Image (max 5MB)
        <input
          name="image"
          type="file"
          accept="image/*"
          required
          className={inputClass}
        />
      </label>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className={labelClass}>
          Venue
          <input name="venue" required className={inputClass} />
        </label>
        <label className={labelClass}>
          Location
          <input name="location" required className={inputClass} />
        </label>
        <label className={labelClass}>
          Date
          <input name="date" type="date" required className={inputClass} />
        </label>
        <label className={labelClass}>
          Time
          <input name="time" type="time" required className={inputClass} />
        </label>
        <label className={labelClass}>
          Mode
          <select name="mode" required className={inputClass} defaultValue="offline">
            <option value="offline">Offline</option>
            <option value="online">Online</option>
            <option value="hybrid">Hybrid</option>
          </select>
        </label>
        <label className={labelClass}>
          Audience
          <input
            name="audience"
            required
            placeholder="e.g. Frontend developers"
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          Organizer
          <input name="organizer" required className={inputClass} />
        </label>
        <label className={labelClass}>
          Capacity (optional)
          <input
            name="capacity"
            type="number"
            min={1}
            className={inputClass}
          />
        </label>
      </div>

      <label className={labelClass}>
        Tags (comma separated)
        <input
          name="tags"
          required
          placeholder="react, nextjs, typescript"
          className={inputClass}
        />
      </label>
      <label className={labelClass}>
        Agenda (one item per line)
        <textarea
          name="agenda"
          required
          rows={4}
          placeholder={"Welcome\nKeynote\nNetworking"}
          className={inputClass}
        />
      </label>
      <label className={labelClass}>
        Admin token (only if the server requires one)
        <input
          name="adminToken"
          type="password"
          autoComplete="off"
          className={inputClass}
        />
      </label>

      <button
        type="submit"
        disabled={pending}
        className="bg-primary hover:bg-primary/90 w-full cursor-pointer rounded-[6px] px-4 py-2.5 text-lg font-semibold text-black disabled:opacity-60"
      >
        {pending ? "Creating..." : "Create Event"}
      </button>
    </form>
  );
}
