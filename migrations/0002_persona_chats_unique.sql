-- Enforce one chat row per (run_id, persona_id) so we can upsert from the
-- chat-back server action.
CREATE UNIQUE INDEX persona_chats_run_persona_unique
  ON persona_chats(run_id, persona_id);
