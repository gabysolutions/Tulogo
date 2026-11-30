import { isAxiosError } from "axios";
import { http } from "./http";
import { folioFromId, getBillingState,round2 } from "../utils/invoiceUtils";
import type {
  BillingQuotesResponse,
  BillingQuotesResponseDTO,
  BillingQuoteRow,
  BillingQuoteRowDTO,
  CancelInvoicePayload,
  CancelInvoiceResult,
  CfdiUseOption,
  GetBillingQuotesParams,
  Invoice,
  InvoiceDTO,
  InvoiceErrorDetails,
  InvoiceItem,
  InvoiceItemDTO,
  IssueInvoicePayload,
  QuoteBillingLine,
  QuoteBillingLineDTO,
  QuoteBillingSummary,
  QuoteBillingSummaryDTO,
  SendInvoicePayload,
  SendInvoiceResult,
    IssuePaymentComplementPayload,   
  PaymentComplement,              
  PaymentComplementDTO,            
  PaymentFormOption,       
   BillingSource,
} from "../types/invoice";
import { folioFromId as saleFolioFromId } from "../utils/folio";


export const issueSaleInvoice = (saleId: number, payload: IssueInvoicePayload) =>
  issueDocumentInvoice("sale", saleId, payload);
const folioFor = (type: BillingSource, id: number): string =>
  type === "sale" ? saleFolioFromId(id) : folioFromId(id);

export class InvoiceApiError extends Error {
  status: number;
  details?: InvoiceErrorDetails;

  constructor(message: string, status: number, details?: InvoiceErrorDetails) {
    super(message);
    this.name = "InvoiceApiError";
    this.status = status;
    this.details = details;
  }
}

interface ErrorBody {
  message?: string;
  details?: InvoiceErrorDetails;
}

async function readErrorBody(data: unknown): Promise<ErrorBody | undefined> {
  
  if (data instanceof Blob) {
    try {
      return JSON.parse(await data.text()) as ErrorBody;
    } catch {
      return undefined;
    }
  }
  return data as ErrorBody | undefined;
}

async function toInvoiceError(error: unknown): Promise<InvoiceApiError> {
  if (isAxiosError(error)) {
    const body = await readErrorBody(error.response?.data);
    return new InvoiceApiError(
      body?.message ?? "No se pudo completar la operación de facturación",
      error.response?.status ?? 0,
      body?.details
    );
  }
  return new InvoiceApiError(error instanceof Error ? error.message : "Error inesperado", 0);
}

async function run<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error) {
    throw await toInvoiceError(error);
  }
}


const toNumber = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};


const toDateOnly = (value: string | null | undefined): string | null =>
  value ? String(value).slice(0, 10) : null;


function mapBillingQuoteRow(dto: BillingQuoteRowDTO): BillingQuoteRow {
  const subtotal = toNumber(dto.subtotal);
  const invoiced = toNumber(dto.invoiced);
  const type: BillingSource = dto.type ?? "quote";
  const documentId = dto.document_id ?? dto.quote_id ?? 0;

  return {
   type,
    documentId,
    quoteId: type === "quote" ? documentId : null,
    folio: folioFor(type, documentId),
    clientId: dto.client_id,
    clientName: dto.client_name,
    clientFiscalComplete: Boolean(dto.client_fiscal_complete),
    deliveryDate: toDateOnly(dto.delivery_date),
    subtotal,
    invoiced,
    remaining: toNumber(dto.remaining),
    state: getBillingState(subtotal, invoiced),
    requiresInvoice: Boolean(dto.requires_invoice),
    invoicesCount: toNumber(dto.invoices_count),
    lastInvoiceDate: dto.last_invoice_date ?? null,
  };
}

function mapInvoiceItem(dto: InvoiceItemDTO): InvoiceItem {
  return {
    id: dto.id,
    quoteDetailId: dto.quote_detail_id ?? null,
    saleDetailId: dto.sale_detail_id ?? null,
    description: dto.description,
    quantity: toNumber(dto.quantity),
    unitPrice: toNumber(dto.unit_price),
    subtotal: toNumber(dto.subtotal),
  };
}

function mapPaymentComplement(dto: PaymentComplementDTO): PaymentComplement {
  return {
    id: dto.id,
    invoiceId: dto.invoiceId,
    status: dto.status,
    folio: dto.folio ?? null,
    uuid: dto.uuid ?? null,
    paymentDate: dto.payment_date,
    paymentForm: dto.payment_form,
    amount: toNumber(dto.amount),
    partialityNumber: toNumber(dto.partiality_number),
    previousBalance: toNumber(dto.previous_balance),
    newBalance: toNumber(dto.new_balance),
    errorMessage: dto.error_message ?? null,
    registrationDate: dto.registration_date,
    canceledDate: dto.canceled_date ?? null,
  };
}



function mapInvoice(dto: InvoiceDTO): Invoice {
    const total = toNumber(dto.total);
  const complements = (dto.complements ?? []).map(mapPaymentComplement);
  const isPpd = dto.payment_method === "PPD";

  const applied = complements
    .filter((c) => c.status !== "canceled" && c.status !== "failed")
    .reduce((sum, c) => sum + c.amount, 0);


  return {
    id: dto.id,
    status: dto.status,
    folio: dto.folio ?? null,
    uuid: dto.uuid ?? null,
    subtotal: toNumber(dto.subtotal),
    iva: toNumber(dto.iva),
    total, 
    paymentMethod: dto.payment_method === "PPD" ? "PPD" : "PUE",
    paymentForm: dto.payment_form,
    errorMessage: dto.error_message ?? null,
    registrationDate: dto.registration_date,
    canceledDate: dto.canceled_date ?? null,
    items: (dto.items ?? []).map(mapInvoiceItem),
     complements,
    balance: isPpd ? Math.max(round2(total - applied), 0) : 0,
  };
}

function mapLine(dto: QuoteBillingLineDTO): QuoteBillingLine {
  return {
    detailId: dto.detailId,
    articleId: dto.articleId,
    description: dto.description,
    quantity: toNumber(dto.quantity),
    unitPrice: toNumber(dto.unitPrice),
    subtotal: toNumber(dto.subtotal),
    productCode: dto.productCode ?? null,
    unitCode: dto.unitCode ?? null,
    invoicedQuantity: toNumber(dto.invoicedQuantity),
    remainingQuantity: toNumber(dto.remainingQuantity),
  };
}

function mapSummary(dto: QuoteBillingSummaryDTO): QuoteBillingSummary {
  const type: BillingSource = dto.type ?? "quote";
  const documentId = dto.documentId ?? dto.quoteId ?? 0;

  return {
    type,
    documentId,
    quoteId: type === "quote" ? documentId : null,
    folio: folioFor(type, documentId),
    requiresInvoice: Boolean(dto.requiresInvoice),
    quoteCanceled: Boolean(dto.quoteCanceled),
    canceled: Boolean(dto.canceled ?? dto.quoteCanceled),
    subtotal: toNumber(dto.subtotal),
    invoiced: toNumber(dto.invoiced),
    remaining: toNumber(dto.remaining),
    paid: toNumber(dto.paid), 
    client: dto.client
      ? {
          id: dto.client.id,
          name: dto.client.name,
          rfc: dto.client.rfc ?? null,
          email: dto.client.email ?? null,
          phone: dto.client.phone ?? null,
          fiscalName: dto.client.fiscalName ?? null,
          fiscalRegime: dto.client.fiscalRegime ?? null,
          fiscalZipCode: dto.client.fiscalZipCode ?? null,
          cfdiUse: dto.client.cfdiUse ?? null,
        }
      : null,
    lines: dto.lines.map(mapLine),
    invoices: dto.invoices.map(mapInvoice),
  };
}


export function getBillingQuotes(params: GetBillingQuotesParams = {}): Promise<BillingQuotesResponse> {
  const { search, status, type, page = 1, pageSize = 10 } = params;

  return run(async () => {
    const { data } = await http.get<BillingQuotesResponseDTO>("/invoice/quotes", {
      params: {
        page,
        pageSize,
        ...(search?.trim() ? { search: search.trim() } : {}),
        ...(status && status !== "all" ? { status } : {}),
        ...(type && type !== "all" ? { type } : {}),
      },
    });

    return {
      rows: data.data.map(mapBillingQuoteRow),
      stats: {
        pendingAmount: toNumber(data.stats.pending_amount),
        invoicedAmount: toNumber(data.stats.invoiced_amount),
        pendingQuotes: toNumber(data.stats.pending_quotes),
        canceledInvoices: toNumber(data.stats.canceled_invoices),
      },
      pagination: data.pagination,
    };
  });
}







export function getInvoicePdf(id: number): Promise<Blob> {
  return run(async () => {
    const { data } = await http.get<Blob>(`/invoice/${id}/pdf`, { responseType: "blob" });
    return data;
  });
}

export function getInvoiceXml(id: number): Promise<Blob> {
  return run(async () => {
    const { data } = await http.get<Blob>(`/invoice/${id}/xml`, { responseType: "blob" });
    return data;
  });
}


export function sendInvoice(id: number, payload: SendInvoicePayload): Promise<SendInvoiceResult> {
  return run(async () => {
    const { data } = await http.post<SendInvoiceResult>(`/invoice/${id}/send`, payload);
    return data;
  });
}


export function cancelInvoice(id: number, payload: CancelInvoicePayload): Promise<CancelInvoiceResult> {
  return run(async () => {
    const { data } = await http.delete<CancelInvoiceResult>(`/invoice/${id}`, { data: payload });
    return data;
  });
}


export function getCfdiUses(): Promise<CfdiUseOption[]> {
  return run(async () => {
    const { data } = await http.get<Record<string, unknown>[]>("/invoice/catalogs/cfdi-uses");

    return (Array.isArray(data) ? data : [])
      .map((raw) => {
        const value = String(raw.Value ?? raw.value ?? raw.Id ?? raw.id ?? "").trim();
        const name = String(raw.Name ?? raw.name ?? raw.Description ?? raw.description ?? value).trim();
        return { value, name };
      })
      .filter((option) => option.value !== "");
  });
}

export function getDocumentBilling(type: BillingSource, id: number): Promise<QuoteBillingSummary> {
  return run(async () => {
    const { data } = await http.get<QuoteBillingSummaryDTO>(`/invoice/${type}/${id}`);
    return mapSummary(data);
  });
}


export function issueDocumentInvoice(
  type: BillingSource,
  id: number,
  payload: IssueInvoicePayload
): Promise<Invoice> {
  return run(async () => {
    const { data } = await http.post<InvoiceDTO>(`/invoice/${type}/${id}`, payload);
    return mapInvoice(data);
  });
}

export const getQuoteBilling = (quoteId: number) => getDocumentBilling("quote", quoteId);
export const getSaleBilling = (saleId: number) => getDocumentBilling("sale", saleId);
export const issueInvoice = (quoteId: number, payload: IssueInvoicePayload) =>
  issueDocumentInvoice("quote", quoteId, payload);

export function getPaymentComplements(invoiceId: number): Promise<PaymentComplement[]> {
  return run(async () => {
    const { data } = await http.get<PaymentComplementDTO[]>(`/invoice/${invoiceId}/complements`);
    return data.map(mapPaymentComplement);
  });
}

export function issuePaymentComplement(
  invoiceId: number,
  payload: IssuePaymentComplementPayload
): Promise<PaymentComplement> {
  return run(async () => {
    const { data } = await http.post<PaymentComplementDTO>(`/invoice/${invoiceId}/complements`, payload);
    return mapPaymentComplement(data);
  });
}

export function getComplementPdf(id: number): Promise<Blob> {
  return run(async () => {
    const { data } = await http.get<Blob>(`/invoice/complements/${id}/pdf`, { responseType: "blob" });
    return data;
  });
}

export function getComplementXml(id: number): Promise<Blob> {
  return run(async () => {
    const { data } = await http.get<Blob>(`/invoice/complements/${id}/xml`, { responseType: "blob" });
    return data;
  });
}

export function sendComplement(id: number, payload: SendInvoicePayload): Promise<SendInvoiceResult> {
  return run(async () => {
    const { data } = await http.post<SendInvoiceResult>(`/invoice/complements/${id}/send`, payload);
    return data;
  });
}

export function cancelComplement(id: number, payload: CancelInvoicePayload): Promise<CancelInvoiceResult> {
  return run(async () => {
    const { data } = await http.delete<CancelInvoiceResult>(`/invoice/complements/${id}`, { data: payload });
    return data;
  });
}

export function getPaymentForms(): Promise<PaymentFormOption[]> {
  return run(async () => {
    const { data } = await http.get<Record<string, unknown>[]>("/invoice/catalogs/payment-forms");

    return (Array.isArray(data) ? data : [])
      .map((raw) => {
        const value = String(raw.Value ?? raw.value ?? raw.Id ?? raw.id ?? "").trim();
        const name = String(raw.Name ?? raw.name ?? raw.Description ?? raw.description ?? value).trim();
        return { value, name };
      })
      .filter((option) => option.value !== "" && option.value !== "99"); // 99 no aplica a un pago real
  });
}
