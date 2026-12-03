import { QuoteStatus, type Quote } from "../types/quote";

const ORDER_DELIVERED = 10;

export type Tone = "red" | "orange" | "green" | "gray";

export const isDelivered = (q: Quote) => q.orderStatus === ORDER_DELIVERED;

export const formatMoney = (value: number) =>
  `$${value.toLocaleString("es-MX", { maximumFractionDigits: 2 })}`;

export const formatDate = (date: string) => date.split("-").reverse().join("/");

export function getDeliveryInfo(q: Quote): { label: string; detail: string; tone: Tone } {
  const date = formatDate(q.deliveryDate);

  if (q.status === QuoteStatus.CANCELADA) return { label: "Cancelada", detail: date, tone: "gray" };
  if (isDelivered(q)) return { label: "Entregada", detail: date, tone: "gray" };

  const [y, m, d] = q.deliveryDate.split("-").map(Number);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((new Date(y, m - 1, d).getTime() - today.getTime()) / 86_400_000);

  if (days < 0) {
    return { label: days === -1 ? "Venció ayer" : `Venció hace ${-days} días`, detail: date, tone: "red" };
  }
  if (days === 0) return { label: "Hoy", detail: "Vence hoy", tone: "red" };
  if (days <= 5) {
    return { label: days === 1 ? "Mañana" : `En ${days} días`, detail: date, tone: "orange" };
  }
  return { label: `En ${days} días`, detail: date, tone: "green" };
}

export function getPaymentState(q: Quote): { label: string; tone: Tone } {
  if (q.status === QuoteStatus.CANCELADA) return { label: "Cancelada", tone: "gray" };
  if (q.balanceDue <= 0) return { label: "Liquidada", tone: "green" };
  if (q.advance > 0) return { label: "Abono parcial", tone: "orange" };
  return { label: "Por cobrar", tone: getDeliveryInfo(q).tone };
}

export function getQuoteActions(q: Quote) {
  const cancelled = q.status === QuoteStatus.CANCELADA;
  const pending = q.status === QuoteStatus.PENDIENTE;

  return {
    canEdit: !cancelled && !isDelivered(q),
    canAccept: pending,
    canDelete: pending,
    canAddArticles: q.status === QuoteStatus.ACEPTADA && !isDelivered(q),
    canPay: !cancelled && q.balanceDue > 0,
  };
}