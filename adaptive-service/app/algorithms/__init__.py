"""
Adaptive learning algorithms for the Science Bowl platform.

This package contains sophisticated mathematical models for:
- Item Response Theory (IRT) implementation
- Adaptive question selection strategies
- Ability estimation and calibration
- Performance prediction and analytics
"""

from .irt import IRTEngine
from .selection import QuestionSelector

__all__ = ["IRTEngine", "QuestionSelector"]