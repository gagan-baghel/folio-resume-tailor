import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = worker

export async function readPdf(blob: Blob) {
  const document = await getDocument({
    data: await blob.arrayBuffer(), useWasm: false, useWorkerFetch: false,
  }).promise
  try {
    const pages: string[] = []
    for (let i = 1; i <= document.numPages; i++) {
      const page = await document.getPage(i)
      const { items } = await page.getTextContent()
      pages.push(items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : '') : '').join(''))
    }
    const extracted = pages.join('\n').normalize('NFKC')
    if (!extracted.trim() || extracted.includes('\u0000')) throw Error('PDF text missing')
    return { document, extracted }
  } catch (e) {
    await document.loadingTask.destroy()
    throw e
  }
}

export async function drawPage(doc: PDFDocumentProxy, number: number, canvas: HTMLCanvasElement) {
  const page = await doc.getPage(number)
  const viewport = page.getViewport({ scale: 2.25 })
  canvas.width = Math.round(viewport.width)
  canvas.height = Math.round(viewport.height)
  await page.render({ canvas, viewport }).promise
}
