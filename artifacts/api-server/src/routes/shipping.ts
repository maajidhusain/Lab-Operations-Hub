import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";
import {
  db,
  casesTable,
  dentistClientsTable,
  labsTable,
  productsTable,
} from "@workspace/db";
import { requireAuth } from "../lib/auth";

const router: IRouter = Router();

function line(s: string | null | undefined): string {
  return (s ?? "").toString().trim();
}

function joinCityStateZip(city?: string | null, state?: string | null, zip?: string | null) {
  const left = [line(city), line(state)].filter(Boolean).join(", ");
  return [left, line(zip)].filter(Boolean).join(" ");
}

router.get(
  "/cases/:id/shipping-label.pdf",
  requireAuth,
  async (req, res): Promise<void> => {
    const id = Number(
      Array.isArray(req.params.id) ? req.params.id[0] : req.params.id,
    );
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const labId = req.authedUser!.labId;
    const [c] = await db
      .select()
      .from(casesTable)
      .where(and(eq(casesTable.id, id), eq(casesTable.labId, labId)));
    if (!c) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    if (
      req.authedUser!.role === "dentist" &&
      c.dentistClientId !== req.authedUser!.dentistClientId
    ) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    if (c.intakeMethod !== "physical_ship") {
      res.status(400).json({
        error: "Shipping label only available for physical ship cases",
      });
      return;
    }

    const [dentist] = await db
      .select()
      .from(dentistClientsTable)
      .where(and(eq(dentistClientsTable.id, c.dentistClientId), eq(dentistClientsTable.labId, labId)));
    const [lab] = await db
      .select()
      .from(labsTable)
      .where(eq(labsTable.id, labId));
    const [product] = await db
      .select()
      .from(productsTable)
      .where(and(eq(productsTable.id, c.productId), eq(productsTable.labId, labId)));
    if (!dentist || !lab) {
      res.status(404).json({ error: "Missing dentist or lab" });
      return;
    }

    const labReady =
      !!lab.shippingCarrier &&
      !!lab.shippingAccountNumber &&
      !!lab.returnAddressLine1 &&
      !!lab.returnCity &&
      !!lab.returnState &&
      !!lab.returnZip;
    const dentistReady =
      !!dentist.addressLine1 &&
      !!dentist.city &&
      !!dentist.state &&
      !!dentist.zip;
    if (!labReady) {
      res.status(400).json({
        error:
          "Lab shipping settings incomplete. Set carrier and return address in Lab Settings.",
      });
      return;
    }
    if (!dentistReady) {
      res.status(400).json({
        error:
          "Dentist practice address is incomplete. Add address on the dentist profile.",
      });
      return;
    }

    const pdf = await PDFDocument.create();
    pdf.setTitle(`Shipping Label ${c.caseNumber}`);
    pdf.setAuthor(lab.name);
    const page = pdf.addPage([612, 396]); // 8.5" x 5.5" at 72dpi (label size)
    const helv = await pdf.embedFont(StandardFonts.Helvetica);
    const helvBold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const black = rgb(0, 0, 0);
    const gray = rgb(0.55, 0.55, 0.55);

    const W = 612;
    const H = 396;

    // Outer border
    page.drawRectangle({
      x: 12,
      y: 12,
      width: W - 24,
      height: H - 24,
      borderColor: black,
      borderWidth: 1.2,
    });

    // Header band
    page.drawRectangle({
      x: 12,
      y: H - 60,
      width: W - 24,
      height: 48,
      color: black,
    });
    page.drawText((lab.shippingCarrier ?? "CARRIER").toUpperCase(), {
      x: 24,
      y: H - 44,
      size: 22,
      font: helvBold,
      color: rgb(1, 1, 1),
    });
    page.drawText("GROUND  •  PREPAID  •  ACCOUNT BILL", {
      x: 24,
      y: H - 56,
      size: 9,
      font: helv,
      color: rgb(0.85, 0.85, 0.85),
    });
    page.drawText(`ACCT #: ${line(lab.shippingAccountNumber) || "—"}`, {
      x: W - 220,
      y: H - 44,
      size: 11,
      font: helvBold,
      color: rgb(1, 1, 1),
    });
    const dateStr = new Date().toISOString().slice(0, 10);
    page.drawText(`SHIP DATE: ${dateStr}`, {
      x: W - 220,
      y: H - 56,
      size: 9,
      font: helv,
      color: rgb(0.85, 0.85, 0.85),
    });

    // FROM block (dentist practice — origin)
    let y = H - 80;
    page.drawText("FROM (SHIPPER)", {
      x: 24,
      y,
      size: 9,
      font: helvBold,
      color: gray,
    });
    y -= 14;
    const fromLines = [
      dentist.practiceName,
      dentist.dentistName,
      line(dentist.addressLine1),
      line(dentist.addressLine2),
      joinCityStateZip(dentist.city, dentist.state, dentist.zip),
      line(dentist.country) || "USA",
      line(dentist.phone) ? `Tel: ${line(dentist.phone)}` : "",
    ].filter(Boolean);
    for (const ln of fromLines) {
      page.drawText(ln, { x: 24, y, size: 10, font: helv, color: black });
      y -= 13;
    }

    // Divider
    page.drawLine({
      start: { x: 12, y: 215 },
      end: { x: W - 12, y: 215 },
      color: black,
      thickness: 0.8,
    });

    // TO block (lab return — destination)
    y = 200;
    page.drawText("SHIP TO", {
      x: 24,
      y,
      size: 11,
      font: helvBold,
      color: gray,
    });
    y -= 18;
    const toLines = [
      lab.name,
      line(lab.returnAddressLine1),
      line(lab.returnAddressLine2),
      joinCityStateZip(lab.returnCity, lab.returnState, lab.returnZip),
      line(lab.returnCountry) || "USA",
      line(lab.returnContactPhone) ? `Tel: ${line(lab.returnContactPhone)}` : "",
    ].filter(Boolean);
    const toSizes = [16, 13, 13, 13, 12, 11];
    toLines.forEach((ln, i) => {
      const sz = toSizes[i] ?? 12;
      page.drawText(ln, { x: 24, y, size: sz, font: helvBold, color: black });
      y -= sz + 4;
    });

    // Right side: case info + reference box
    page.drawRectangle({
      x: W - 232,
      y: 60,
      width: 220,
      height: 150,
      borderColor: black,
      borderWidth: 1,
    });
    let ry = 195;
    page.drawText("REFERENCE", {
      x: W - 222,
      y: ry,
      size: 9,
      font: helvBold,
      color: gray,
    });
    ry -= 16;
    page.drawText(`Case #: ${c.caseNumber}`, {
      x: W - 222,
      y: ry,
      size: 13,
      font: helvBold,
      color: black,
    });
    ry -= 16;
    page.drawText(`Patient: ${c.patientInitials}`, {
      x: W - 222,
      y: ry,
      size: 11,
      font: helv,
      color: black,
    });
    ry -= 14;
    if (product) {
      page.drawText(`Product: ${product.name}`, {
        x: W - 222,
        y: ry,
        size: 10,
        font: helv,
        color: black,
      });
      ry -= 13;
    }
    page.drawText(`Priority: ${c.priority}`, {
      x: W - 222,
      y: ry,
      size: 10,
      font: helv,
      color: black,
    });
    ry -= 13;
    page.drawText(`Due: ${c.dueDate.toISOString().slice(0, 10)}`, {
      x: W - 222,
      y: ry,
      size: 10,
      font: helv,
      color: black,
    });

    // Pseudo-tracking number (deterministic from case number, NOT a real tracking #)
    const pseudo = `Z${c.caseNumber.replace(/[^0-9A-Z]/gi, "").toUpperCase().padStart(12, "0").slice(-12)}`;
    page.drawText("TRK (sample):", {
      x: 24,
      y: 40,
      size: 8,
      font: helv,
      color: gray,
    });
    page.drawText(pseudo, {
      x: 24,
      y: 24,
      size: 14,
      font: helvBold,
      color: black,
    });

    // Watermark
    page.drawText("SAMPLE — NOT A REAL TRACKING LABEL", {
      x: 80,
      y: 200,
      size: 28,
      font: helvBold,
      color: rgb(0.85, 0.2, 0.2),
      opacity: 0.18,
      rotate: degrees(20),
    });

    const bytes = await pdf.save();
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="shipping-label-${c.caseNumber}.pdf"`,
    );
    res.setHeader("Cache-Control", "no-store");
    res.end(Buffer.from(bytes));
  },
);

export default router;
