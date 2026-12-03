import {
  AlertCircle, AlertTriangle, Ban, CalendarDays, CheckCheck, CheckCircle2,
  CircleDollarSign, Eye, HandCoins, PackagePlus, Pencil, Trash2,
} from "lucide-react";

import { QuoteStatus, type Quote } from "../../types/quote";
import {
  formatMoney, getDeliveryInfo, getPaymentState, getQuoteActions, isDelivered, type Tone,
} from "../../utils/quoteView";

import QuoteStatusBadge from "./QuoteStatusBadge";
import QuotePriorityBadge from "./QuotePriorityBagde";

interface Props {
  quotes: Quote[];
  onPreview: (quote: Quote) => void;
  onEdit: (quote: Quote) => void;
  onPay: (quote: Quote) => void;
  onAccept: (quote: Quote) => void;
  onAddArticles: (quote: Quote) => void;
  onDelete: (quote: Quote) => void;
}

const TONES: Record<Tone, { row: string; bar: string; text: string; soft: string; pill: string }> = {
  red: { row: "bg-red-50/60", bar: "border-l-red-500", text: "text-red-600", soft: "bg-red-100/60", pill: "bg-red-100 text-red-700" },
  orange: { row: "bg-orange-50/60", bar: "border-l-orange-400", text: "text-orange-600", soft: "bg-orange-100/60", pill: "bg-orange-100 text-orange-700" },
  green: { row: "bg-emerald-50/40", bar: "border-l-emerald-500", text: "text-emerald-600", soft: "bg-emerald-100/50", pill: "bg-emerald-100 text-emerald-700" },
  gray: { row: "bg-slate-50/60", bar: "border-l-slate-400", text: "text-slate-500", soft: "bg-slate-100", pill: "bg-slate-200 text-slate-700" },
};

const HEADERS = [
  "Folio", "Cliente", "Fecha entrega", "Productos", "Piezas",
  "Total", "Anticipo", "Saldo", "Prioridad", "Estado", "Acciones",
];

const BUTTON = "flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white transition";

function PaymentIcon({ label }: { label: string }) {
  if (label === "Liquidada") return <CheckCircle2 size={13} />;
  if (label === "Abono parcial") return <AlertCircle size={13} />;
  if (label === "Cancelada") return <Ban size={13} />;
  return <CircleDollarSign size={13} />;
}

export default function QuoteTable({
  quotes, onPreview, onEdit, onPay, onDelete, onAccept, onAddArticles,
}: Props) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full">
          <thead className="bg-slate-50">
            <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {HEADERS.map((header, i) => (
                <th key={header} className={`px-3 py-4 ${i < 4 ? "text-left" : "text-center"}`}>
                  {header}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {quotes.map((quote) => {
              const delivery = getDeliveryInfo(quote);
              const payment = getPaymentState(quote);
              const actions = getQuoteActions(quote);
              const tone = TONES[delivery.tone];
              const paymentTone = TONES[payment.tone];
              const urgent = payment.label === "Por cobrar" && payment.tone === "red";

              return (
                <tr key={quote.id} className={`border-t border-slate-100 transition hover:brightness-[0.98] ${tone.row}`}>
                  <td className={`border-l-4 px-3 py-4 ${tone.bar}`}>
                    <span className={`whitespace-nowrap rounded-lg px-2 py-1 text-sm font-semibold ${tone.pill}`}>
                      {quote.folio}
                    </span>
                  </td>

                  <td className="px-3 py-4 font-semibold text-slate-800">{quote.clientName}</td>

                  <td className="whitespace-nowrap px-3 py-4">
                    <div className="flex items-start gap-2">
                      <CalendarDays size={18} className={tone.text} />
                      <div>
                        <p className={`text-sm font-semibold ${tone.text}`}>{delivery.label}</p>
                        <p className="text-xs text-slate-400">{delivery.detail}</p>
                      </div>
                    </div>
                  </td>

                  <td className="px-3 py-4">
                    <div className="space-y-1">
                      {quote.details.slice(0, 2).map((item) => (
                        <p key={item.detailId} className="text-sm text-slate-700">• {item.description}</p>
                      ))}
                      {quote.details.length > 2 && (
                        <span className="text-xs text-blue-600">+{quote.details.length - 2} más</span>
                      )}
                    </div>
                  </td>

                  <td className="px-3 py-4 text-center">
                    <p className="font-semibold text-slate-800">{quote.pieces}</p>
                    <p className="text-xs text-slate-400">piezas</p>
                  </td>

                  <td className="px-3 py-4 text-center font-bold text-slate-800">{formatMoney(quote.total)}</td>

                  <td className="px-3 py-4 text-center font-semibold text-emerald-600">{formatMoney(quote.advance)}</td>

                  <td className="px-3 py-4">
                    <div className={`flex flex-col items-center gap-1 rounded-xl px-3 py-2 ${paymentTone.soft}`}>
                      <span className={`font-bold ${urgent ? "text-red-600" : "text-slate-800"}`}>
                        {formatMoney(quote.balanceDue)}
                      </span>
                      <span className={`flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${paymentTone.pill}`}>
                        {urgent ? <AlertTriangle size={13} /> : <PaymentIcon label={payment.label} />}
                        {payment.label}
                      </span>
                    </div>
                  </td>

                  <td className="px-3 py-4 text-center">
                    <QuotePriorityBadge priority={quote.priority} />
                  </td>

                  <td className="px-3 py-4 text-center">
                    <QuoteStatusBadge
                      status={quote.status === QuoteStatus.LIQUIDADA ? QuoteStatus.ACEPTADA : quote.status}
                      delivered={isDelivered(quote)}
                    />
                  </td>

                  <td className="px-3 py-4">
                    <div className="flex justify-center gap-2">
                      <button onClick={() => onPreview(quote)} title="Ver" className={`${BUTTON} hover:bg-blue-100 hover:text-blue-700`}>
                        <Eye size={18} />
                      </button>
                      {actions.canEdit && (
                        <button onClick={() => onEdit(quote)} title="Editar" className={`${BUTTON} hover:bg-amber-100 hover:text-amber-700`}>
                          <Pencil size={18} />
                        </button>
                      )}
                      {actions.canAddArticles && (
                        <button onClick={() => onAddArticles(quote)} title="Agregar artículos" className={`${BUTTON} hover:bg-violet-100 hover:text-violet-700`}>
                          <PackagePlus size={18} />
                        </button>
                      )}
                      {actions.canAccept && (
                        <button onClick={() => onAccept(quote)} title="Aceptar cotización" className={`${BUTTON} hover:bg-green-100 hover:text-green-700`}>
                          <CheckCheck size={18} />
                        </button>
                      )}
                      {actions.canPay && (
                        <button onClick={() => onPay(quote)} title="Registrar abono" className={`${BUTTON} hover:bg-emerald-100 hover:text-emerald-700`}>
                          <HandCoins size={18} />
                        </button>
                      )}
                      {actions.canDelete && (
                        <button onClick={() => onDelete(quote)} title="Eliminar" className={`${BUTTON} hover:bg-red-100 hover:text-red-700`}>
                          <Trash2 size={18} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}

            {quotes.length === 0 && (
              <tr>
                <td colSpan={HEADERS.length} className="py-12 text-center text-slate-400">
                  No se encontraron cotizaciones.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}