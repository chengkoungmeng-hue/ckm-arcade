CREATE TABLE IF NOT EXISTS leaderboard (
  player_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  stars INTEGER NOT NULL,
  total_blocks INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
