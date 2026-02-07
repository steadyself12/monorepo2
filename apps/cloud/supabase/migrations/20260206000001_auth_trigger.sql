-- ============================================================================
-- AUTH TRIGGER: Auto-create user profile on signup
-- ============================================================================
-- This trigger runs automatically when a user signs up.
-- No client-side code needed for profile creation.
-- ============================================================================

-- Drop the RPC function (profile creation should be automatic via trigger)
DROP FUNCTION IF EXISTS public.create_user_profile(TEXT, TEXT, TEXT);

-- Create function to handle new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Create user profile
  INSERT INTO public.users (
    id,
    email,
    display_name,
    auth_provider
  ) VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'full_name'),
    COALESCE(NEW.raw_app_meta_data->>'provider', 'email')
  );

  -- Create default preferences
  INSERT INTO public.user_preferences (user_id)
  VALUES (NEW.id);

  -- Create default subscription (free tier)
  INSERT INTO public.subscriptions (user_id, tier, status, started_at)
  VALUES (NEW.id, 'free', 'active', NOW());

  -- Create empty safety plan
  INSERT INTO public.safety_plans (user_id)
  VALUES (NEW.id);

  RETURN NEW;
END;
$$;

-- Create trigger on auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
