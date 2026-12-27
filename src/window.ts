import type { Choice } from './workflow'

export type Draft = {
  job: string; instructions: string; company: string; manual: boolean; choices?: Choice[]; keywords: string[]
  step: number; copy: string; revision?: string
}

const extension = globalThis.chrome?.runtime?.id
export const compact = !!extension && chrome.extension.getViews({ type: 'popup' }).includes(window)
export let sourceId: number | undefined

export async function getDraft(): Promise<Draft | undefined> {
  if (!extension) return
  if (compact) {
    document.documentElement.classList.add('compact')
    const [source] = await chrome.tabs.query({ currentWindow: true, active: true })
    sourceId = source?.id
  } else {
    const source = new URLSearchParams(location.search).get('source')
    if (source && /^\d+$/.test(source)) sourceId = Number(source)
  }
  if (sourceId === undefined) return
  const key = 'draft:' + sourceId
  return (await chrome.storage.session.get(key))[key] as Draft | undefined
}

export async function saveDraft(draft: Draft) {
  if (sourceId !== undefined) await chrome.storage.session.set({ ['draft:' + sourceId]: draft })
}

export function takeAutorun() {
  const url = new URL(location.href)
  if (!url.searchParams.has('run')) return false
  url.searchParams.delete('run')
  history.replaceState(null, '', url)
  return true
}

export async function expand(run = false) {
  const workspace = new URL(chrome.runtime.getURL('index.html'))
  if (sourceId !== undefined) workspace.searchParams.set('source', String(sourceId))
  if (run) workspace.searchParams.set('run', '1')
  const [tab] = await chrome.tabs.query({ currentWindow: true, active: true })
  await chrome.tabs.create({ url: workspace.href, index: tab.index + 1 })
  window.close()
}
