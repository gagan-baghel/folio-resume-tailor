import { it, expect } from 'vitest'
import { execFileSync } from 'node:child_process'
import { tidyResume } from '../src/ats'
import { resumeLines, resumePdf } from '../src/resumePdf'

const sample = 'Alex Taylor\nalex@example.com\nSUMMARY\nBuild   tools\n\nfor customers.\nEXPERIENCE\nEngineer\t2021 – Present\n• Shipped 12 tools\nEDUCATION\nBSc, Computer Science'

it('keeps the summary as a compact paragraph while preserving roles and dates', () => {
  expect(resumeLines(sample).slice(2,6)).toEqual(['SUMMARY','Build tools for customers.', 'EXPERIENCE','Engineer\t2021 – Present'])
})
it('exports a readable PDF in logical order', async () => {
  const blob = await resumePdf(sample)
  const input = Buffer.from(await blob.arrayBuffer())
  expect(input.subarray(0,5).toString()).toBe('%PDF-')
  const text = execFileSync('pdftotext', ['-layout', '-', '-'], {input,encoding:'utf8'}).replace(/\s+/g, ' ')
  expect(text).toMatch(/Alex Taylor.*alex@example.com.*SUMMARY Build tools for customers\. EXPERIENCE .*Engineer .*2021.*Present.*Shipped 12 tools EDUCATION.*Computer Science/)
})

it('shrinks a slightly long resume to one page and leaves a long one readable', async () => {
  const pages = async (bullets: number) => {
    const text = sample.replace('• Shipped 12 tools', Array(bullets).fill('• Shipped 12 tools').join('\n'))
    const input = Buffer.from(await (await resumePdf(text)).arrayBuffer())
    return Number(execFileSync('pdfinfo', ['-'], {input, encoding:'utf8'}).match(/Pages:\s+(\d+)/)![1])
  }
  expect(await pages(54)).toBe(1)
  expect(await pages(90)).toBe(2)
})

it('repairs text pasted from a PDF: wrapped lines, stray bullets and dates without tabs', () => {
  const pasted = `Alex Taylor
FULL-STACK ENGINEER
Berlin, Germany | alex@example.com

SUMMARY
Engineer building web products for
Finance.

EXPERIENCE
Developer
Berlin, Germany | Jan 2021 – Present
Acme
●Built a dashboard used by 200 people every day in
React and TypeScript.
•
Cut load time by 30%
Beta | Intern | 2019 - 2020
– Shipped 5 apps`
  const clean = tidyResume(pasted)
  expect(clean.split('\n').filter(Boolean)).toEqual(['Alex Taylor', 'FULL-STACK ENGINEER', 'Berlin, Germany | alex@example.com',
    'SUMMARY', 'Engineer building web products for Finance.', 'EXPERIENCE',
    'Developer\tBerlin, Germany | Jan 2021 – Present', 'Acme', '• Built a dashboard used by 200 people every day in React and TypeScript.',
    '• Cut load time by 30%', 'Beta | Intern\t2019 - 2020', '• Shipped 5 apps'])
  expect(tidyResume(clean)).toBe(clean)
})

it('puts the employer beside the bold role with place and dates on the right', async () => {
  const text = 'Alex Taylor\nalex@example.com\nPROFESSIONAL EXPERIENCE\nEngineer, Acme Labs\tBerlin | 2021 – Present\n• Built **fast** tools\nEDUCATION\nBSc, Physics, City University\tBerlin | 2017 – 2021'
  const input = Buffer.from(await (await resumePdf(text)).arrayBuffer())
  const lines = execFileSync('pdftotext', ['-layout', '-', '-'], {input, encoding:'utf8'})
  expect(lines).toMatch(/^PROFESSIONAL EXPERIENCE$/m)
  expect(lines).toMatch(/^ *Engineer, Acme Labs {5,}Berlin \| 2021 – Present$/m)
  expect(lines).toMatch(/^ *BSc, Physics, City University {5,}Berlin \| 2017 – 2021$/m)
  expect(lines).toContain('Built fast tools')
})
