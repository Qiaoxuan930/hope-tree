CREATE TABLE IF NOT EXISTS bottles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  text TEXT NOT NULL,
  sender_id TEXT NOT NULL,
  from_label TEXT NOT NULL DEFAULT '来自另一扇亮灯的窗',
  warms INTEGER NOT NULL DEFAULT 0,
  reports INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_bottles_active ON bottles(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bottles_sender ON bottles(sender_id, created_at DESC);

-- 初始化几条温柔的种子瓶，保证第一位玩家上线就能捞到
INSERT INTO bottles (text, sender_id, from_label, warms, status, created_at) VALUES
('希望明天早上能自然醒，不用听闹钟。', 'seed-1', '从很远的河边漂来的', 3, 'active', 1734300000000),
('希望明天有一顿饭是热的。', 'seed-2', '从另一扇雨夜的窗漂来的', 5, 'active', 1734300060000),
('希望能原谅自己一次，今晚早点睡。', 'seed-3', '不知道谁放在窗台上的', 4, 'active', 1734300120000);
