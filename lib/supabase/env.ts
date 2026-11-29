/**
 * Supabase connection settings (public — safe for the browser).
 * Same variable names as the existing Vercel deployment.
 * The newer "publishable" key name is accepted as a fallback.
 *
 * Never put the service-role key in a NEXT_PUBLIC_ variable.
 */
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  "";

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
