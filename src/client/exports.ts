import { jsPDF } from 'jspdf';
import { formatDisplayDate, formatINR } from '../shared/calculations';
import type { Payment } from '../shared/types';

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeXml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCSV(filename: string, headers: string[], rows: unknown[][]) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

export function exportExcelXLS(filename: string, sheetName: string, headers: string[], rows: unknown[][]) {
  const xmlHeader = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="${escapeXml(sheetName.slice(0, 31))}">
    <Table>`;
  const headerRow = `<Row>${headers.map((h) => `<Cell><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`).join('')}</Row>`;
  const bodyRows = rows
    .map(
      (r) =>
        `<Row>${r
          .map((cell) => {
            const isNum = typeof cell === 'number' && Number.isFinite(cell);
            return `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${escapeXml(cell)}</Data></Cell>`;
          })
          .join('')}</Row>`,
    )
    .join('\n');
  const xmlFooter = `</Table></Worksheet></Workbook>`;
  const blob = new Blob([xmlHeader + headerRow + bodyRows + xmlFooter], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
  triggerDownload(blob, filename.endsWith('.xls') ? filename : `${filename}.xls`);
}

export function exportTablePDF(title: string, subtitle: string, headers: string[], rows: unknown[][]) {
  const doc = new jsPDF({ orientation: headers.length > 5 ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 36;

  // Brand header
  doc.setFillColor(12, 12, 12);
  doc.rect(0, 0, pageWidth, 68, 'F');
  doc.setTextColor(125, 211, 252);
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text('A3FITNESS', margin, 36);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text(title, margin, 54);

  doc.setTextColor(110, 110, 110);
  doc.setFontSize(9);
  doc.text(subtitle, pageWidth - margin, 54, { align: 'right' });

  let y = 96;
  const colWidth = (pageWidth - margin * 2) / Math.max(1, headers.length);

  const drawHeader = () => {
    doc.setFillColor(235, 235, 235);
    doc.rect(margin, y - 14, pageWidth - margin * 2, 22, 'F');
    doc.setTextColor(20, 20, 20);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    headers.forEach((h, i) => {
      doc.text(String(h).slice(0, 18), margin + i * colWidth + 4, y);
    });
    y += 20;
  };

  drawHeader();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(40, 40, 40);

  for (const row of rows) {
    if (y > pageHeight - 48) {
      doc.addPage();
      y = 48;
      drawHeader();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(40, 40, 40);
    }
    row.forEach((cell, i) => {
      doc.text(String(cell ?? '').slice(0, 24), margin + i * colWidth + 4, y);
    });
    doc.setDrawColor(230, 230, 230);
    doc.line(margin, y + 6, pageWidth - margin, y + 6);
    y += 18;
  }

  doc.save(`${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`);
}

export function downloadPaymentReceiptPDF(params: {
  payment: Payment;
  memberCode: string;
  memberPhone: string;
  totalFee: number;
  totalPaid: number;
  remainingBalance: number;
  gymAddress?: string;
  gymPhone?: string;
}) {
  const { payment, memberCode, memberPhone, totalFee, totalPaid, remainingBalance, gymAddress, gymPhone } = params;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  const m = 48;

  // Header band
  doc.setFillColor(8, 8, 8);
  doc.rect(0, 0, w, 118, 'F');
  doc.setFillColor(125, 211, 252);
  doc.rect(0, 114, w, 4, 'F');

  doc.setTextColor(125, 211, 252);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(28);
  doc.text('A3FITNESS', m, 56);

  doc.setTextColor(210, 210, 210);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(gymAddress || 'Chitrwani Chowk, Bhatta Bajar, HDFC Bank 4th Floor, Purnea, Bihar', m, 76);
  doc.text(gymPhone ? `Contact: ${gymPhone}` : 'Strength Club · Payment Receipt', m, 92);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('PAYMENT RECEIPT', w - m, 54, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(200, 200, 200);
  doc.text(`Receipt #: ${payment.receiptNumber}`, w - m, 74, { align: 'right' });
  doc.text(`Date: ${formatDisplayDate(payment.paymentDate)}`, w - m, 90, { align: 'right' });

  // Member & Payment info
  let y = 160;
  doc.setTextColor(100, 100, 100);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('RECEIVED FROM', m, y);
  doc.text('TRANSACTION DETAILS', w / 2 + 12, y);

  y += 20;
  doc.setTextColor(20, 20, 20);
  doc.setFontSize(14);
  doc.text(payment.memberName, m, y);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.text(`Method: ${payment.paymentMethod}`, w / 2 + 12, y);

  y += 18;
  doc.setFontSize(10);
  doc.setTextColor(60, 60, 60);
  doc.text(`Member ID: ${memberCode || payment.memberId}`, m, y);
  doc.text(`Ref ID: ${payment.transactionId || '—'}`, w / 2 + 12, y);

  y += 16;
  doc.text(`Phone: ${memberPhone || '—'}`, m, y);
  doc.text(`Status: ${payment.status}`, w / 2 + 12, y);

  // Summary box
  y += 44;
  doc.setFillColor(246, 246, 246);
  doc.rect(m, y, w - m * 2, 138, 'F');
  doc.setDrawColor(220, 220, 220);
  doc.rect(m, y, w - m * 2, 138, 'S');

  const row = (label: string, val: string, yPos: number, bold = false, color: [number, number, number] = [20, 20, 20]) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 12 : 10);
    doc.setTextColor(...color);
    doc.text(label, m + 20, yPos);
    doc.text(val, w - m - 20, yPos, { align: 'right' });
  };

  row('Amount Received (This Receipt)', formatINR(payment.amount), y + 32, true, [20, 20, 20]);
  doc.setDrawColor(215, 215, 215);
  doc.line(m + 20, y + 46, w - m - 20, y + 46);
  row('Total Membership Fee', formatINR(totalFee), y + 70);
  row('Total Amount Paid To Date', formatINR(totalPaid), y + 92);
  row(
    'Remaining Outstanding Balance',
    formatINR(remainingBalance),
    y + 118,
    true,
    remainingBalance > 0 ? [185, 28, 28] : [22, 101, 52],
  );

  if (payment.notes) {
    y += 172;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(100, 100, 100);
    doc.text('NOTES', m, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(40, 40, 40);
    doc.text(payment.notes, m, y + 18, { maxWidth: w - m * 2 });
  }

  doc.setFontSize(9);
  doc.setTextColor(130, 130, 130);
  doc.text('This is a computer-generated receipt issued by A3FITNESS.', m, 770);
  doc.text(remainingBalance > 0 ? 'Partial payment recorded — balance remains due.' : 'Thank you for training with A3FITNESS.', m, 785);

  doc.save(`${payment.receiptNumber}.pdf`);
}
