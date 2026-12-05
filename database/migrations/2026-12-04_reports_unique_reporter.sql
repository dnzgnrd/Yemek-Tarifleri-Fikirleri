-- Target: local MySQL (XAMPP) — database `tarifler`
-- http://tarifler.local (DocumentRoot: backend/public)
-- Aynı reporter_hash + hedef için tek rapor (idempotent)

ALTER TABLE reports
  ADD UNIQUE KEY uq_reports_target_reporter (target_type, target_id, reporter_hash);
