import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, ExternalLink, ChevronRight, Clipboard, FileText, LoaderCircle,
  Pencil, Plus, Settings, ShieldCheck, Sparkles, UserRound, WandSparkles } from 'lucide-react'
import { analyze, defaults } from './analysis'
import { analyzeLocally } from './local'
import { openVault, saveVault, type Profile, type Vault } from './vault'
import { applicantName, compose, detectCompany, review, type Choice } from './workflow'
import { ProfileEditor, providers, type Panel } from './Dialogs'
import { Company, Preview, Review } from './Review'
import { compact, expand, saveDraft, takeAutorun, type Draft } from './window'
import PaperArt from './PaperArt'

const empty: Profile = { resume: '',
  config: { provider: 'gemini', model: defaults.gemini, apiKey: '' } }
const steps = ['Job details', 'Review', 'Preview']
const headings = ['Tailor your resume', 'Review suggestions', 'Preview your resume']
const descriptions = ['Get personalized resume suggestions for a specific job.',
  'Approve only accurate statements. Your original stays unchanged.',
  'Check the final copy, make edits and export your PDF.']

function Header({ show, name, start, disabled, openTab }: {
  openTab: () => void;
  show: (panel: Panel) => void; name: string; start: () => void; disabled: boolean
}) {
  const initials = name.split(/\s+/).slice(0, 2).map(n => n[0]).join('').toUpperCase()
  return <header>
    <div className="container-shell header-inner">
      <button className="brand" onClick={start} disabled={disabled} aria-label="JD Resume home"><img src="./mark.svg" alt=""/>JD Resume</button>
      <nav aria-label="Main">
        <button className="active" onClick={start} disabled={disabled}><WandSparkles/>Tailor resume</button>
        <button onClick={() => show('resume')} disabled={disabled}><FileText/>My resume</button>
      </nav>
      <div className="flex items-center ml-auto gap-4">
        {compact && <>
          <button className="icon" title="My resume" aria-label="Edit my resume" onClick={() => show('resume')}><FileText size={19}/></button>
        </>}
        <button className="icon" aria-label="Settings" title="Settings" onClick={() => show('settings')} disabled={disabled}><Settings size={20}/></button>
        <span className="divider"/>
        {compact && <button className="icon expand" aria-label="Open in adjacent tab" title="Open in adjacent tab"
          onClick={openTab} disabled={disabled}><ExternalLink size={19}/></button>}
        <button className="avatar" aria-label="Resume profile" onClick={() => show('resume')} disabled={disabled}>{initials || <UserRound size={18}/>}</button>
      </div>
    </div>
  </header>
}

function Sidebar({ profile, show, name, preview, busy }: {
  profile: Profile; show: (p: Panel) => void; name: string; preview?: () => void; busy: boolean
}) {
  const { resume, config } = profile
  return <aside className="self-start space-y-5">
    <div className="card overflow-hidden">
      <PaperArt name={name || 'Your Name'}/>
      <div className="setup-list">
        <div className="setup-row">
          <span className="setup-icon"><FileText/></span>
          <div className="grow min-w-0">
            <h4>Base resume</h4>
            {resume && preview
              ? <button className="link truncate max-w-full" onClick={preview} disabled={busy}>Preview original</button>
              : <p className="subtle truncate">{resume ? name : 'No resume added'}</p>}
          </div>
          <button className="secondary small" onClick={() => show('resume')} disabled={busy}>
            {resume ? <><Pencil size={14}/>Edit</> : <><Plus size={16}/>Add</>}
          </button>
        </div>
        <button className="setup-row" onClick={() => show('settings')} disabled={busy}>
          <span className="setup-icon"><Sparkles/></span>
          <span className="grow"><b>{config.apiKey ? 'AI provider' : 'AI rewriting'}</b>
            <span className="subtle block">{config.apiKey ? providers[config.provider] : 'Off · Works without a key'}</span>
          </span>
          <ChevronRight size={18}/>
        </button>
      </div>
    </div>
    <div className="privacy flex gap-3.5">
      <ShieldCheck size={21}/>
      <div><h4>Private by design</h4>
        <p className="hint">{config.apiKey ? 'Your original stays on this device. Only your chosen AI provider receives text for analysis.' : 'Your resume and the job description stay on this device.'}</p>
      </div>
    </div>
  </aside>
}

function Workspace({ initial, draft }: { initial: Vault | null; draft?: Draft }) {
  const restored = draft?.revision === initial?.revision ? draft : undefined
  const [vault, setVault] = useState(initial)
  const [profile, setProfile] = useState(initial?.profile ?? empty)
  const [panel, setPanel] = useState<Panel>()
  const [job, setJob] = useState(restored?.job ?? '')
  const [instructions, setInstructions] = useState(restored?.instructions ?? '')
  const [company, setCompany] = useState(restored?.company ?? '')
  const [manual, setManual] = useState(restored?.manual ?? false)
  const [keywords, setKeywords] = useState<string[]>(restored?.keywords ?? [])
  const [choices, setChoices] = useState<Choice[] | undefined>(restored?.choices)
  const [step, setStep] = useState(restored?.step ?? 0)
  const [copy, setCopy] = useState(restored?.copy ?? '')
  const [error, setError] = useState('')
  const [request, setRequest] = useState<AbortController>()
  const jobField = useRef<HTMLTextAreaElement>(null)
  const { resume, config } = profile
  const revision = vault?.revision
  const [latestRevision, setLatestRevision] = useState<string>()
  useEffect(() => {
    function changed(changes: Record<string, chrome.storage.StorageChange>, area: string) {
      if (area === 'local' && changes.saved) {
        setLatestRevision((changes.saved.newValue as Vault | undefined)?.revision ?? '')
      }
    }
    globalThis.chrome?.storage?.onChanged.addListener(changed)
    return () => globalThis.chrome?.storage?.onChanged.removeListener(changed)
  }, [])
  const snapshot = () => ({ job, instructions, company, manual, choices, keywords, step, copy, revision })
  const failedDraft = () => setError('Could not keep this draft in memory. Leave this window open until you download your PDF.')
  useEffect(() => {
    void saveDraft(snapshot()).catch(failedDraft)
  }, [job, instructions, company, manual, choices, keywords, step, copy, revision])
  const openTab = () => void saveDraft(snapshot()).then(() => expand()).catch(failedDraft)
  const name = applicantName(resume)
  const busy = !!request
  const setCompanyName = (value: string) => { setManual(!!value.trim()); setCompany(value) }
  const move = (target: number) => {
    setStep(target)
    setError('')
    window.scrollTo(0, 0)
  }
  const reset = () => {
    if (!step || busy) return
    if (!window.confirm('Start a new application? The current job and draft will be cleared.')) return
    setCopy(''); setChoices(undefined); setJob(''); setCompanyName(''); setInstructions(''); move(0)
  }
  async function save(next: Profile) {
    const changed = next.resume !== resume
    if (changed && step && !window.confirm('Updating your original clears this draft. Keep the job and update your resume?')) return
    setVault(await saveVault(next, vault))
    if (changed) { setChoices(undefined); setCopy(''); move(0) }
    setProfile(next)
    setPanel(undefined)
    setError('')
  }
  function setDescription(value: string) {
    setJob(value)
    if (!manual) setCompany(detectCompany(value))
  }
  async function paste() {
    try {
      const text = await navigator.clipboard.readText()
      if (text.length > 20000) return setError('Use up to 20,000 characters for the job description.')
      if (text && (!job || window.confirm('Replace the current job description with your clipboard text?'))) {
        setDescription(text)
        setError('')
      }
    } catch {
      setError('Click the job description field and use Ctrl+V or ⌘V to paste.')
    }
    jobField.current?.focus()
  }

  async function run() {
    if (busy) return
    if (!job.trim()) { jobField.current?.focus(); return setError('Paste the job description to get started.') }
    if (!resume) return setPanel('resume')
    // Chrome closes the popup when it loses focus, which would cancel the request. Run in a tab instead.
    if (compact) return void saveDraft(snapshot()).then(() => expand(true)).catch(failedDraft)
    if (step === 2 && !window.confirm('Run a fresh analysis from your original resume? New suggestions will replace this draft if successful.')) return
    const controller = new AbortController()
    setRequest(controller)
    setError('')
    try {
      const result = config.apiKey ? await analyze(config, resume, job.trim(), instructions.trim(), controller.signal)
        : analyzeLocally(resume, job.trim())
      if (controller.signal.aborted) return
      if (!manual) setCompany(result.company || detectCompany(job))
      setKeywords(result.keywords)
      setChoices(review(resume, result.suggestions))
      setCopy('')
      move(1)
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Analysis failed. Please try again.')
    } finally { setRequest(undefined) }
  }
  useEffect(() => { if (takeAutorun()) void run() }, [])
  const changeJob = () => {
    if (choices?.some(c => c.decision !== 'pending') && !window.confirm('Return to job details and clear your review decisions?')) return
    setChoices(undefined); setCopy(''); move(0)
  }
  useEffect(() => () => request?.abort(), [request])
  if (latestRevision !== undefined && latestRevision !== revision) {
    return <main className="unlock">
      <div className="card padded space-y-4">
        <h2>Profile updated</h2>
        <p className="hint">Reload to use the latest saved profile before exporting.</p>
        <button className="primary" onClick={() => location.reload()}>Reload JD Resume</button>
      </div>
    </main>
  }
  return <>
    <Header show={setPanel} name={name} start={reset} disabled={busy} openTab={openTab}/>
    <main className="container-shell">
      <div className="intro flex items-center justify-between gap-5 flex-wrap">
        <div><h1>{headings[step]}</h1><p>{descriptions[step]}</p></div>
        {compact && <span className="compact-progress">Step {step + 1} of 3</span>}
        <ol aria-label="Progress" className="steps">
          {steps.map((title, i) => <li key={title} className={i < step ? 'done' : i === step ? 'current' : ''}
            aria-current={i === step ? 'step' : undefined}><span>{i < step ? <Check size={15}/> : i + 1}</span>{title}</li>)}
        </ol>
      </div>
      {compact && step === 0 && <div className="compact-setup">
        <button onClick={() => setPanel('resume')} className="truncate"><FileText size={16}/>{resume ? name : 'Add resume'}</button>
        <button onClick={() => setPanel('settings')}><Sparkles size={16}/>{config.apiKey ? config.provider === 'gemini' ? 'Gemini' : 'OpenAI' : 'AI off (optional)'}</button>
      </div>}
      {error && <p role="alert" className="mb-4">{error}</p>}
      {step > 0 && <div className="flex gap-3 justify-between items-center mb-5">
        {step === 1 ? <button className="text-btn" onClick={changeJob}><ArrowLeft size={16}/>Job details</button>
          : <button className="text-btn" onClick={reset} disabled={busy}><Plus size={16}/>New application</button>}
        {step === 1 && <p className="hint truncate">{company}</p>}
      </div>}
      {step === 2 ? <Preview keywords={choices ? keywords : []} original={resume} text={copy} company={company} setCompany={setCompanyName}
        tailored={!!choices} regenerate={run} edit={setCopy}
        back={() => {
          if (choices && copy !== compose(resume, choices) && !window.confirm('Return to suggestions and discard manual preview edits?')) return
          move(choices ? 1 : 0)
        }}/>
        : <div className="workspace">
          {step === 1 && choices
            ? <Review keywords={keywords} choices={choices} resume={resume} update={setChoices} next={() => { setCopy(compose(resume, choices)); move(2) }}/>
            : <form className="card job-form" onSubmit={e => { e.preventDefault(); void run() }}>
              <div>
                <div className="flex items-center justify-between mb-3">
                  <label htmlFor="jd" className="field-title">Job description</label>
                  <button type="button" className="secondary small paste" onClick={paste}><Clipboard size={15}/>Paste</button>
                </div>
                <div className="job-area">
                  <textarea ref={jobField} id="jd" maxLength={20000} value={job}
                    onChange={e => { setDescription(e.target.value); setError('') }}
                    placeholder="Paste the job description here, including responsibilities, requirements, and qualifications…"/>
                  <span className="counter">{job.length.toLocaleString('en-US')} / 20,000</span>
                </div>
              </div>
              <Company auto value={company} set={setCompanyName}/>
              {config.apiKey ? <label>Additional instructions<span className="optional">Optional</span>
                <textarea className="mt-2.5 instructions" placeholder="e.g. Emphasize my experience with React and highlight leadership skills."
                  maxLength={4000} value={instructions} onChange={e => setInstructions(e.target.value)}/>
              </label> : <p className="hint">Matches your skills to the posting on this device. Add an API key in Settings if you also want AI to rewrite your sentences.</p>}
              <button className="primary analyze w-full" disabled={busy}>
                <Sparkles size={19}/>Analyze job description<ArrowRight size={18}/>
              </button>
            </form>}
          {(!compact || step === 0 && resume) && <Sidebar profile={profile} show={setPanel} name={name} busy={busy}
            preview={step === 0 ? () => { setCopy(resume); move(2) } : undefined}/>}
        </div>}
    </main>
    {panel && <ProfileEditor panel={panel} initial={profile} close={() => setPanel(undefined)} onSave={save}/>}
    {request && <div className="busy"><div className="card padded text-center space-y-3" role="status">
      <LoaderCircle className="mx-auto animate-spin" size={28}/>
      <h2>Tailoring your resume</h2><p className="hint">Comparing your experience with this role using {providers[config.provider]}. This can take a minute or two.</p>
      <button className="secondary" onClick={() => request.abort()}>Cancel</button>
    </div></div>}
  </>
}

export default function App({ draft }: { draft?: Draft }) {
  const [state, setState] = useState<Vault | null | 'unavailable'>()
  useEffect(() => { openVault().then(setState).catch(() => setState('unavailable')) }, [])
  if (state === undefined) return null
  if (state === 'unavailable') return <p role="alert">Cannot open local storage. Load JD Resume as a Chrome extension and try again.</p>
  return <Workspace initial={state} draft={draft}/>
}
