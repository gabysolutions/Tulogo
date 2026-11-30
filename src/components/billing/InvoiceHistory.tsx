import { useState } from "react";
import { AlertCircle, Ban, Check, Copy, FileCode2, FileText, Inbox, Loader2, Mail, ReceiptText  } from "lucide-react";
import type { CancelInvoicePayload, CancelMotive, Invoice, IssuePaymentComplementPayload, PaymentComplement } from "../../types/invoice";
import { usePaymentForms, type BillingActions } from "../../hooks/useBilling";
import { canCancel, formatDate, formatMoney, isValidEmail, shortUuid, toApiError } from "../../utils/invoiceUtils";
import { getSwal, showApiError, toast } from "../../utils/swal";
import { BillingStatusBadge } from "./BillingStatusBadge";
import { runCancelInvoiceFlow } from "./CancelInvoiceDialog";
import { CANCEL_MOTIVES } from "../../types/invoice";
import {round2} from "../../utils/invoiceUtils"

type Props = {
  invoices: Invoice[];
  actions: BillingActions;
  defaultEmail?: string;
  onChanged: () => void;
};

const iconBtn =
  "inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50";

export function InvoiceHistory({ invoices, actions, defaultEmail, onChanged }: Props) {
  const [copied, setCopied] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const paymentForms = usePaymentForms();

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      await showApiError(toApiError(e));
    } finally {
      setBusy(null);
    }
  };

  const copy = async (inv: Invoice) => {
    if (!inv.uuid) return;
    await navigator.clipboard?.writeText(inv.uuid);
    setCopied(inv.id);
    setTimeout(() => setCopied(null), 1500);
  };

const askEmail = async (title: string, folio?: string | null) => {
  const Swal = await getSwal();
  const res = await Swal.fire<{ email: string; subject?: string }>({
    title,
    html: `
      <div style="text-align:left;font-size:14px">
        <label style="font-weight:600">Correo *</label>
        <input id="snd-email" type="email" class="swal2-input" style="width:100%;margin:4px 0 10px" placeholder="cliente@correo.com" />
        <label style="font-weight:600">Asunto</label>
        <input id="snd-subject" class="swal2-input" style="width:100%;margin:4px 0 10px" placeholder="${folio ?? ""}" />
      </div>`,
    didOpen: () => {
      const input = Swal.getPopup()?.querySelector<HTMLInputElement>("#snd-email");
      if (input && defaultEmail) input.value = defaultEmail;
    },
    showCancelButton: true,
    confirmButtonText: "Enviar",
    cancelButtonText: "Cancelar",
    confirmButtonColor: "#2563eb",
    preConfirm: () => {
      const popup = Swal.getPopup()!;
      const email = (popup.querySelector("#snd-email") as HTMLInputElement).value.trim();
      if (!isValidEmail(email)) {
        Swal.showValidationMessage("Captura un correo válido");
        return false;
      }
      const subject = (popup.querySelector("#snd-subject") as HTMLInputElement).value.trim() || undefined;
      return { email, subject };
    },
  });
  return res.isConfirmed && res.value ? res.value : null;
};

const sendEmail = async (inv: Invoice) => {
  const payload = await askEmail(`Enviar factura ${inv.folio ?? ""}`, `Factura ${inv.folio ?? ""}`);
  if (!payload) return;
  await run(`send-${inv.id}`, async () => {
    const r = await actions.send(inv.id, payload);
    await toast("success", r.message);
  });
};

const issueComplement = async (inv: Invoice) => {
  const Swal = await getSwal();
  const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD en hora local
  const res = await Swal.fire<IssuePaymentComplementPayload>({
    title: `Complemento de pago · Factura ${inv.folio ?? ""}`,
    html: `
      <div style="text-align:left;font-size:14px">
        <p style="margin-bottom:8px">Saldo pendiente: <b>${formatMoney(inv.balance)}</b></p>
        <label style="font-weight:600">Fecha de pago *</label>
        <input id="cmp-date" type="date" class="swal2-input" style="width:100%;margin:4px 0 10px" value="${today}" max="${today}" />
        <label style="font-weight:600">Forma de pago *</label>
        <select id="cmp-form" class="swal2-select" style="width:100%;margin:4px 0 10px">
          ${paymentForms.map((f) => `<option value="${f.value}">${f.value} · ${f.name}</option>`).join("")}
        </select>
        <label style="font-weight:600">Monto *</label>
        <input id="cmp-amount" type="number" step="0.01" min="0" class="swal2-input" style="width:100%;margin:4px 0 0" value="${inv.balance}" />
      </div>`,
    showCancelButton: true,
    confirmButtonText: "Emitir complemento",
    cancelButtonText: "Cancelar",
    confirmButtonColor: "#2563eb",
    preConfirm: () => {
      const p = Swal.getPopup()!;
      const paymentDate = (p.querySelector("#cmp-date") as HTMLInputElement).value;
      const paymentForm = (p.querySelector("#cmp-form") as HTMLSelectElement).value;
      const amount = round2(Number((p.querySelector("#cmp-amount") as HTMLInputElement).value));
      if (!paymentDate) return Swal.showValidationMessage("Captura la fecha de pago"), false;
      if (!paymentForm) return Swal.showValidationMessage("Selecciona la forma de pago"), false;
      if (!Number.isFinite(amount) || amount <= 0) return Swal.showValidationMessage("El monto debe ser mayor a cero"), false;
      if (amount > inv.balance + 0.004)
        return Swal.showValidationMessage(`El máximo es ${formatMoney(inv.balance)}`), false;
      return { paymentDate, paymentForm, amount };
    },
  });
  if (!res.isConfirmed || !res.value) return;
  const payload = res.value;
  await run(`cmp-${inv.id}`, async () => {
    const c = await actions.issueComplement(inv.id, payload);
    await toast("success", `Complemento ${c.folio ?? ""} emitido`);
    onChanged();
  });
};

const cancelComplement = async (c: PaymentComplement) => {
  const Swal = await getSwal();
  const res = await Swal.fire<CancelInvoicePayload>({
    title: `Cancelar complemento ${c.folio ?? ""}`,
    html: `
      <div style="text-align:left;font-size:14px">
        <label style="font-weight:600">Motivo</label>
        <select id="cc-motive" class="swal2-select" style="width:100%;margin:4px 0 10px">
          ${CANCEL_MOTIVES.map((m) => `<option value="${m.value}" ${m.value === "02" ? "selected" : ""}>${m.value} · ${m.label}</option>`).join("")}
        </select>
        <label style="font-weight:600">UUID sustituto (solo motivo 01)</label>
        <input id="cc-uuid" class="swal2-input" style="width:100%;margin:4px 0 0" />
      </div>`,
    showCancelButton: true,
    confirmButtonText: "Cancelar complemento",
    cancelButtonText: "Volver",
    confirmButtonColor: "#dc2626",
    preConfirm: () => {
      const p = Swal.getPopup()!;
      const motive = (p.querySelector("#cc-motive") as HTMLSelectElement).value as CancelMotive;
      const uuid = (p.querySelector("#cc-uuid") as HTMLInputElement).value.trim();
      if (motive === "01" && !uuid) return Swal.showValidationMessage("El motivo 01 requiere UUID sustituto"), false;
      return { motive, uuidReplacement: uuid || undefined };
    },
  });
  if (!res.isConfirmed || !res.value) return;
  const payload = res.value;
  await run(`cc-${c.id}`, async () => {
    const r = await actions.cancelComplement(c.id, payload);
    await toast("success", r.message ?? "Complemento cancelado");
    onChanged();
  });
};

const sendComplementEmail = async (c: PaymentComplement) => {
  const payload = await askEmail(`Enviar complemento ${c.folio ?? ""}`, `Complemento ${c.folio ?? ""}`);
  if (!payload) return;
  await run(`cs-${c.id}`, async () => {
    const r = await actions.sendComplement(c.id, payload);
    await toast("success", r.message);
  });
};


  if (invoices.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 py-10 text-center">
        <Inbox className="h-10 w-10 text-slate-300" />
        <p className="mt-2 text-sm text-slate-500">Aún no hay facturas para esta cotización.</p>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {invoices.map((inv) => {
        const canceled = inv.status === "canceled";
        const hasFiles = inv.status === "active" || inv.status === "canceled" || inv.status === "cancel_pending";
        return (
          <li key={inv.id} className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BillingStatusBadge status={inv.status} />
                <span className="text-sm font-semibold text-slate-900">{inv.folio ? `Folio ${inv.folio}` : "Sin folio"}</span>
              </div>
              <span className="text-xs text-slate-500">{formatDate(inv.registrationDate)}</span>
            </div>

            {inv.uuid && (
              <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                <span className="font-mono">{shortUuid(inv.uuid)}</span>
                <button onClick={() => copy(inv)} className="rounded p-1 hover:bg-slate-100" aria-label="Copiar UUID">
                  {copied === inv.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            )}

            <div className={`mt-2 grid grid-cols-3 gap-2 text-xs ${canceled ? "text-slate-400 line-through" : "text-slate-600"}`}>
              <div>
                Subtotal <p className="font-medium tabular-nums">{formatMoney(inv.subtotal)}</p>
              </div>
              <div>
                IVA <p className="font-medium tabular-nums">{formatMoney(inv.iva)}</p>
              </div>
              <div>
                Total <p className={`font-semibold tabular-nums ${canceled ? "" : "text-slate-900"}`}>{formatMoney(inv.total)}</p>
              </div>
            </div>

            {inv.status === "pending" && (
              <p className="mt-3 flex items-center gap-1.5 text-xs text-amber-700">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Timbrando…
              </p>
            )}
            {inv.status === "cancel_pending" && (
              <p className="mt-3 text-xs text-orange-700">Cancelación pendiente de aceptación</p>
            )}
            {inv.status === "failed" && (
              <p className="mt-3 flex gap-1.5 rounded-xl bg-red-50 p-2.5 text-xs text-red-700 ring-1 ring-red-200">
                <AlertCircle className="h-4 w-4 shrink-0" /> {inv.errorMessage ?? "El proveedor rechazó la factura."}
              </p>
            )}
            {canceled && inv.canceledDate && <p className="mt-2 text-xs text-slate-500">Cancelada el {formatDate(inv.canceledDate)}</p>}

            {hasFiles && (
              <div className="mt-3 flex flex-wrap gap-2">
                <button className={iconBtn} disabled={!!busy} onClick={() => run(`pdf-${inv.id}`, () => actions.downloadPdf(inv.id))}>
                  {busy === `pdf-${inv.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />} PDF
                </button>
                <button className={iconBtn} disabled={!!busy} onClick={() => run(`xml-${inv.id}`, () => actions.downloadXml(inv.id, inv.folio))}>
                  {busy === `xml-${inv.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileCode2 className="h-3.5 w-3.5" />} XML
                </button>
                {inv.status === "active" && (
                  <button className={iconBtn} disabled={!!busy} onClick={() => sendEmail(inv)}>
                    {busy === `send-${inv.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />} Enviar
                  </button>
                )}
                {canCancel(inv) && (
                  <button
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                    disabled={!!busy}
                    onClick={async () => {
                      if (await runCancelInvoiceFlow(inv, actions.cancel)) onChanged();
                    }}
                  >
                    <Ban className="h-3.5 w-3.5" /> Cancelar
                  </button>
                )}
              </div>
            )}
           {inv.paymentMethod === "PPD" && inv.status !== "failed" && inv.status !== "pending" && (
              <div className="mt-3 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-600">
                    Saldo por complementar{" "}
                    <span className="font-semibold tabular-nums text-slate-900">{formatMoney(inv.balance)}</span>
                  </p>
                  {inv.status === "active" && inv.balance > 0 && (
                    <button className={iconBtn} disabled={!!busy} onClick={() => issueComplement(inv)}>
                      {busy === `cmp-${inv.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ReceiptText className="h-3.5 w-3.5" />}
                      Complemento de pago
                    </button>
                  )}
                </div>

                {inv.complements.length > 0 && (
                  <ul className="mt-2 space-y-2">
                    {inv.complements.map((c) => {
                      const cCanceled = c.status === "canceled";
                      const cHasFiles = c.status === "active" || c.status === "canceled" || c.status === "cancel_pending";
                      return (
                        <li key={c.id} className="rounded-lg border border-slate-200 bg-white p-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2">
                              <BillingStatusBadge status={c.status} />
                              <span className="font-medium text-slate-800">
                                Parcialidad {c.partialityNumber}
                                {c.folio ? ` · ${c.folio}` : ""}
                              </span>
                            </div>
                            <span className="text-slate-500">{formatDate(c.paymentDate)}</span>
                          </div>
                          <div className={`mt-1 flex flex-wrap gap-x-4 text-xs ${cCanceled ? "text-slate-400 line-through" : "text-slate-600"}`}>
                            <span>Pago <b className="tabular-nums">{formatMoney(c.amount)}</b></span>
                            <span>Anterior {formatMoney(c.previousBalance)}</span>
                            <span>Insoluto {formatMoney(c.newBalance)}</span>
                          </div>
                          {c.status === "failed" && (
                            <p className="mt-1.5 text-xs text-red-700">{c.errorMessage ?? "El proveedor rechazó el complemento."}</p>
                          )}
                          {c.status === "pending" && (
                            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-amber-700">
                              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Timbrando…
                            </p>
                          )}
                          {cHasFiles && (
                            <div className="mt-2 flex flex-wrap gap-2">
                              <button className={iconBtn} disabled={!!busy} onClick={() => run(`cp-${c.id}`, () => actions.downloadComplementPdf(c.id))}>
                                {busy === `cp-${c.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />} PDF
                              </button>
                              <button className={iconBtn} disabled={!!busy} onClick={() => run(`cx-${c.id}`, () => actions.downloadComplementXml(c.id, c.folio))}>
                                {busy === `cx-${c.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileCode2 className="h-3.5 w-3.5" />} XML
                              </button>
                              {c.status === "active" && (
                                <>
                                  <button className={iconBtn} disabled={!!busy} onClick={() => sendComplementEmail(c)}>
                                    {busy === `cs-${c.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />} Enviar
                                  </button>
                                  <button
                                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                                    disabled={!!busy}
                                    onClick={() => cancelComplement(c)}
                                  >
                                    <Ban className="h-3.5 w-3.5" /> Cancelar
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}


          </li>
        );
      })}
    </ul>
  );
}
