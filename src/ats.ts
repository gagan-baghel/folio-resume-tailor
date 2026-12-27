const heading = /^(?:(?:professional |work |relevant |technical |personal |selected |key |career |core |additional |academic )?(?:experience|summary|profile|history|skills|projects|interests|certifications?|achievements?|qualifications?|competencies|highlights)|education|objective|awards|languages|publications|training|volunteering|leadership|references|(?:employment|work) history|about me|certificates)(?: ?(?:&|and|\/) ?[a-z]+)?:?$/i
export const isHeading = (s: string) => heading.test(s) || /^#{1,3} /.test(s) ||
  (s.length < 42 && /^[A-Z][A-Z /&-]{2,}$/.test(s) && !s.includes(' | '))
export const bullet = /^[•●▪*-]\s+/

const when = String.raw`(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s*|\d{1,2}\/)?(?:19|20)\d{2}`
export const dates = new RegExp(`(?<![\\d/])${when}\\s*(?:[-–—]|to)\\s*(?:${when}|present|current|now|ongoing)\\)?$`, 'i')
const place = /^(?:(?:remote|hybrid|on-?site)\b[\p{L} ,]*|[\p{L} .]+(?:, [\p{L} .]+)+)$/iu
const role = /engineer|developer|manager|intern\b|analyst|designer|consultant|lead\b|director|specialist|architect|associate|assistant|officer|scientist|founder|programmer|administrator/i
export const isPlace = (s: string) => place.test(s) && !role.test(s)

// Lines above the first section: name, headline, contact. An all-caps headline there is not a section heading.
export function headerSize(lines: string[]) {
  const section = (n: number) => heading.test(lines[n]) || /^#{1,3} /.test(lines[n]) ||
    isHeading(lines[n]) && n > 1 && !(lines[n + 1] && isHeading(lines[n + 1]))
  let n = 1
  while (n < lines.length && n < 9 && !section(n) && !bullet.test(lines[n]) && lines[n].length < 230) n++
  return n
}

// Turns text pasted from a PDF, Word or Markdown into one logical line per role, bullet and paragraph.
// ponytail: wrapped lines are recognized by punctuation and case, so a rare one may need a manual join in the editor.
export function tidyResume(text: string) {
  const lines = text.replace(/\r\n?/g, '\n').replace(/[\u200b\u200c\u200d\ufeff\u00ad]/g, '').replace(/[\u00a0\u2007\u202f]/g, ' ')
    .split('\n').map(line => line.trim()).filter(line => !/^[-_=*]{3,}$/.test(line))
  while (lines.length && !lines[0]) lines.shift()
  if (!lines.length) return ''
  lines[0] = lines[0].replace(/^#+\s*|\*\*/g, '')
  const header = headerSize(lines.filter(Boolean))
  const out: string[] = []
  let seen = 0
  let summary = false
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i]
    if (!line) { if (!summary && out.at(-1)) out.push(''); continue }
    if (seen++ < header) { out.push(line); continue }
    const plain = line.replace(/^\*\*(.+?):?\*\*:?$/, '$1')
    if (isHeading(plain)) {
      summary = /^(?:#+\s*)?(?:(?:professional|career|personal) )?(?:summary|profile|objective):?$/i.test(plain)
      out.push(plain)
      continue
    }
    // A bullet sign alone on its line belongs to the text below it.
    if (/^[•●▪◦○■‣⁃∙·➢➤❖]$/.test(line) && lines[i + 1]) line += ' ' + lines[++i]
    line = line.replace(/^(?:[•●▪◦○■‣⁃∙·➢➤❖]\s*|[*–—-]\s+|o\s+(?=\p{Lu}))/u, '• ')
    const previous = out.at(-1) ?? ''
    const text = !!previous && !isHeading(previous)
    if (bullet.test(line)) { out.push(line.replace(/\s+/g, ' ')); continue }
    if (summary) {
      line = line.replace(/\s+/g, ' ')
      if (text && !bullet.test(previous)) out[out.length - 1] += ' ' + line
      else out.push(line)
      continue
    }
    line = line.replace(/\s*\t\s*|\s{3,}/g, '\t')
    const found = line.length < 160 && !line.includes('\t') ? dates.exec(line) : null
    const next = lines[i + 1] ?? ''
    const sentence = /[^.]\.$/.test(line) && !/\b(?:Inc|Ltd|Corp|Co|Pvt)\.$/.test(line)
    const wrapped = text && previous.length >= 40 && !line.includes('\t') && (/^[\p{Ll}(]/u.test(line) ||
      previous.length >= 70 && /[^.!?]$/.test(previous) && /^\p{L}+\.?$/u.test(line) ||
      !found && !/^[\w &/+-]{1,24}:/.test(line) && (/(?:[,;&-]|\b(?:and|or|with|in|of|to|for|the|a|an|by|on|from|using|across))$/.test(previous) ||
        bullet.test(previous) && (sentence ||
          !/[.!?]$/.test(previous) && line.length >= 70 && !!next && !isHeading(next) && !/^[•●▪◦○■‣⁃∙·➢➤❖*–—-]/.test(next))))
    if (wrapped) {
      out[out.length - 1] += (/\p{L}-$/u.test(previous) ? '' : ' ') + line.replace(/\s+/g, ' ')
      continue
    }
    if (found) {
      const date = found[0].replace(/\)$/, '')
      const left = line.slice(0, found.index).replace(/[\s|,·(–—-]+$/, '')
      // "Berlin, Germany | 2021 – 2023" under a role is that role's right-hand column.
      const above = out.findLastIndex(Boolean)
      if ((!left || isPlace(left)) && !isHeading(out[above]) && !bullet.test(out[above]) && !out[above].includes('\t')) {
        out[above] += '\t' + (left ? left + ' | ' : '') + date
        continue
      }
      if (left) line = left + '\t' + date
    }
    out.push(line)
  }
  return out.join('\n').trim()
}

export function findTerm(text: string, term: string) {
  const literal = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp('(?<![\\p{L}\\d+#])' + literal + '(?![\\p{L}\\d+#])', 'iu').exec(text)?.[0]
}

export function jobKeywords(job: string, terms: unknown): string[] {
  const words = new Map<string, string>()
  if (!Array.isArray(terms)) return []
  for (const term of terms.slice(0, 30)) {
    if (typeof term !== 'string' || !term.trim() || term.length > 60 || /[\r\n@]|https?:/i.test(term)) continue
    const match = findTerm(job, term.trim())
    if (match) words.set(match.toLowerCase(), match)
  }
  return [...words.values()]
}

export function checkResume(resume: string, keywords: string[]) {
  const visible = resume.replace(/\[([^\]]+)\]\(https?:\/\/[^\s)]+\)/gi, '$1').replace(/\*\*/g, '')
  const missing = keywords.filter(term => !findTerm(visible, term))
  const warnings: string[] = []
  if (!/[^\s@]+@[^\s@]+\.\w+/.test(visible)) warnings.push('Check that your email is visible.')
  if (!/^(?:work |professional |relevant )?(?:experience|projects|employment history|education):?\s*$/im.test(visible)) {
    warnings.push('Use a standard heading such as Experience, Projects or Education on its own line.')
  }
  if (/\|\s*[-:]{3,}\s*\||\t[^\n]+\t/.test(visible)) warnings.push('Replace tables with one item per line.')
  return { missing, matches: keywords.length - missing.length, warnings }
}
