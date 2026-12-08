import ExcelJS from "exceljs";
import * as XLSX from "xlsx";
import type { AddOrderDetailPayload, OrderSize, OrderGender } from "../types/order";

export interface DesignOption {
  id: number;        // id del diseño (order_resume_id)
  articleId: number;
  name: string;      // "Diseño 1: CONJUNTO DE FUTBOL - Equipo"
}

const HEADERS = ["Diseño", "Nombre en prenda", "Número", "Talla", "Cantidad", "Corte"];

const VALID_SIZES: OrderSize[] = ["2", "3", "4", "6", "8", "10", "12", "14", "16", "XCH", "CH", "M", "G", "XL", "2XL", "3XL", "4XL", "5XL", "6XL"];
const VALID_GENDERS: OrderGender[] = ["Unisex", "Dama", "Caballero"];
const DEFAULT_GENDER: OrderGender = "Unisex";

const MAX_ROWS = 500;

export async function downloadOrderDetailsTemplate(designs: DesignOption[], quoteId?: number) {
  const wb = new ExcelJS.Workbook();

  const ws = wb.addWorksheet("Piezas", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = [
    { header: HEADERS[0], width: 42 }, // A Diseño
    { header: HEADERS[1], width: 16 }, // B Nombre en prenda
    { header: HEADERS[2], width: 10 }, // C Número
    { header: HEADERS[3], width: 10 }, // D Talla
    { header: HEADERS[4], width: 10 }, // E Cantidad
    { header: HEADERS[5], width: 12 }, // F Corte
  ];
  ws.getRow(1).font = { bold: true };

  ws.addRow([designs[0]?.name ?? "", "MESSI", "10", "M", 1, "Unisex"]);

  const wsCatalog = wb.addWorksheet("Catalogo");
  wsCatalog.getCell("A1").value = "Diseños";
  designs.forEach((d, i) => {
    wsCatalog.getCell(`A${i + 2}`).value = d.name;
  });
  wsCatalog.state = "hidden";

  const lastCatalogRow = Math.max(designs.length + 1, 2);
  const designRange = `Catalogo!$A$2:$A$${lastCatalogRow}`;

  for (let r = 2; r <= MAX_ROWS; r++) {
    ws.getCell(`A${r}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: [designRange],
      showErrorMessage: true,
      errorTitle: "Diseño inválido",
      error: "Selecciona un diseño de la lista.",
    };
    ws.getCell(`D${r}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: [`"${VALID_SIZES.join(",")}"`],
      showErrorMessage: true,
      errorTitle: "Talla inválida",
      error: `Usa una de estas tallas: ${VALID_SIZES.join(", ")}.`,
    };
    ws.getCell(`E${r}`).dataValidation = {
      type: "whole",
      operator: "greaterThanOrEqual",
      allowBlank: true,
      formulae: [1],
      showErrorMessage: true,
      errorTitle: "Cantidad inválida",
      error: "La cantidad debe ser un número entero mayor a 0.",
    };
    ws.getCell(`F${r}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: [`"${VALID_GENDERS.join(",")}"`],
      showErrorMessage: true,
      errorTitle: "Corte inválido",
      error: "Usa Unisex, Caballero o Dama.",
    };
  }

  const wsInfo = wb.addWorksheet("Instrucciones");
  wsInfo.columns = [{ width: 70 }];
  [
    "Instrucciones",
    "- No cambies los encabezados de la hoja 'Piezas'.",
    "- Diseño, Talla y Corte se eligen de la lista desplegable.",
    "- Diseño y Talla son obligatorios.",
    "- Nombre en prenda y Número son opcionales.",
    "- Cantidad: si la dejas vacía se usa 1.",
    "- Corte: Unisex, Caballero o Dama. Si lo dejas vacío se usa Unisex.",
    "- Borra la fila de ejemplo antes de subir el archivo.",
  ].forEach((t) => wsInfo.addRow([t]));
  wsInfo.getRow(1).font = { bold: true };

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const filename = quoteId
    ? `formato-piezas-COT-${String(quoteId).padStart(4, "0")}.xlsx`
    : "formato-piezas.xlsx";

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export interface ParsedDetailsResult {
  details: AddOrderDetailPayload[];
  errors: string[];
}

export async function parseOrderDetailsFile(file: File, designs: DesignOption[]): Promise<ParsedDetailsResult> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: "array" });
  const sheet = wb.Sheets["Piezas"] ?? wb.Sheets[wb.SheetNames[0]];
  const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(sheet, { defval: "" });

  const details: AddOrderDetailPayload[] = [];
  const errors: string[] = [];

  rows.forEach((row, i) => {
    const rowNumber = i + 2;

    const designName = String(row["Diseño"] ?? row["Diseno"] ?? row["Artículo"] ?? row["Articulo"] ?? "").trim();
    const nickname = String(row["Nombre en prenda"] ?? "").trim();
    const sizeRaw = String(row["Talla"] ?? "").trim().toUpperCase();
    const genderRaw = String(row["Corte"] ?? "").trim();
    const numberRaw = String(row["Número"] ?? row["Numero"] ?? "").trim();
    const quantityRaw = String(row["Cantidad"] ?? "").trim();

    const design = designs.find((d) => d.name.trim().toLowerCase() === designName.toLowerCase());
    if (!design) {
      errors.push(`Fila ${rowNumber}: diseño "${designName}" no encontrado.`);
      return;
    }

    if (!VALID_SIZES.includes(sizeRaw as OrderSize)) {
      errors.push(`Fila ${rowNumber}: talla inválida ("${sizeRaw}"). Usa: ${VALID_SIZES.join(", ")}.`);
      return;
    }

    const gender = (VALID_GENDERS.find((g) => g.toLowerCase() === genderRaw.toLowerCase())
      ?? (genderRaw ? undefined : DEFAULT_GENDER)) as OrderGender | undefined;
    if (!gender) {
      errors.push(`Fila ${rowNumber}: corte inválido ("${genderRaw}"). Usa Unisex, Caballero o Dama.`);
      return;
    }

    const quantity = quantityRaw === "" ? 1 : Number(quantityRaw);
    if (!Number.isInteger(quantity) || quantity < 1) {
      errors.push(`Fila ${rowNumber}: cantidad inválida ("${quantityRaw}"). Debe ser un entero mayor a 0.`);
      return;
    }

    details.push({
      orderResumeId: design.id,
      articleId: design.articleId,
      nickname: nickname || undefined,
      number: numberRaw || undefined,
      size: sizeRaw as OrderSize,
      gender,
      quantity,
    });
  });

  return { details, errors };
}