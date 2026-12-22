import { createClient } from '@supabase/supabase-js'

// sessionStorage, not localStorage: closing the tab signs this panel out.
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
  auth: { storage: window.sessionStorage, storageKey: 'keplix-admin', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
})
