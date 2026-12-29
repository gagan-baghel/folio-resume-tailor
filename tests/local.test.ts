import { afterEach, expect, it, vi } from 'vitest'
import { analyzeLocally } from '../src/local'
import { compose, review, sections } from '../src/workflow'

const resume = `Alex Taylor
alex@example.com | github.com/alex
SUMMARY
Developer who ships with Docker.
EXPERIENCE
Developer\t2021 – Present
• Built tools in Python
SKILLS
Languages: Java, Python, JavaScript
Tools: Jira, Postgres (admin, tuning), K8s.`
const job = 'We use JavaScript, Python, Kubernetes, PostgreSQL, Docker, GitHub Actions and SQL Server. Go above and beyond, excel at work.'
afterEach(() => vi.unstubAllGlobals())

it('matches skills without a key or a network call', () => {
  vi.stubGlobal('fetch', vi.fn())
  const { keywords, suggestions, company } = analyzeLocally(resume, job)
  expect(fetch).not.toHaveBeenCalled()
  expect(company).toBe('')
  expect(keywords).toEqual(['JavaScript', 'Python', 'Kubernetes', 'PostgreSQL', 'Docker', 'GitHub Actions', 'SQL Server'])
  expect(suggestions.map(s => [s.line, s.replacement, s.needsConfirmation])).toEqual([
    [8, 'Languages: Python, JavaScript, Java', false],
    [9, 'Tools: Postgres (admin, tuning), Kubernetes, Jira.', false],
    [-1, 'Docker', false], [-1, 'GitHub Actions', true], [-1, 'SQL Server', true],
  ])
  const approved = review(resume, suggestions).map(s => ({ ...s, decision: s.needsConfirmation ? 'rejected' as const : 'approved' as const }))
  const text = compose(resume, approved)
  expect(text).toContain('Kubernetes, Jira.\nAdditional: Docker')
  expect(text).not.toContain('GitHub Actions')
})
it('leaves prose, grouped lines and unrelated postings alone', () => {
  const tricky = 'A B\nEXPERIENCE\nDev\n• Built apps\nSKILLS\nFrontend: CSS, React; Backend: Java, SQL\nI enjoy Java, and also SQL, a lot'
  expect(analyzeLocally(tricky, 'React and SQL').suggestions).toEqual([])
  expect(analyzeLocally(resume, 'We need a kind person.')).toEqual({ company: '', keywords: [], suggestions: [] })
  expect(() => analyzeLocally('A B', job)).toThrow(/below your name/)
})
it('recognizes short skill names only in their own case', () => {
  const text = 'A B\nEXPERIENCE\nDev\nSKILLS\nCSS, Go, R'
  expect(analyzeLocally(text, 'go far with r').keywords).toEqual([])
  expect(analyzeLocally(text, 'Services in Go').suggestions[0].replacement).toBe('Go, CSS, R')
})
it('splits a resume into sections that join back unchanged', () => {
  const parts = sections(resume)
  expect(parts.map(p => p.title)).toEqual(['Name and contact', 'Summary', 'Experience', 'Skills'])
  for (const text of [resume, '\nA B\n\nFULL-STACK ENGINEER\n\nSUMMARY\nx\n\n## Projects:\n• y\n', 'A B', '']) {
    expect(sections(text).map(p => p.text).join('\n')).toBe(text)
  }
})
