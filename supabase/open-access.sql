-- Dostęp BEZ logowania (na razie): każdy, kto ma link do aplikacji, może czytać i edytować
-- zadania, komentarze, koszty, ustawienia i karty projektów.
-- Uruchom raz w Supabase: SQL Editor → New query → wklej → Run.
-- Żeby wrócić do logowania, uruchom close-access.sql.

do $$ declare t text; begin
  foreach t in array array['tasks','comments','costs','config','meta','projects','project_details'] loop
    execute format('drop policy if exists open_all on public.%I', t);
    execute format('create policy open_all on public.%I for all to anon, authenticated using (true) with check (true)', t);
    execute format('grant select, insert, update, delete on public.%I to anon, authenticated', t);
  end loop;
end $$;

select 'Dostęp bez logowania włączony' as status;
