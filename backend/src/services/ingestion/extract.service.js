import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import mammoth from 'mammoth';

// returns [{ page: 1, text: '...' }, ...]  (page is null for DOCX)
async function extractPdf(buffer) {
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    isEvalSupported: false,
    verbosity: 0,
  });
  const pdf = await loadingTask.promise;

  const pages = [];
  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      let text = '';
      for (const item of content.items) {
        if (typeof item.str !== 'string') continue;
        text += item.str + (item.hasEOL ? '\n' : ' ');
      }
      pages.push({ page: i, text });
      page.cleanup(); // free memory page by page
    }
  } finally {
    try {
      await loadingTask.destroy(); // releases the document and its worker
    } catch {
      // cleanup problems must never fail an otherwise good extraction
    }
  }
  return pages;
}

async function extractDocx(buffer) {
  const { value } = await mammoth.extractRawText({ buffer });
  return [{ page: null, text: value }];
}

export async function extractText(buffer, kind) {
  const pages = kind === 'pdf' ? await extractPdf(buffer) : await extractDocx(buffer);
  const totalChars = pages.reduce((n, p) => n + p.text.trim().length, 0);
  if (totalChars < 100) {
    throw new Error('No readable text found. Scanned or image-only documents are not supported.');
  }
  return pages;
}