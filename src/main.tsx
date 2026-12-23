import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'

import './index.css'
import { I18nProvider } from './lib/i18n'
import { AuthProvider } from './lib/auth'
import { ToastProvider } from './components/ui'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <I18nProvider>
      <AuthProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </AuthProvider>
    </I18nProvider>
  </React.StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/my-gym/sw.js', { scope: '/my-gym/' }).catch(() => {})
  })
}
