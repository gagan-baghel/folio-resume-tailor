// Chrome serializes this function into the tab's isolated world. Keep it self-contained.
function fillResume(href: string, filename: string, pdf: string): boolean {
  if (location.href !== href) return false

  const dialogs = [...document.querySelectorAll<HTMLElement>('dialog[open], [role="dialog"]')]
    .filter(dialog => {
      if (dialog.closest('[hidden], [inert], [aria-hidden="true"]') || !dialog.getClientRects().length) return false
      const style = getComputedStyle(dialog)
      if (style.visibility !== 'visible' || style.opacity === '0') return false
      return dialog.matches('.jobs-easy-apply-modal, [aria-label*="easy apply" i]') ||
        !!dialog.querySelector('.jobs-easy-apply-content, .jobs-easy-apply-form, .jobs-easy-apply-modal__content')
    })
  if (dialogs.length !== 1) return false

  const inputs = [...dialogs[0].querySelectorAll<HTMLInputElement>('input[type="file"]')]
    .filter(input => {
      const labelledBy = input.getAttribute('aria-labelledby')?.split(/\s+/)
        .map(id => document.getElementById(id)?.textContent).join(' ')
      const labels = Array.from(input.labels ?? [], label => label.textContent)
      const name = [input.id, input.name, input.getAttribute('aria-label'), labelledBy, ...labels].join(' ')
      return /résumé|resume|\bcv\b/i.test(name) && !/cover[\s_-]*letter/i.test(name)
    })
  if (inputs.length !== 1) return false
  const input = inputs[0]
  if (input.matches(':disabled, [aria-disabled="true"]') || input.files?.length) return false
  if (input.accept && !input.accept.split(',').some(type =>
    ['.pdf', 'application/pdf', 'application/*', '*/*'].includes(type.trim().toLowerCase())
  )) return false
  if (!pdf) return true

  const bytes = Uint8Array.from(atob(pdf), c => c.charCodeAt(0))
  const file = new File([bytes], filename, { type: 'application/pdf' })
  const transfer = new DataTransfer()
  transfer.items.add(file)
  input.files = transfer.files
  if (input.files?.[0]?.name !== filename || input.files[0].size !== bytes.length) return false
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  return true
}

function encodePdf(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

export async function attachToLinkedIn(blob: Blob, filename: string, tabId?: number): Promise<void> {
  const unavailable = 'Open the extension from LinkedIn Easy Apply or download the PDF and upload it manually.'
  if (tabId === undefined || !globalThis.chrome?.scripting) throw new Error(unavailable)
  const tab = await chrome.tabs.get(tabId).catch(() => undefined)
  if (!tab?.url || tab.pendingUrl || !/^https:\/\/(www\.)?linkedin\.com\//.test(tab.url)) {
    throw new Error(unavailable)
  }

  // Probe without any personal data, then pin the PDF to that document even if the tab navigates.
  const [probe] = await chrome.scripting.executeScript({
    target: { tabId }, func: fillResume, args: [tab.url, '', ''],
  }).catch(() => [])
  if (!probe?.result || !probe.documentId) {
    throw new Error('Open the resume upload step in the original Easy Apply tab or download the PDF to upload manually.')
  }

  const failed = 'LinkedIn could not attach the file. Download the PDF and upload it manually.'
  const pdf = await encodePdf(blob).catch(() => '')
  if (!pdf) throw new Error(failed)
  const [upload] = await chrome.scripting.executeScript({
    target: { tabId, documentIds: [probe.documentId] }, func: fillResume, args: [tab.url, filename, pdf],
  }).catch(() => [])
  if (!upload?.result) throw new Error(failed)
}
