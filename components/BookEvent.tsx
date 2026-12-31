"use client";
import { BookEventAction } from "@/lib/actions/Booking.actions";
import { useState } from "react";

const BookEvent = ({ slug, eventId }: { slug: string; eventId: string }) => {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    setMessage(null);
    setIsError(false);
    try {
      const result = await BookEventAction({ eventId, slug, email });
      setMessage(result.message);
      if (result.status === "success") {
        setSubmitted(true);
      } else {
        setIsError(result.status === "error");
        if (result.status === "already-booked") setSubmitted(true);
      }
    } catch {
      setIsError(true);
      setMessage("Failed to book this event. Please try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div id="book-event">
      {submitted ? (
        <p className="text-sm" role="status">
          {message ?? "You're booked. See you there!"}
        </p>
      ) : (
        <form className="booking-form" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="email" className="sr-only">
              Email Address
            </label>
            <input
              type="email"
              id="email"
              placeholder="Your email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={pending}
            />
          </div>
          {message && (
            <p
              className={isError ? "text-sm text-red-400" : "text-sm"}
              role={isError ? "alert" : "status"}
            >
              {message}
            </p>
          )}
          <button className="button-submit" type="submit" disabled={pending}>
            {pending ? "Booking..." : "Book Now"}
          </button>
        </form>
      )}
    </div>
  );
};

export default BookEvent;
