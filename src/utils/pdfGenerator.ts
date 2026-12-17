import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { Invoice, CompanySettings } from '../types';

/**
 * Renders an HTML element (e.g. Invoice template) into a high-quality A4 PDF Blob & File
 */
export async function generateInvoicePdf(
  element: HTMLElement, 
  fileName: string
): Promise<{ blob: Blob; file: File }> {
  // Render canvas with scale 2 for clear text and logo resolution
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    logging: false,
    backgroundColor: '#ffffff'
  });

  const imgData = canvas.toDataURL('image/jpeg', 0.98);
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pdfWidth = pdf.internal.pageSize.getWidth(); // 210 mm
  const pdfHeight = pdf.internal.pageSize.getHeight(); // 297 mm
  const imgWidth = pdfWidth;
  const imgHeight = (canvas.height * pdfWidth) / canvas.width;

  let heightLeft = imgHeight;
  let position = 0;

  pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
  heightLeft -= pdfHeight;

  while (heightLeft > 0) {
    position = heightLeft - imgHeight;
    pdf.addPage();
    pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
    heightLeft -= pdfHeight;
  }

  const blob = pdf.output('blob');
  const pdfFileName = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
  const file = new File([blob], pdfFileName, { type: 'application/pdf' });

  return { blob, file };
}

/**
 * Directly downloads the PDF file to user's device
 */
export async function downloadInvoicePdf(element: HTMLElement, fileName: string): Promise<void> {
  const { blob } = await generateInvoicePdf(element, fileName);
  const pdfFileName = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = pdfFileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Shares PDF via WhatsApp (Native Share API with PDF File fallback to WhatsApp Web + direct download)
 */
export async function shareInvoicePdfWhatsApp(
  element: HTMLElement,
  invoice: Invoice,
  settings: CompanySettings
): Promise<void> {
  const fileName = `${invoice.invoiceNumber}_GST_Invoice.pdf`;
  const { file } = await generateInvoicePdf(element, fileName);

  // Download PDF file locally so user has the actual file
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  // Try Web Share API if device/browser supports sharing PDF files directly
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: `GST Tax Invoice #${invoice.invoiceNumber} - ${settings.companyName}`,
        text: `Tax Invoice ${invoice.invoiceNumber} from ${settings.companyName} for ${invoice.customerFirmName}`
      });
      return;
    } catch (e) {
      console.log('Native share closed or cancelled, continuing to WhatsApp text share');
    }
  }

  // Fallback / standard WhatsApp Web text message with PDF download confirmation
  const messageText = 
    `*MICRO CROP SCIENCE - GST TAX INVOICE*\n` +
    `📄 *Invoice PDF Saved:* ${fileName}\n` +
    `*Invoice No:* ${invoice.invoiceNumber}\n` +
    `*Date:* ${invoice.date}\n` +
    `*Customer:* ${invoice.customerFirmName} (${invoice.customerName})\n` +
    `*GSTIN:* ${invoice.customerGstin}\n\n` +
    `*Item Breakdown:*\n` +
    invoice.items.map(i => `• ${i.productName} (${i.packing}) - ${i.quantity} x ₹${i.rate} = ₹${i.total}`).join('\n') +
    `\n\n*Grand Total:* ₹${invoice.grandTotal.toLocaleString('en-IN')}\n` +
    `*Paid Amount:* ₹${invoice.paidAmount.toLocaleString('en-IN')}\n` +
    `*Balance Due:* ₹${invoice.balanceAmount.toLocaleString('en-IN')}\n` +
    `*Payment Mode:* ${invoice.paymentMode}\n\n` +
    `*Bank Details for Payment:*\n` +
    `A/C: ${settings.accountNumber} | IFSC: ${settings.ifscCode}\n` +
    `UPI ID: ${settings.upiId}\n\n` +
    `*Note:* The complete PDF invoice document (${fileName}) has been generated and saved to your device for easy attachment. Thank you!`;

  window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(messageText)}`, '_blank');
}

/**
 * Shares PDF via Email (Triggers download + opens Mail client with prefilled body and subject)
 */
export async function shareInvoicePdfEmail(
  element: HTMLElement,
  invoice: Invoice,
  settings: CompanySettings
): Promise<void> {
  const fileName = `${invoice.invoiceNumber}_GST_Invoice.pdf`;
  const { file } = await generateInvoicePdf(element, fileName);

  // Always download PDF locally first
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  // Native share if supported
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: `GST Tax Invoice #${invoice.invoiceNumber} - ${settings.companyName}`,
        text: `Please find attached GST Tax Invoice #${invoice.invoiceNumber}`
      });
      return;
    } catch (e) {
      // Continue to mailto
    }
  }

  const subject = `GST Tax Invoice #${invoice.invoiceNumber} - ${settings.companyName}`;
  const body = 
    `Dear ${invoice.customerName} (${invoice.customerFirmName}),\n\n` +
    `Please find the tax invoice summary for your order from ${settings.companyName}.\n\n` +
    `Invoice Number: ${invoice.invoiceNumber}\n` +
    `Invoice Date: ${invoice.date}\n` +
    `Total Amount: ₹${invoice.grandTotal.toLocaleString('en-IN')}\n` +
    `Amount Received: ₹${invoice.paidAmount.toLocaleString('en-IN')}\n` +
    `Balance Due: ₹${invoice.balanceAmount.toLocaleString('en-IN')}\n` +
    `Payment Mode: ${invoice.paymentMode}\n\n` +
    `Note: The official PDF tax invoice file (${fileName}) has been generated and downloaded to your computer/phone. Please attach it to this email.\n\n` +
    `Bank Account Details:\n` +
    `Bank Name: ${settings.bankName}\n` +
    `Account No: ${settings.accountNumber}\n` +
    `IFSC Code: ${settings.ifscCode}\n` +
    `UPI ID: ${settings.upiId}\n\n` +
    `Warm Regards,\n` +
    `${settings.companyName} Team`;

  window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
}
