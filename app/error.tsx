"use client";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="flex flex-col items-center gap-5 text-center">
      <h1>Something Went Wrong</h1>
      <p>We could not load this page. Please try again.</p>
      <button
        type="button"
        onClick={reset}
        className="bg-primary hover:bg-primary/90 cursor-pointer rounded-[6px] px-6 py-2.5 font-semibold text-black"
      >
        Try again
      </button>
    </section>
  );
}
