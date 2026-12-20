"use client";

function hexToRgb(hex = "#141413") {
    const clean = hex.replace("#", "");
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [20, 20, 19];
    return [
        Number.parseInt(clean.slice(0, 2), 16),
        Number.parseInt(clean.slice(2, 4), 16),
        Number.parseInt(clean.slice(4, 6), 16),
    ];
}

function drawCropMarks(doc, x, y, w, h, len = 4) {
    doc.setDrawColor(160, 160, 152);
    doc.setLineWidth(0.25);
    // Top-left
    doc.line(x - len, y, x - 1, y);
    doc.line(x, y - len, x, y - 1);
    // Top-right
    doc.line(x + w + 1, y, x + w + len, y);
    doc.line(x + w, y - len, x + w, y - 1);
    // Bottom-left
    doc.line(x - len, y + h, x - 1, y + h);
    doc.line(x, y + h + 1, x, y + h + len);
    // Bottom-right
    doc.line(x + w + 1, y + h, x + w + len, y + h);
    doc.line(x + w, y + h + 1, x + w, y + h + len);
}

export async function exportStandeePdf({
    qrDataUrl,
    title = "SCAN ME",
    subtitle = "",
    footerNote = "",
    accentColor = "#1D4ED8",
    paperSize = "a6",
    fileName = "qrquick-standee.pdf",
}) {
    const { jsPDF } = await import("jspdf");
    const format = paperSize === "a5" ? "a5" : "a6";
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = format === "a5" ? 14 : 10;
    const [r, g, b] = hexToRgb(accentColor);

    // Warm paper background
    doc.setFillColor(247, 246, 242);
    doc.rect(0, 0, pageW, pageH, "F");

    // Inner white proof card
    const cardW = pageW - margin * 2;
    const cardH = pageH - margin * 2;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(215, 211, 200);
    doc.setLineWidth(0.4);
    doc.roundedRect(margin, margin, cardW, cardH, 4, 4, "FD");
    drawCropMarks(doc, margin, margin, cardW, cardH, 3.5);

    // Top accent bar
    const barH = format === "a5" ? 18 : 13;
    doc.setFillColor(r, g, b);
    doc.roundedRect(margin + 5, margin + 5, cardW - 10, barH, 2.5, 2.5, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(format === "a5" ? 16 : 12);
    doc.text(String(title || "SCAN ME").slice(0, 36), pageW / 2, margin + 5 + barH / 2 + 1.5, {
        align: "center",
    });

    // Optional subtitle
    let qrTop = margin + barH + 14;
    if (subtitle) {
        doc.setTextColor(82, 82, 76);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(format === "a5" ? 11 : 8.5);
        doc.text(String(subtitle).slice(0, 56), pageW / 2, margin + barH + 11, { align: "center" });
        qrTop += 5;
    }

    // Crisp QR image
    const qrSize = Math.min(cardW - 22, cardH - (qrTop - margin) - 24);
    const qrX = (pageW - qrSize) / 2;
    doc.addImage(qrDataUrl, "PNG", qrX, qrTop, qrSize, qrSize);

    // Bottom note
    const noteY = pageH - margin - 8;
    doc.setTextColor(82, 82, 76);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(format === "a5" ? 10 : 8);
    if (footerNote) {
        doc.text(String(footerNote).slice(0, 64), pageW / 2, noteY - 4, { align: "center" });
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(format === "a5" ? 8 : 6.5);
    doc.setTextColor(125, 125, 118);
    doc.text("Verified print proof · qrquicks.vercel.app", pageW / 2, noteY + 1, { align: "center" });

    doc.save(fileName);
}

export async function exportStickerSheetPdf({
    qrDataUrl,
    caption = "SCAN ME",
    cols = 3,
    rows = 4,
    fileName = "qrquick-a4-stickers.pdf",
}) {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 12;
    const gap = 6;
    const cellW = (pageW - margin * 2 - gap * (cols - 1)) / cols;
    const cellH = (pageH - margin * 2 - gap * (rows - 1)) / rows;

    for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
            const x = margin + col * (cellW + gap);
            const y = margin + row * (cellH + gap);

            doc.setDrawColor(200, 198, 190);
            doc.setLineDashPattern([1.5, 1.5], 0);
            doc.setLineWidth(0.25);
            doc.roundedRect(x, y, cellW, cellH, 3, 3, "S");
            doc.setLineDashPattern([], 0);

            const qrDim = Math.min(cellW - 10, cellH - 16);
            const qrX = x + (cellW - qrDim) / 2;
            const qrY = y + 4;
            doc.addImage(qrDataUrl, "PNG", qrX, qrY, qrDim, qrDim);

            doc.setTextColor(20, 20, 19);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(9);
            doc.text(String(caption || "SCAN ME").slice(0, 24).toUpperCase(), x + cellW / 2, y + cellH - 4.5, {
                align: "center",
            });
        }
    }

    doc.save(fileName);
}
