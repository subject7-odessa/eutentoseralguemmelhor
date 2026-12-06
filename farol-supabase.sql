-- O Farol de Santa Rosália: multiplayer no Supabase
-- Rode uma vez no SQL Editor. Pode rodar de novo sem problema.

CREATE TABLE IF NOT EXISTS public.games (
  code        VARCHAR(20) PRIMARY KEY,
  scene       VARCHAR(20) NOT NULL DEFAULT 'start',
  fear        SMALLINT    NOT NULL DEFAULT 0 CHECK (fear BETWEEN 0 AND 6),
  caixa       BOOLEAN     NOT NULL DEFAULT FALSE,
  chave       BOOLEAN     NOT NULL DEFAULT FALSE,
  round       INTEGER     NOT NULL DEFAULT 0,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.votes (
  game_code    VARCHAR(20) NOT NULL REFERENCES public.games(code) ON DELETE CASCADE,
  player_id    VARCHAR(64) NOT NULL,
  round        INTEGER     NOT NULL,
  choice_index SMALLINT    NOT NULL,
  voted_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (game_code, player_id)
);
CREATE INDEX IF NOT EXISTS idx_votes_game_round ON public.votes (game_code, round);

-- Permissões: qualquer pessoa (logada ou não) pode jogar
ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS farol_games_all ON public.games;
CREATE POLICY farol_games_all ON public.games FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS farol_votes_all ON public.votes;
CREATE POLICY farol_votes_all ON public.votes FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Tempo real
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.games;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.votes;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
