import { SITE, BRAND } from "@/lib/site";
import { createDocumentQr } from "@/lib/document-qr";

export type ChallanData = {
  challanNo: string;
  issuedAt: string | null;
  dueAt: string | null;
  studentName: string;
  studentEmail: string;
  courseTitle: string;
  original: number;
  discount: number;
  couponCode: string | null;
  payable: number;
  methods: { name: string; account_title: string | null; account_number: string | null }[];
};

const pkr = (n: number) => `PKR ${Math.round(n).toLocaleString("en-PK")}`;
const day = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-PK", { day: "2-digit", month: "short", year: "numeric" }) : "—");

async function loadImage(url: string) {
  const blob = await (await fetch(url)).blob();
  return new Promise<string>((res) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.readAsDataURL(blob);
  });
}

/** Builds a branded fee voucher PDF in the browser and downloads it. */
export async function downloadChallanPdf(c: ChallanData) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  // PDF needs literal RGB; these mirror the institute navy / gold brand tokens.
  const navy: [number, number, number] = [6, 31, 70];
  const gold: [number, number, number] = [224, 182, 70];

  doc.setFillColor(...navy).rect(0, 0, 210, 38, "F");
  try {
    doc.addImage(await loadImage(BRAND.emblem.url), "PNG", 12, 6, 27, 26);
  } catch { /* logo optional */ }
  doc.setTextColor(255, 255, 255).setFont("helvetica", "bold").setFontSize(12).text(SITE.name, 44, 12, { maxWidth: 100 });
  doc.setFont("helvetica", "normal").setFontSize(9).text(SITE.tagline, 44, 25);
  doc.setTextColor(...gold).setFont("helvetica", "bold").setFontSize(10).text("FEE CHALLAN", 198, 18, { align: "right" });
  doc.setTextColor(255, 255, 255).setFontSize(10).text(c.challanNo, 198, 25, { align: "right" });

  doc.setTextColor(20, 20, 20).setFontSize(10);
  let y = 50;
  const row = (k: string, v: string) => {
    doc.setFont("helvetica", "bold").text(k, 14, y);
    doc.setFont("helvetica", "normal").text(v, 60, y);
    y += 7;
  };
  row("Challan No", c.challanNo);
  row("Issue date", day(c.issuedAt));
  row("Due date", day(c.dueAt));
  row("Student", c.studentName);
  row("Email", c.studentEmail);
  row("Course", c.courseTitle);

  doc.addImage(await createDocumentQr("challan", c.challanNo), "PNG", 167, 252, 29, 29);
  doc.setFontSize(7).text("Challan reference QR", 181.5, 285, { align: "center" });
  doc.setFontSize(10);

  y += 4;
  doc.setDrawColor(...gold).setLineWidth(0.6).line(14, y, 196, y);
  y += 8;
  const amt = (k: string, v: string, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal").text(k, 14, y).text(v, 196, y, { align: "right" });
    y += 7;
  };
  amt("Course fee", pkr(c.original));
  amt(`Coupon discount${c.couponCode ? ` (${c.couponCode})` : ""}`, c.discount ? `- ${pkr(c.discount)}` : pkr(0));
  doc.setFillColor(...navy).rect(14, y - 5, 182, 10, "F");
  doc.setTextColor(255, 255, 255);
  amt("NET PAYABLE", pkr(c.payable), true);
  doc.setTextColor(20, 20, 20);

  y += 6;
  if (c.payable === 0) {
    doc.setFont("helvetica", "bold").text("No payment required", 14, y);
    doc.setFont("helvetica", "normal").text("This zero-fee voucher records your course enrollment.", 14, y + 8);
    doc.save(`${c.challanNo}.pdf`);
    return;
  }
  doc.setFont("helvetica", "bold").text("Pay to any of these accounts", 14, y);
  y += 7;
  doc.setFont("helvetica", "normal").setFontSize(9);
  for (const m of c.methods) {
    doc.text(`${m.name}${m.account_title ? ` — ${m.account_title}` : ""}${m.account_number ? ` — ${m.account_number}` : ""}`, 14, y);
    y += 6;
  }
  y += 6;
  doc.setFontSize(9).setTextColor(90, 90, 90);
  doc.text("After paying, upload the screenshot and transaction ID against this challan number on the payment page.", 14, y, { maxWidth: 182 });
  doc.text("Course access unlocks after admin verification.", 14, y + 10);

  doc.save(`${c.challanNo}.pdf`);
}
