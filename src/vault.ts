import { defaults, type Config } from './analysis'
import { tidyResume } from './ats'

export type Profile = { resume: string; config: Config }
export type Vault = { profile: Profile; revision: string }

const extension = globalThis.chrome?.storage

// Repairs profiles saved by earlier versions: unwrapped resume text, and an OpenAI model that was shut down in December 2026.
function upgrade(saved?: Vault | null): Vault | null {
  if (!saved) return null
  const { resume, config } = saved.profile
  return { ...saved, profile: { resume: tidyResume(resume),
    config: { ...config, model: /^gpt-5-mini/.test(config.model) ? defaults.openai : config.model } } }
}

// Stored as plain data at the user's request: no passphrase. Readable by anyone using this Chrome profile.
export async function openVault(): Promise<Vault | null> {
  if (extension) {
    await extension.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' })
    return upgrade((await extension.local.get('saved')).saved as Vault | undefined)
  }
  if (import.meta.env.DEV) return upgrade(JSON.parse(localStorage.getItem('saved') || 'null'))
  throw Error('Open JD Resume as an installed Chrome extension.')
}

export async function saveVault(profile: Profile, current: Vault | null): Promise<Vault> {
  const saved: Vault = { profile, revision: crypto.randomUUID() }
  await navigator.locks.request('jd-resume-vault', async () => {
    if ((await openVault())?.revision !== current?.revision) {
      throw Error('Your profile changed in another tab. Copy any unsaved edits, then reload this page.')
    }
    if (extension) await extension.local.set({ saved })
    else if (import.meta.env.DEV) localStorage.setItem('saved', JSON.stringify(saved))
  })
  return saved
}
