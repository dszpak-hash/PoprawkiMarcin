-- Powrót do logowania: edytować mogą tylko osoby z tabeli editors (logowanie linkiem z maila).
-- Po uruchomieniu ustaw w config.js: openAccess: false

do $$ declare t text; begin
  foreach t in array array['tasks','comments','costs','config','meta','projects','project_details'] loop
    execute format('drop policy if exists open_all on public.%I', t);
  end loop;
end $$;

select 'Dostęp tylko dla zalogowanych edytorów' as status;
