-- O Farol de Santa Rosália: esquema SQL (PostgreSQL)
-- Equivale aos documentos que o jogo guarda hoje: games/<sala> e games/<sala>/votes/<jogador>

CREATE TABLE games (
  code        VARCHAR(20) PRIMARY KEY,           -- código da sala, ex.: 'farol-01'
  scene       VARCHAR(20) NOT NULL DEFAULT 'start',
  fear        SMALLINT    NOT NULL DEFAULT 0 CHECK (fear BETWEEN 0 AND 6),
  caixa       BOOLEAN     NOT NULL DEFAULT FALSE, -- pegou a caixa de música
  chave       BOOLEAN     NOT NULL DEFAULT FALSE, -- pegou a chave do porão
  round       INTEGER     NOT NULL DEFAULT 0,     -- sobe a cada decisão
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE votes (
  game_code    VARCHAR(20) NOT NULL REFERENCES games(code) ON DELETE CASCADE,
  player_id    VARCHAR(64) NOT NULL,
  round        INTEGER     NOT NULL,              -- rodada em que o voto vale
  choice_index SMALLINT    NOT NULL,              -- posição da opção na lista
  voted_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (game_code, player_id)              -- um voto por jogador (pode mudar)
);

CREATE INDEX idx_votes_game_round ON votes (game_code, round);

-- Criar a sala (se não existir)
INSERT INTO games (code) VALUES ('farol-01') ON CONFLICT DO NOTHING;

-- Votar (ou trocar o voto)
INSERT INTO votes (game_code, player_id, round, choice_index)
VALUES ('farol-01', 'jogador-1', 0, 1)
ON CONFLICT (game_code, player_id)
DO UPDATE SET round = EXCLUDED.round, choice_index = EXCLUDED.choice_index, voted_at = now();

-- Contagem de votos da rodada atual (maioria; empate fica com a menor opção)
SELECT v.choice_index, COUNT(*) AS total
FROM votes v
JOIN games g ON g.code = v.game_code AND g.round = v.round
WHERE v.game_code = 'farol-01'
GROUP BY v.choice_index
ORDER BY total DESC, v.choice_index ASC;

-- Avançar a história (a guarda "AND round = 0" evita avançar duas vezes)
UPDATE games
SET scene = 'topo', fear = LEAST(6, fear + 1), caixa = TRUE, round = round + 1, updated_at = now()
WHERE code = 'farol-01' AND round = 0;

-- Reiniciar a sala
UPDATE games
SET scene = 'start', fear = 0, caixa = FALSE, chave = FALSE, round = round + 1, updated_at = now()
WHERE code = 'farol-01';
