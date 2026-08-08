-- Para badminton player profile fields for national player management

alter table public.players
  alter column position drop not null,
  alter column club drop not null;

alter table public.players
  add column if not exists sport_class text,
  add column if not exists dominant_hand text,
  add column if not exists year_started int,
  add column if not exists events text,
  add column if not exists doubles_partner text,
  add column if not exists national_team_status text,
  add column if not exists national_ranking text,
  add column if not exists international_ranking text,
  add column if not exists matches_played int default 0,
  add column if not exists matches_won int default 0,
  add column if not exists matches_lost int default 0,
  add column if not exists win_percentage numeric(5,2),
  add column if not exists singles_record text,
  add column if not exists doubles_record text,
  add column if not exists ranking_points numeric(10,2) default 0,
  add column if not exists achievements text,
  add column if not exists gold_medals int default 0,
  add column if not exists silver_medals int default 0,
  add column if not exists bronze_medals int default 0,
  add column if not exists major_championships text,
  add column if not exists best_national_ranking text,
  add column if not exists best_international_ranking text,
  add column if not exists notable_achievements text;

-- Backfill sport_class from legacy position when empty
update public.players
set sport_class = position
where sport_class is null
  and position is not null
  and position <> '';

comment on column public.players.sport_class is 'Para badminton sport class: WH1, WH2, SL3, SL4, SU5, SH6';
comment on column public.players.events is 'Comma-separated events: Singles, Doubles, Mixed Doubles';
