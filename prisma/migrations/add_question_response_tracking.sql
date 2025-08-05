-- Migration to add question response tracking for auto-calibration
-- This table stores individual responses for IRT calibration calculations

CREATE TABLE IF NOT EXISTS question_responses (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    is_correct BOOLEAN NOT NULL,
    user_ability FLOAT NOT NULL, -- User's theta at time of response
    response_time_ms INTEGER,
    session_type TEXT NOT NULL DEFAULT 'practice', -- 'practice', 'adaptive', 'assignment'
    session_id TEXT, -- Reference to practice/adaptive session
    responded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    
    -- Indexes for efficient queries
    CONSTRAINT idx_question_responses_question_id_responded_at 
        PRIMARY KEY (question_id, responded_at),
    INDEX idx_question_responses_user_id (user_id),
    INDEX idx_question_responses_responded_at (responded_at),
    INDEX idx_question_responses_user_ability (user_ability),
    INDEX idx_question_responses_session_type (session_type)
);

-- Update response_count triggers
CREATE OR REPLACE FUNCTION update_question_response_count()
RETURNS TRIGGER AS $$
BEGIN
    -- Update response count in question_difficulties
    UPDATE question_difficulties 
    SET response_count = response_count + 1,
        updated_at = NOW()
    WHERE question_id = NEW.question_id;
    
    -- If no difficulty record exists, create one with defaults
    INSERT INTO question_difficulties (
        question_id, 
        irt_difficulty, 
        discrimination_index, 
        guessing_parameter,
        response_count
    )
    SELECT 
        NEW.question_id,
        0.0, -- Default difficulty
        1.0, -- Default discrimination
        0.25, -- Default guessing for multiple choice
        1
    WHERE NOT EXISTS (
        SELECT 1 FROM question_difficulties WHERE question_id = NEW.question_id
    );
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for automatic response counting
DROP TRIGGER IF EXISTS trigger_update_question_response_count ON question_responses;
CREATE TRIGGER trigger_update_question_response_count
    AFTER INSERT ON question_responses
    FOR EACH ROW
    EXECUTE FUNCTION update_question_response_count();

-- Create indexes for calibration queries
CREATE INDEX IF NOT EXISTS idx_question_difficulties_response_count 
    ON question_difficulties(response_count);
CREATE INDEX IF NOT EXISTS idx_question_difficulties_last_calibrated 
    ON question_difficulties(last_calibrated);

-- Add calibration status tracking
ALTER TABLE question_difficulties 
ADD COLUMN IF NOT EXISTS calibration_status TEXT DEFAULT 'needs_calibration';

-- Update existing questions to have default difficulty parameters
INSERT INTO question_difficulties (question_id, irt_difficulty, discrimination_index, guessing_parameter, response_count, calibration_status)
SELECT 
    q.id,
    CASE q.difficulty
        WHEN 'EASY' THEN -1.0
        WHEN 'MEDIUM' THEN 0.0
        WHEN 'HARD' THEN 1.0
        WHEN 'VERY_HARD' THEN 2.0
        ELSE 0.0
    END as irt_difficulty,
    1.0 as discrimination_index,
    CASE 
        WHEN q.question_type = 'MULTIPLE_CHOICE' THEN 0.25
        ELSE 0.0
    END as guessing_parameter,
    0 as response_count,
    'needs_calibration' as calibration_status
FROM questions q
LEFT JOIN question_difficulties qd ON q.id = qd.question_id
WHERE qd.question_id IS NULL;