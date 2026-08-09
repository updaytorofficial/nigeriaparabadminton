-- Public player registration: contact fields + draft-only anon insert

alter table public.players
  add column if not exists contact_email text,
  add column if not exists contact_phone text;

comment on column public.players.contact_email is 'Contact email from self-registration or admin entry';
comment on column public.players.contact_phone is 'Contact phone from self-registration or admin entry';

-- Allow anyone to submit a draft player profile (admin publishes later).
-- Never allow public inserts with status = published.
drop policy if exists "Anyone can submit draft player registration" on public.players;
create policy "Anyone can submit draft player registration"
on public.players
for insert
with check (
  status = 'draft'
  and featured = false
  and full_name is not null
  and length(btrim(full_name)) >= 2
  and state is not null
  and length(btrim(state)) >= 2
  and (
    (sport_class is not null and length(btrim(sport_class)) > 0)
    or (position is not null and length(btrim(position)) > 0)
  )
);
