-- ============================================
-- Remove Little Lights ("Light a lantern")
--
-- The exercise never had a table of its own: each lantern was a row in
-- `journal_entries` tagged 'lantern' (or the legacy 'warmth_bank' tag from
-- when the exercise was called the Warmth bank). The client filtered those
-- rows out of the Reflection Jar.
--
-- With the feature gone the client no longer filters, so these rows would
-- surface in the Reflection Jar as ordinary reflections. This migration
-- deletes them instead.
--
-- DESTRUCTIVE: this permanently removes user-written content. There is no
-- undo short of a database restore — take a backup before running it.
-- ============================================

-- Sanity check: log how many rows are about to go.
DO $$
DECLARE
  doomed BIGINT;
BEGIN
  SELECT count(*) INTO doomed
  FROM public.journal_entries
  WHERE tags && ARRAY['lantern', 'warmth_bank']::TEXT[];

  RAISE NOTICE 'Deleting % lantern journal entries', doomed;
END $$;

DELETE FROM public.journal_entries
WHERE tags && ARRAY['lantern', 'warmth_bank']::TEXT[];
