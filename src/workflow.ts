import type { Suggestion } from './analysis'
import { bullet, headerSize, isHeading } from './ats'

export type Choice = Suggestion & { decision: 'pending' | 'approved' | 'rejected'; after: number }

export const isSkills = (line: string) => isHeading(line.trim()) && /skills|competencies/i.test(line)

export function review(resume: string, suggestions: Suggestion[]): Choice[] {
  const lines = resume.split('\n')
  let skills = lines.findIndex(isSkills)
  // New skills go after the last line of that section.
  if (skills >= 0) for (let i = skills + 1; i < lines.length && !isHeading(lines[i].trim()); i++) if (lines[i].trim()) skills = i
  // Other additions go after the first job's bullets.
  const first = lines.findIndex(line => bullet.test(line.trim()))
  let job = first
  while (job >= 0 && bullet.test(lines[job + 1]?.trim() ?? '')) job++
  const target = (s: Suggestion) => s.category === 'Missing skill' ? skills : job
  return suggestions.map(s => ({ ...s, after: target(s) >= 0 ? target(s) : lines.length - 1,
    decision: 'pending' }))
}

export function compose(resume: string, choices: Choice[]) {
  const lines = resume.split('\n')
  const approved = choices.filter(s => s.decision === 'approved' && s.replacement.trim())
  const added = new Map<number, string[]>()
  const skills = new Map<number, string[]>()
  for (const { line, after, replacement, category } of approved) {
    if (line >= 0 && line < lines.length) lines[line] = replacement.trim()
    else if (line === -1 && after >= 0 && after < lines.length) {
      const target = category === 'Missing skill' ? skills : added
      const text = replacement.trim()
      const sign = category !== 'Missing skill' && bullet.test(lines[after].trim()) && !bullet.test(text) ? '• ' : ''
      target.set(after, [...(target.get(after) ?? []), sign + text])
    }
  }
  const heading = lines.some(isSkills) ? [] : ['TECHNICAL SKILLS']
  for (const [after, names] of skills) added.set(after, [...heading, 'Additional: ' + names.join(', '), ...(added.get(after) ?? [])])
  return lines.flatMap((text, index) => [text, ...(added.get(index) ?? [])]).join('\n')
}

// Splits a resume into its header and its headed sections. Joining the texts with "\n" gives the resume back.
export function sections(resume: string) {
  const lines = resume.split('\n')
  const filled = lines.flatMap((line, index) => line.trim() ? [index] : [])
  const body = filled[headerSize(filled.map(index => lines[index].trim()))] ?? Infinity
  const parts = [{ title: 'Name and contact', text: '' }]
  lines.forEach((line, index) => {
    if (index >= body && isHeading(line.trim())) {
      const title = line.trim().replace(/^#+\s*|:$/g, '').toLowerCase()
      parts.push({ title: title[0].toUpperCase() + title.slice(1), text: line })
    } else parts[parts.length - 1].text += (index ? '\n' : '') + line
  })
  return parts
}

export function applicantName(resume: string) {
  return resume.trim().split('\n', 1)[0].normalize('NFKC').replace(/\s+/g, ' ')
}

export function matchesApplicant(original: string, draft: string, extracted: string) {
  const name = applicantName(original)
  return !!name && name === applicantName(draft) && name === applicantName(extracted)
}

function safePart(value: string) {
  return value.replace(/[<>:"/\\|?*\u0000-\u001f\u202a-\u202e\u2066-\u2069]+/g, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, 90).replace(/[. ]+$/, '')
}

export function filename(company: string, name: string) {
  const employer = safePart(company)
  const applicant = safePart(name)
  if (!employer || !applicant) return ''
  return applicant + ' Resume - ' + employer + '.pdf'
}

export function detectCompany(job: string) {
  return job.match(/^(?:company(?: name)?|employer|organization)\s*[:–-]\s*([^\n|]{1,90})$/im)?.[1]?.trim() ||
    job.match(/^(?:[Aa]bout|[Jj]oin) ([A-Z][\w&.-]*(?: [A-Z][\w&.-]*){0,4})\s*$/m)?.[1]?.replace(/^(?:us|the .+|our .+)$/i, '') || ''
}
