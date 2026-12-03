import { useState, useCallback, useEffect } from "react";
import {
  getQuotes,
  createQuote,
  updateQuote,
  deleteQuote,
  acceptQuote,
  addQuoteIva,
  addQuoteArticles,
  getQuotesSummary,
} from "../services/quote.service";
import type {
  Quote,
  QuotesPagination,
  QuoteCreatePayload,
  QuoteUpdatePayload,
  QuotePriority,
  QuoteAcceptResponse,
  QuoteIvaResponse,
  QuoteAddArticlesPayload,
  QuoteAddArticlesResponse,
  QuotePaymentFilter,
  QuotesSummary,
} from "../types/quote";

interface UseQuotesResult {
  quotes: Quote[];
  pagination: QuotesPagination | null;
  loading: boolean;
  error: Error | null;
  search: string;
  setSearch: (v: string) => void;
  status: number | "all";
  setStatus: (v: number | "all") => void;
  priority: QuotePriority | "all";
  setPriority: (v: QuotePriority | "all") => void;
  dateFrom: string;
  setDateFrom: (v: string) => void;
  dateTo: string;
  setDateTo: (v: string) => void;
  payment: QuotePaymentFilter | "all";
  setPayment: (v: QuotePaymentFilter | "all") => void;
  summary: QuotesSummary | null;
  page: number;
  setPage: (v: number) => void;
  refetch: () => void;
  createQuote: (payload: QuoteCreatePayload) => Promise<void>;
  updateQuote: (id: number, payload: QuoteUpdatePayload) => Promise<void>;
  deleteQuote: (id: number) => Promise<void>;
  acceptQuote: (id: number) => Promise<QuoteAcceptResponse>;
  addQuoteIva: (id: number) => Promise<QuoteIvaResponse>;
  addQuoteArticles: (
    id: number,
    payload: QuoteAddArticlesPayload
  ) => Promise<QuoteAddArticlesResponse>;
}

export function useQuotes(): UseQuotesResult {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [pagination, setPagination] = useState<QuotesPagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<number | "all">("all");
  const [priority, setPriority] = useState<QuotePriority | "all">("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [payment, setPayment] = useState<QuotePaymentFilter | "all">("all");
  const [summary, setSummary] = useState<QuotesSummary | null>(null);
  const [page, setPage] = useState(1);

  // Al cambiar un filtro se regresa a la primera página
  const withPageReset =
    <T,>(setter: (v: T) => void) =>
    (value: T) => {
      setter(value);
      setPage(1);
    };

  const fetchQuotes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { quotes: list, pagination: p } = await getQuotes({
        search: search || undefined,
        initialDate: dateFrom || undefined,
        finalDate: dateTo || undefined,
        priority: priority !== "all" ? priority.toLowerCase() : undefined,
        status: status !== "all" ? status : undefined,
        payment: payment !== "all" ? payment : undefined,
        page,
      });
      setQuotes(list);
      setPagination(p);
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Error al obtener las cotizaciones"));
    } finally {
      setLoading(false);
    }
  }, [search, status, priority, dateFrom, dateTo, payment, page]);

  useEffect(() => {
    fetchQuotes();
  }, [fetchQuotes]);

  const fetchSummary = useCallback(async () => {
    try {
      setSummary(await getQuotesSummary());
    } catch {
      setSummary(null);
    }
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const refresh = useCallback(async () => {
    await Promise.all([fetchQuotes(), fetchSummary()]);
  }, [fetchQuotes, fetchSummary]);

  const create = useCallback(
    async (payload: QuoteCreatePayload) => {
      await createQuote(payload);
      await refresh();
    },
    [refresh]
  );

  const update = useCallback(
    async (id: number, payload: QuoteUpdatePayload) => {
      await updateQuote(id, payload);
      await refresh();
    },
    [refresh]
  );

  const remove = useCallback(
    async (id: number) => {
      await deleteQuote(id);
      await refresh();
    },
    [refresh]
  );

  const accept = useCallback(
    async (id: number) => {
      const response = await acceptQuote(id);
      await refresh();
      return response;
    },
    [refresh]
  );

  const addIva = useCallback(
    async (id: number) => {
      const response = await addQuoteIva(id);
      await refresh();
      return response;
    },
    [refresh]
  );

  const addArticles = useCallback(
    async (id: number, payload: QuoteAddArticlesPayload) => {
      const response = await addQuoteArticles(id, payload);
      await refresh();
      return response;
    },
    [refresh]
  );

  return {
    quotes,
    pagination,
    loading,
    error,
    search,
    setSearch: withPageReset(setSearch),
    status,
    setStatus: withPageReset(setStatus),
    priority,
    setPriority: withPageReset(setPriority),
    dateFrom,
    setDateFrom: withPageReset(setDateFrom),
    dateTo,
    setDateTo: withPageReset(setDateTo),
    payment,
    setPayment: withPageReset(setPayment),
    summary,
    page,
    setPage,
    refetch: refresh,
    createQuote: create,
    updateQuote: update,
    deleteQuote: remove,
    acceptQuote: accept,
    addQuoteIva: addIva,
    addQuoteArticles: addArticles,
  };
}