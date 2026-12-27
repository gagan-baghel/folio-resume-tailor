// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://www.linkedin.com/jobs/view/123"}
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { attachToLinkedIn } from '../src/linkedin'

const filename = 'Jordan Lee Resume - Example.pdf'
const pdf = new Blob(['%PDF-1.4'], { type: 'application/pdf' })
const resume = '<input type="file" hidden id="jobs-document-upload-file-input-upload-resume" accept=".doc, .pdf">'
const tab = { url: location.href }
const get = vi.fn(async () => tab)
type Injection = { func: (...args: string[]) => boolean, args: string[], target: chrome.scripting.InjectionTarget }
const executeScript = vi.fn(async ({ func, args }: Injection) =>
  [{ documentId: 'original', result: func(...args) }]
)

beforeEach(() => {
  vi.stubGlobal('chrome', { tabs: { get }, scripting: { executeScript } })
  vi.stubGlobal('DataTransfer', class {
    files: File[] = []
    items = { add: (file: File) => this.files.push(file) }
  })
  document.body.innerHTML = `<div class="jobs-easy-apply-modal" role="dialog">${resume}</div>`
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([new DOMRect()] as unknown as DOMRectList)
})

afterEach(() => {
  vi.clearAllMocks()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  history.replaceState({}, '', tab.url)
})

it('sends only the PDF to the probed document and leaves submission to the user', async () => {
  const input = document.querySelector('input')!
  input.insertAdjacentHTML('afterend', '<input type="file" aria-label="Upload cover letter">')
  Object.defineProperty(input, 'files', { writable: true, value: [] })
  const events: string[] = []
  for (const name of ['input', 'change', 'click', 'submit']) {
    input.parentElement!.addEventListener(name, event => events.push(event.type))
  }

  await attachToLinkedIn(pdf, filename, 7)
  expect(executeScript.mock.calls[0][0].args).toEqual([tab.url, '', ''])
  expect(executeScript.mock.calls[1][0].target).toEqual({ tabId: 7, documentIds: ['original'] })
  expect(input.files![0]).toMatchObject({ name: filename, size: pdf.size, type: 'application/pdf' })
  expect(events).toEqual(['input', 'change'])
})

it.each(['https://www.linkedin.com.example.org/', 'http://www.linkedin.com/', 'https://other.com/'])(
  'never injects into %s', async url => {
    get.mockResolvedValueOnce({ url })
    await expect(attachToLinkedIn(pdf, filename, 7)).rejects.toThrow(/download/i)
    expect(executeScript).not.toHaveBeenCalled()
  }
)

it.each([
  '<input type="file" accept=".pdf">',
  '<input type="file" aria-label="Cover letter">',
  '<input type="file" aria-label="Résumé" accept=".doc">',
  '<input type="file" aria-label="Upload resume" disabled>',
  resume + resume,
])('withholds the PDF if the field is unsafe or ambiguous (%s)', async markup => {
  document.querySelector('div')!.innerHTML = markup
  await expect(attachToLinkedIn(pdf, filename, 7)).rejects.toThrow(/download/i)
  expect(executeScript).toHaveBeenCalledTimes(1)
  expect(executeScript.mock.calls[0][0].args).toEqual([tab.url, '', ''])
})

it('ignores hidden dialogs and unrelated upload forms', async () => {
  document.querySelector('div')!.hidden = true
  document.body.insertAdjacentHTML('beforeend', `<div role="dialog">${resume}</div>`)
  await expect(attachToLinkedIn(pdf, filename, 7)).rejects.toThrow(/download/i)
  expect(executeScript).toHaveBeenCalledTimes(1)
})

it('rechecks the application URL after probing, even in the same document', async () => {
  executeScript.mockImplementationOnce(async () => {
    history.replaceState({}, '', '/jobs/view/456')
    return [{ documentId: 'original', result: true }]
  })
  const input = document.querySelector('input')!
  Object.defineProperty(input, 'files', { writable: true, value: [] })
  await expect(attachToLinkedIn(pdf, filename, 7)).rejects.toThrow(/download/i)
  expect(input.files).toHaveLength(0)
})
