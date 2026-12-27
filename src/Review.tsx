import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Building2, Check, ChevronLeft, ChevronRight, CircleCheck, Download, FilePenLine, LoaderCircle,
  Pencil, RotateCcw, Sparkles, X } from 'lucide-react'
import { checkResume } from './ats'
import { applicantName, matchesApplicant, compose, filename, type Choice } from './workflow'
import { Modal, ResumeInput } from './Dialogs'
import { sourceId } from './window'
import { attachToLinkedIn } from './linkedin'

export function Company({ value, set, auto = false }: { value: string; set: (value: string) => void; auto?: boolean }) {
  return <label className="block">Company name
    {auto && <span className="optional">Optional</span>}
    <span className="input-wrap mt-2.5"><Building2 size={18}/>
      <input value={value} onChange={e => set(e.target.value)} maxLength={90}
        placeholder={auto ? 'Auto-detected from the job description' : 'Enter the hiring company'}/>
    </span>
  </label>
}

function AtsCheck({ text, original, keywords }: {text: string; original: string; keywords: string[]}) {
  const { missing, matches, warnings } = checkResume(text, keywords)
  const before = checkResume(original, keywords).matches
  return <details className="ats" open={warnings.length > 0}>
    <summary>ATS checks{keywords.length > 0 && <span>{matches} / {keywords.length} terms</span>}</summary>
    <p>Single-column PDF with selectable text and contact details in the body.</p>
    {keywords.length > 0 && <>
      <p>Original matched {before} of {keywords.length} job terms. This copy matches {matches}. Exact wording only.</p>
      {!!missing.length && <p><strong>Not found</strong> · {missing.join(', ')}. Include only skills you can verify.</p>}
    </>}
    {warnings.map(w => <p key={w} className="fact-note">{w}</p>)}
  </details>
}

export function Review({ choices, resume, keywords, update, next }: {
  keywords: string[];
  choices: Choice[]; resume: string; update: (choices: Choice[]) => void; next: () => void
}) {
  const lines = resume.split('\n')
  const [editing, setEditing] = useState(-1)
  const ready = choices.filter(s => s.decision === 'pending' && !s.needsConfirmation).length
  const pending = choices.filter(s => s.decision === 'pending').length
  const approved = choices.filter(s => s.decision === 'approved').length
  function change(index: number, value: Partial<Choice>) {
    update(choices.map((s, i) => i === index ? { ...s, ...value } : s))
  }
  return <div className="space-y-4">
    <AtsCheck keywords={keywords} original={resume} text={compose(resume, choices)}/>
    {choices.length === 0 && <div className="card padded"><h2>No changes suggested</h2>
      <p className="hint mt-2">You can preview your original resume, edit the copy or try different instructions.</p></div>}
    {ready > 0 && <div className="card padded flex flex-wrap items-center justify-between gap-3">
      <p className="hint">{ready} rewrites use only facts from your resume.</p>
      <button className="primary small" onClick={() => update(choices.map(s =>
        s.decision === 'pending' && !s.needsConfirmation ? { ...s, decision: 'approved' } : s))}><Check size={16}/>Approve all {ready}</button>
    </div>}
    {choices.map(({ category, title, reason, line, replacement, needsConfirmation, check, decision, after }, index) => {
      const pending = decision === 'pending'
      return <article key={index} className="card padded space-y-3">
        <div className="flex justify-between items-center gap-2">
          <span className={'tag ' + (needsConfirmation ? 'missing' : '')}>{category}</span>
          {!pending && <span className="subtle capitalize">{decision}</span>}
        </div>
        <h3>{title}</h3>
        <p className="hint">{reason}</p>
        {pending ? <>
          {line >= 0 && <div className="suggestion-text"><strong>Original</strong>{lines[line]}</div>}
          {needsConfirmation && <p className="fact-note">{line < 0 ? 'Not found in your resume. Approve only if it is true for you.' : 'Not found in this part of your resume' + (check?.length ? ': ' + check.join(', ') : '') + '. Approve only if it is true.'}</p>}
          {editing === index || needsConfirmation
            ? <label className="block">{line < 0 ? 'New line' : 'Replacement'}
              <textarea rows={3} value={replacement} maxLength={2400} className="mt-2"
                placeholder="Describe your actual experience…" onChange={e => change(index, { replacement: e.target.value })}/>
            </label>
            : <div className="suggestion-text proposed"><strong>Suggested</strong>{replacement}</div>}
          {line === -1 && <label className="block">Insert after
            <select className="mt-2" value={after} onChange={e => change(index, { after: Number(e.target.value) })}>
              {lines.map((text, n) => text.trim() && <option key={n} value={n}>{text.slice(0, 70)}</option>)}
            </select>
          </label>}
          <div className="flex gap-2 flex-wrap pt-1">
            {!needsConfirmation && <button className="text-btn mr-auto" onClick={() => setEditing(editing === index ? -1 : index)}>
              <Pencil size={15}/>{editing === index ? 'Done editing' : 'Edit'}</button>}
            <button className="secondary small" onClick={() => change(index, { decision: 'rejected' })}><X size={15}/>Reject</button>
            <button className="primary small" disabled={!replacement.trim()}
              onClick={() => change(index, { decision: 'approved' })}><Check size={16}/>{needsConfirmation ? 'Confirm & approve' : 'Approve'}</button>
          </div>
        </> : <>
          {decision === 'approved' && <p className="suggestion-text proposed">{replacement}</p>}
          <button className="text-btn" onClick={() => change(index, { decision: 'pending' })}><RotateCcw size={14}/>Reconsider</button>
        </>}
      </article>
    })}
    <div className="card review-bar flex flex-wrap items-center justify-between gap-3">
      <span className="hint">{approved} approved · {pending} remaining{pending > 0 && !ready && ' (will be left out)'}</span>
      <button className="primary" disabled={ready > 0} onClick={next}>Generate resume <ArrowRight size={17}/></button>
    </div>
  </div>
}

type PreviewProps = {
  keywords: string[]; original: string;
  text: string; company: string; setCompany: (s: string) => void
  back: () => void; regenerate: () => void; edit: (s: string) => void; tailored: boolean
}
type Pdf = Awaited<ReturnType<typeof import('./pdfPreview').readPdf>>
type Output = Pdf & { text: string; url: string; blob: Blob }

function PageView({ pdf }: {pdf: Output}) {
  const [page, setPage] = useState(1)
  const [zoom, setZoom] = useState(false)
  const [failed, setFailed] = useState(false)
  const container = useRef<HTMLDivElement>(null)
  const count = pdf.document.numPages
  useEffect(() => {
    const canvas = document.createElement('canvas')
    const area = container.current!
    area.scrollTo(0, 0)
    let active = true
    import('./pdfPreview').then(({ drawPage }) => drawPage(pdf.document, page, canvas)).then(() => {
      if (active) area.replaceChildren(canvas)
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false; canvas.remove() }
  }, [page, pdf])
  return <>
    <div className="paper-nav">
      {count > 1 && <button aria-label="Previous page" className="icon" disabled={page === 1} onClick={() => setPage(page - 1)}><ChevronLeft size={16}/></button>}
      <span>Page {page} of {count}</span>
      {count > 1 && <button aria-label="Next page" className="icon" disabled={page === count} onClick={() => setPage(page + 1)}><ChevronRight size={16}/></button>}
      <button className="text-btn ml-auto" onClick={() => setZoom(!zoom)}>{zoom ? 'Fit width' : 'Zoom in'}</button>
    </div>
    {failed && <p role="alert">Couldn’t draw this page. Download the PDF to review it before applying.</p>}
    <div className={'page-surface' + (zoom ? ' zoomed' : '')} ref={container} role="img"
      aria-label={'PDF preview, page ' + page + ' of ' + count}/>
    <p className="sr-only">{pdf.extracted}</p>
  </>
}

export function Preview({ keywords, original, text, company, setCompany, back, regenerate, edit, tailored }: PreviewProps) {
  const [pdf, setPdf] = useState<Output>()
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [attaching, setAttaching] = useState(false)
  const [authorized, setAuthorized] = useState(false)
  const [success, setSuccess] = useState(false)
  const [busy, setBusy] = useState(false)
  const [retry, setRetry] = useState(0)
  const name = applicantName(original)
  const ready = pdf?.text === text ? pdf : undefined
  const nameMismatch = ready && !matchesApplicant(original, text, ready.extracted)
  const file = nameMismatch ? '' : filename(company, name)
  const editedNameChanged = applicantName(draft) !== name
  useEffect(() => {
    let url = ''
    let loaded: Pdf | undefined
    let active = true
    setError('')
    setSuccess(false)
    setPdf(undefined)
    Promise.all([import('./resumePdf'), import('./pdfPreview')]).then(async ([{ resumePdf }, { readPdf }]) => {
      const blob = await resumePdf(text)
      if (!active) return
      loaded = await readPdf(blob)
      if (!active) { await loaded.document.loadingTask.destroy(); return }
      url = URL.createObjectURL(blob)
      setPdf({ ...loaded, blob, url, text })
    }).catch(() => { if (active) setError('PDF rendering failed. Check your resume text and try again.') })
    return () => { active = false; if (url) URL.revokeObjectURL(url); void loaded?.document.loadingTask.destroy() }
  }, [text, retry])
  async function attach() {
    if (!ready || !file || !authorized) return
    setBusy(true)
    setSuccess(false)
    setError('')
    try {
      await attachToLinkedIn(ready.blob, file, sourceId)
      setSuccess(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Attachment failed. Please use Download PDF.')
    } finally {
      setBusy(false)
      setAttaching(false)
      setAuthorized(false)
    }
  }
  return <div className="workspace preview-grid">
    <div className="card preview">
      <div className="flex items-center justify-between gap-3 px-5 py-3">
        <button className="text-btn" onClick={back}><ArrowLeft size={16}/>{tailored ? 'Review changes' : 'Job details'}</button>
        <button className="secondary small" onClick={() => { setEditing(true); setDraft(text) }}><FilePenLine size={15}/>Edit resume</button>
      </div>
      {ready ? <PageView key={ready.url} pdf={ready}/> :
        <div className="grid place-items-center min-h-96">{error
          ? <button className="secondary" onClick={() => setRetry(n => n + 1)}>Retry preview</button>
          : <LoaderCircle size={24} className="animate-spin"/>}</div>}
    </div>
    <aside className="card padded self-start space-y-5">
      <div><h2>Export resume</h2>
        <p className="hint mt-1 break-words">Prepared for <strong>{name}</strong></p>
      </div>
      <Company value={company} set={setCompany}/>
      <div className="border-t border-line pt-5 space-y-3">
        {nameMismatch
          ? <p role="alert">Export blocked. The PDF name must match {name}. Check the first line in My resume and regenerate.</p>
          : <p className="hint break-words">{file || 'Enter a company name for your PDF.'}</p>}
        <a className="primary w-full" href={ready && file ? ready.url : undefined} aria-disabled={!ready || !file}
          download={file}><Download size={18}/>Download PDF</a>
        <button className="secondary w-full" disabled={!ready || !file || busy}
          onClick={() => setAttaching(true)}><b aria-hidden="true" className="linkedin">in</b>Attach to LinkedIn</button>
        {tailored && <button className="text-btn w-full py-2" onClick={regenerate}><Sparkles size={16}/>Regenerate suggestions</button>}
      </div>
      {error && <p role="alert">{error}</p>}
      {success && <p className="success flex gap-2"><CircleCheck size={20}/>PDF placed in LinkedIn. Check the upload before you submit.</p>}
      {ready && <AtsCheck keywords={keywords} original={original} text={ready.extracted}/>}
      <p className="subtle">Review all facts and page breaks before exporting. Your original resume stays unchanged.</p>
    </aside>
    {editing && <Modal title="Edit this copy" close={() => setEditing(false)} wide>
      <div className="mt-4 space-y-4">
        <ResumeInput value={draft} set={setDraft}/>
        {editedNameChanged && <p role="alert">Keep {name} on the first line. To change your name, update My resume first.</p>}
        <div className="flex justify-end gap-3">
          <button className="secondary" onClick={() => setEditing(false)}>Cancel</button>
          <button className="primary" disabled={!draft.trim() || editedNameChanged} onClick={() => { edit(draft.trim()); setEditing(false) }}>Update PDF</button>
        </div>
      </div>
    </Modal>}
    {attaching && <Modal title="Attach to LinkedIn" close={() => { setAttaching(false); setAuthorized(false) }}>
      <div className="space-y-4 mt-4">
        <p className="hint">This places <strong>{file}</strong> in the original Easy Apply tab. LinkedIn may upload it immediately. You review and submit the application yourself.</p>
        <p className="hint">LinkedIn restricts third-party tools. Use manual upload unless LinkedIn has authorized this workflow.</p>
        <label className="flex items-start gap-3"><input type="checkbox" className="mt-1" checked={authorized}
          onChange={e => setAuthorized(e.target.checked)}/>LinkedIn has authorized this use and I approve attaching this PDF.</label>
        <div className="flex flex-wrap gap-3 justify-end">
          <a className="secondary" href={ready?.url} download={file}>Download PDF</a>
          <button className="primary" disabled={!authorized || busy} onClick={attach}>Attach PDF</button>
        </div>
      </div>
    </Modal>}
  </div>
}
