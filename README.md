# JD Resume

A Manifest V3 Chrome extension for tailoring an independent copy of a resume to a pasted job description. It works without an AI key. Adding your own Gemini or OpenAI key also gets you rewritten sentences. The React and TypeScript interface runs in Chrome. Vite and Tailwind build the interface, React PDF creates text-based A4 files, and the bundled PDF.js viewer reads back the actual PDF for preview and keyword checks.

## Install

1. Download [JD-Resume-Chrome.zip](JD-Resume-Chrome.zip) and extract it into a folder you will keep. In Chrome 120 or later, open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked**, and select the extracted folder that contains `manifest.json`.
2. Pin JD Resume to the toolbar. Click its icon on the job page to open a compact popup. The arrow in the upper right opens the same draft in the adjacent tab.
3. Choose **Add resume** or **My resume**. Paste the original, or use **Import text** for a UTF-8 .txt or .md file. Save it.
4. Optional: for AI rewriting, open **Settings**. Select Gemini or OpenAI, enter your own API key ([Gemini](https://aistudio.google.com/apikey) or [OpenAI](https://platform.openai.com/api-keys)) and check the model ID for your account. Choose a model that supports structured JSON output. The provider may charge for inference.
5. Paste a job description and choose **Analyze job description**. From the popup, analysis opens and runs in the adjacent tab. If Chrome denies the Paste shortcut, paste directly into the field.
6. Review each suggestion. Edit, approve or reject it. **Approve all** accepts the rewrites that use only facts from your resume. Suggestions that add a new skill, number or name are marked and must be confirmed one by one. Unconfirmed ones are left out. The ATS check counts exact terms from the posting. Review important synonyms and all factual claims yourself.
7. Choose **Generate resume**. Check the pages. Use the section buttons above the preview to edit one part, **Edit resume** to edit everything (the page beside the editor is the real PDF, updated as you type), or regenerate suggestions from your original. Verify the company name, then use **Download PDF**. Files use `Your Name Resume - Company Name.pdf` with unsafe filename characters removed.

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

Every resume uses the Editorial layout: centered name and contact details, ruled sections, bold roles with italic employers, and dates on the right. Extra content flows to additional pages. The bundled fonts are intended for English and Latin-script text. Check special characters in the preview.

## Privacy and limits

- Chrome local storage holds your resume and API key as plain, unencrypted data. There is no passphrase, so anyone who can use this Chrome profile can read them. Per-tab working drafts are in Chrome session memory and end with the browser session. Closing the originating tab clears its saved draft. Save editor changes before leaving a popup.
- Keep a private backup of the original. Uninstalling the extension can mean losing the saved profile. Exported PDFs are ordinary local files. Protect them like other personal documents.
- No backend, analytics, cloud sync or remote scripts. Without an API key, analysis runs on your device and sends nothing. With a key, it sends resume lines, job text and optional instructions directly to the selected provider. The name line and obvious contact and link lines are omitted, but the submitted text may still identify you. The selected provider's data handling and billing terms apply. No API key is sent to a job site.
- The extension never scrapes job pages or submits applications. [LinkedIn restricts third-party extensions](https://www.linkedin.com/help/linkedin/answer/a1341387/prohibited-software-and-extensions). Use manual PDF upload unless LinkedIn has authorized this use. If authorized, open JD Resume from the resume step of Easy Apply, approve your copy and choose **Attach to LinkedIn**. Only the resulting PDF is passed to an unambiguous resume field in that document. LinkedIn may upload it immediately. Verify it in the form. If unavailable, download and upload manually.
- AI proposals are fallible. Unsupported wording requires manual input. The keyword check helps review the draft and cannot predict an employer's screening decision.
- Keep personal files in `private` or `tmp` if you work on the code. Git ignores both. Only files under `dist` belong in the extension.

## Rebuild and verify

Use Node 24 with npm. Run `npm ci` and `npm run build`, then load the `dist` folder as an unpacked extension. Reload it from Chrome's extensions page after rebuilding. For local UI development, `npm run dev` serves a loopback-only preview with separate browser storage. Use synthetic data in development.

`npm test` runs the unit tests including PDF text extraction with Poppler's pdftotext. `npm run test:extension` builds and runs the browser test using a disposable profile. Set CHROME_PATH to your Chrome for Testing executable or install the matching Playwright Chromium build. The test uses synthetic credentials and mocks the provider response. It does not make a live application or contact a model.

## License

[MIT](LICENSE). Bundled fonts and libraries keep their own licenses, listed in [NOTICES.txt](public/NOTICES.txt).
