import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router'
import './index.css'
import App from './App.jsx'

// HashRouter keeps the route after the "#" (…/#/gem/abc), so:
//   - every address works on a plain static host without server rewrites
//   - links already shared, and the password-reset email (#/reset-password?token=…),
//     keep working
// useTransitions={false}: route changes render straight away, in the same update
// as any state change next to them (e.g. leaving /account while signing out).
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HashRouter useTransitions={false}>
      <App />
    </HashRouter>
  </StrictMode>,
)
