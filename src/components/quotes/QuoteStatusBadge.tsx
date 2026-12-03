import { QuoteStatus } from "../../types/quote";

interface Props {
  status: QuoteStatus;
  delivered?: boolean;
}

export default function QuoteStatusBadge({ status, delivered = false }: Props) {
  const base = "whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium";

  if (status === QuoteStatus.CANCELADA) {
    return <span className={`${base} bg-red-100 text-red-700`}>Cancelada</span>;
  }
  if (delivered) {
    return <span className={`${base} bg-slate-200 text-slate-700`}>Entregada</span>;
  }
  if (status === QuoteStatus.ACEPTADA) {
    return <span className={`${base} bg-green-100 text-green-700`}>Aceptada</span>;
  }
  if (status === QuoteStatus.LIQUIDADA) {
    return <span className={`${base} bg-green-100 text-green-700`}>Liquidada</span>;
  }
  return <span className={`${base} bg-yellow-100 text-yellow-700`}>Pendiente</span>;
}