import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { DentistDashboard } from "@workspace/api-client-react";

const STAGE_LABELS: Record<string, string> = {
  received: "Received",
  awaiting_clarification: "Awaiting Clarification",
  in_production: "In Production",
  qa: "QA",
  shipped: "Shipped",
  invoiced: "Invoiced",
};

function fmtMoney(n: number): string {
  return `$${Number(n).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

function fmtPct(n: number): string {
  return `${(n * 100).toFixed(1)}%`;
}

export function exportDentistDashboardPdf(dashboard: DentistDashboard): void {
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;
  const today = new Date();

  let dateRangeLabel = "All time";
  if (dashboard.revenueSeries.length > 0) {
    const first = dashboard.revenueSeries[0]?.month;
    const last =
      dashboard.revenueSeries[dashboard.revenueSeries.length - 1]?.month;
    if (first && last) dateRangeLabel = `Revenue period: ${first} – ${last}`;
  }

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 70, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("Margin OS — Practice Dashboard Report", margin, 32);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(
    `Generated ${today.toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    })}`,
    margin,
    52,
  );

  // Practice info
  doc.setTextColor(15, 23, 42);
  let y = 96;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(dashboard.practiceName, margin, y);
  y += 18;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(80, 80, 80);
  doc.text(`Dentist: ${dashboard.dentistName}`, margin, y);
  y += 14;
  doc.text(dateRangeLabel, margin, y);
  y += 22;

  const sectionHeader = (title: string) => {
    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text(title.toUpperCase(), margin, y);
    y += 6;
    doc.setDrawColor(220, 220, 220);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
  };

  // KPI grid renderer
  const drawKpiGrid = (kpis: { label: string; value: string }[]) => {
    const cols = 4;
    const gap = 10;
    const cardW = (pageWidth - margin * 2 - gap * (cols - 1)) / cols;
    const cardH = 50;
    kpis.forEach((kpi, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = margin + col * (cardW + gap);
      const cy = y + row * (cardH + gap);
      doc.setDrawColor(220, 220, 220);
      doc.setFillColor(249, 250, 251);
      doc.roundedRect(x, cy, cardW, cardH, 4, 4, "FD");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(110, 110, 110);
      doc.text(kpi.label.toUpperCase(), x + 10, cy + 16);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42);
      doc.text(kpi.value, x + 10, cy + 36);
    });
    const rows = Math.ceil(kpis.length / cols);
    y += rows * (cardH + gap) + 6;
  };

  sectionHeader("Sales");
  drawKpiGrid([
    { label: "Revenue This Month", value: fmtMoney(dashboard.revenueThisMonth) },
    { label: "Outstanding A/R", value: fmtMoney(dashboard.outstandingAr) },
    { label: "Avg Invoice", value: fmtMoney(dashboard.averageInvoiceValue) },
    { label: "Invoices", value: String(dashboard.invoiceCount) },
  ]);

  // Revenue chart (simple bar chart drawn with primitives)
  if (dashboard.revenueSeries.length > 0) {
    const chartH = 130;
    const chartW = pageWidth - margin * 2;
    const cx = margin;
    const cy = y;
    doc.setDrawColor(220, 220, 220);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(cx, cy, chartW, chartH, 4, 4, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text("Revenue (last 6 months)", cx + 12, cy + 16);

    const innerX = cx + 30;
    const innerY = cy + 26;
    const innerW = chartW - 40;
    const innerH = chartH - 50;
    const max = Math.max(...dashboard.revenueSeries.map((p) => p.revenue), 1);
    const n = dashboard.revenueSeries.length;
    const barGap = 8;
    const barW = (innerW - barGap * (n - 1)) / n;
    dashboard.revenueSeries.forEach((p, i) => {
      const h = (p.revenue / max) * innerH;
      const bx = innerX + i * (barW + barGap);
      const by = innerY + (innerH - h);
      doc.setFillColor(59, 130, 246);
      doc.rect(bx, by, barW, h, "F");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(80, 80, 80);
      doc.text(p.month, bx + barW / 2, innerY + innerH + 12, {
        align: "center",
      });
      doc.setTextColor(15, 23, 42);
      doc.text(fmtMoney(p.revenue), bx + barW / 2, by - 3, { align: "center" });
    });
    y += chartH + 16;
  }

  // Page break check helper
  const ensureSpace = (needed: number) => {
    if (y + needed > doc.internal.pageSize.getHeight() - margin) {
      doc.addPage();
      y = margin;
    }
  };

  ensureSpace(180);
  sectionHeader("Cases");
  drawKpiGrid([
    { label: "Open Cases", value: String(dashboard.openCases) },
    { label: "Due Today", value: String(dashboard.dueToday) },
    { label: "Overdue", value: String(dashboard.overdue) },
    { label: "Lifetime Cases", value: String(dashboard.totalCasesLifetime) },
  ]);

  if (dashboard.caseStageCounts.length > 0) {
    ensureSpace(80);
    autoTable(doc, {
      startY: y,
      head: [["Stage", "Count"]],
      body: dashboard.caseStageCounts.map((s) => [
        STAGE_LABELS[s.stage] ?? s.stage,
        String(s.count),
      ]),
      theme: "striped",
      headStyles: { fillColor: [15, 23, 42] },
      margin: { left: margin, right: margin },
      styles: { fontSize: 10 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
      .finalY + 16;
  }

  ensureSpace(140);
  sectionHeader("Quality");
  drawKpiGrid([
    { label: "First Pass Fit Rate", value: fmtPct(dashboard.firstPassFitRate) },
    { label: "Remake Rate", value: fmtPct(dashboard.remakeRate) },
    {
      label: "Avg Turnaround",
      value:
        dashboard.averageTurnaroundDays > 0
          ? `${dashboard.averageTurnaroundDays.toFixed(1)} days`
          : "—",
    },
  ]);

  if (dashboard.technicians.length > 0) {
    ensureSpace(80);
    sectionHeader("Technicians");
    autoTable(doc, {
      startY: y,
      head: [["Technician", "Cases", "Fit Rate"]],
      body: dashboard.technicians.map((t) => [
        t.technicianName,
        String(t.caseCount),
        t.firstPassFitRate > 0 ? fmtPct(t.firstPassFitRate) : "—",
      ]),
      theme: "striped",
      headStyles: { fillColor: [15, 23, 42] },
      margin: { left: margin, right: margin },
      styles: { fontSize: 10 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
      .finalY + 16;
  }

  if (dashboard.recentActivity.length > 0) {
    ensureSpace(80);
    sectionHeader("Recent Activity");
    autoTable(doc, {
      startY: y,
      head: [["When", "Actor", "Case", "Summary"]],
      body: dashboard.recentActivity.map((a) => [
        new Date(a.at).toLocaleString(undefined, {
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        }),
        a.actorName,
        a.caseNumber,
        a.summary,
      ]),
      theme: "striped",
      headStyles: { fillColor: [15, 23, 42] },
      margin: { left: margin, right: margin },
      styles: { fontSize: 9, cellPadding: 4 },
      columnStyles: {
        0: { cellWidth: 90 },
        1: { cellWidth: 90 },
        2: { cellWidth: 70 },
        3: { cellWidth: "auto" },
      },
    });
  }

  // Footer with page numbers
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(140, 140, 140);
    doc.text(
      `${dashboard.practiceName} • Margin OS Dashboard Report`,
      margin,
      doc.internal.pageSize.getHeight() - 20,
    );
    doc.text(
      `Page ${i} of ${pageCount}`,
      pageWidth - margin,
      doc.internal.pageSize.getHeight() - 20,
      { align: "right" },
    );
  }

  const safeName = dashboard.practiceName.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  const datePart = today.toISOString().slice(0, 10);
  doc.save(`${safeName}-dashboard-${datePart}.pdf`);
}
