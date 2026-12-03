import { ChevronLeft, ChevronRight } from "lucide-react";

import type { QuotesPagination } from "../../types/quote";

const PAGE_SIZE = 10;

interface Props {
  pagination: QuotesPagination;
  onPageChange: (page: number) => void;
}

export default function QuotePagination({ pagination, onPageChange }: Props) {
  const { page, total, totalPages, hasPrev, hasNext } = pagination;
  if (total === 0) return null;

  const from = (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);

  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const pages = Array.from({ length: Math.min(5, totalPages) }, (_, i) => start + i);

  const button = "flex h-10 min-w-10 items-center justify-center rounded-xl border px-3 text-sm transition disabled:opacity-40";
  const idle = "border-slate-200 bg-white text-slate-600 hover:bg-blue-50";

  return (
    <div className="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row">
      <p className="text-sm text-slate-500">
        Mostrando {from}–{to} de {total} cotizaciones
      </p>
      <div className="flex gap-2">
        <button onClick={() => onPageChange(page - 1)} disabled={!hasPrev} aria-label="Anterior" className={`${button} ${idle}`}>
          <ChevronLeft size={18} />
        </button>
        {pages.map((p) => (
          <button
            key={p}
            onClick={() => onPageChange(p)}
            className={`${button} ${p === page ? "border-blue-600 bg-blue-600 text-white" : idle}`}
          >
            {p}
          </button>
        ))}
        <button onClick={() => onPageChange(page + 1)} disabled={!hasNext} aria-label="Siguiente" className={`${button} ${idle}`}>
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}