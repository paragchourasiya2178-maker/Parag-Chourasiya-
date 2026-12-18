import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Invoice, Estimate, CompanySettings } from '../types';
import { DEFAULT_COMPANY_LOGO } from '../data/initialData';

/**
 * Micro Crop Science - PDF Generation Service
 * Powered by jsPDF & jspdf-autotable for pixel-perfect, vector-based PDF document rendering.
 */

// In-memory cache for converted logo data URLs
const logoDataCache: Record<string, string> = {};

async function loadLogoAsJpegDataUrl(logoUrl?: string): Promise<string | null> {
  const src = logoUrl || DEFAULT_COMPANY_LOGO;
  if (logoDataCache[src]) return logoDataCache[src];

  return new Promise((resolve) => {
    let settled = false;
    const finish = (val: string | null) => {
      if (!settled) {
        settled = true;
        resolve(val);
      }
    };

    const timer = window.setTimeout(() => finish(null), 2500);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const canvas = document.createElement('canvas');
        const size = 256;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(null);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        const scale = Math.min(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
        logoDataCache[src] = dataUrl;
        finish(dataUrl);
      } catch {
        finish(null);
      }
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      finish(null);
    };
    img.src = src;
  });
}

function num(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

// Helper to format currency in INR
function formatINR(amount: unknown): string {
  const n = num(amount);
  return `INR ${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const safeName = filename.replace(/[/\\?%*:|"<>]/g, '_');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Generates a vector PDF jsPDF document object for a GST Tax Invoice
 */
export function generateInvoicePdfDoc(
  invoice: Invoice,
  settings: CompanySettings,
  logoDataUrl?: string | null
): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210 mm
  const isInterState = invoice.customerState?.toLowerCase() !== settings.state?.toLowerCase();

  // Primary Theme Colors (Emerald / Forest Green)
  const primaryColor: [number, number, number] = [6, 95, 70]; // #065f46
  const accentBg: [number, number, number] = [240, 253, 244]; // emerald-50

  // 1. Top Company Header Banner
  doc.setFillColor(...primaryColor);
  doc.rect(0, 0, pageWidth, 26, 'F');

  let textStartX = 14;
  if (logoDataUrl) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(14, 4, 18, 18, 2.5, 2.5, 'F');
    doc.addImage(logoDataUrl, 'JPEG', 15, 5, 16, 16);
    textStartX = 36;
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(settings.companyName.toUpperCase() || 'MICRO CROP SCIENCE', textStartX, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(settings.tagline || 'Agricultural Solutions & Bio-Crop Protection', textStartX, 17.5);

  // Document Type Badge on Right Header
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(pageWidth - 62, 6, 48, 14, 2, 2, 'F');
  doc.setTextColor(...primaryColor);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('TAX INVOICE', pageWidth - 38, 13, { align: 'center' });
  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.text('Rule 46 of CGST Rules, 2017', pageWidth - 38, 17, { align: 'center' });

  // 2. Company & Document Meta Section
  let yPos = 32;

  // Company Details (Left)
  doc.setTextColor(51, 65, 85);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('SUPPLIER / ISSUER DETAILS:', 14, yPos);
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  yPos += 4;
  doc.text(`${settings.address}, ${settings.district}, ${settings.state} - ${settings.pincode}`, 14, yPos);
  yPos += 3.5;
  doc.text(`GSTIN: ${settings.gstin} | Phone: ${settings.phone} | Email: ${settings.email}`, 14, yPos);

  // Invoice Meta Box (Right)
  const metaBoxX = pageWidth - 80;
  const metaHeight = invoice.salesmanName ? 20 : 17;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(metaBoxX, 29, 66, metaHeight, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8);
  doc.text(`Invoice No: ${invoice.invoiceNumber}`, metaBoxX + 4, 34);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(`Date: ${invoice.date}`, metaBoxX + 4, 38.5);
  doc.text(`Payment Mode: ${invoice.paymentMode}`, metaBoxX + 4, 42.5);
  if (invoice.salesmanName) {
    doc.text(`Sales Rep: ${invoice.salesmanName}`, metaBoxX + 4, 46.5);
    yPos += 4;
  }

  yPos += 6;

  // Horizontal Divider Line
  doc.setDrawColor(203, 213, 225);
  doc.line(14, yPos, pageWidth - 14, yPos);
  yPos += 4;

  // 3. Customer / Dealer Details Block (Billed To)
  doc.setFillColor(...accentBg);
  doc.setDrawColor(187, 247, 208);
  doc.roundedRect(14, yPos, pageWidth - 28, 22, 2, 2, 'FD');

  doc.setTextColor(...primaryColor);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('BILLED TO (DEALER / CUSTOMER):', 18, yPos + 5);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9);
  doc.text(invoice.customerFirmName || 'Dealer Firm', 18, yPos + 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`Proprietor: ${invoice.customerName || 'N/A'} | Mobile: ${invoice.customerGstin ? 'Registered Dealer' : 'Cash Customer'}`, 18, yPos + 14.5);
  doc.text(`Address: ${invoice.customerAddress || ''}, ${invoice.customerDistrict || ''}, ${invoice.customerState || ''}`, 18, yPos + 18.5);

  // Customer GSTIN Right badge
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(6, 95, 70);
  doc.text(`GSTIN: ${invoice.customerGstin || 'UNREGISTERED'}`, pageWidth - 20, yPos + 10, { align: 'right' });
  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.text(`Place of Supply: ${invoice.customerState || settings.state}`, pageWidth - 20, yPos + 15, { align: 'right' });

  yPos += 26;

  // 4. Products Table using jspdf-autotable
  const items = Array.isArray(invoice.items) ? invoice.items : [];
  const tableData = items.map((item, index) => {
    const rate = num(item.rate);
    const qty = num(item.quantity);
    const sub = rate * qty;
    const disc = num(item.discountAmount);
    const taxable = item.taxableAmount !== undefined ? num(item.taxableAmount) : (sub - disc);
    const gstRate = num(item.gstRate);
    const total = num(item.total);
    return [
      (index + 1).toString(),
      `${item.productName || 'Product'}\nPacking: ${item.packing || '-'}`,
      item.hsn || '3808',
      item.batchNumber || 'MCS-B26',
      qty.toString(),
      `INR ${rate.toFixed(2)}`,
      disc > 0 ? `-INR ${disc.toFixed(2)}` : '-',
      `INR ${taxable.toFixed(2)}`,
      `${gstRate}%`,
      `INR ${total.toFixed(2)}`
    ];
  });

  autoTable(doc, {
    startY: yPos,
    head: [['#', 'Product Description', 'HSN', 'Batch', 'Qty', 'Rate', 'Discount', 'Taxable', 'GST', 'Total']],
    body: tableData,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    headStyles: {
      fillColor: primaryColor,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'center'
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [30, 41, 59]
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      1: { cellWidth: 50 },
      2: { halign: 'center', cellWidth: 16 },
      3: { halign: 'center', cellWidth: 18 },
      4: { halign: 'right', cellWidth: 12 },
      5: { halign: 'right', cellWidth: 18 },
      6: { halign: 'right', cellWidth: 18 },
      7: { halign: 'right', cellWidth: 20 },
      8: { halign: 'center', cellWidth: 10 },
      9: { halign: 'right', cellWidth: 22 }
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252]
    }
  });

  // Get final Y after autoTable
  const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || yPos + 20) + 6;

  // 5. HSN Tax Summary Breakdown & Financial Totals
  const leftColWidth = 92;
  const rightColX = 112;

  // HSN Table on the left
  const hsnMap: Record<string, { taxable: number; gstRate: number; taxAmt: number }> = {};
  items.forEach(item => {
    const hsn = item.hsn || '3808';
    const rate = num(item.rate);
    const qty = num(item.quantity);
    if (!hsnMap[hsn]) {
      hsnMap[hsn] = { taxable: 0, gstRate: num(item.gstRate), taxAmt: 0 };
    }
    hsnMap[hsn].taxable += item.taxableAmount !== undefined ? num(item.taxableAmount) : (rate * qty - num(item.discountAmount));
    hsnMap[hsn].taxAmt += num(item.gstAmount);
  });

  const hsnRows = Object.entries(hsnMap).map(([hsn, d]) => [
    hsn,
    `INR ${d.taxable.toFixed(2)}`,
    `${d.gstRate}%`,
    `INR ${d.taxAmt.toFixed(2)}`
  ]);

  autoTable(doc, {
    startY: finalY,
    head: [['HSN Code', 'Taxable Value', 'GST %', 'Tax Amount']],
    body: hsnRows,
    margin: { left: 14, right: pageWidth - 14 - leftColWidth },
    theme: 'plain',
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 7,
      halign: 'center'
    },
    bodyStyles: {
      fontSize: 7,
      textColor: [51, 65, 85]
    },
    columnStyles: {
      0: { halign: 'center' },
      1: { halign: 'right' },
      2: { halign: 'center' },
      3: { halign: 'right' }
    }
  });

  const hsnFinalY = (doc as any).lastAutoTable.finalY + 4;

  // Bank & Payment Details Box under HSN table
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, hsnFinalY, leftColWidth, 26, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...primaryColor);
  doc.text('BANK DETAILS FOR DIRECT PAYMENT:', 18, hsnFinalY + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(51, 65, 85);
  doc.text(`Bank Name: ${settings.bankName}`, 18, hsnFinalY + 9.5);
  doc.text(`Account No: ${settings.accountNumber}`, 18, hsnFinalY + 13.5);
  doc.text(`IFSC Code: ${settings.ifscCode} (Branch: ${settings.branch})`, 18, hsnFinalY + 17.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`UPI ID: ${settings.upiId}`, 18, hsnFinalY + 21.5);

  // Financial Totals Table on the Right
  const totalsRows = [
    ['Subtotal (Excl. Tax):', formatINR(invoice.subtotal)],
    ...(invoice.discount > 0 ? [['Dealer Discount Allowed:', `- ${formatINR(invoice.discount)}`]] : []),
    ['Taxable Amount:', formatINR(invoice.subtotal - invoice.discount)],
    ...(isInterState 
      ? [['IGST (18%):', formatINR(invoice.igst)]]
      : [
          ['CGST (Central Tax 9%):', formatINR(invoice.cgst)],
          ['SGST (State Tax 9%):', formatINR(invoice.sgst)]
        ]
    ),
    ['GRAND TOTAL:', formatINR(invoice.grandTotal)],
    ['Amount Received:', formatINR(invoice.paidAmount)],
    ['Balance Due:', formatINR(invoice.balanceAmount)]
  ];

  autoTable(doc, {
    startY: finalY,
    body: totalsRows,
    margin: { left: rightColX, right: 14 },
    theme: 'plain',
    bodyStyles: {
      fontSize: 7.5,
      textColor: [15, 23, 42]
    },
    columnStyles: {
      0: { fontStyle: 'bold', halign: 'left' },
      1: { fontStyle: 'bold', halign: 'right' }
    },
    didParseCell: (data) => {
      // Highlight Grand Total row
      if (data.row.index === (invoice.discount > 0 ? 4 : 3)) {
        data.cell.styles.fillColor = [240, 253, 244];
        data.cell.styles.textColor = [6, 95, 70];
        data.cell.styles.fontSize = 9;
        data.cell.styles.fontStyle = 'bold';
      }
    }
  });

  const totalsFinalY = (doc as any).lastAutoTable.finalY + 10;
  const bottomBoxY = Math.max(hsnFinalY + 28, totalsFinalY);

  // 6. Terms & Authorised Signatory Footer Box
  doc.setDrawColor(203, 213, 225);
  doc.line(14, bottomBoxY, pageWidth - 14, bottomBoxY);

  let footerY = bottomBoxY + 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(15, 23, 42);
  doc.text('TERMS & CONDITIONS:', 14, footerY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(71, 85, 105);
  const terms = settings.termsAndConditions || [
    '1. Goods once sold will not be taken back or exchanged.',
    '2. Subject to Indore Jurisdiction only.',
    '3. Certified that the particulars given above are true and correct.'
  ];
  terms.slice(0, 3).forEach((t, i) => {
    doc.text(t, 14, footerY + 4 + (i * 3.5));
  });

  // Authorised Signatory Right Box
  const sigX = pageWidth - 65;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(`For ${settings.companyName.toUpperCase()}`, sigX, footerY, { align: 'left' });

  doc.setLineWidth(0.3);
  doc.setDrawColor(148, 163, 184);
  doc.line(sigX, footerY + 14, sigX + 50, footerY + 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('Authorised Signatory & Stamp', sigX + 25, footerY + 18, { align: 'center' });

  // Page Footer
  const pageCount = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(6.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Micro Crop Science GST Billing System • Computer Generated Tax Invoice • Page ${i} of ${pageCount}`,
      pageWidth / 2,
      290,
      { align: 'center' }
    );
  }

  return doc;
}

/**
 * Generates a vector PDF jsPDF document object for an Estimate / Quotation
 */
export function generateEstimatePdfDoc(
  estimate: Estimate,
  settings: CompanySettings,
  logoDataUrl?: string | null
): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const primaryColor: [number, number, number] = [30, 58, 138]; // #1e3a8a (Navy/Blue theme for Estimates)

  // 1. Top Header
  doc.setFillColor(...primaryColor);
  doc.rect(0, 0, pageWidth, 26, 'F');

  let textStartX = 14;
  if (logoDataUrl) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(14, 4, 18, 18, 2.5, 2.5, 'F');
    doc.addImage(logoDataUrl, 'JPEG', 15, 5, 16, 16);
    textStartX = 36;
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(settings.companyName.toUpperCase() || 'MICRO CROP SCIENCE', textStartX, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(settings.tagline || 'Agricultural Solutions & Bio-Crop Protection', textStartX, 17.5);

  // Estimate Badge
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(pageWidth - 62, 6, 48, 14, 2, 2, 'F');
  doc.setTextColor(...primaryColor);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('ESTIMATE / QUOTE', pageWidth - 38, 13, { align: 'center' });
  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.text('Proforma Price Quotation', pageWidth - 38, 17, { align: 'center' });

  // 2. Metadata Section
  let yPos = 32;
  doc.setTextColor(51, 65, 85);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('ISSUED BY:', 14, yPos);
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  yPos += 4;
  doc.text(`${settings.address}, ${settings.district}, ${settings.state}`, 14, yPos);
  yPos += 3.5;
  doc.text(`GSTIN: ${settings.gstin} | Phone: ${settings.phone}`, 14, yPos);

  // Estimate Meta Box
  const metaBoxX = pageWidth - 80;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(metaBoxX, 27, 66, 17, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8);
  doc.text(`Estimate No: ${estimate.estimateNumber}`, metaBoxX + 4, 32);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(`Date: ${estimate.date}`, metaBoxX + 4, 36.5);
  doc.text(`Valid Until: ${estimate.validUntil}`, metaBoxX + 4, 41);

  yPos += 6;
  doc.setDrawColor(203, 213, 225);
  doc.line(14, yPos, pageWidth - 14, yPos);
  yPos += 4;

  // 3. Customer Box
  doc.setFillColor(239, 246, 255); // blue-50
  doc.setDrawColor(191, 219, 254);
  doc.roundedRect(14, yPos, pageWidth - 28, 20, 2, 2, 'FD');

  doc.setTextColor(...primaryColor);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('PREPARED FOR (DEALER / FARMER):', 18, yPos + 5);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9);
  doc.text(estimate.customerFirmName || estimate.customerName, 18, yPos + 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`Contact Person: ${estimate.customerName} | Address: ${estimate.customerAddress || ''}, ${estimate.customerState || ''}`, 18, yPos + 14.5);

  yPos += 24;

  // 4. Products Table
  const items = Array.isArray(estimate.items) ? estimate.items : [];
  const tableData = items.map((item, index) => {
    const rate = num(item.rate);
    const qty = num(item.quantity);
    const disc = num(item.discountAmount);
    const gstRate = num(item.gstRate);
    const total = num(item.total);
    return [
      (index + 1).toString(),
      `${item.productName || 'Product'}\nPacking: ${item.packing || '-'}`,
      item.hsn || '3808',
      qty.toString(),
      `INR ${rate.toFixed(2)}`,
      disc > 0 ? `-INR ${disc.toFixed(2)}` : '-',
      `${gstRate}%`,
      `INR ${total.toFixed(2)}`
    ];
  });

  autoTable(doc, {
    startY: yPos,
    head: [['#', 'Product Description', 'HSN', 'Qty', 'Unit Rate', 'Discount', 'GST', 'Estimated Total']],
    body: tableData,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    headStyles: {
      fillColor: primaryColor,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'center'
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [30, 41, 59]
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      1: { cellWidth: 64 },
      2: { halign: 'center', cellWidth: 18 },
      3: { halign: 'right', cellWidth: 14 },
      4: { halign: 'right', cellWidth: 20 },
      5: { halign: 'right', cellWidth: 20 },
      6: { halign: 'center', cellWidth: 12 },
      7: { halign: 'right', cellWidth: 26 }
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252]
    }
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || yPos + 20) + 6;
  const subtotal = num(estimate.subtotal);
  const discount = num(estimate.discount);
  const cgst = num(estimate.cgst);
  const sgst = num(estimate.sgst);
  const igst = num(estimate.igst);
  const grandTotal = num(estimate.grandTotal);
  const isInterState = igst > 0 || (estimate.customerState?.toLowerCase() !== settings.state?.toLowerCase());

  // Bank Details Box on Left
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, finalY, 90, 26, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...primaryColor);
  doc.text('COMPANY BANK & UPI DETAILS:', 18, finalY + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(51, 65, 85);
  doc.text(`Bank: ${settings.bankName || 'N/A'}`, 18, finalY + 9.5);
  doc.text(`A/C No: ${settings.accountNumber || 'N/A'} | IFSC: ${settings.ifscCode || 'N/A'}`, 18, finalY + 14);
  doc.setFont('helvetica', 'bold');
  doc.text(`UPI ID: ${settings.upiId || 'N/A'}`, 18, finalY + 19);

  // 5. Totals on Right
  const totalsRows = [
    ['Subtotal Amount:', formatINR(subtotal)],
    ...(discount > 0 ? [['Total Discount:', `- ${formatINR(discount)}`]] : []),
    ...(isInterState
      ? [['Estimated IGST:', formatINR(igst)]]
      : [
          ['Estimated CGST:', formatINR(cgst)],
          ['Estimated SGST:', formatINR(sgst)]
        ]),
    ['ESTIMATED GRAND TOTAL:', formatINR(grandTotal)]
  ];

  autoTable(doc, {
    startY: finalY,
    body: totalsRows,
    margin: { left: 112, right: 14 },
    theme: 'plain',
    bodyStyles: {
      fontSize: 8,
      textColor: [15, 23, 42]
    },
    columnStyles: {
      0: { fontStyle: 'bold', halign: 'left' },
      1: { fontStyle: 'bold', halign: 'right' }
    },
    didParseCell: (data) => {
      if (data.row.index === totalsRows.length - 1) {
        data.cell.styles.fillColor = [239, 246, 255];
        data.cell.styles.textColor = [30, 58, 138];
        data.cell.styles.fontSize = 9.5;
        data.cell.styles.fontStyle = 'bold';
      }
    }
  });

  const totalsFinalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || finalY + 28) + 8;
  const bottomBoxY = Math.max(finalY + 30, totalsFinalY);

  // 6. Terms & Signatory
  doc.setDrawColor(203, 213, 225);
  doc.line(14, bottomBoxY, pageWidth - 14, bottomBoxY);

  const footerY = bottomBoxY + 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(15, 23, 42);
  doc.text('QUOTATION TERMS:', 14, footerY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`1. Quotation valid until ${estimate.validUntil || '15 days from issue'}.`, 14, footerY + 4);
  doc.text('2. GST & transport charges apply as per actual dispatch date.', 14, footerY + 7.5);
  doc.text('3. This is a Proforma Price Estimate, not a Tax Invoice.', 14, footerY + 11);

  const sigX = pageWidth - 65;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(`For ${(settings.companyName || 'MICRO CROP SCIENCE').toUpperCase()}`, sigX, footerY);

  doc.setLineWidth(0.3);
  doc.setDrawColor(148, 163, 184);
  doc.line(sigX, footerY + 14, sigX + 50, footerY + 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('Authorised Signatory', sigX + 25, footerY + 18, { align: 'center' });

  const pageCount = (doc as unknown as { internal: { getNumberOfPages: () => number } }).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(6.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Micro Crop Science ERP • Proforma Quotation / Estimate • Page ${i} of ${pageCount}`,
      pageWidth / 2,
      290,
      { align: 'center' }
    );
  }

  return doc;
}

export async function getInvoicePdfBlob(invoice: Invoice, settings: CompanySettings): Promise<Blob> {
  const logoDataUrl = await loadLogoAsJpegDataUrl(settings.logoUrl);
  const doc = generateInvoicePdfDoc(invoice, settings, logoDataUrl);
  return doc.output('blob');
}

export async function getEstimatePdfBlob(estimate: Estimate, settings: CompanySettings): Promise<Blob> {
  const logoDataUrl = await loadLogoAsJpegDataUrl(settings.logoUrl);
  const doc = generateEstimatePdfDoc(estimate, settings, logoDataUrl);
  return doc.output('blob');
}

/**
 * Returns a Blob Object URL for PDF Preview (avoids data:application/pdf iframe blocks)
 */
export async function getInvoicePdfDataUrl(invoice: Invoice, settings: CompanySettings): Promise<string> {
  const blob = await getInvoicePdfBlob(invoice, settings);
  return URL.createObjectURL(blob);
}

export async function getEstimatePdfDataUrl(estimate: Estimate, settings: CompanySettings): Promise<string> {
  const blob = await getEstimatePdfBlob(estimate, settings);
  return URL.createObjectURL(blob);
}

/**
 * Downloads invoice PDF directly to user machine using Blob URL
 */
export async function downloadInvoicePdf(invoice: Invoice, settings: CompanySettings): Promise<void> {
  const logoDataUrl = await loadLogoAsJpegDataUrl(settings.logoUrl);
  const doc = generateInvoicePdfDoc(invoice, settings, logoDataUrl);
  const blob = doc.output('blob');
  triggerBlobDownload(blob, `${invoice.invoiceNumber}_GST_Invoice.pdf`);
}

/**
 * Downloads estimate PDF directly to user machine using Blob URL
 */
export async function downloadEstimatePdf(estimate: Estimate, settings: CompanySettings): Promise<void> {
  const logoDataUrl = await loadLogoAsJpegDataUrl(settings.logoUrl);
  const doc = generateEstimatePdfDoc(estimate, settings, logoDataUrl);
  const blob = doc.output('blob');
  triggerBlobDownload(blob, `${estimate.estimateNumber}_Estimate.pdf`);
}

/**
 * Shares Invoice PDF via WhatsApp
 */
export async function shareInvoicePdfWhatsApp(invoice: Invoice, settings: CompanySettings): Promise<void> {
  await downloadInvoicePdf(invoice, settings);

  const text = 
    `*MICRO CROP SCIENCE - GST TAX INVOICE*\n` +
    `📄 *PDF Invoice File Downloaded:* ${invoice.invoiceNumber}.pdf\n` +
    `*Invoice No:* ${invoice.invoiceNumber}\n` +
    `*Date:* ${invoice.date}\n` +
    `*Customer:* ${invoice.customerFirmName} (${invoice.customerName})\n\n` +
    `*Grand Total:* INR ${num(invoice.grandTotal).toLocaleString('en-IN')}\n` +
    `*Paid Amount:* INR ${num(invoice.paidAmount).toLocaleString('en-IN')}\n` +
    `*Balance Due:* INR ${num(invoice.balanceAmount).toLocaleString('en-IN')}\n\n` +
    `*UPI ID:* ${settings.upiId}\n` +
    `Thank you for doing business with Micro Crop Science!`;

  window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
}

/**
 * Shares Invoice PDF via Email
 */
export async function shareInvoicePdfEmail(invoice: Invoice, settings: CompanySettings): Promise<void> {
  await downloadInvoicePdf(invoice, settings);

  const subject = `GST Tax Invoice #${invoice.invoiceNumber} - ${settings.companyName}`;
  const body = 
    `Dear ${invoice.customerName} (${invoice.customerFirmName}),\n\n` +
    `Please find attached the official GST Tax Invoice from ${settings.companyName}.\n\n` +
    `Invoice Number: ${invoice.invoiceNumber}\n` +
    `Invoice Date: ${invoice.date}\n` +
    `Total Amount: INR ${num(invoice.grandTotal).toLocaleString('en-IN')}\n` +
    `Amount Paid: INR ${num(invoice.paidAmount).toLocaleString('en-IN')}\n` +
    `Balance Due: INR ${num(invoice.balanceAmount).toLocaleString('en-IN')}\n\n` +
    `Note: The PDF document has been downloaded to your computer. Please attach it to this email.\n\n` +
    `Bank Account Details:\n` +
    `Bank: ${settings.bankName}\n` +
    `Account No: ${settings.accountNumber}\n` +
    `IFSC Code: ${settings.ifscCode}\n` +
    `UPI ID: ${settings.upiId}\n\n` +
    `Regards,\n${settings.companyName} Team`;

  window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
}
