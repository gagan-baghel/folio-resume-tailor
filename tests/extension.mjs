// Run after npm run build with Chrome for Testing. No real credentials or job submissions.
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

await mkdir('tmp', {recursive:true})
const path = resolve(process.env.JD_RESUME_DIST || 'dist')
const people = [
  {name: 'Jordan Lee', email: 'applicant-a@example.org'},
  {name: 'Asha Patel', email: 'applicant-b@example.org'},
]
await Promise.all(people.map(async person => {
const other = people.find(p => p !== person)
const context = await chromium.launchPersistentContext('', {
  executablePath: process.env.CHROME_PATH || chromium.executablePath(),
  channel: 'chromium', headless: true,
  ignoreDefaultArgs: ['--disable-extensions'],
  args: ['--disable-gpu', '--enable-unsafe-extension-debugging'],
})
try {
  const cdp = await context.browser().newBrowserCDPSession()
  const welcome = context.waitForEvent('page', { timeout: 8000 })
  const { id } = await cdp.send('Extensions.loadUnpacked', { path })
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker', { timeout: 8000 })
  const opened = await welcome
  await opened.locator('#jd').waitFor({ timeout: 8000 })
  assert.equal(opened.url(), 'chrome-extension://' + id + '/index.html')
  await opened.close()
  console.log('App opens by itself after installing')
  const origin = context.pages()[0]
  await origin.bringToFront()
  await origin.goto('chrome-extension://' + id + '/index.html')
  await origin.waitForSelector('#jd')
  const source = await worker.evaluate(async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0].id)
  await worker.evaluate(() => chrome.action.openPopup())
  await origin.waitForFunction(() => chrome.extension.getViews({type: 'popup'})[0]?.document.querySelector('.compact #jd'), null, {timeout:4500})
  const expanded = context.waitForEvent('page', { timeout: 6000 })
  const dimensions = await origin.evaluate(() => {
    const win = chrome.extension.getViews({type:'popup'})[0]
    const input = win.document.querySelector('#jd')
    Object.getOwnPropertyDescriptor(win.HTMLTextAreaElement.prototype, 'value').set.call(input, 'Company: Test')
    input.dispatchEvent(new win.Event('input', {bubbles:true}))
    return [win.innerWidth, win.innerHeight, win.document.querySelector('.analyze').getBoundingClientRect().bottom]
  })
  assert.ok(dimensions[0] <= 500 && dimensions[2] <= dimensions[1])
  await origin.evaluate(() => chrome.extension.getViews({type:'popup'})[0].document.querySelector('.expand').click())
  const page = await expanded
  assert.equal(await page.locator('#jd').inputValue({timeout:6000}), 'Company: Test')
  assert.equal(new URL(page.url()).searchParams.get('source'), String(source))
  console.log('Real toolbar popup and adjacent tab handoff passed')
  page.on('pageerror', err => console.error(err.message))
  page.on('console', msg => { if (msg.type() === 'error') console.error(msg.text().slice(0, 200)) })
  page.setDefaultTimeout(6500)
  const resume = person.name + '\n' + person.email + '\nEXPERIENCE\nDeveloper\n• Built tools with React and Python\nSKILLS\nReact'
  const job = 'Company: Example Inc\nBuild tools with React. Kubernetes preferred.'
  const button = name => page.getByRole('button', { name, exact: true })
  await button('My resume').click()
  assert.equal(await page.locator('.resume-input').inputValue(), '')
  await page.locator('input[type=file]').setInputFiles({name:'resume.txt',mimeType:'text/plain',buffer:Buffer.from(resume)})
  await page.waitForFunction(() => document.querySelector('.resume-input').value.length > 20)
  await button('Save resume').click()
  await page.locator('dialog').waitFor({ state: 'detached' })
  // Without a key everything runs on the device, and each section can be edited in the preview.
  const sent = []
  const track = request => { if (/^https?:/.test(request.url())) sent.push(request.url()) }
  context.on('request', track)
  await page.locator('#jd').fill(job)
  if (process.env.JD_RESUME_SHOTS) await page.screenshot({path:'tmp/nokey-job.png'})
  await button('Analyze job description').click()
  await page.getByText('Do you know Kubernetes?').waitFor()
  if (process.env.JD_RESUME_SHOTS) await page.screenshot({path:'tmp/nokey-review.png'})
  await button('Confirm & approve').click()
  await button('Generate resume').click()
  await page.locator('canvas').waitFor()
  await button('Edit Name and contact').click()
  await page.locator('.resume-input').fill(other.name)
  assert.ok(await button('Save changes').isDisabled())
  await button('Cancel').click()
  // The page must not move or change size while editing, and must look the same before and after saving.
  const look = () => page.evaluate(() => {
    const canvas = document.querySelector('canvas')
    const { x, y, width, height } = canvas.getBoundingClientRect()
    return { box: [x + scrollX, y + scrollY, width, height], pixels: canvas.toDataURL() }
  })
  await page.waitForTimeout(400)
  const before = await look()
  await page.evaluate(() => {
    window.shifts = []
    const ignore = node => node?.closest?.('aside')
    new PerformanceObserver(list => list.getEntries().forEach(e => e.sources.filter(s => !ignore(s.node)).forEach(s => shifts.push(s.node?.className)))).observe({ type: 'layout-shift' })
    window.blank = 0
    new MutationObserver(() => { if (!document.querySelector('.page-surface canvas')) blank++ }).observe(document.querySelector('.preview'), { childList: true, subtree: true })
  })
  const scroll = await page.evaluate(() => scrollY)
  await button('Edit Experience').click()
  assert.equal(await page.evaluate(() => document.activeElement.className), 'resume-input')
  assert.equal(await page.evaluate(() => scrollY), scroll)
  assert.equal(await page.locator('.resume-input').inputValue(), 'EXPERIENCE\nDeveloper\n• Built tools with React and Python')
  await page.locator('.resume-input').fill('EXPERIENCE\nDeveloper\n• Built edited tools')
  if (process.env.JD_RESUME_SHOTS) await page.screenshot({path:'tmp/nokey-edit.png'})
  await page.locator('.preview .sr-only', {hasText:'Built edited tools'}).waitFor({state:'attached'})
  await page.waitForFunction(old => document.querySelector('canvas').toDataURL() !== old, before.pixels)
  const during = await look()
  await button('Save changes').click()
  await page.waitForTimeout(700)
  const after = await look()
  assert.deepEqual(during.box, before.box)
  assert.deepEqual(after.box, before.box)
  assert.ok(after.pixels === during.pixels)
  assert.deepEqual(await page.evaluate(() => [window.shifts, window.blank]), [[], 0])
  await button('Edit Experience').click()
  await page.locator('.resume-input').fill('EXPERIENCE\nDiscarded')
  await page.locator('.preview .sr-only', {hasText:'Discarded'}).waitFor({state:'attached'})
  await button('Cancel').click()
  await page.locator('.preview .sr-only', {hasText:'Built edited tools'}).waitFor({state:'attached'})
  await page.waitForFunction(old => document.querySelector('canvas').toDataURL() === old, during.pixels)
  console.log('Editing beside the live PDF: no shift, no flash, identical after saving')
  const [plain] = await Promise.all([page.waitForEvent('download'), page.getByText('Download PDF').click()])
  const content = execFileSync('pdftotext',['-layout',await plain.path(),'-'],{encoding:'utf8'})
  assert.ok(content.includes(person.email) && content.includes('Built edited tools') && content.includes('Kubernetes'))
  if (process.env.JD_RESUME_SHOTS) await page.screenshot({path:'tmp/nokey-preview.png'})
  assert.deepEqual(sent, [])
  context.off('request', track)
  page.once('dialog', dialog => void dialog.accept())
  await button('New application').click()
  await page.locator('#jd').waitFor()
  console.log('No-key analysis, section editing and export passed without network requests')
  await button('Settings').click()
  await page.getByPlaceholder('Enter your API key').fill('mock-key')
  await button('Save settings').click()
  await page.locator('dialog').waitFor({ state: 'detached' })
  await page.locator('.job-area textarea').fill(job)
  assert.equal(await page.locator('#jd').inputValue(),job)
  await page.waitForFunction(key => chrome.storage.session.get(key).then(data => data[key]?.job?.startsWith('Company: Example')), 'draft:' + source)
  await page.reload()
  assert.equal(await page.locator('#jd').inputValue(),job)
  const disk = await worker.evaluate(() => chrome.storage.local.get(null))
  assert.ok(disk.saved?.profile.resume.startsWith(person.name))
  assert.doesNotMatch(JSON.stringify(disk), /Example Inc/)
  console.log('Storage, reload and tab-scoped draft passed')
  const reply = {company:'Example Inc', keywords:['React','Kubernetes'], suggestions:[
    {category:'Keyword',title:'Focus',reason:'A closer match',line:4,replacement:'• Built tools with React',needsConfirmation:false},
    {category:'Missing skill',title:'Kubernetes',reason:'Do you use Kubernetes?',line:-1,replacement:'',needsConfirmation:true},
  ]}
  await page.route('https://generativelanguage.googleapis.com/**', route => route.fulfill({
    headers: { 'Access-Control-Allow-Origin': '*' },
    json: {candidates:[{content:{parts:[{text:JSON.stringify(reply)}]}}]},
  }))
  // Analyzing from the popup must continue in a tab, without a prompt or passphrase.
  await context.route('https://generativelanguage.googleapis.com/**', route => route.fulfill({
    headers: { 'Access-Control-Allow-Origin': '*' },
    json: {candidates:[{content:{parts:[{text:JSON.stringify(reply)}]}}]},
  }))
  await origin.bringToFront()
  await worker.evaluate(() => chrome.action.openPopup())
  await origin.waitForFunction(() => chrome.extension.getViews({type:'popup'})[0]?.document.querySelector('.compact #jd'))
  const ran = context.waitForEvent('page', { timeout: 6000 })
  await origin.evaluate(job => {
    const win = chrome.extension.getViews({type:'popup'})[0]
    const input = win.document.querySelector('#jd')
    Object.getOwnPropertyDescriptor(win.HTMLTextAreaElement.prototype, 'value').set.call(input, job)
    input.dispatchEvent(new win.Event('input', {bubbles:true}))
    win.setTimeout(() => win.document.querySelector('.analyze').click(), 50)
  }, job)
  const auto = await ran
  await auto.getByRole('button', {name:'Approve', exact:true}).waitFor({timeout:6000})
  assert.ok(!new URL(auto.url()).searchParams.has('run'))
  await auto.close()
  await page.bringToFront()
  console.log('Popup analysis continues in a tab')
  await button('Analyze job description').click()
  await button('Approve').waitFor().catch(async e => { console.error(await page.locator('body').innerText()); throw e })
  assert.ok(await button('Confirm & approve').isDisabled())
  await page.locator('article').first().getByRole('button',{name:'Edit',exact:true}).click()
  await page.locator('article textarea').first().fill('• Built React tools')
  await button('Approve').click()
  await button('Reject').click()
  await button('Generate resume').click()
  await page.locator('canvas').waitFor()
  assert.match(await page.locator('.ats').innerText(), /1 \/ 2 terms/)
  if (process.env.JD_RESUME_SHOTS) await page.screenshot({path:'tmp/pdf-ui.png'})
  await button('Attach to LinkedIn').click()
  assert.ok(await button('Attach PDF').isDisabled())
  await button('Close').click()
  await button('Edit resume').click()
  assert.equal(await page.locator('.resume-input').inputValue(),resume.replace('Built tools with React and Python','Built React tools'))
  await page.locator('.resume-input').fill(resume.replace(person.name, other.name))
  assert.ok(await button('Save changes').isDisabled())
  await page.locator('.resume-input').fill(resume + '\nCSS')
  await button('Save changes').click()
  await page.waitForSelector('a[download][href]')
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByText('Download PDF').click()])
  assert.equal(download.suggestedFilename(),person.name + ' Resume - Example Inc.pdf')
  const extracted = execFileSync('pdftotext',['-layout',await download.path(),'-'],{encoding:'utf8'})
  assert.ok(extracted.trim().startsWith(person.name) && extracted.includes(person.email))
  assert.ok(!extracted.includes(other.name) && !extracted.includes(other.email))
  console.log('Verified PDF name, email and filename for',person.name)
  assert.equal(await button('Templates').count(), 0)
  await button('My resume').click()
  assert.equal(await page.locator('.resume-input').inputValue(),resume)
  await button('Cancel').click()
  await origin.reload()
  await origin.getByRole('button', { name: 'My resume', exact: true }).click()
  await origin.locator('.resume-input').fill(resume.replace(person.name,other.name).replace(person.email,other.email))
  await origin.getByRole('button',{name:'Save resume'}).click()
  await button('Reload JD Resume').waitFor()
  assert.equal(await page.locator('a[download]').count(), 0)
  await button('Reload JD Resume').click()
  await page.locator('#jd').waitFor()
  assert.equal(await page.locator('#jd').inputValue(), '')
  await worker.evaluate(() => chrome.storage.session.clear())
  await page.reload()
  await button('Preview original').waitFor()
  console.log('Profile change blocked stale export and discarded old draft')
} finally {
  await context.close()
}
}))
