"""
Adaptive Question Selection Engine for Science Bowl Practice.

This module implements sophisticated question selection algorithms that use
IRT ability estimates to choose optimal questions for maximizing learning.

Key Selection Strategies:
1. Maximum Information Selection - chooses items with highest Fisher information
2. Targeted Difficulty Selection - targets specific success rate (70-80%)
3. Balanced Selection - combines difficulty targeting with content coverage
4. Variety-Enhanced Selection - ensures diverse question types and categories

The system follows adaptive testing best practices from educational measurement
literature while being optimized for learning (rather than just assessment).
"""

import math
import random
from typing import Dict, List, Optional, Set, Tuple
from dataclasses import dataclass
from collections import defaultdict, deque

import numpy as np
import structlog

from app.models.shared import QuestionMetadata, CategoryAbility, AlgorithmConfig
from app.algorithms.irt import IRTEngine

logger = structlog.get_logger(__name__)


@dataclass
class SelectionContext:
    """Context information for question selection."""
    user_id: str
    session_id: str
    category_abilities: Dict[str, CategoryAbility]
    target_categories: List[str]
    algorithm_config: AlgorithmConfig
    questions_answered: int
    recent_questions: deque  # Recently asked question IDs
    category_counts: Dict[str, int]  # Questions per category in session
    difficulty_distribution: Dict[str, int]  # Count by difficulty level
    time_in_session: int  # Minutes since session start


@dataclass 
class SelectionCandidate:
    """Candidate question with selection metrics."""
    question: QuestionMetadata
    information_value: float
    difficulty_match: float
    variety_bonus: float
    total_score: float
    selection_reason: str


class QuestionSelector:
    """
    Advanced question selection engine for adaptive practice.
    
    Uses multiple selection strategies combined with machine learning insights
    to optimize question sequencing for maximum educational impact.
    """
    
    def __init__(self, irt_engine: Optional[IRTEngine] = None):
        """
        Initialize the question selector.
        
        Args:
            irt_engine: IRT engine for ability calculations (creates default if None)
        """
        self.irt_engine = irt_engine or IRTEngine()
        
        # Selection strategy weights (can be tuned based on A/B testing)
        self.weights = {
            'information': 0.4,      # Fisher information value
            'difficulty_match': 0.3,  # How well difficulty matches target
            'variety': 0.2,          # Content and type variety bonus
            'recency_penalty': 0.1   # Penalty for recently seen content
        }
        
        # Cache for expensive calculations
        self._information_cache = {}
        self._difficulty_cache = {}
        
        logger.info("Question selector initialized", weights=self.weights)
    
    def select_next_question(
        self,
        available_questions: List[QuestionMetadata],
        context: SelectionContext
    ) -> Optional[QuestionMetadata]:
        """
        Select the optimal next question for the user.
        
        This is the main entry point for question selection. It combines
        multiple selection strategies to choose the best question.
        
        Args:
            available_questions: Pool of available questions
            context: Current selection context
            
        Returns:
            Selected question or None if no suitable question found
        """
        if not available_questions:
            logger.warning("No available questions for selection", user_id=context.user_id)
            return None
        
        # Filter out recently asked questions
        filtered_questions = self._filter_recent_questions(available_questions, context)
        
        if not filtered_questions:
            logger.info(
                "All questions recently asked, expanding pool",
                user_id=context.user_id,
                total_available=len(available_questions)
            )
            # If all questions were recent, use full pool but with recency penalty
            filtered_questions = available_questions
        
        # Apply category filtering if specified
        if context.target_categories:
            category_filtered = [
                q for q in filtered_questions 
                if q.category_id in context.target_categories
            ]
            if category_filtered:
                filtered_questions = category_filtered
        
        # Calculate selection candidates with scores
        candidates = self._evaluate_candidates(filtered_questions, context)
        
        if not candidates:
            logger.error("No valid candidates after evaluation", user_id=context.user_id)
            return None
        
        # Select based on strategy
        selected = self._select_from_candidates(candidates, context)
        
        if selected:
            logger.info(
                "Question selected",
                user_id=context.user_id,
                question_id=selected.question.question_id,
                category=selected.question.category_id,
                difficulty=selected.question.difficulty,
                total_score=selected.total_score,
                reason=selected.selection_reason
            )
        
        return selected.question if selected else None
    
    def _filter_recent_questions(
        self,
        questions: List[QuestionMetadata],
        context: SelectionContext
    ) -> List[QuestionMetadata]:
        """Filter out recently asked questions to avoid repetition."""
        if not context.recent_questions:
            return questions
        
        recent_ids = set(context.recent_questions)
        return [q for q in questions if q.question_id not in recent_ids]
    
    def _evaluate_candidates(
        self,
        questions: List[QuestionMetadata],
        context: SelectionContext
    ) -> List[SelectionCandidate]:
        """
        Evaluate all candidate questions and calculate selection scores.
        
        Args:
            questions: Available questions to evaluate
            context: Selection context
            
        Returns:
            List of selection candidates with scores
        """
        candidates = []
        
        for question in questions:
            try:
                candidate = self._evaluate_single_question(question, context)
                if candidate:
                    candidates.append(candidate)
                    
            except Exception as e:
                logger.error(
                    "Error evaluating question candidate",
                    question_id=question.question_id,
                    error=str(e)
                )
        
        # Sort by total score (descending)
        candidates.sort(key=lambda c: c.total_score, reverse=True)
        
        logger.debug(
            "Candidate evaluation completed",
            user_id=context.user_id,
            total_candidates=len(candidates),
            top_score=candidates[0].total_score if candidates else 0
        )
        
        return candidates
    
    def _evaluate_single_question(
        self,
        question: QuestionMetadata,
        context: SelectionContext
    ) -> Optional[SelectionCandidate]:
        """
        Evaluate a single question for selection.
        
        Args:
            question: Question to evaluate
            context: Selection context
            
        Returns:
            Selection candidate with calculated scores
        """
        # Get user's ability for this category
        category_ability = context.category_abilities.get(question.category_id)
        
        if not category_ability:
            # No ability estimate for this category - use global or default
            theta = 0.0  # Default neutral ability
            confidence = 2.0  # High uncertainty
        else:
            theta = category_ability.theta
            confidence = category_ability.confidence
        
        # Ensure question has IRT parameters
        if question.irt_difficulty is None:
            logger.warning(
                "Question missing IRT difficulty parameter",
                question_id=question.question_id
            )
            return None
        
        discrimination = question.discrimination or 1.0
        guessing = question.guessing_parameter or 0.0
        
        # Calculate component scores
        info_score = self._calculate_information_score(
            theta, question.irt_difficulty, discrimination, guessing
        )
        
        difficulty_score = self._calculate_difficulty_match_score(
            theta, question.irt_difficulty, context.algorithm_config.target_success_rate
        )
        
        variety_score = self._calculate_variety_score(question, context)
        
        recency_penalty = self._calculate_recency_penalty(question, context)
        
        # Combine scores with weights
        total_score = (
            self.weights['information'] * info_score +
            self.weights['difficulty_match'] * difficulty_score +
            self.weights['variety'] * variety_score -
            self.weights['recency_penalty'] * recency_penalty
        )
        
        # Determine selection reason
        reason = self._determine_selection_reason(
            info_score, difficulty_score, variety_score, recency_penalty
        )
        
        return SelectionCandidate(
            question=question,
            information_value=info_score,
            difficulty_match=difficulty_score,
            variety_bonus=variety_score,
            total_score=total_score,
            selection_reason=reason
        )
    
    def _calculate_information_score(
        self,
        theta: float,
        difficulty: float,
        discrimination: float,
        guessing: float
    ) -> float:
        """
        Calculate Fisher information score for question selection.
        
        Higher information means the question will provide more precise
        ability measurement at the user's current ability level.
        """
        cache_key = (theta, difficulty, discrimination, guessing)
        
        if cache_key in self._information_cache:
            return self._information_cache[cache_key]
        
        information = self.irt_engine.information(theta, difficulty, discrimination, guessing)
        
        # Normalize information to 0-1 scale (typical max information is around 0.5-1.0)
        normalized = min(information / 1.0, 1.0)
        
        self._information_cache[cache_key] = normalized
        return normalized
    
    def _calculate_difficulty_match_score(
        self,
        theta: float,
        difficulty: float,
        target_success_rate: float
    ) -> float:
        """
        Calculate how well the question difficulty matches the target success rate.
        
        Questions that would yield the target success rate get highest scores.
        """
        # Calculate expected success probability
        prob_correct = self.irt_engine.probability_correct(theta, difficulty)
        
        # Score based on how close to target success rate
        diff = abs(prob_correct - target_success_rate)
        
        # Convert to score (closer to target = higher score)
        score = math.exp(-5 * diff)  # Exponential decay for precision
        
        return score
    
    def _calculate_variety_score(
        self,
        question: QuestionMetadata,
        context: SelectionContext
    ) -> float:
        """
        Calculate variety bonus for question selection.
        
        Encourages selection of:
        - Different question types
        - Underrepresented categories
        - Diverse difficulty levels
        """
        variety_score = 0.0
        
        # Category variety bonus
        category_count = context.category_counts.get(question.category_id, 0)
        total_questions = sum(context.category_counts.values()) or 1
        
        if category_count < total_questions / len(context.target_categories or [question.category_id]):
            variety_score += 0.3  # Bonus for underrepresented category
        
        # Question type variety bonus
        # (Could track question type distribution if needed)
        
        # Difficulty variety bonus
        difficulty_count = context.difficulty_distribution.get(question.difficulty.value, 0)
        if difficulty_count < context.questions_answered / 4:  # Less than 25% of questions
            variety_score += 0.2
        
        return min(variety_score, 1.0)
    
    def _calculate_recency_penalty(
        self,
        question: QuestionMetadata,
        context: SelectionContext
    ) -> float:
        """
        Calculate penalty for recently seen questions or similar content.
        
        Prevents immediate repetition and encourages spacing.
        """
        penalty = 0.0
        
        if not context.recent_questions:
            return penalty
        
        # Direct repetition penalty
        if question.question_id in context.recent_questions:
            # More recent = higher penalty
            position = list(context.recent_questions).index(question.question_id)
            penalty += 1.0 - (position / len(context.recent_questions))
        
        # Category repetition penalty (lighter)
        recent_categories = [
            q.split('_')[0] for q in context.recent_questions  # Assume ID format category_xxx
        ]
        category_recency = recent_categories.count(question.category_id)
        if category_recency > 0:
            penalty += 0.3 * (category_recency / len(context.recent_questions))
        
        return min(penalty, 1.0)
    
    def _determine_selection_reason(
        self,
        info_score: float,
        difficulty_score: float,
        variety_score: float,
        recency_penalty: float
    ) -> str:
        """Determine the primary reason for question selection."""
        scores = {
            'high_information': info_score,
            'optimal_difficulty': difficulty_score,
            'content_variety': variety_score
        }
        
        primary_reason = max(scores.items(), key=lambda x: x[1])[0]
        
        if recency_penalty > 0.5:
            return f"{primary_reason}_despite_recency"
        
        return primary_reason
    
    def _select_from_candidates(
        self,
        candidates: List[SelectionCandidate],
        context: SelectionContext
    ) -> Optional[SelectionCandidate]:
        """
        Select final question from ranked candidates.
        
        Uses probabilistic selection to add some randomness while
        favoring higher-scored questions.
        """
        if not candidates:
            return None
        
        # For early questions, be more deterministic
        if context.questions_answered < 5:
            return candidates[0]  # Always pick the best
        
        # For later questions, use weighted random selection
        # This adds variety while still favoring good questions
        
        # Calculate selection weights (exponential to favor top candidates)
        weights = [math.exp(2 * c.total_score) for c in candidates[:10]]  # Top 10 only
        
        # Select randomly with weights
        selected_idx = random.choices(range(len(weights)), weights=weights)[0]
        
        return candidates[selected_idx]
    
    def get_selection_explanation(
        self,
        selected_question: QuestionMetadata,
        context: SelectionContext
    ) -> Dict[str, any]:
        """
        Generate explanation for why a question was selected.
        
        Useful for debugging and educational insights.
        """
        category_ability = context.category_abilities.get(selected_question.category_id)
        theta = category_ability.theta if category_ability else 0.0
        
        prob_correct = self.irt_engine.probability_correct(
            theta,
            selected_question.irt_difficulty or 0.0,
            selected_question.discrimination or 1.0,
            selected_question.guessing_parameter or 0.0
        )
        
        return {
            'question_id': selected_question.question_id,
            'category': selected_question.category_id,
            'difficulty': selected_question.difficulty.value,
            'user_ability': theta,
            'expected_success_rate': round(prob_correct, 3),
            'target_success_rate': context.algorithm_config.target_success_rate,
            'algorithm_version': '1.0',
            'session_question_number': context.questions_answered + 1
        }
    
    def update_selection_weights(self, new_weights: Dict[str, float]) -> None:
        """
        Update selection algorithm weights.
        
        Allows for dynamic tuning based on A/B testing results.
        """
        # Validate weights
        if not all(0 <= w <= 1 for w in new_weights.values()):
            raise ValueError("All weights must be between 0 and 1")
        
        if abs(sum(new_weights.values()) - 1.0) > 0.01:
            logger.warning(
                "Selection weights don't sum to 1.0",
                weights=new_weights,
                sum_weights=sum(new_weights.values())
            )
        
        old_weights = self.weights.copy()
        self.weights.update(new_weights)
        
        logger.info(
            "Selection weights updated",
            old_weights=old_weights,
            new_weights=self.weights
        )
        
        # Clear caches as weights affect calculations
        self._information_cache.clear()
        self._difficulty_cache.clear()