import { resumeLines, type Analysis, type Suggestion } from './analysis'
import { bullet, isHeading } from './ats'
import { isSkills } from './workflow'

// Matching without an AI provider. Each line of a group is one skill per ";" with its spellings separated by "|".
// "=" marks spellings that are also ordinary words, so their case has to match.
// ponytail: a fixed list plus the applicant's own skills, so unusual tools are missed. Extend it here, or use an API key.
const known = `
JavaScript|JS;TypeScript;Python;Java;C#;C++;Golang;=Rust;Ruby;Ruby on Rails;PHP;Laravel;Kotlin;=Swift;Scala;MATLAB;HTML|HTML5;CSS|CSS3;Sass|SCSS;Tailwind CSS|Tailwind|TailwindCSS
React.js|React|ReactJS;React Native;Next.js|NextJS;Angular|AngularJS;Vue.js|VueJS|Vue;Svelte;Redux;Node.js|NodeJS|Node JS;Express.js|ExpressJS;NestJS|Nest.js;Django;Flask;FastAPI;Spring Boot|SpringBoot;.NET|ASP.NET;Flutter;Android;iOS;WordPress;Shopify
SQL;MySQL;PostgreSQL|Postgres;MongoDB|Mongo;Redis;Elasticsearch;DynamoDB;Firebase;Supabase;Snowflake;BigQuery;Oracle;SQL Server|MSSQL;NoSQL;Kafka|Apache Kafka;RabbitMQ;Spark|Apache Spark|PySpark;Hadoop;Airflow|Apache Airflow;dbt;ETL;Databricks
AWS|Amazon Web Services;Azure|Microsoft Azure;GCP|Google Cloud|Google Cloud Platform;Docker;Kubernetes|K8s;Terraform;Ansible;Jenkins;GitHub Actions;GitLab;CI/CD|Continuous integration;Git;Linux;Bash|Shell scripting;Nginx;Prometheus;Grafana;Datadog;Serverless;Microservices|Microservice architecture;DevOps;System design;Distributed systems
REST APIs|REST API|RESTful APIs|RESTful API|RESTful|=REST;GraphQL;gRPC;WebSockets|WebSocket;OAuth;JWT;Agile;Scrum;Kanban;Jira;Confluence;Unit testing;Test automation|Automated testing;Jest;Cypress;Playwright;Selenium;Quality assurance;Accessibility|WCAG;Responsive design;Cybersecurity;Penetration testing
Machine learning;Deep learning;NLP|Natural language processing;Computer vision;Generative AI|GenAI;LLMs|LLM|Large language models;Prompt engineering;PyTorch;TensorFlow;scikit-learn;Pandas;NumPy;Data analysis|Data analytics;Data visualization;Data modeling;Data engineering;Statistics|Statistical analysis;A/B testing;Tableau;Power BI|PowerBI;Looker;Microsoft Excel|MS Excel|=Excel;VBA;SAS;SPSS
Figma;=Sketch;Adobe XD;Photoshop|Adobe Photoshop;Illustrator|Adobe Illustrator;InDesign|Adobe InDesign;After Effects;Premiere Pro;AutoCAD;SolidWorks;Revit;User research|UX research;Usability testing;Wireframing|Wireframes;Prototyping;Design systems|Design system;Graphic design;Typography;Branding
SEO|Search engine optimization;SEM|Search engine marketing;PPC|Pay-per-click;Google Analytics|GA4;Google Ads;Content marketing;Content strategy;Copywriting;Email marketing;Social media marketing|Social media management;Marketing automation;Mailchimp;HubSpot;Salesforce;CRM|Customer relationship management;Lead generation;Cold calling;Account management;Business development;Market research;Public relations;Event planning
Project management;Product management;Program management;Stakeholder management;Risk management;Change management;Vendor management;Budgeting|Budget management;Forecasting|Financial forecasting;Strategic planning;Process improvement;Six Sigma|Lean Six Sigma;Supply chain|Supply chain management;Procurement;Logistics;Inventory management;Operations management;SAP;ERP;PMP;Business analysis;Requirements gathering
Accounting;Bookkeeping;QuickBooks;Xero;GAAP;IFRS;Auditing|Internal audit;Financial analysis;Financial modeling|Financial modelling;Financial reporting;Accounts payable;Accounts receivable;Reconciliation|Reconciliations;Payroll;Taxation|Tax preparation;CPA;CFA
Recruiting|Recruitment|Talent acquisition;Onboarding;Employee relations;Performance management;Workday;HRIS;Customer service|Customer support;Customer success;Technical support;Zendesk;Data entry;Microsoft Office|MS Office;Google Workspace;Technical writing
Patient care;EHR|Electronic health records|EMR;HIPAA;CPR;BLS;Medication administration;Triage;Clinical research;Lesson planning;Curriculum development;Classroom management;Food safety;Quality control;OSHA`
  .trim().split(/[\n;]/).map(group => group.split('|'))

type Match = { index: number; text: string }

function find(text: string, spellings: string[]): Match | undefined {
  return spellings.flatMap(spelling => {
    const exact = spelling.startsWith('=')
    const literal = spelling.slice(exact ? 1 : 0).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const match = new RegExp('(?<![\\p{L}\\d+#])' + literal + '(?![\\p{L}\\d+#])', exact ? 'u' : 'iu').exec(text)
    return match ? [{ index: match.index, text: match[0] }] : []
  }).sort((a, b) => a.index - b.index || b.text.length - a.text.length)[0]
}

// "Label: a, b, c" as its parts, or nothing when the line is prose or holds several groups.
function list(line: string) {
  const prefix = line.match(/^(?:[•●▪*-]\s+)?(?:\*\*[^*]{1,40}\*\*:?\s*|[^:,|]{1,40}:\s*)?/)![0]
  const body = line.slice(prefix.length)
  const end = body.endsWith('.') ? '.' : ''
  const [pattern, joiner] = [[/\s*,\s*(?![^(]*\))/, ', '], [/\s+\|\s+/, ' | '], [/\s+·\s+/, ' · '], [/\s+•\s+/, ' • ']]
    .find(([p]) => (p as RegExp).test(body)) as [RegExp, string] ?? []
  const items = pattern ? body.slice(0, body.length - end.length).split(pattern).filter(Boolean) : [body]
  if (/[:;]/.test(body) || items.some(item => item.length > 40 || /^(?:and|or) /i.test(item))) return
  return { prefix, items, joiner: joiner ?? '', end }
}

export function analyzeLocally(resume: string, job: string): Analysis {
  const { lines, readOnly } = resumeLines(resume)
  if (!lines.length) throw Error('Add resume details below your name, using a new line for each item.')
  const all = resume.split('\n').map(line => line.trim())
  const skills = lines.filter(({ line }) => {
    let above = line
    while (above > 0 && !isHeading(all[above])) above--
    return isSkills(all[above]) && above !== line
  })
  const groups = [...known]
  for (const { text } of skills) for (const item of list(text)?.items ?? []) {
    const own = item.replace(/\*\*|\s*\(.*\)$/g, '').replace(bullet, '')
    if (own && !known.some(g => g.some(s => s.replace('=', '').toLowerCase() === own.toLowerCase()))) {
      // Short names such as Go or R are ordinary words in lower case.
      groups.push([(own.length < 4 ? '=' : '') + own])
    }
  }
  const wanted = groups.flatMap(spellings => {
    const match = find(job, spellings)
    return match ? [{ ...match, spellings }] : []
  }).sort((a, b) => a.index - b.index)
    .filter((m, i, found) => found.findIndex(o => o.text.toLowerCase() === m.text.toLowerCase()) === i)
    // "SQL" inside "SQL Server" is not a second skill.
    .filter((m, _, found) => !found.some(o => o !== m && o.text.length > m.text.length &&
      o.index <= m.index && o.index + o.text.length >= m.index + m.text.length))

  const suggestions: Suggestion[] = []
  for (const { line, text } of skills) {
    const parts = list(text)
    if (!parts) continue
    const matched: string[] = []
    const rest: string[] = []
    for (const item of parts.items) {
      const skill = wanted.find(w => find(item, w.spellings))
      const same = skill?.spellings.some(s => s.replace('=', '').toLowerCase() === item.toLowerCase())
      // Use the posting's spelling, such as Kubernetes for K8s.
      const value = same && !find(item, [skill!.text]) ? skill!.text : item
      ;(skill ? matched : rest).push(value)
    }
    const replacement = parts.prefix + [...new Set([...matched, ...rest])].join(parts.joiner) + parts.end
    if (replacement !== text && replacement.replace(/\s/g, '') !== text.replace(/\s/g, '')) {
      suggestions.push({ category: 'Keyword', title: 'Put matching skills first', line, replacement, needsConfirmation: false,
        reason: 'The posting asks for ' + matched.slice(0, 4).map(m => m.replaceAll('**', '')).join(', ') + '.' })
    }
  }
  const listed = skills.map(l => l.text).join('\n')
  const everything = [...lines, ...readOnly].map(l => l.text).join('\n')
  const unlisted = wanted.filter(w => !find(listed, w.spellings))
  const skill = (name: string, reason: string, needsConfirmation: boolean): Suggestion => ({ category: 'Missing skill',
    title: (needsConfirmation ? 'Do you know ' + name + '?' : 'List ' + name + ' under skills'), reason, line: -1, replacement: name, needsConfirmation })
  suggestions.push(
    ...unlisted.filter(w => find(everything, w.spellings))
      .map(w => skill(w.text, 'The posting asks for it. Your resume mentions it, but not in your skills section.', false)),
    ...unlisted.filter(w => !find(everything, w.spellings)).slice(0, 12)
      .map(w => skill(w.text, 'The posting mentions it and your resume does not.', true)))
  return { company: '', keywords: wanted.slice(0, 30).map(w => w.text), suggestions }
}
