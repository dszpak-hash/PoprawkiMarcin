// Uzupełnij po założeniu projektu w Supabase: Project Settings → API.
// "Project URL" i klucz "anon public" są z założenia publiczne (chroni je Row Level Security w bazie).
window.APP_CONFIG = {
  supabaseUrl: 'https://ziwehwgrkliakklweloo.supabase.co',
  supabaseAnonKey: 'sb_publishable_S0wO9z5_enZLFQcJC2wOxw_b7SLJ8bR',
  // true = każdy z linkiem może edytować bez logowania (w bazie: supabase/open-access.sql)
  openAccess: true,
  appUrl: 'https://dszpak-hash.github.io/PoprawkiMarcin/'
};
