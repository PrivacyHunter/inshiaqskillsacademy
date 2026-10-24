import QRCode from "qrcode";

export function documentQrPayload(kind: "challan" | "certificate", number: string) {
  return JSON.stringify({ institute: "INSHIAQ SKILLS ACADEMY", document: kind, number });
}

export function createDocumentQr(kind: "challan" | "certificate", number: string) {
  return QRCode.toDataURL(documentQrPayload(kind, number), { errorCorrectionLevel: "M", margin: 2, width: 280 });
}