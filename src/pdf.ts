import type { PdfJsLike } from './domain/parsers/pdf';

/** Carrega o pdf.js só quando a usuária envia um PDF (o pacote é grande). */
export async function loadPdfJs(): Promise<PdfJsLike> {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.js?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs as unknown as PdfJsLike;
}
