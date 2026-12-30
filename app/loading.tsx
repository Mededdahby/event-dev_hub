export default function Loading() {
  return (
    <section aria-busy="true" className="flex flex-col items-center gap-5">
      <p className="text-light-200">Loading...</p>
      <div className="events w-full list-none">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="bg-dark-100 border-dark-200 h-[300px] animate-pulse rounded-lg border"
          />
        ))}
      </div>
    </section>
  );
}
