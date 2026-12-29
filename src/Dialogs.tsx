import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Eye, EyeOff, FileUp, KeyRound, ShieldCheck, X } from 'lucide-react'
import { defaults, type Provider } from './analysis'
import { tidyResume } from './ats'
import { applicantName } from './workflow'
import type { Profile } from './vault'

export const providers = { gemini: 'Google Gemini', openai: 'OpenAI' }
export type Panel = 'resume' | 'settings'

export function Modal({ title, close, children, wide = false }: {
  title: string; close: () => void; children: ReactNode; wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return <dialog ref={ref} aria-labelledby="dialog-title" className={wide ? 'wide' : ''}
    onCancel={e => { e.preventDefault(); close() }}>
    <div className="flex items-center justify-between gap-3">
      <h2 id="dialog-title">{title}</h2><button type="button" className="icon" aria-label="Close" onClick={close}><X size={21}/></button>
    </div>
    {children}
  </dialog>
}

function Secret({ label, value, set }: {
  label: string; value: string; set: (value: string) => void
}) {
  const [show, setShow] = useState(false)
  return <label className="block">{label}
    <span className="input-wrap mt-2"><KeyRound size={17}/>
      <input type={show ? 'text' : 'password'} value={value}
        autoComplete="off" spellCheck={false} onChange={e => set(e.target.value)}
        placeholder="Enter your API key"/>
      <button type="button" aria-label={show ? 'Hide value' : 'Show value'} className="icon" onClick={() => setShow(!show)}>
        {show ? <EyeOff size={18}/> : <Eye size={18}/>}
      </button>
    </span>
  </label>
}

export function ResumeInput({ value, set, label = 'Resume text' }: {value: string; set: (value: string) => void; label?: string}) {
  return <label className="block">
    <span className="flex justify-between items-center gap-3 mb-2">{label}
      <span className="subtle">{value.length.toLocaleString('en-US')} / 50,000</span>
    </span>
    <textarea className="resume-input" spellCheck="false" maxLength={50000} required value={value}
      placeholder={'Your full name\nRole or headline\nEmail and contact details\n\nEXPERIENCE\nRole, Company\n• Your achievement…'}
      onChange={e => set(e.target.value)}/>
    <span className="subtle block mt-2">Put each heading, role and bullet on its own line. Wrapped lines, bullets and dates are cleaned up when you save. Use **two stars** for bold and [label](https://…) for links.</span>
  </label>
}

export function ProfileEditor({ panel, initial, close, onSave }: {
  panel: Panel; initial: Profile; close: () => void; onSave: (profile: Profile) => Promise<void>
}) {
  const [profile, setProfile] = useState(initial)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const { config, resume } = profile
  const setResume = (resume: string) => setProfile({ ...profile, resume })
  const title = { resume: 'My resume', settings: 'AI settings' }[panel]
  const updateConfig = (change: Partial<typeof config>) => setProfile({ ...profile, config: { ...config, ...change } })
  async function readFile(input: HTMLInputElement) {
    const selected = input.files?.[0]
    if (!selected) return
    input.value = ''
    setError('')
    try {
      if (selected.size > 200000 || !/\.(txt|md)$/i.test(selected.name)) throw Error()
      const content = (await selected.text()).replace(/\r\n?/g, '\n').trim()
      if (content.length > 50000 || !content || content.includes('\0')) throw Error()
      if (!resume || window.confirm('Replace the text in this editor with the imported resume?')) setResume(content)
    } catch {
      setError('Choose a plain text or Markdown file with up to 50,000 characters.')
    }
  }
  async function save() {
    setError('')
    setBusy(true)
    try {
      if (panel === 'resume' && !resume.trim()) throw Error('Paste or import your original resume.')
      if (panel === 'resume' && (!/\p{L}/u.test(applicantName(resume)) || /@|https?:|\|/.test(applicantName(resume)) || applicantName(resume).length > 90)) {
        throw Error('Put only your name on the first line. Move contact details to the next line.')
      }
      if (panel === 'settings' && !/^[\w.-]{1,90}$/.test(config.model.trim())) throw Error('Enter a valid model ID.')
      await onSave({ ...profile, resume: tidyResume(resume), config: { ...config, apiKey: config.apiKey.trim(),
        model: config.model.trim() } })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save. Check local storage.')
    } finally { setBusy(false) }
  }

  return <Modal title={title} close={close} wide={panel !== 'settings'}>
    <form className="flex flex-col gap-5 mt-3" onSubmit={e => { e.preventDefault(); void save() }}>
      {panel === 'resume' && <>
        <div className="flex flex-wrap gap-3 justify-between items-center">
          <p className="hint max-w-[420px]">Paste or import your resume. Put your full name on the first line so JD Resume can name your PDFs.</p>
          <input hidden type="file" accept=".txt,.md" ref={file} onChange={e => void readFile(e.target)}/>
          <button type="button" className="secondary small" onClick={() => file.current?.click()}><FileUp size={16}/>Import text</button>
        </div>
        <ResumeInput value={resume} set={setResume}/>
        {resume.trim() && <p className="hint break-words">Name on your PDFs · <strong>{applicantName(resume)}</strong></p>}
      </>}
      {panel === 'settings' && <>
        <p className="hint">Optional. JD Resume matches your skills to a job without a key. Add one if you also want AI to rewrite your summary and bullets.</p>
        <p className="hint">With a key, your selected provider receives resume text, the job description and any instructions when you analyze a job. Its usage fees and data policies apply.</p>
        <label>AI provider
          <select value={config.provider} className="mt-2" onChange={e => {
            const provider = e.target.value as Provider
            updateConfig(provider === initial.config.provider ? initial.config : { provider, model: defaults[provider], apiKey: '' })
          }}>
            {Object.entries(providers).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>
        <label>Model ID<input required className="mt-2" value={config.model}
          onChange={e => updateConfig({ model: e.target.value })}/></label>
        <Secret label="API key (optional)" value={config.apiKey} set={apiKey => updateConfig({ apiKey })}/>
        {initial.config.apiKey && <p className="subtle -mt-3">Clear this field and save to remove the key. Switching providers replaces your saved key.</p>}
      </>}
      {error && <p role="alert">{error}</p>}
      <div className="flex items-center gap-3 flex-wrap">
        {panel === 'resume' && <span className="subtle flex items-center gap-2 mr-auto"><ShieldCheck size={16}/>Saved only on this device</span>}
        <div className="flex gap-3 ml-auto">
          <button type="button" className="secondary" onClick={close}>Cancel</button>
          <button type="submit" className="primary" disabled={busy}>{busy ? 'Saving…' : panel === 'resume' ? 'Save resume' : 'Save settings'}</button>
        </div>
      </div>
    </form>
  </Modal>
}
