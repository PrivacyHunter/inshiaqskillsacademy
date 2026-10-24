import { expect, it } from "vitest";
import { documentQrPayload, createDocumentQr } from "./document-qr";

it("gives different challan numbers different QR contents", () => {
  expect(documentQrPayload("challan", "INSHIAQ-001")).not.toBe(documentQrPayload("challan", "INSHIAQ-002"));
});
it("distinguishes a certificate from a challan with the same number", () => {
  expect(documentQrPayload("certificate", "001")).not.toBe(documentQrPayload("challan", "001"));
});
it("renders a scannable PNG", async () => {
  expect(await createDocumentQr("certificate", "INSHIAQ-001")).toMatch(/^data:image\/png;base64,/);
});