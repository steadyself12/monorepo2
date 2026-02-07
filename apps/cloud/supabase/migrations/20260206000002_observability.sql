-- ============================================
-- Observability & Logging Schema
-- ============================================

-- App logs table for client-side logging
CREATE TABLE IF NOT EXISTS public.app_logs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    session_id TEXT,
    level TEXT NOT NULL CHECK (level IN ('debug', 'info', 'warn', 'error')),
    service TEXT NOT NULL,
    operation TEXT NOT NULL,
    message TEXT NOT NULL,
    data JSONB DEFAULT '{}',
    error_name TEXT,
    error_message TEXT,
    error_stack TEXT,
    device_info JSONB DEFAULT '{}',
    app_version TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Analytics events table for user behavior tracking
CREATE TABLE IF NOT EXISTS public.analytics_events (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    session_id TEXT,
    event_name TEXT NOT NULL,
    event_category TEXT,
    event_data JSONB DEFAULT '{}',
    screen_name TEXT,
    device_info JSONB DEFAULT '{}',
    app_version TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Performance metrics table
CREATE TABLE IF NOT EXISTS public.performance_metrics (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    session_id TEXT,
    metric_name TEXT NOT NULL,
    metric_value NUMERIC NOT NULL,
    metric_unit TEXT,
    context JSONB DEFAULT '{}',
    device_info JSONB DEFAULT '{}',
    app_version TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Crash reports table
CREATE TABLE IF NOT EXISTS public.crash_reports (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    session_id TEXT,
    error_type TEXT NOT NULL,
    error_message TEXT NOT NULL,
    error_stack TEXT,
    component_stack TEXT,
    breadcrumbs JSONB DEFAULT '[]',
    device_info JSONB DEFAULT '{}',
    app_version TEXT,
    is_fatal BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Indexes for efficient querying
CREATE INDEX idx_app_logs_user_id ON public.app_logs(user_id);
CREATE INDEX idx_app_logs_level ON public.app_logs(level);
CREATE INDEX idx_app_logs_service ON public.app_logs(service);
CREATE INDEX idx_app_logs_created_at ON public.app_logs(created_at DESC);

CREATE INDEX idx_analytics_events_user_id ON public.analytics_events(user_id);
CREATE INDEX idx_analytics_events_event_name ON public.analytics_events(event_name);
CREATE INDEX idx_analytics_events_created_at ON public.analytics_events(created_at DESC);

CREATE INDEX idx_performance_metrics_user_id ON public.performance_metrics(user_id);
CREATE INDEX idx_performance_metrics_metric_name ON public.performance_metrics(metric_name);
CREATE INDEX idx_performance_metrics_created_at ON public.performance_metrics(created_at DESC);

CREATE INDEX idx_crash_reports_user_id ON public.crash_reports(user_id);
CREATE INDEX idx_crash_reports_created_at ON public.crash_reports(created_at DESC);

-- Enable RLS
ALTER TABLE public.app_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.performance_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crash_reports ENABLE ROW LEVEL SECURITY;

-- RLS Policies - Allow authenticated users to insert their own logs
-- Admins can read all logs (implement admin check via custom claim or role)

CREATE POLICY "Users can insert their own logs"
    ON public.app_logs FOR INSERT
    WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

CREATE POLICY "Users can insert their own analytics"
    ON public.analytics_events FOR INSERT
    WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

CREATE POLICY "Users can insert their own metrics"
    ON public.performance_metrics FOR INSERT
    WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

CREATE POLICY "Users can insert their own crash reports"
    ON public.crash_reports FOR INSERT
    WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

-- Service role can do everything (for edge functions)
CREATE POLICY "Service role full access to logs"
    ON public.app_logs FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role');

CREATE POLICY "Service role full access to analytics"
    ON public.analytics_events FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role');

CREATE POLICY "Service role full access to metrics"
    ON public.performance_metrics FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role');

CREATE POLICY "Service role full access to crash reports"
    ON public.crash_reports FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role');

-- ============================================
-- Helper functions for observability
-- ============================================

-- Function to batch insert logs (for efficiency)
CREATE OR REPLACE FUNCTION public.batch_insert_logs(
    p_logs JSONB
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_count INTEGER := 0;
    v_log JSONB;
BEGIN
    FOR v_log IN SELECT * FROM jsonb_array_elements(p_logs)
    LOOP
        INSERT INTO public.app_logs (
            user_id,
            session_id,
            level,
            service,
            operation,
            message,
            data,
            error_name,
            error_message,
            error_stack,
            device_info,
            app_version,
            created_at
        ) VALUES (
            auth.uid(),
            v_log->>'session_id',
            v_log->>'level',
            v_log->>'service',
            v_log->>'operation',
            v_log->>'message',
            COALESCE(v_log->'data', '{}'),
            v_log->'error'->>'name',
            v_log->'error'->>'message',
            v_log->'error'->>'stack',
            COALESCE(v_log->'device_info', '{}'),
            v_log->>'app_version',
            COALESCE((v_log->>'timestamp')::TIMESTAMPTZ, NOW())
        );
        v_count := v_count + 1;
    END LOOP;

    RETURN v_count;
END;
$$;

-- Function to insert analytics event
CREATE OR REPLACE FUNCTION public.track_event(
    p_event_name TEXT,
    p_event_category TEXT DEFAULT NULL,
    p_event_data JSONB DEFAULT '{}',
    p_screen_name TEXT DEFAULT NULL,
    p_session_id TEXT DEFAULT NULL,
    p_device_info JSONB DEFAULT '{}',
    p_app_version TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_id UUID;
BEGIN
    INSERT INTO public.analytics_events (
        user_id,
        session_id,
        event_name,
        event_category,
        event_data,
        screen_name,
        device_info,
        app_version
    ) VALUES (
        auth.uid(),
        p_session_id,
        p_event_name,
        p_event_category,
        p_event_data,
        p_screen_name,
        p_device_info,
        p_app_version
    )
    RETURNING id INTO v_id;

    RETURN v_id;
END;
$$;

-- Function to record performance metric
CREATE OR REPLACE FUNCTION public.record_metric(
    p_metric_name TEXT,
    p_metric_value NUMERIC,
    p_metric_unit TEXT DEFAULT NULL,
    p_context JSONB DEFAULT '{}',
    p_session_id TEXT DEFAULT NULL,
    p_device_info JSONB DEFAULT '{}',
    p_app_version TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_id UUID;
BEGIN
    INSERT INTO public.performance_metrics (
        user_id,
        session_id,
        metric_name,
        metric_value,
        metric_unit,
        context,
        device_info,
        app_version
    ) VALUES (
        auth.uid(),
        p_session_id,
        p_metric_name,
        p_metric_value,
        p_metric_unit,
        p_context,
        p_device_info,
        p_app_version
    )
    RETURNING id INTO v_id;

    RETURN v_id;
END;
$$;

-- Function to report crash
CREATE OR REPLACE FUNCTION public.report_crash(
    p_error_type TEXT,
    p_error_message TEXT,
    p_error_stack TEXT DEFAULT NULL,
    p_component_stack TEXT DEFAULT NULL,
    p_breadcrumbs JSONB DEFAULT '[]',
    p_is_fatal BOOLEAN DEFAULT FALSE,
    p_session_id TEXT DEFAULT NULL,
    p_device_info JSONB DEFAULT '{}',
    p_app_version TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_id UUID;
BEGIN
    INSERT INTO public.crash_reports (
        user_id,
        session_id,
        error_type,
        error_message,
        error_stack,
        component_stack,
        breadcrumbs,
        is_fatal,
        device_info,
        app_version
    ) VALUES (
        auth.uid(),
        p_session_id,
        p_error_type,
        p_error_message,
        p_error_stack,
        p_component_stack,
        p_breadcrumbs,
        p_is_fatal,
        p_device_info,
        p_app_version
    )
    RETURNING id INTO v_id;

    RETURN v_id;
END;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.batch_insert_logs(JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.track_event(TEXT, TEXT, JSONB, TEXT, TEXT, JSONB, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_metric(TEXT, NUMERIC, TEXT, JSONB, TEXT, JSONB, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.report_crash(TEXT, TEXT, TEXT, TEXT, JSONB, BOOLEAN, TEXT, JSONB, TEXT) TO authenticated;

-- Also allow anon for pre-auth logging
GRANT EXECUTE ON FUNCTION public.batch_insert_logs(JSONB) TO anon;
GRANT EXECUTE ON FUNCTION public.track_event(TEXT, TEXT, JSONB, TEXT, TEXT, JSONB, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.record_metric(TEXT, NUMERIC, TEXT, JSONB, TEXT, JSONB, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.report_crash(TEXT, TEXT, TEXT, TEXT, JSONB, BOOLEAN, TEXT, JSONB, TEXT) TO anon;

-- Comments
COMMENT ON TABLE public.app_logs IS 'Client-side application logs for debugging and monitoring';
COMMENT ON TABLE public.analytics_events IS 'User behavior analytics events';
COMMENT ON TABLE public.performance_metrics IS 'Performance metrics from the mobile app';
COMMENT ON TABLE public.crash_reports IS 'Crash reports and error boundaries';
COMMENT ON FUNCTION public.batch_insert_logs IS 'Batch insert logs for efficiency';
COMMENT ON FUNCTION public.track_event IS 'Track an analytics event';
COMMENT ON FUNCTION public.record_metric IS 'Record a performance metric';
COMMENT ON FUNCTION public.report_crash IS 'Report a crash or fatal error';
