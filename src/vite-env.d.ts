/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
  // Edit-mode password for LOCAL mode only (defaults to "edit" if unset). In
  // shared/Supabase mode the password is verified server-side, not from here.
  readonly VITE_EDIT_PASSWORD?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
