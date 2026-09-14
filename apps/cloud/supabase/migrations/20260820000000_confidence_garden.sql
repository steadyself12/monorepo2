-- ============================================================================
-- CONFIDENCE GARDEN
-- ============================================================================
-- Replaces the guided-meditation audio session with the Confidence Garden:
-- every day the user gets a few tiny confidence actions worth points;
-- completing one grows a plant in a garden they can revisit.
--
-- Three tables:
--   confidence_actions      - the content library (public, read-only)
--   confidence_completions  - one row per action a user completed on a day
--   garden_items            - the plants, one row per plant in the garden
--
-- Totals (points, streak, plant count) are ALWAYS aggregated from
-- confidence_completions / garden_items rather than kept in a counter column,
-- so they cannot drift out of sync with the rows they describe.
-- ============================================================================

-- ============================================
-- ENUMS
-- ============================================

-- The five confidence areas. Each maps to a family of plants, so the garden
-- ends up reflecting WHICH kinds of small actions the user has been taking.
CREATE TYPE confidence_category AS ENUM (
  'social',
  'self_expression',
  'independence',
  'self_trust',
  'new_things'
);

-- A plant's life stage. Repeating actions in a category advances an existing
-- plant through these before a new plant is ever planted, so coming back to
-- the same kind of action feels like growth rather than clutter.
CREATE TYPE growth_stage AS ENUM ('seed', 'sprout', 'bloom', 'full');

-- ============================================
-- TABLE: CONFIDENCE_ACTIONS (content library)
-- ============================================

CREATE TABLE public.confidence_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- What the user is asked to do, phrased as a small, doable thing.
  label TEXT NOT NULL,
  category confidence_category NOT NULL,
  points INTEGER NOT NULL CHECK (points BETWEEN 1 AND 50),

  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Content is identified by its wording, so seeding can be re-run safely and
  -- the same action can never be listed twice.
  CONSTRAINT confidence_actions_unique_label UNIQUE (label)
);

CREATE INDEX idx_confidence_actions_published
  ON public.confidence_actions(is_published, category);

ALTER TABLE public.confidence_actions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view published confidence actions"
  ON public.confidence_actions FOR SELECT
  USING (is_published = true);

COMMENT ON TABLE public.confidence_actions IS 'Library of small daily confidence actions';
COMMENT ON COLUMN public.confidence_actions.points IS 'Points earned; also decides which plant is planted (see pick_plant_type)';

-- ============================================
-- TABLE: GARDEN_ITEMS (the garden)
-- ============================================

CREATE TABLE public.garden_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,

  -- Plain string (e.g. 'daisy', 'sapling'), resolved to a drawing by the
  -- client's plant registry — a new plant needs no migration.
  plant_type TEXT NOT NULL,
  category confidence_category NOT NULL,
  growth_stage growth_stage NOT NULL DEFAULT 'seed',

  -- Position in the client's fixed garden layout. Sequential per user, so the
  -- garden fills up in a stable order and a plant never moves.
  slot_index INTEGER NOT NULL CHECK (slot_index >= 0),

  earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT garden_items_unique_slot UNIQUE (user_id, slot_index)
);

CREATE INDEX idx_garden_items_user ON public.garden_items(user_id, slot_index);
CREATE INDEX idx_garden_items_growable
  ON public.garden_items(user_id, category, earned_at DESC)
  WHERE growth_stage <> 'full';

ALTER TABLE public.garden_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own garden"
  ON public.garden_items FOR ALL
  USING (auth.uid() = user_id);

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.garden_items
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

COMMENT ON TABLE public.garden_items IS 'Plants a user has grown in their Confidence Garden';
COMMENT ON COLUMN public.garden_items.slot_index IS 'Index into the client garden layout (stable per plant)';

-- ============================================
-- TABLE: CONFIDENCE_COMPLETIONS (the growth log)
-- ============================================

CREATE TABLE public.confidence_completions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  action_id UUID NOT NULL REFERENCES public.confidence_actions(id) ON DELETE RESTRICT,

  -- Snapshot of the action as it was completed (same reasoning as
  -- activity_log.exercise_title): editing the library must not rewrite history.
  action_label TEXT NOT NULL,
  category confidence_category NOT NULL,
  points INTEGER NOT NULL,

  program_day INTEGER CHECK (program_day BETWEEN 1 AND 33),
  completed_on DATE NOT NULL DEFAULT CURRENT_DATE,

  -- The plant this completion grew (planted or advanced a stage).
  garden_item_id UUID REFERENCES public.garden_items(id) ON DELETE SET NULL,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- The same action can't be claimed twice in one day.
  CONSTRAINT confidence_completions_once_per_day UNIQUE (user_id, action_id, completed_on)
);

CREATE INDEX idx_confidence_completions_user_day
  ON public.confidence_completions(user_id, completed_on DESC);
CREATE INDEX idx_confidence_completions_recent
  ON public.confidence_completions(user_id, created_at DESC);

ALTER TABLE public.confidence_completions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own confidence completions"
  ON public.confidence_completions FOR ALL
  USING (auth.uid() = user_id);

COMMENT ON TABLE public.confidence_completions IS 'Every confidence action a user has completed (the garden growth log)';

-- ============================================
-- HELPERS (pure)
-- ============================================

-- Which plant a category + point value plants. Bigger actions plant bigger
-- things, and each category keeps to its own family so the garden reads as a
-- map of what the user has been practising.
CREATE OR REPLACE FUNCTION public.pick_plant_type(
  p_category public.confidence_category,
  p_points INTEGER
)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_category
    WHEN 'social' THEN
      CASE WHEN p_points >= 20 THEN 'rose'
           WHEN p_points >= 10 THEN 'tulip'
           ELSE 'daisy' END
    WHEN 'self_expression' THEN
      CASE WHEN p_points >= 20 THEN 'cherry_blossom'
           WHEN p_points >= 10 THEN 'sunflower'
           ELSE 'tulip' END
    WHEN 'independence' THEN
      CASE WHEN p_points >= 20 THEN 'cherry_blossom'
           ELSE 'sapling' END
    WHEN 'self_trust' THEN
      CASE WHEN p_points >= 10 THEN 'lavender'
           ELSE 'ivy' END
    ELSE -- new_things
      CASE WHEN p_points >= 20 THEN 'cherry_blossom'
           WHEN p_points >= 10 THEN 'sunflower'
           ELSE 'lavender' END
  END;
$$;

COMMENT ON FUNCTION public.pick_plant_type IS 'Maps a confidence category + points to a plant_type';

-- seed -> sprout -> bloom -> full (and stays at full).
CREATE OR REPLACE FUNCTION public.next_growth_stage(p_stage public.growth_stage)
RETURNS public.growth_stage
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_stage
    WHEN 'seed' THEN 'sprout'
    WHEN 'sprout' THEN 'bloom'
    ELSE 'full'
  END::public.growth_stage;
$$;

COMMENT ON FUNCTION public.next_growth_stage IS 'Advances a plant one growth stage';

-- ============================================
-- API: GARDEN TOTALS
-- ============================================

-- Everything the garden header shows, aggregated fresh from the rows.
-- No arguments on purpose: it only ever reports the CALLER's garden.
CREATE OR REPLACE FUNCTION public.garden_totals()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_latest DATE;
  v_streak INTEGER := 0;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT MAX(completed_on) INTO v_latest
  FROM public.confidence_completions
  WHERE user_id = v_user;

  -- A streak only counts if it reaches today or yesterday; otherwise it's
  -- broken and reads as 0. Walking back from the latest day, the leading run
  -- of consecutive dates is exactly the rows where the date equals
  -- latest - (row_number - 1): after any gap, dates fall behind that line
  -- permanently, so counting the matches gives the run length.
  IF v_latest IS NOT NULL AND v_latest >= CURRENT_DATE - 1 THEN
    SELECT COUNT(*) INTO v_streak
    FROM (
      SELECT completed_on,
             ROW_NUMBER() OVER (ORDER BY completed_on DESC) AS rn
      FROM (
        SELECT DISTINCT completed_on
        FROM public.confidence_completions
        WHERE user_id = v_user
      ) d
    ) s
    WHERE s.completed_on = v_latest - (s.rn - 1);
  END IF;

  RETURN jsonb_build_object(
    'plants', (
      SELECT COUNT(*) FROM public.garden_items WHERE user_id = v_user
    ),
    'actions_completed', (
      SELECT COUNT(*) FROM public.confidence_completions WHERE user_id = v_user
    ),
    'points_total', COALESCE((
      SELECT SUM(points) FROM public.confidence_completions WHERE user_id = v_user
    ), 0),
    'points_this_month', COALESCE((
      SELECT SUM(points) FROM public.confidence_completions
      WHERE user_id = v_user
        AND completed_on >= date_trunc('month', CURRENT_DATE)::date
    ), 0),
    'streak_days', v_streak,
    'by_category', COALESCE((
      -- category::text: jsonb_object_agg needs a text key, and an enum
      -- doesn't reliably coerce to one on its own.
      SELECT jsonb_object_agg(t.category::text, t.n)
      FROM (
        SELECT category, COUNT(*) AS n
        FROM public.confidence_completions
        WHERE user_id = v_user
        GROUP BY category
      ) t
    ), '{}'::jsonb)
  );
END;
$$;

COMMENT ON FUNCTION public.garden_totals IS 'Aggregate garden stats for the calling user';

-- ============================================
-- API: TODAY'S ACTIONS
-- ============================================

-- The day's actions, picked deterministically from the library so the list is
-- stable for the whole day (and across devices) but differs per user and per
-- program day. No day_number column needed on the library.
CREATE OR REPLACE FUNCTION public.get_daily_confidence_actions(
  p_day_number INTEGER,
  p_count INTEGER DEFAULT 4
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_result JSONB;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  WITH picked AS (
    SELECT a.id,
           a.label,
           a.category,
           a.points,
           md5(v_user::text || p_day_number::text || a.id::text) AS ord
    FROM public.confidence_actions a
    WHERE a.is_published = true
    ORDER BY ord
    LIMIT GREATEST(COALESCE(p_count, 4), 1)
  )
  SELECT jsonb_agg(
           jsonb_build_object(
             'id', p.id,
             'label', p.label,
             'category', p.category::text,
             'points', p.points,
             'already_completed_today', EXISTS (
               SELECT 1 FROM public.confidence_completions c
               WHERE c.user_id = v_user
                 AND c.action_id = p.id
                 AND c.completed_on = CURRENT_DATE
             )
           )
           ORDER BY p.ord
         )
    INTO v_result
  FROM picked p;

  RETURN COALESCE(v_result, '[]'::jsonb);
END;
$$;

COMMENT ON FUNCTION public.get_daily_confidence_actions IS 'The calling user''s confidence actions for a program day';

-- ============================================
-- API: COMPLETE AN ACTION (and grow something)
-- ============================================

CREATE OR REPLACE FUNCTION public.complete_confidence_action(
  p_action_id UUID,
  p_program_day INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_action public.confidence_actions;
  v_item public.garden_items;
  v_completion public.confidence_completions;
  v_upgraded BOOLEAN := false;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_action
  FROM public.confidence_actions
  WHERE id = p_action_id AND is_published = true;

  IF v_action.id IS NULL THEN
    RAISE EXCEPTION 'Confidence action not found';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.confidence_completions
    WHERE user_id = v_user
      AND action_id = p_action_id
      AND completed_on = CURRENT_DATE
  ) THEN
    RAISE EXCEPTION 'This action is already done today';
  END IF;

  -- Grow: advance the user's most recent unfinished plant in this category, so
  -- repeating a kind of action deepens it. Only when that category has nothing
  -- left to grow does a new plant go in the next free slot.
  SELECT * INTO v_item
  FROM public.garden_items
  WHERE user_id = v_user
    AND category = v_action.category
    AND growth_stage <> 'full'
  ORDER BY earned_at DESC
  LIMIT 1;

  IF v_item.id IS NOT NULL THEN
    UPDATE public.garden_items
       SET growth_stage = public.next_growth_stage(growth_stage)
     WHERE id = v_item.id
    RETURNING * INTO v_item;
    v_upgraded := true;
  ELSE
    INSERT INTO public.garden_items (
      user_id, plant_type, category, growth_stage, slot_index
    ) VALUES (
      v_user,
      public.pick_plant_type(v_action.category, v_action.points),
      v_action.category,
      'seed',
      COALESCE(
        (SELECT MAX(slot_index) + 1 FROM public.garden_items WHERE user_id = v_user),
        0
      )
    )
    RETURNING * INTO v_item;
  END IF;

  INSERT INTO public.confidence_completions (
    user_id, action_id, action_label, category, points, program_day, garden_item_id
  ) VALUES (
    v_user, v_action.id, v_action.label, v_action.category,
    v_action.points, p_program_day, v_item.id
  )
  RETURNING * INTO v_completion;

  RETURN jsonb_build_object(
    'completion', to_jsonb(v_completion),
    'item', to_jsonb(v_item) || jsonb_build_object('was_upgraded', v_upgraded),
    'totals', public.garden_totals()
  );
END;
$$;

COMMENT ON FUNCTION public.complete_confidence_action IS 'Logs a completed confidence action and grows the matching plant';

-- ============================================
-- API: THE WHOLE GARDEN
-- ============================================

CREATE OR REPLACE FUNCTION public.get_garden()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user UUID := auth.uid();
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  RETURN jsonb_build_object(
    'items', COALESCE((
      SELECT jsonb_agg(to_jsonb(g) ORDER BY g.slot_index)
      FROM public.garden_items g
      WHERE g.user_id = v_user
    ), '[]'::jsonb),
    'totals', public.garden_totals(),
    -- Growth log: the most recent completions, newest first.
    'recent', COALESCE((
      SELECT jsonb_agg(to_jsonb(c) ORDER BY c.created_at DESC)
      FROM (
        SELECT * FROM public.confidence_completions
        WHERE user_id = v_user
        ORDER BY created_at DESC
        LIMIT 20
      ) c
    ), '[]'::jsonb)
  );
END;
$$;

COMMENT ON FUNCTION public.get_garden IS 'The calling user''s garden: items, totals and recent growth';

-- ============================================
-- GRANTS
-- ============================================

GRANT EXECUTE ON FUNCTION public.garden_totals() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_daily_confidence_actions(INTEGER, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_confidence_action(UUID, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_garden() TO authenticated;
