-- Track which Claude model was used for interviews on each run.
-- 'haiku' is the cheap default; 'sonnet' is the Premium opt-in.
ALTER TABLE runs
  ADD COLUMN interview_model TEXT NOT NULL DEFAULT 'haiku'
    CHECK (interview_model IN ('haiku', 'sonnet'));
