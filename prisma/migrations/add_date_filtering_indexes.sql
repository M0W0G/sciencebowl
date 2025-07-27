-- Add missing indexes for efficient date filtering in analytics

-- PracticeSession indexes for analytics queries
CREATE INDEX IF NOT EXISTS "practice_sessions_user_completed_at_idx" ON "practice_sessions"("user_id", "completed_at");
CREATE INDEX IF NOT EXISTS "practice_sessions_status_completed_at_idx" ON "practice_sessions"("status", "completed_at");
CREATE INDEX IF NOT EXISTS "practice_sessions_user_status_completed_idx" ON "practice_sessions"("user_id", "status", "completed_at");

-- CategoryAnalytics indexes for time-based queries
CREATE INDEX IF NOT EXISTS "category_analytics_last_practiced_idx" ON "category_analytics"("last_practiced");
CREATE INDEX IF NOT EXISTS "category_analytics_user_last_practiced_idx" ON "category_analytics"("user_id", "last_practiced");

-- AdaptiveResponse indexes for analytics
CREATE INDEX IF NOT EXISTS "adaptive_responses_user_responded_at_idx" ON "adaptive_responses"("user_id", "responded_at") 
WHERE EXISTS (SELECT 1 FROM "adaptive_sessions" WHERE "adaptive_sessions"."id" = "adaptive_responses"."session_id");

-- PointsTransaction indexes for analytics
CREATE INDEX IF NOT EXISTS "points_transactions_user_created_category_idx" ON "points_transactions"("user_id", "created_at", "category_id");

-- AssignmentSubmission indexes for analytics  
CREATE INDEX IF NOT EXISTS "assignment_submissions_user_submitted_at_idx" ON "assignment_submissions"("user_id", "submitted_at");