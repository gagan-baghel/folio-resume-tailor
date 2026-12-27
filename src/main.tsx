import { createRoot } from 'react-dom/client'
import App from './App'
import { getDraft } from './window'
import './style.css'

const root = createRoot(document.getElementById('root')!)
getDraft().then(draft => root.render(<App draft={draft}/>))
  .catch(() => root.render(<p role="alert">Couldn’t open this draft. Reopen the extension to try again.</p>))
