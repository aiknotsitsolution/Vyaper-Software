import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { BrowserRouter } from 'react-router-dom'
import '@/styles/index.css'
import '@/styles/app.css'
import App from '@/app/App.jsx'
import { store } from '@/app/store.js'
import GlobalTooltip from '@/shared/components/GlobalTooltip.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <App />
        <GlobalTooltip />
      </BrowserRouter>
    </Provider>
  </StrictMode>,
)
