-- Trigger PostgREST schema cache reload by notifying pgrst
NOTIFY pgrst, 'reload schema';

-- Also ensure the function is accessible
GRANT EXECUTE ON FUNCTION public.get_program_progress() TO anon;
GRANT EXECUTE ON FUNCTION public.get_program_progress() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_day_fully_completed(UUID, INTEGER) TO anon;
GRANT EXECUTE ON FUNCTION public.is_day_fully_completed(UUID, INTEGER) TO authenticated;
