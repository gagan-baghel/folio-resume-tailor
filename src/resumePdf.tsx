import type { ReactNode } from 'react'
import { Document, Font, Link, Page, Text, View, pdf } from '@react-pdf/renderer'
import cm from 'computer-modern/fonts/cmu-serif-500-roman.ttf?url'
import cmBold from 'computer-modern/fonts/cmu-serif-700-roman.ttf?url'
import cmItalic from 'computer-modern/fonts/cmu-serif-500-italic.ttf?url'
import { bullet, dates, headerSize, isHeading, isPlace, tidyResume } from './ats'

const fontUrl = (url: string) => import.meta.env.SSR && url.startsWith('/node_modules/') ? '.' + url : url
Font.register({ family: 'CM', fonts: [
  { src: fontUrl(cm) }, { src: fontUrl(cmBold), fontWeight: 700 },
  { src: fontUrl(cmItalic), fontStyle: 'italic' },
] })
Font.registerHyphenationCallback(word => [word])

function inline(value: string): ReactNode[] {
  return value.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s)]+)/gi).map((token, i) => {
    if (/^\*\*[^*]+\*\*$/.test(token)) return <Text key={i} style={{ fontWeight: 700 }}>{inline(token.slice(2, -2))}</Text>
    const link = token.match(/^\[(.+)\]\((https?:\/\/.+)\)$/i)
    if (link || /^https?:\/\//i.test(token)) {
      return <Link key={i} src={link?.[2] || token} style={{ color: '#151515' }}>{link?.[1] || token}</Link>
    }
    return token.replaceAll('**', '')
  })
}

export const resumeLines = (text: string) => tidyResume(text).split('\n').filter(Boolean)

const columns = (line: string) => {
  const [left, ...right] = line.split('\t')
  return { left, right: right.join('  ') }
}

type Row = { line: string; kind: 'heading' | 'bullet' | 'entry' | 'sub' | 'skills' | 'text'; section: string }

// An entry is a bold role, project or degree. A sub row is the employer, school or grade in italics below it.
function classify(lines: string[]): Row[] {
  const rows: Row[] = []
  let section = ''
  lines.forEach((line, i) => {
    const previous = rows.at(-1)
    const next = lines[i + 1] ?? ''
    const work = /EXPERIENCE|EMPLOYMENT|HISTORY/.test(section)
    const school = section.includes('EDUCATION')
    const ranged = dates.test(line)
    const after = previous?.kind === 'entry' || previous?.kind === 'sub'
    const kind = (): Row['kind'] => {
      if (isHeading(line)) return 'heading'
      if (bullet.test(line)) return 'bullet'
      if (/SKILLS|COMPETENCIES/.test(section)) return 'skills'
      if ((work || school) && after && line.length < 110) {
        const dated = dates.test(previous.line)
        const newEntry = ranged && (dated || previous.kind === 'sub')
        if (!newEntry && (work || ranged || dated || previous.kind === 'sub')) return 'sub'
      }
      const introduces = work && line.length < 110 && !!next && next.length < 110 && !isHeading(next)
      return school || line.includes('\t') || bullet.test(next) || introduces ? 'entry' : 'text'
    }
    const value = kind()
    if (value === 'heading') section = line.replace(/^#+\s*|:$/g, '').toUpperCase()
    rows.push({ line, kind: value, section })
  })
  return rows
}

// space runs from 1 (roomy) to 0 (tight).
function Resume({ text, scale, space }: { text: string, scale: number, space: number }) {
  const lines = resumeLines(text)
  const [name = '', ...header] = lines.splice(0, headerSize(lines))
  const headline = header.findIndex(line => !/@|https?:|www\.|\d{4}|linkedin|github|\+\d/i.test(line) && !isPlace(line))
  const title = headline >= 0 ? header.splice(headline, 1)[0].replace(/^\*\*|\*\*$/g, '') : ''
  return <Document title={name + ' Resume'} author={name}>
    <Page size="A4" style={{ paddingHorizontal: 28, paddingTop: 17 + 5 * space, paddingBottom: 14,
      fontFamily: 'CM', color: '#111', fontSize: 10 * scale, lineHeight: 1.23 + .12 * space }}>
      <View style={{ textAlign: 'center', marginBottom: 1 }}>
        <Text style={{ fontSize: 23.5, fontWeight: 700, lineHeight: 1.25 }}>{name}</Text>
        {!!title && <Text style={{ fontSize: 10, fontWeight: 700 }}>{title}</Text>}
        {!!header.length && <Text style={{ fontSize: 9.4, lineHeight: 1.36 }}>{inline(header.join('  |  '))}</Text>}
      </View>
      {classify(lines).map(({ line, kind, section }, i) => {
        if (kind === 'heading') {
          return <Text key={i} minPresenceAhead={32} style={{ fontSize: 10.8, fontWeight: 700, lineHeight: 1.25, marginTop: 6.5 + 2 * space, marginBottom: 2.5 + space,
            borderBottom: '0.55pt solid black' }}>{section}</Text>
        }
        if (kind === 'bullet') {
          return <View key={i} style={{ flexDirection: 'row', paddingLeft: 21, marginBottom: space }}>
            <Text style={{ width: 9 }}>•</Text>
            <Text style={{ flex: 1 }}>{inline(line.replace(bullet, ''))}</Text>
          </View>
        }
        const { left, right } = columns(line)
        if (kind === 'entry' || kind === 'sub') {
          const school = section.includes('EDUCATION')
          const parts = left.split(/, (?!(?:Inc|LLC|Ltd|Pvt)\b)| \| /)
          // Only the role, or the degree and field, is bold. The employer or university follows on the same line.
          const work = kind === 'entry' && /EXPERIENCE|EMPLOYMENT|HISTORY/.test(section)
          const degree = kind === 'entry' && school
          const bold = work ? parts[0] : degree ? parts.slice(0, 2).join(', ') : left
          const rest = work ? left.slice(bold.length) : degree && parts.length > 2 ? ', ' + parts.slice(2).join(', ') : ''
          return <View key={i} wrap={false} minPresenceAhead={school ? 0 : 16} style={{ marginTop: kind === 'sub' ? 0 : 2.4, paddingLeft: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ flex: 1, paddingRight: right ? 5 : 0, ...(kind === 'sub' ? { fontStyle: 'italic' } : { fontWeight: 700 }) }}>
                {inline(rest ? bold : left)}
                {!!rest && <Text style={{ fontWeight: 400 }}>{inline(rest)}</Text>}
              </Text>
              {!!right && <Text style={{ maxWidth: '49%', flexShrink: 0, textAlign: 'right' }}>{inline(right)}</Text>}
            </View>
          </View>
        }
        if (kind === 'skills') {
          return <View key={i} style={{ paddingLeft: 8 }}>
            {line.split(/(?<=[.;])\s+(?=[\w &/+-]{1,24}:)/).map((group, n) => {
              const label = group.match(/^[^:]{1,40}:/)?.[0] ?? ''
              return <Text key={n}><Text style={{ fontWeight: 700 }}>{label.replaceAll('**', '')}</Text>{inline(group.slice(label.length).replace(/;$/, ''))}</Text>
            })}
          </View>
        }
        return <Text key={i} style={{ paddingLeft: /SUMMARY|PROFILE|OBJECTIVE/.test(section) ? 0 : 6 }}>{inline(line)}</Text>
      })}
    </Page>
  </Document>
}

// To keep a resume on one page, tighten the spacing first, then shrink the text slightly.
// Longer resumes stay roomy and at full size on several pages.
const fits = [...[1, .75, .5, .25, 0].map(space => ({ space, scale: 1 })),
  ...Array.from({ length: 12 }, (_, i) => ({ space: 0, scale: .99 - i / 100 }))]

export async function resumePdf(text: string): Promise<Blob> {
  const render = async (n: number) => {
    const blob = await pdf(<Resume text={text} {...fits[n]}/>).toBlob()
    return { blob, single: (await blob.text()).match(/\/Type \/Page\b/g)?.length === 1 }
  }
  const full = await render(0)
  if (full.single) return full.blob
  let low = 1
  let high = fits.length - 1
  let best = await render(high)
  if (!best.single) return full.blob
  // Find the roomiest version that still fits.
  while (low < high) {
    const middle = Math.floor((low + high) / 2)
    const tried = await render(middle)
    if (tried.single) { best = tried; high = middle } else low = middle + 1
  }
  return best.blob
}
