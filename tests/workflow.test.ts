import { afterEach, expect, it, vi } from 'vitest'
import { analyze, defaults, type Provider } from '../src/analysis'
import { checkResume, jobKeywords } from '../src/ats'
import { matchesApplicant, compose, detectCompany, filename, review } from '../src/workflow'

const resume = 'Test Applicant\nname@example.com\nEXPERIENCE\nDeveloper\t2021 – Present\n• Built tools in React and Python\nSKILLS\nReact, Python'
const job = 'Company: Example\nWe need React, Python and SQL.'
const rewrite = { category: 'Keyword', title:'Focus', reason:'Emphasize React', line:4,
  replacement:'• Built React tools', needsConfirmation:false }
const missing = { ...rewrite, category:'Missing skill', title:'SQL', reason:'Do you use SQL?', line:-1, replacement:'SQL' }

function request(provider: Provider, suggestions: unknown[], company = 'Example') {
  const text = JSON.stringify({company, keywords:['React', 'SQL', 'Fiction'], suggestions})
  const json = provider === 'gemini' ? { candidates:[{content:{parts:[{text}]}}] }
    : {output:[{type:'reasoning'}, {type:'message', content:[{type:'output_text',text}]}]}
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(json)))
  return analyze({ provider, model: defaults[provider], apiKey:'test-private-key' },
    resume, job, 'Focus on frontend', new AbortController().signal)
}
afterEach(() => vi.unstubAllGlobals())

it.each(['gemini','openai'] as const)('sends only the selected provider a contact-filtered prompt via %s', async provider => {
  const result = await request(provider, [rewrite, missing])
  const [url, options] = vi.mocked(fetch).mock.calls[0]
  expect(new URL(String(url)).hostname).toBe(provider === 'gemini' ? 'generativelanguage.googleapis.com' : 'api.openai.com')
  expect(String(url) + options?.body).not.toMatch(/test-private-key|name@example.com|Test Applicant/)
  expect(options?.body).toContain('Focus on frontend')
  expect(options?.redirect).toBe('error')
  expect(result.keywords).toEqual(['React', 'SQL'])
  expect(result.company).toBe('Example')
  expect(result.suggestions[1]).toMatchObject({ line:-1, replacement:'SQL', needsConfirmation:true })
  const edits = review(resume, result.suggestions)
  expect(compose(resume, edits)).toBe(resume)
  edits[0].decision = 'rejected'
  edits[1].decision = 'approved'
  expect(compose(resume, edits)).toBe(resume + '\nAdditional: SQL')
  edits[0].replacement = '• Built React tools'
  edits[0].decision = 'approved'
  edits[1].replacement = 'SQL coursework'
  expect(compose(resume, edits)).toContain('• Built React tools\nSKILLS\nReact, Python\nAdditional: SQL coursework')
  expect(compose(resume, [])).toBe(resume)
})

it.each(['• Built tools in Kubernetes', '• Built 10 tools', '• Built tools in React and Python at NASA'])(
  'flags unverified facts for confirmation (%s)', async replacement => {
    const result = await request('openai', [{...rewrite,replacement}], 'Made up')
    expect(result.company).toBe('')
    expect(result.suggestions[0]).toMatchObject({needsConfirmation:true,replacement})
  })
it('keeps detailed rewording and applicant-stated facts without asking again', async () => {
  const full = '• Engineered and maintained internal developer tools in React and Python, focusing on reusable, tested components'
  const result = await request('gemini', [{...rewrite, replacement: full},
    {...rewrite, line:6, replacement:'Python, React'}, {...missing, title:'React', replacement:'React'}])
  expect(result.suggestions.map(s => [s.replacement, s.needsConfirmation])).toEqual([[full, false], ['Python, React', false]])
})
it('accepts descriptive job phrases the resume shows, but not new skills', async () => {
  const text = resume + '\nOptimized application performance'
  const check = async (phrase: string) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({candidates:[{content:{parts:[{text:JSON.stringify({
      company:'', keywords:[phrase], suggestions:[{...rewrite, replacement:'• Built React tools with ' + phrase}]})}]}}]})))
    return (await analyze({provider:'gemini',model:defaults.gemini,apiKey:'k'}, text, 'Needs ' + phrase, '',
      new AbortController().signal)).suggestions[0].needsConfirmation
  }
  expect(await check('performance optimization')).toBe(false)
  expect(await check('machine learning')).toBe(true)
  expect(await check('kubernetes')).toBe(true)
})
it('ignores plural and hyphen differences and names what needs checking', async () => {
  const text = resume + '\n• Integrated a payment gateway for full-stack apps'
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({candidates:[{content:{parts:[{text:JSON.stringify({company:'',
    keywords:['payments','full stack','kafka'], suggestions:[{...rewrite, line:7, replacement:'• Integrated payments into full stack apps with a clean UI'},
      {...rewrite, replacement:'• Built React tools on kafka'}]})}]}}]})))
  const result = await analyze({provider:'gemini',model:defaults.gemini,apiKey:'k'}, text, 'payments full stack kafka', '', new AbortController().signal)
  expect(result.suggestions.map(s => [s.needsConfirmation, s.check])).toEqual([[false, []], [true, ['kafka']]])
})
it('does not let a bullet borrow a tool or number from another job', async () => {
  const two = resume.replace('SKILLS', 'Analyst\t2019 – 2020\n• Wrote 12 reports in Excel\nSKILLS')
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({candidates:[{content:{parts:[{text:JSON.stringify({
    company:'', keywords:[], suggestions:[{...rewrite, replacement:'• Built tools with Excel'}, {...rewrite, line:6, replacement:'• Wrote 12 detailed reports using Excel'}]})}]}}]})))
  const result = await analyze({provider:'gemini',model:defaults.gemini,apiKey:'k'}, two, job, '', new AbortController().signal)
  expect(result.suggestions.map(s => s.needsConfirmation)).toEqual([true, false])
})
it('rejects invalid, duplicate, protected and contact targets', async () => {
  const result = await request('gemini', [rewrite, rewrite,...[0,1,2,3,999].map(line => ({ ...rewrite,line }))])
  expect(result.suggestions).toMatchObject([rewrite])
  await expect(request('gemini', [{...rewrite, replacement:'x\nnew section'}])).rejects.toThrow(/unsafe/)
})
it('counts visible terms without substring matches or hidden link targets', () => {
  const keywords = jobKeywords('JavaScript, Java, C++, C#, SQL and Go', ['Java','C++','SQL','Go','C#','go','cloud'])
  expect(checkResume('JavaScript C++ [Site](https://site.org/SQL) Google C#', keywords).missing).toEqual(['Java','SQL','Go'])
  expect(checkResume(resume, keywords).warnings).toEqual([])
})
it('supports manual company overrides and safe PDF names', () => {
  expect(detectCompany(job)).toBe('Example')
  expect(detectCompany('About the job')).toBe('')
  expect(filename(' Example / EU: West ', 'Jordan Lee')).toBe('Jordan Lee Resume - Example EU West.pdf')
  expect(filename('..', 'Alex Taylor')).toBe('')
  expect(filename('Acme', ' Ana / López ')).toBe('Ana López Resume - Acme.pdf')
  expect(filename('Acme', '')).toBe('')
})

it('checks the saved applicant against the draft and actual PDF heading', () => {
  expect(matchesApplicant(resume, resume, 'Test  Applicant\nRole')).toBe(true)
  expect(matchesApplicant(resume, 'Other Applicant', resume)).toBe(false)
  expect(matchesApplicant(resume, resume, 'Test Applicant Smith\nRole')).toBe(false)
  expect(matchesApplicant('', '', '')).toBe(false)
})

it('keeps the bullet sign when the model drops it', async () => {
  const result = await request('gemini', [{...rewrite, replacement:'Built React tools'}])
  expect(result.suggestions[0].replacement).toBe('• Built React tools')
})
it('reads a reply split into parts and retries an overloaded model', async () => {
  vi.useFakeTimers()
  const text = JSON.stringify({company:'', keywords:[], suggestions:[rewrite]})
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('', {status:503})).mockResolvedValue(
    Response.json({candidates:[{content:{parts:[{text:'thinking', thought:true}, {text:text.slice(0,40)}, {text:text.slice(40)}, {text:''}]}}]})))
  const result = analyze({provider:'gemini',model:defaults.gemini,apiKey:'k'}, resume, job, '', new AbortController().signal)
  await vi.advanceTimersByTimeAsync(2000)
  vi.useRealTimers()
  expect((await result).suggestions).toHaveLength(1)
})
it('adds confirmed experience as a bullet under the first job and new skills under a skills heading', () => {
  const text = 'A B\na@b.co\nEXPERIENCE\nDev\t2020 – 2021\n• Built tools\nEDUCATION\nBSc'
  const extra = [{...missing, category:'Experience gap', replacement:'Led a team'}, missing]
  const edits = review(text, extra).map(e => ({...e, decision:'approved' as const}))
  expect(compose(text, edits)).toBe(text.replace('tools', 'tools\n• Led a team') + '\nTECHNICAL SKILLS\nAdditional: SQL')
})
