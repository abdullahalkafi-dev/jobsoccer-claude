"use client";

type PagerProps = {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  labels: { previous: string; next: string; pageOf: string };
};

/** Previous / next buttons under a result list. */
export function Pager({ page, totalPages, onChange, labels }: PagerProps) {
  const go = (next: number) => {
    onChange(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const button =
    "px-4 py-2 text-sm rounded-lg border border-gray-300 bg-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50";

  return (
    <div className="flex items-center justify-center gap-4 py-8">
      <button disabled={page <= 1} onClick={() => go(page - 1)} className={button}>
        {labels.previous}
      </button>
      <span className="text-sm text-gray-600">{labels.pageOf}</span>
      <button disabled={page >= totalPages} onClick={() => go(page + 1)} className={button}>
        {labels.next}
      </button>
    </div>
  );
}
