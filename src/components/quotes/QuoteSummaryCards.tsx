import { CheckCircle2, ClipboardList, Clock, DollarSign, Wallet } from "lucide-react";

import type { QuotesSummary } from "../../types/quote";
import { formatMoney } from "../../utils/quoteView";

interface Props {
  summary: QuotesSummary | null;
}

export default function QuoteSummaryCards({ summary }: Props) {
  const count = (value?: number) => (value === undefined ? "—" : String(value));
  const money = (value?: number) => (value === undefined ? "—" : formatMoney(value));

  const cards = [
    { label: "Total", value: count(summary?.total), Icon: ClipboardList, card: "bg-blue-50", icon: "text-blue-600" },
    { label: "Aceptadas", value: count(summary?.accepted), Icon: CheckCircle2, card: "bg-teal-50", icon: "text-teal-600" },
    { label: "Por cobrar", value: money(summary?.receivable), Icon: DollarSign, card: "bg-violet-50", icon: "text-violet-600" },
    { label: "Pendientes", value: count(summary?.pending), Icon: Clock, card: "bg-orange-50", icon: "text-orange-500" },
    { label: "Liquidado", value: money(summary?.settled), Icon: Wallet, card: "bg-green-50", icon: "text-green-600" },
  ];

  return (
    <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {cards.map(({ label, value, Icon, card, icon }) => (
        <div key={label} className={`flex items-center gap-4 rounded-2xl p-5 ${card}`}>
          <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/70 ${icon}`}>
            <Icon size={26} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-2xl font-bold text-slate-800">{value}</p>
            <p className="text-sm text-slate-500">{label}</p>
          </div>
        </div>
      ))}
    </section>
  );
}