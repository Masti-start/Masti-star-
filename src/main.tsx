import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

export { db } from './supabase'

createRoot(document.getElementById('root')!).render(<App />)
