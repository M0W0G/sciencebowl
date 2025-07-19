"""
Item Response Theory (IRT) Engine for Adaptive Practice.

This module implements the 3-Parameter Logistic (3PL) IRT model with Bayesian
ability estimation. The implementation follows Lord & Novick (1968) and 
Embretson & Reise (2000) for psychometric theory.

The 3PL model: P(θ) = c + (1-c) / (1 + exp(-a(θ-b)))
Where:
- θ (theta): Person ability parameter
- a: Item discrimination parameter  
- b: Item difficulty parameter
- c: Pseudo-guessing parameter

Key Features:
- Bayesian ability estimation with informative priors
- Maximum likelihood estimation with Newton-Raphson optimization
- Fisher information-based confidence intervals
- Multi-dimensional ability modeling across categories
- Robust handling of extreme responses and edge cases
"""

import math
import warnings
from typing import Dict, List, Optional, Tuple

import numpy as np
import structlog
from scipy import optimize
from scipy.stats import norm

logger = structlog.get_logger(__name__)


class IRTValidationError(Exception):
    """Custom exception for IRT parameter validation errors."""
    pass


class IRTEngine:
    """
    Advanced Item Response Theory engine for adaptive ability estimation.
    
    This class implements the 3-Parameter Logistic model with Bayesian
    updating for real-time ability estimation in educational assessment.
    """
    
    def __init__(
        self,
        prior_mean: float = 0.0,
        prior_std: float = 1.0,
        max_iterations: int = 100,
        convergence_threshold: float = 1e-6,
        theta_bounds: Tuple[float, float] = (-4.0, 4.0)
    ):
        """
        Initialize the IRT engine.
        
        Args:
            prior_mean: Prior mean for ability distribution (typically 0.0)
            prior_std: Prior standard deviation for ability distribution (typically 1.0)
            max_iterations: Maximum iterations for optimization
            convergence_threshold: Convergence criterion for optimization
            theta_bounds: Valid range for theta estimates
        """
        self.prior_mean = prior_mean
        self.prior_std = prior_std
        self.max_iterations = max_iterations
        self.convergence_threshold = convergence_threshold
        self.theta_bounds = theta_bounds
        
        # Validate initialization parameters
        self._validate_init_params()
        
        logger.info(
            "IRT Engine initialized",
            prior_mean=prior_mean,
            prior_std=prior_std,
            theta_bounds=theta_bounds
        )
    
    def _validate_init_params(self) -> None:
        """Validate initialization parameters."""
        if self.prior_std <= 0:
            raise IRTValidationError("Prior standard deviation must be positive")
        
        if self.theta_bounds[0] >= self.theta_bounds[1]:
            raise IRTValidationError("Invalid theta bounds: lower >= upper")
        
        if self.max_iterations <= 0:
            raise IRTValidationError("Max iterations must be positive")
        
        if self.convergence_threshold <= 0:
            raise IRTValidationError("Convergence threshold must be positive")
    
    def probability_correct(
        self,
        theta: float,
        difficulty: float,
        discrimination: float = 1.0,
        guessing: float = 0.0
    ) -> float:
        """
        Calculate probability of correct response using 3PL model.
        
        Formula: P(θ) = c + (1-c) / (1 + exp(-a(θ-b)))
        
        Args:
            theta: Person ability parameter
            difficulty: Item difficulty parameter (b)
            discrimination: Item discrimination parameter (a)
            guessing: Pseudo-guessing parameter (c)
            
        Returns:
            Probability of correct response (0 to 1)
        """
        # Parameter validation
        self._validate_item_params(difficulty, discrimination, guessing)
        
        # Handle extreme theta values to prevent overflow
        theta = np.clip(theta, self.theta_bounds[0], self.theta_bounds[1])
        
        # Calculate logistic function
        try:
            logit = discrimination * (theta - difficulty)
            
            # Prevent overflow in exp function
            if logit > 50:
                probability = 1.0
            elif logit < -50:
                probability = 0.0
            else:
                probability = 1.0 / (1.0 + math.exp(-logit))
            
            # Apply 3PL model
            return guessing + (1.0 - guessing) * probability
            
        except (OverflowError, ValueError) as e:
            logger.warning(
                "Numerical issue in probability calculation",
                theta=theta,
                difficulty=difficulty,
                discrimination=discrimination,
                error=str(e)
            )
            # Return reasonable default based on ability vs difficulty
            return 0.5 if theta == difficulty else (0.75 if theta > difficulty else 0.25)
    
    def information(
        self,
        theta: float,
        difficulty: float,
        discrimination: float = 1.0,
        guessing: float = 0.0
    ) -> float:
        """
        Calculate Fisher information for an item at given ability level.
        
        Information quantifies how much an item contributes to ability estimation
        precision. Higher information means more precise measurement.
        
        Args:
            theta: Person ability parameter
            difficulty: Item difficulty parameter
            discrimination: Item discrimination parameter
            guessing: Pseudo-guessing parameter
            
        Returns:
            Fisher information value (always non-negative)
        """
        self._validate_item_params(difficulty, discrimination, guessing)
        
        prob = self.probability_correct(theta, difficulty, discrimination, guessing)
        
        # Prevent division by zero
        if prob <= 0.001 or prob >= 0.999:
            return 0.0
        
        # 3PL information formula
        q = 1.0 - prob
        numerator = (discrimination ** 2) * q * ((prob - guessing) ** 2)
        denominator = prob * ((1.0 - guessing) ** 2)
        
        return numerator / denominator if denominator > 0 else 0.0
    
    def estimate_ability(
        self,
        responses: List[bool],
        difficulties: List[float],
        discriminations: Optional[List[float]] = None,
        guessing_params: Optional[List[float]] = None,
        initial_theta: Optional[float] = None
    ) -> Tuple[float, float]:
        """
        Estimate ability using Maximum Likelihood with Bayesian prior.
        
        Uses Newton-Raphson optimization for maximum a posteriori (MAP) estimation.
        
        Args:
            responses: List of response outcomes (True=correct, False=incorrect)
            difficulties: List of item difficulty parameters
            discriminations: List of discrimination parameters (default: all 1.0)
            guessing_params: List of guessing parameters (default: all 0.0)
            initial_theta: Starting value for optimization (default: prior mean)
            
        Returns:
            Tuple of (theta_estimate, standard_error)
        """
        n_items = len(responses)
        
        # Validate inputs
        if n_items == 0:
            return self.prior_mean, self.prior_std
        
        if len(difficulties) != n_items:
            raise IRTValidationError("Responses and difficulties must have same length")
        
        # Set defaults for optional parameters
        if discriminations is None:
            discriminations = [1.0] * n_items
        if guessing_params is None:
            guessing_params = [0.0] * n_items
        if initial_theta is None:
            initial_theta = self.prior_mean
        
        # Validate parameter lists
        if len(discriminations) != n_items or len(guessing_params) != n_items:
            raise IRTValidationError("All parameter lists must have same length")
        
        # For very few responses, use simplified estimation
        if n_items < 3:
            return self._simple_ability_estimate(responses, difficulties)
        
        # Define log-likelihood and derivative functions
        def log_likelihood_and_derivative(theta: float) -> Tuple[float, float]:
            """Calculate log-likelihood and its derivative for MAP estimation."""
            ll = 0.0  # log-likelihood
            dll = 0.0  # derivative of log-likelihood
            
            # Prior contribution (Bayesian)
            ll += norm.logpdf(theta, self.prior_mean, self.prior_std)
            dll += -(theta - self.prior_mean) / (self.prior_std ** 2)
            
            # Item response contributions
            for i, (response, b, a, c) in enumerate(
                zip(responses, difficulties, discriminations, guessing_params)
            ):
                prob = self.probability_correct(theta, b, a, c)
                
                # Prevent log(0) errors
                prob = np.clip(prob, 1e-10, 1 - 1e-10)
                
                if response:
                    ll += math.log(prob)
                    # Derivative for correct response
                    dll += (a * (1 - c) * math.exp(-a * (theta - b))) / \
                           (prob * (1 + math.exp(-a * (theta - b))))
                else:
                    ll += math.log(1 - prob)
                    # Derivative for incorrect response
                    dll -= (a * (1 - c) * math.exp(-a * (theta - b))) / \
                           ((1 - prob) * (1 + math.exp(-a * (theta - b))))
            
            return ll, dll
        
        # Newton-Raphson optimization
        theta = initial_theta
        
        for iteration in range(self.max_iterations):
            try:
                ll, dll = log_likelihood_and_derivative(theta)
                
                # Calculate second derivative (Fisher information + prior)
                info = sum(
                    self.information(theta, b, a, c)
                    for b, a, c in zip(difficulties, discriminations, guessing_params)
                )
                info += 1.0 / (self.prior_std ** 2)  # Prior information
                
                if info < 1e-10:  # Prevent division by very small numbers
                    break
                
                # Newton-Raphson update
                theta_new = theta + dll / info
                
                # Apply bounds
                theta_new = np.clip(theta_new, self.theta_bounds[0], self.theta_bounds[1])
                
                # Check convergence
                if abs(theta_new - theta) < self.convergence_threshold:
                    theta = theta_new
                    break
                
                theta = theta_new
                
            except (OverflowError, ValueError, ZeroDivisionError) as e:
                logger.warning(
                    "Numerical issue in ability estimation",
                    iteration=iteration,
                    theta=theta,
                    error=str(e)
                )
                break
        
        # Calculate standard error (inverse square root of information)
        total_info = sum(
            self.information(theta, b, a, c)
            for b, a, c in zip(difficulties, discriminations, guessing_params)
        )
        total_info += 1.0 / (self.prior_std ** 2)  # Add prior information
        
        standard_error = 1.0 / math.sqrt(total_info) if total_info > 0 else self.prior_std
        
        logger.debug(
            "Ability estimation completed",
            theta=theta,
            standard_error=standard_error,
            n_items=n_items,
            iterations=iteration + 1
        )
        
        return theta, standard_error
    
    def _simple_ability_estimate(
        self,
        responses: List[bool],
        difficulties: List[float]
    ) -> Tuple[float, float]:
        """
        Simple ability estimation for very few responses.
        
        Uses proportion correct with adjustment for item difficulties.
        """
        if not responses:
            return self.prior_mean, self.prior_std
        
        # Calculate raw proportion correct
        prop_correct = sum(responses) / len(responses)
        
        # Adjust for average difficulty
        avg_difficulty = sum(difficulties) / len(difficulties)
        
        # Simple linear adjustment (could be improved with empirical data)
        theta_estimate = self.prior_mean + (prop_correct - 0.5) * 2.0 - avg_difficulty * 0.5
        
        # Large standard error for few responses
        standard_error = self.prior_std / math.sqrt(len(responses))
        
        return (
            np.clip(theta_estimate, self.theta_bounds[0], self.theta_bounds[1]),
            min(standard_error, self.prior_std * 2)
        )
    
    def update_ability_bayesian(
        self,
        current_theta: float,
        current_se: float,
        new_response: bool,
        item_difficulty: float,
        discrimination: float = 1.0,
        guessing: float = 0.0
    ) -> Tuple[float, float]:
        """
        Update ability estimate with single new response using Bayesian updating.
        
        This is more efficient than re-estimating from all responses for
        real-time adaptive testing.
        
        Args:
            current_theta: Current ability estimate
            current_se: Current standard error
            new_response: New response (True=correct, False=incorrect)
            item_difficulty: Difficulty of the new item
            discrimination: Discrimination of the new item
            guessing: Guessing parameter of the new item
            
        Returns:
            Tuple of (updated_theta, updated_se)
        """
        self._validate_item_params(item_difficulty, discrimination, guessing)
        
        # Current information (inverse of variance)
        current_info = 1.0 / (current_se ** 2) if current_se > 0 else 0.0
        
        # Information from new item
        new_info = self.information(current_theta, item_difficulty, discrimination, guessing)
        
        # Total information after update
        total_info = current_info + new_info
        
        if total_info <= 0:
            return current_theta, current_se
        
        # Weight for current estimate
        weight_current = current_info / total_info
        
        # Calculate likelihood contribution from new response
        prob = self.probability_correct(current_theta, item_difficulty, discrimination, guessing)
        
        # Likelihood-based adjustment (simplified)
        if new_response:
            # Correct response: adjust upward if probability was low
            adjustment = (1.0 - prob) * discrimination * 0.5
        else:
            # Incorrect response: adjust downward if probability was high
            adjustment = -prob * discrimination * 0.5
        
        # Bayesian update
        theta_likelihood = current_theta + adjustment
        updated_theta = weight_current * current_theta + (1 - weight_current) * theta_likelihood
        
        # Updated standard error
        updated_se = 1.0 / math.sqrt(total_info)
        
        # Apply bounds
        updated_theta = np.clip(updated_theta, self.theta_bounds[0], self.theta_bounds[1])
        
        logger.debug(
            "Bayesian ability update",
            old_theta=current_theta,
            new_theta=updated_theta,
            old_se=current_se,
            new_se=updated_se,
            response=new_response,
            item_difficulty=item_difficulty
        )
        
        return updated_theta, updated_se
    
    def _validate_item_params(
        self,
        difficulty: float,
        discrimination: float,
        guessing: float
    ) -> None:
        """Validate item parameters."""
        if not math.isfinite(difficulty):
            raise IRTValidationError("Difficulty must be finite")
        
        if discrimination <= 0 or not math.isfinite(discrimination):
            raise IRTValidationError("Discrimination must be positive and finite")
        
        if not 0 <= guessing < 1:
            raise IRTValidationError("Guessing parameter must be in [0, 1)")
        
        if discrimination > 5.0:
            warnings.warn(
                f"Very high discrimination parameter: {discrimination}. "
                "This may cause numerical instability."
            )
    
    def expected_score(
        self,
        theta: float,
        difficulties: List[float],
        discriminations: Optional[List[float]] = None,
        guessing_params: Optional[List[float]] = None
    ) -> float:
        """
        Calculate expected score for a set of items.
        
        Args:
            theta: Person ability parameter
            difficulties: List of item difficulties
            discriminations: List of discriminations (default: all 1.0)
            guessing_params: List of guessing parameters (default: all 0.0)
            
        Returns:
            Expected proportion correct (0 to 1)
        """
        if not difficulties:
            return 0.5
        
        n_items = len(difficulties)
        
        if discriminations is None:
            discriminations = [1.0] * n_items
        if guessing_params is None:
            guessing_params = [0.0] * n_items
        
        expected_correct = sum(
            self.probability_correct(theta, b, a, c)
            for b, a, c in zip(difficulties, discriminations, guessing_params)
        )
        
        return expected_correct / n_items
    
    def ability_confidence_interval(
        self,
        theta: float,
        standard_error: float,
        confidence_level: float = 0.95
    ) -> Tuple[float, float]:
        """
        Calculate confidence interval for ability estimate.
        
        Args:
            theta: Ability estimate
            standard_error: Standard error of estimate
            confidence_level: Confidence level (e.g., 0.95 for 95%)
            
        Returns:
            Tuple of (lower_bound, upper_bound)
        """
        if not 0 < confidence_level < 1:
            raise IRTValidationError("Confidence level must be between 0 and 1")
        
        # Critical value for normal distribution
        alpha = 1 - confidence_level
        z_critical = norm.ppf(1 - alpha / 2)
        
        margin = z_critical * standard_error
        
        lower_bound = max(theta - margin, self.theta_bounds[0])
        upper_bound = min(theta + margin, self.theta_bounds[1])
        
        return lower_bound, upper_bound