-- N'TCHAN Gestion : base de données Supabase
-- À coller une seule fois dans Supabase > SQL Editor > New query, puis « Run ».

-- Une seule table : chaque ligne est un document (parfum, commande, facture, mouvement, réglages)
create table if not exists public.docs (
  coll text not null,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (coll, id)
);

-- Seuls les producteurs connectés (comptes créés dans Authentication) lisent et écrivent
alter table public.docs enable row level security;
drop policy if exists "equipe lit" on public.docs;
drop policy if exists "equipe ajoute" on public.docs;
drop policy if exists "equipe modifie" on public.docs;
drop policy if exists "equipe supprime" on public.docs;
create policy "equipe lit" on public.docs for select to authenticated using (true);
create policy "equipe ajoute" on public.docs for insert to authenticated with check (true);
create policy "equipe modifie" on public.docs for update to authenticated using (true) with check (true);
create policy "equipe supprime" on public.docs for delete to authenticated using (true);

-- Mise à jour partielle d'un document (sans écraser les autres champs)
create or replace function public.doc_patch(p_coll text, p_id text, p_patch jsonb)
returns void language sql security invoker as $$
  update public.docs set data = data || p_patch, updated_at = now() where coll = p_coll and id = p_id;
$$;
grant execute on function public.doc_patch(text, text, jsonb) to authenticated;

-- Synchronisation en temps réel entre les téléphones
alter table public.docs replica identity full;
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;
