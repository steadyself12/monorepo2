-- ============================================================================
-- CONFIDENCE ACTION SEED DATA
-- ============================================================================
-- The library the daily list is drawn from. Every action is deliberately
-- SMALL: "say what you want", "choose without overthinking", "sit somewhere
-- different". Nothing here is a comfort-zone challenge — the point is that a
-- user having a bad day can still do one, and the garden still grows.
--
-- Points signal size, not difficulty: 5 = a moment, 10 = a small step,
-- 20 = the biggest thing we ask for. Points also decide which plant gets
-- planted (see pick_plant_type), so keeping the spread wide keeps the garden
-- varied.
--
-- ON CONFLICT DO NOTHING (against the unique label) so this is safe to re-run.
-- ============================================================================

INSERT INTO public.confidence_actions (label, category, points) VALUES
  -- Social confidence -> flowers
  ('Smile first at someone', 'social', 5),
  ('Say hello before they do', 'social', 5),
  ('Hold eye contact while you say hi', 'social', 5),
  ('Say thank you out loud to someone', 'social', 5),
  ('Ask someone a question about themselves', 'social', 5),
  ('Send the first message', 'social', 10),
  ('Speak first in a group', 'social', 10),
  ('Make a plan with someone this week', 'social', 10),
  ('Tell someone something you liked about them', 'social', 20),

  -- Self-expression -> colourful plants
  ('Pick the music', 'self_expression', 5),
  ('Say what you actually want to eat', 'self_expression', 5),
  ('Answer honestly when asked how you are', 'self_expression', 10),
  ('Wear something you like', 'self_expression', 10),
  ('Use your own words instead of agreeing', 'self_expression', 10),
  ('Add your idea to a conversation', 'self_expression', 10),
  ('Share an opinion you usually keep quiet', 'self_expression', 20),
  ('Send someone something you made', 'self_expression', 20),

  -- Independence -> trees
  ('Sit somewhere different today', 'independence', 5),
  ('Choose the place', 'independence', 5),
  ('Make one plan just for yourself', 'independence', 5),
  ('Order for yourself', 'independence', 10),
  ('Take one walk alone', 'independence', 10),
  ('Do one errand without asking anyone along', 'independence', 10),
  ('Go somewhere small on your own', 'independence', 20),
  ('Handle one small task you would usually pass on', 'independence', 20),

  -- Self-trust -> leaves and vines
  ('Choose without overthinking', 'self_trust', 5),
  ('Trust your first answer', 'self_trust', 5),
  ('Take up a bit more space', 'self_trust', 5),
  ('Skip re-reading a message you already sent', 'self_trust', 5),
  ('Stop second-guessing one choice', 'self_trust', 10),
  ('Let one decision stay decided', 'self_trust', 10),
  ('Finish something without asking if it is right', 'self_trust', 10),
  ('Say no to one small thing', 'self_trust', 20),

  -- Trying new things -> the whole garden gets livelier
  ('Take a different route', 'new_things', 5),
  ('Order something you have never tried', 'new_things', 5),
  ('Learn one tiny new thing', 'new_things', 5),
  ('Try one small new thing today', 'new_things', 10),
  ('Ask for one thing you want', 'new_things', 10),
  ('Say yes to one small invitation', 'new_things', 10),
  ('Start something before you feel ready', 'new_things', 20)
ON CONFLICT (label) DO NOTHING;
