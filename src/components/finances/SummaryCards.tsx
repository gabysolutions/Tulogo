import type { ReactNode } from "react";
import { PiggyBank, Receipt, Scale, TrendingUp, Wallet } from "lucide-react";
import { money, monthLabel } from "../../utils/format";
import type { PendingPayments } from "../../types/finance";

interface Props {
  utility: number;
  payments: number;
  expenses: number;
  month: string;
  pending?: PendingPayments;
}

export function SummaryCards({ utility, payments, expenses, month, pending }: Props) {
  const margin = payments > 0 ? Math.round((utility / payments) * 100) : 0;
  return (
    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      <Card
        icon={<TrendingUp className="size-5" />}
        value={money(utility)}
        title="Utilidad del mes"
        note="Ingresos menos gastos"
        highlight
      />
      <Card
        icon={<PiggyBank className="size-5" />}
        value={money(payments)}
        title="Ingresos del mes"
        note="Pagos y anticipos recibidos"
        tone="success"
      />
      <Card
        icon={<Receipt className="size-5" />}
        value={money(expenses)}
        title="Gastos del mes"
        note="Gastos registrados"
        tone="danger"
      />
      <Card
        icon={<Scale className="size-5" />}
        value={`${margin}%`}
        title="Margen de utilidad"
        note={`Periodo: ${monthLabel(month)}`}
      />
      {pending && (
        <Card
          icon={<Wallet className="size-5" />}
          value={money(pending.total_pending)}
          title="Por cobrar (total)"
          note={`${pending.documents} documentos con saldo`}
          hint={`Cotizaciones: ${money(pending.quotes_pending)}\nVentas: ${money(pending.sales_pending)}`}
        />
      )}
    </section>
  );
}

function Card({
  icon,
  value,
  title,
  note,
  tone,
  highlight,
  hint,
}: {
  icon: ReactNode;
  value: string;
  title: string;
  note: string;
  tone?: "success" | "danger";
  highlight?: boolean;
  hint?: string;
}) {
  const color = tone === "success" ? "text-success" : tone === "danger" ? "text-danger" : "";
  return (
    <div
      title={hint}
      className={`card-elevated p-5 ${highlight ? "!border-transparent !bg-primary text-primary-foreground" : ""}`}
    >
      <span
        className={`flex size-9 items-center justify-center rounded-lg ${
          highlight ? "bg-primary-foreground/15" : "bg-secondary"
        }`}
      >
        {icon}
      </span>
      <p className={`mt-4 text-3xl font-bold tracking-tight ${highlight ? "" : color}`}>{value}</p>
      <p className="mt-1 font-medium">{title}</p>
      <p className={`text-sm ${highlight ? "opacity-80" : "text-muted-foreground"}`}>{note}</p>
    </div>
  );
}