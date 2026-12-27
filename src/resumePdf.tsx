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

function Resume({ text, scale }: { text: string, scale: number }) {
  const lines = resumeLines(text)
  const [name = '', ...header] = lines.splice(0, headerSize(lines))
  const headline = header.findIndex(line => !/@|https?:|www\.|\d{4}|linkedin|github|\+\d/i.test(line) && !isPlace(line))
  const title = headline >= 0 ? header.splice(headline, 1)[0].replace(/^\*\*|\*\*$/g, '') : ''
  return <Document title={name + ' Resume'} author={name}>
    <Page size="A4" style={{ paddingHorizontal: 28, paddingTop: 17, paddingBottom: 14,
      fontFamily: 'CM', color: '#111', fontSize: 10 * scale, lineHeight: 1.23 }}>
      <View style={{ textAlign: 'center', marginBottom: 1 }}>
        <Text style={{ fontSize: 23.5, fontWeight: 700, lineHeight: 1.25 }}>{name}</Text>
        {!!title && <Text style={{ fontSize: 10, fontWeight: 700 }}>{title}</Text>}
        {!!header.length && <Text style={{ fontSize: 9.4, lineHeight: 1.36 }}>{inline(header.join('  |  '))}</Text>}
      </View>
      {classify(lines).map(({ line, kind, section }, i) => {
        if (kind === 'heading') {
          return <Text key={i} minPresenceAhead={32} style={{ fontSize: 11.8, marginTop: 6, marginBottom: 2.5, borderBottom: '0.55pt solid black' }}>
            {section.split(' ').map((word, n) => <Text key={n}>{n ? ' ' : ''}{word[0]}<Text style={{ fontSize: 9.4 }}>{word.slice(1)}</Text></Text>)}
          </Text>
        }
        if (kind === 'bullet') {
          return <View key={i} style={{ flexDirection: 'row', paddingLeft: 21 }}>
            <Text style={{ width: 9 }}>•</Text>
            <Text style={{ flex: 1 }}>{inline(line.replace(bullet, ''))}</Text>
          </View>
        }
        const { left, right } = columns(line)
        if (kind === 'entry' || kind === 'sub') {
          const school = section.includes('EDUCATION')
          const parts = left.split(/, (?!(?:Inc|LLC|Ltd|Pvt)\b)| \| /)
          // "Role, Employer" puts the employer on its own line. "Degree, Field, University" stays on one line.
          const work = kind === 'entry' && /EXPERIENCE|EMPLOYMENT|HISTORY/.test(section)
          const degree = kind === 'entry' && school
          const detail = work ? parts.slice(1).join(', ') : ''
          const university = degree ? parts.slice(2).join(', ') : ''
          return <View key={i} wrap={false} minPresenceAhead={school ? 0 : 16} style={{ marginTop: kind === 'sub' ? 0 : 2.4, paddingLeft: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ flex: 1, paddingRight: right ? 5 : 0, ...(kind === 'sub' ? { fontStyle: 'italic' } : { fontWeight: 700 }) }}>
                {inline(detail ? parts[0] : university ? parts.slice(0, 2).join(', ') : left)}
                {!!university && <Text style={{ fontWeight: 400 }}>{inline(', ' + university)}</Text>}
              </Text>
              {!!right && <Text style={{ paddingTop: 1, maxWidth: '49%', flexShrink: 0, textAlign: 'right' }}>{inline(right)}</Text>}
            </View>
            {!!detail && <Text style={{ fontStyle: 'italic' }}>{inline(detail)}</Text>}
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

// Shrink body text slightly to keep a resume on one page. Longer resumes stay at full size on several pages.
export async function resumePdf(text: string): Promise<Blob> {
  const render = (scale: number) => pdf(<Resume text={text} scale={scale}/>).toBlob()
  const full = await render(1)
  for (let scale = 1, blob = full; scale >= 0.88; blob = await render(scale -= 0.01)) {
    if ((await blob.text()).match(/\/Type \/Page\b/g)?.length === 1) return blob
  }
  return full
}
