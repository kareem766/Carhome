import React from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import NotificationOnboardingPrompt from './components/NotificationOnboardingPrompt'
import PlatformErrorBoundary from './components/PlatformErrorBoundary'
import PlatformGlobalFooter from './components/PlatformGlobalFooter'
import './index.css'
import './company-cards.css'
import './premium-workspace-chrome.css'

registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <PlatformErrorBoundary>
      <>
        <App />
        <PlatformGlobalFooter />
        <NotificationOnboardingPrompt />
      </>
    </PlatformErrorBoundary>
  </React.StrictMode>
)
