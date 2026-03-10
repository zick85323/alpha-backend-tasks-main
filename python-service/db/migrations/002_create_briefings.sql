CREATE TABLE IF NOT EXISTS briefings (
  id SERIAL PRIMARY KEY,
  company_name VARCHAR(255) NOT NULL,
  ticker VARCHAR(10) NOT NULL,
  sector VARCHAR(100),
  analyst_name VARCHAR(255) NOT NULL,
  summary TEXT NOT NULL,
  recommendation TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS briefing_key_points (
  id SERIAL PRIMARY KEY,
  briefing_id INTEGER NOT NULL REFERENCES briefings(id) ON DELETE CASCADE,
  point_text TEXT NOT NULL,
  display_order INTEGER NOT NULL,
  UNIQUE(briefing_id, display_order)
);

CREATE INDEX idx_briefing_key_points_briefing_id_order ON briefing_key_points(briefing_id, display_order);

CREATE TABLE IF NOT EXISTS briefing_risks (
  id SERIAL PRIMARY KEY,
  briefing_id INTEGER NOT NULL REFERENCES briefings(id) ON DELETE CASCADE,
  risk_text TEXT NOT NULL,
  display_order INTEGER NOT NULL,
  UNIQUE(briefing_id, display_order)
);

CREATE INDEX idx_briefing_risks_briefing_id_order ON briefing_risks(briefing_id, display_order);

CREATE TABLE IF NOT EXISTS briefing_metrics (
  id SERIAL PRIMARY KEY,
  briefing_id INTEGER NOT NULL REFERENCES briefings(id) ON DELETE CASCADE,
  metric_name VARCHAR(255) NOT NULL,
  metric_value VARCHAR(255) NOT NULL,
  UNIQUE(briefing_id, metric_name)
);

CREATE INDEX idx_briefing_metrics_briefing_id ON briefing_metrics(briefing_id);