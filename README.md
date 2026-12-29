# JD Resume

Paste your resume and a job description, and get a copy of your resume matched to that job as a clean PDF. It is free, needs no account and no AI key, and runs in Google Chrome on a computer.

## [⬇ Download JD Resume](https://github.com/gagan-baghel/jd-resume/raw/main/JD-Resume-Chrome.zip)

![JD Resume showing a finished resume with an editor beside it](docs/preview.png)

## Install it (about 2 minutes, once)

1. **Download** the file with the link above.
2. **Unzip it.** On Windows, right-click the file and choose **Extract All**. On a Mac, double-click it. Move the folder somewhere you will keep it, such as Documents. Chrome needs it to stay there.
3. **Open Chrome's extensions page.** Copy `chrome://extensions` into the address bar and press Enter.
4. **Turn on Developer mode** (1 in the picture), then click **Load unpacked** (2) and choose the folder you unzipped.

![Chrome's extensions page with Developer mode marked 1 and Load unpacked marked 2](docs/install.png)

JD Resume opens by itself. To open it later, click the puzzle piece at the top right of Chrome and choose **JD Resume**. Click the pin beside it to keep it in view.

## Use it

1. Click **My resume**, paste your resume and save. Put your full name alone on the first line.
2. Paste the job description and click **Analyze job description**.
3. Approve the suggestions that are true for you.
4. Click **Generate resume**. Use the buttons above the page to edit any section.
5. Click **Download PDF**.

## If something goes wrong

- **"Manifest file is missing or unreadable":** you chose the wrong folder. Choose the one that has a file called `manifest.json` directly inside it.
- **You cannot choose the folder:** the file is still zipped. Do step 2 first.
- **The extension disappeared:** the folder was moved or deleted. Do step 4 again with the folder in its new place.
- **Load unpacked is missing or blocked:** a work or school computer may not allow it. Use your own computer.
- **Updating to a new version:** download it again, replace the files in the same folder, then click the reload arrow on the JD Resume card at `chrome://extensions`. Your resume stays saved. Do not click Remove, because that deletes it.

## Optional: AI rewriting

JD Resume works without AI. If you also want AI to rewrite your summary and bullets, open **Settings** and add your own key from [Gemini](https://aistudio.google.com/apikey) or [OpenAI](https://platform.openai.com/api-keys). The provider may charge you.

# More details

## With and without a key

| | No key | Your own key |
|---|---|---|
| Matches your skills to the posting | Yes, from a built-in list of common skills plus the ones you list | Yes, read from the posting by AI |
| Moves matching skills first and uses the posting's spelling | Yes | Yes |
| Asks about skills your resume does not show | Yes | Yes |
| Rewrites the headline, summary and bullets | No, edit them yourself in the preview | Yes |
| Uses additional instructions | No | Yes |
| Sends text off your device | No | To the provider you choose |

## Text and layout

Start with your name, then an optional role, contact details and links. Put section headings (Summary, Experience, Projects, Technical Skills, Education) on separate lines. Use one logical line per role, project and bullet. Prefix bullets with a dash or •. Separate a right-aligned location or date from its role with a tab. When you save, JD Resume also repairs text pasted from a PDF or Word: it joins wrapped lines, normalizes bullets and moves dates to the right. Inline links use [label](https://example.org). Summary line breaks and repeated spaces are normalized for export.

Every resume uses the Editorial layout: centered name and contact details, ruled bold section headings, the role in bold with the employer beside it, and place and dates on the right. Write a role as `Role, Employer`, then a tab, then `Place | 2021 – Present`. Put `**two stars**` around words to make them bold. A long resume gets tighter spacing first, then slightly smaller text, to stay on one page. Anything longer flows to additional pages. The bundled fonts are intended for English and Latin-script text. Check special characters in the preview.

## Privacy and limits

- Chrome local storage holds your resume and API key as plain, unencrypted data. There is no passphrase, so anyone who can use this Chrome profile can read them. Per-tab working drafts are in Chrome session memory and end with the browser session. Closing the originating tab clears its saved draft. Save editor changes before leaving a popup.
- Keep a private backup of the original. Uninstalling the extension can mean losing the saved profile. Exported PDFs are ordinary local files. Protect them like other personal documents.
- No backend, analytics, cloud sync or remote scripts. Without an API key, analysis runs on your device and sends nothing. With a key, it sends resume lines, job text and optional instructions directly to the selected provider. The name line and obvious contact and link lines are omitted, but the submitted text may still identify you. The selected provider's data handling and billing terms apply. No API key is sent to a job site.
- The extension never scrapes job pages or submits applications. [LinkedIn restricts third-party extensions](https://www.linkedin.com/help/linkedin/answer/a1341387/prohibited-software-and-extensions). Use manual PDF upload unless LinkedIn has authorized this use. If authorized, open JD Resume from the resume step of Easy Apply, approve your copy and choose **Attach to LinkedIn**. Only the resulting PDF is passed to an unambiguous resume field in that document. LinkedIn may upload it immediately. Verify it in the form. If unavailable, download and upload manually.
- AI proposals are fallible. Unsupported wording requires manual input. The keyword check helps review the draft and cannot predict an employer's screening decision.
- Keep personal files in `private` or `tmp` if you work on the code. Git ignores both. Only files under `dist` belong in the extension.

## For developers

A Manifest V3 extension built with React, TypeScript, Vite and Tailwind. React PDF creates the A4 files and the bundled PDF.js viewer reads them back for the preview and keyword checks.

Use Node 24 with npm. Run `npm ci` and `npm run build`, then load the `dist` folder as an unpacked extension. Reload it from Chrome's extensions page after rebuilding. For local UI development, `npm run dev` serves a loopback-only preview with separate browser storage. Use synthetic data in development.

`npm test` runs the unit tests including PDF text extraction with Poppler's pdftotext. `npm run test:extension` builds and runs the browser test using a disposable profile. Set CHROME_PATH to your Chrome for Testing executable or install the matching Playwright Chromium build. The test uses synthetic credentials and mocks the provider response. It does not make a live application or contact a model.

## License

[MIT](LICENSE). Bundled fonts and libraries keep their own licenses, listed in [NOTICES.txt](public/NOTICES.txt).
