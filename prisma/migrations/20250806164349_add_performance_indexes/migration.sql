-- Performance Indexes for Science Bowl Application
-- These indexes improve query performance for common operations

-- User lookups
CREATE INDEX IF NOT EXISTS idx_users_auth0_sub ON "User"(auth0_sub) WHERE auth0_sub IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_users_email ON "User"(email);

-- Question queries
CREATE INDEX IF NOT EXISTS idx_questions_category ON "Question"(category_id);
CREATE INDEX IF NOT EXISTS idx_questions_difficulty ON "Question"(difficulty);
CREATE INDEX IF NOT EXISTS idx_questions_type ON "Question"(question_type);
CREATE INDEX IF NOT EXISTS idx_questions_level ON "Question"(school_level) WHERE school_level IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_questions_category_difficulty ON "Question"(category_id, difficulty);

-- Practice session queries
CREATE INDEX IF NOT EXISTS idx_practice_sessions_user ON "PracticeSession"(user_id);
CREATE INDEX IF NOT EXISTS idx_practice_sessions_status ON "PracticeSession"(status);
CREATE INDEX IF NOT EXISTS idx_practice_sessions_user_status ON "PracticeSession"(user_id, status);
CREATE INDEX IF NOT EXISTS idx_practice_sessions_created ON "PracticeSession"(created_at DESC);

-- Answer attempts for analytics
CREATE INDEX IF NOT EXISTS idx_answer_attempts_user ON "AnswerAttempt"(user_id);
CREATE INDEX IF NOT EXISTS idx_answer_attempts_session ON "AnswerAttempt"(session_id);
CREATE INDEX IF NOT EXISTS idx_answer_attempts_question ON "AnswerAttempt"(question_id);
CREATE INDEX IF NOT EXISTS idx_answer_attempts_user_correct ON "AnswerAttempt"(user_id, is_correct);
CREATE INDEX IF NOT EXISTS idx_answer_attempts_timestamp ON "AnswerAttempt"(attempted_at DESC);

-- Question difficulty for IRT
CREATE INDEX IF NOT EXISTS idx_question_difficulty_response_count ON "QuestionDifficulty"(response_count);
CREATE INDEX IF NOT EXISTS idx_question_difficulty_calibration ON "QuestionDifficulty"(calibration_status, last_calibrated);

-- Adaptive learning
CREATE INDEX IF NOT EXISTS idx_adaptive_responses_user ON "AdaptiveResponse"(user_id);
CREATE INDEX IF NOT EXISTS idx_adaptive_responses_session ON "AdaptiveResponse"(session_id);
CREATE INDEX IF NOT EXISTS idx_adaptive_responses_question ON "AdaptiveResponse"(question_id);
CREATE INDEX IF NOT EXISTS idx_adaptive_user_states_user ON "AdaptiveUserState"(user_id);

-- Team features
CREATE INDEX IF NOT EXISTS idx_team_members_user ON "TeamMember"(user_id);
CREATE INDEX IF NOT EXISTS idx_team_members_team ON "TeamMember"(team_id);
CREATE INDEX IF NOT EXISTS idx_team_members_team_role ON "TeamMember"(team_id, role);
CREATE INDEX IF NOT EXISTS idx_team_invitations_email ON "TeamInvitation"(email);
CREATE INDEX IF NOT EXISTS idx_team_invitations_token ON "TeamInvitation"(invitation_token);
CREATE INDEX IF NOT EXISTS idx_team_invitations_status ON "TeamInvitation"(status);

-- Assignments
CREATE INDEX IF NOT EXISTS idx_assignments_team ON "Assignment"(team_id);
CREATE INDEX IF NOT EXISTS idx_assignments_status ON "Assignment"(status);
CREATE INDEX IF NOT EXISTS idx_assignments_due_date ON "Assignment"(due_date) WHERE due_date IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_assignment_submissions_user ON "AssignmentSubmission"(user_id);
CREATE INDEX IF NOT EXISTS idx_assignment_submissions_assignment ON "AssignmentSubmission"(assignment_id);

-- User analytics aggregation
CREATE INDEX IF NOT EXISTS idx_user_analytics_user_date ON "UserAnalytics"(user_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_category_analytics_user_category ON "CategoryAnalytics"(user_id, category_id);

-- Text search indexes for questions (PostgreSQL specific)
CREATE INDEX IF NOT EXISTS idx_questions_prompt_search ON "Question" USING gin(to_tsvector('english', prompt));
CREATE INDEX IF NOT EXISTS idx_questions_answer_search ON "Question" USING gin(to_tsvector('english', answer));

-- Partial indexes for common filtered queries
CREATE INDEX IF NOT EXISTS idx_active_sessions ON "PracticeSession"(user_id, created_at DESC) WHERE status = 'ACTIVE';
CREATE INDEX IF NOT EXISTS idx_pending_invitations ON "TeamInvitation"(team_id, created_at DESC) WHERE status = 'PENDING';
CREATE INDEX IF NOT EXISTS idx_published_assignments ON "Assignment"(team_id, due_date) WHERE status = 'PUBLISHED';

-- Composite indexes for join operations
CREATE INDEX IF NOT EXISTS idx_attempts_composite ON "AnswerAttempt"(user_id, question_id, is_correct, attempted_at DESC);
CREATE INDEX IF NOT EXISTS idx_adaptive_composite ON "AdaptiveResponse"(user_id, question_id, is_correct, responded_at DESC);