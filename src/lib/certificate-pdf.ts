import { SITE, BRAND } from "@/lib/site";
import { createDocumentQr } from "@/lib/document-qr";
import shizaSignature from "@/assets/shiza-aslam-signature.png.asset.json";
import aqibSignature from "@/assets/aqib-asif-signature-v2.png.asset.json";

async function loadImage(url: string) {
  const blob = await (await fetch(url)).blob();
  return new Promise<string>((res) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.readAsDataURL(blob);
  });
}

/** Landscape free e-certificate with a large faded institute logo watermark. */
export type FreeCertificateData = { name: string; course: string; score: number; certNo: string; date: string };

export async function createFreeCertificatePdf(c: FreeCertificateData) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" });
  // PDF needs literal RGB; mirrors institute navy / gold brand tokens.
  const navy: [number, number, number] = [6, 31, 70];
  const gold: [number, number, number] = [224, 182, 70];
  doc.setFillColor(255, 253, 247).rect(0, 0, 297, 210, "F");
  doc.setDrawColor(...navy).setLineWidth(3).rect(8, 8, 281, 194);
  doc.setDrawColor(...gold).setLineWidth(1).rect(13, 13, 271, 184);

  {
    const logo = await loadImage(BRAND.emblem.url);
    const anyDoc = doc as any;
    anyDoc.saveGraphicsState();
    anyDoc.setGState(new anyDoc.GState({ opacity: 0.08 }));
    doc.addImage(logo, "PNG", 88, 45, 120, 120);
    anyDoc.restoreGraphicsState();
    doc.addImage(logo, "PNG", 136, 18, 25, 24);
  }

  doc.setTextColor(...navy).setFont("helvetica", "bold").setFontSize(16).text(SITE.name.toUpperCase(), 148.5, 52, { align: "center" });
  doc.setTextColor(...gold).setFontSize(30).text("Certificate of Completion", 148.5, 72, { align: "center" });
  doc.setTextColor(60, 60, 60).setFont("helvetica", "normal").setFontSize(13).text("This certifies that", 148.5, 90, { align: "center" });
  doc.setTextColor(...navy).setFont("helvetica", "bold").setFontSize(28).text(c.name, 148.5, 108, { align: "center" });
  doc.setDrawColor(...gold).setLineWidth(0.6).line(78, 112, 219, 112);
  doc.setTextColor(60, 60, 60).setFont("helvetica", "normal").setFontSize(13)
    .text("has successfully completed the course", 148.5, 124, { align: "center" });
  doc.setTextColor(...navy).setFont("helvetica", "bold").setFontSize(18).text(c.course, 148.5, 137, { align: "center" });
  doc.setTextColor(60, 60, 60).setFont("helvetica", "normal").setFontSize(11)
    .text(`Final quiz score: ${c.score}%`, 148.5, 147, { align: "center" });

  const d = new Date(c.date).toLocaleDateString("en-PK", { day: "2-digit", month: "long", year: "numeric" });
  // Original handwritten signature pixels, shared by preview and download.
  const sign = async (x: number, name: string, role: string, url: string) => {
    const image = await loadImage(url);
    const properties = doc.getImageProperties(image);
    // Identical centered 48 × 22 mm signature areas; never stretch handwriting.
    const scale = Math.min(48 / properties.width, 22 / properties.height);
    const width = properties.width * scale;
    const height = properties.height * scale;
    doc.addImage(image, "PNG", x - width / 2, 165 - height, width, height);
    doc.setDrawColor(40, 40, 40).setLineWidth(0.4).line(x - 32, 167, x + 32, 167);
    doc.setTextColor(...navy).setFont("helvetica", "bold").setFontSize(11).text(name, x, 173, { align: "center" });
    doc.setTextColor(60, 60, 60).setFont("helvetica", "normal").setFontSize(10).text(role, x, 178, { align: "center" });
  };
  await sign(65, "Shiza Aslam", "Managing Director", shizaSignature.url);
  await sign(232, "Aqib Asif", "Academic Dean", aqibSignature.url);
  doc.addImage(await createDocumentQr("certificate", c.certNo), "PNG", 136, 152, 25, 25);
  doc.setTextColor(60, 60, 60).setFontSize(10).text(`Date: ${d}`, 30, 186).text(`Certificate No: ${c.certNo}`, 267, 186, { align: "right" });
  doc.setFontSize(8).setTextColor(120, 120, 120).text(`${SITE.tagline} · Free e-certificate`, 148.5, 193, { align: "center" });
  return doc;
}

export async function downloadFreeCertificate(c: FreeCertificateData) {
  const doc = await createFreeCertificatePdf(c);
  doc.save(`${c.certNo}.pdf`);
}
