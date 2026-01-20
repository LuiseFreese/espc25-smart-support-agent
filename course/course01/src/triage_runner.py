import os
import json
import logging
from typing import Optional, Dict, Any
import asyncio
from pathlib import Path

from .contracts import TriageResult

logger = logging.getLogger(__name__)

class TriageRunner:
    """
    Core triage logic that executes the PromptFlow for ticket classification.
    Cloud-ready design - separates HTTP concerns from business logic.
    """
    
    def __init__(self):
        from .flow_adapter import FlowAdapter
        self.flow_adapter = FlowAdapter()
        self._validate_environment()
    
    def _validate_environment(self):
        """Validate required environment variables"""
        required_vars = [
            "AZURE_OPENAI_ENDPOINT",
            "AZURE_OPENAI_API_KEY", 
            "AZURE_OPENAI_DEPLOYMENT"
        ]
        
        missing_vars = [var for var in required_vars if not os.getenv(var)]
        if missing_vars:
            raise ValueError(f"Missing required environment variables: {missing_vars}")
        
        logger.info("Environment validation passed")
    
    async def run_triage(self, ticket_text: str) -> TriageResult:
        """
        Execute triage classification for a support ticket.
        
        Args:
            ticket_text: The support ticket content to classify
            
        Returns:
            TriageResult with category, priority and optional debug info
        """
        try:
            logger.info(f"Running triage for ticket: {ticket_text[:100]}...")
            
            # Execute the flow via adapter
            flow_result = await self.flow_adapter.execute_flow(ticket_text)
            
            if not flow_result:
                return self._fallback_result("Flow execution returned empty result")
            
            # Extract category and priority
            category = flow_result.get("category", "unknown")
            priority = flow_result.get("priority", "medium")
            
            # Validate outputs
            category = self._validate_category(category)
            priority = self._validate_priority(priority)
            
            # Include raw output if DEBUG_OUTPUT is enabled
            raw_output = None
            if os.getenv("DEBUG_OUTPUT", "false").lower() == "true":
                raw_output = flow_result
            
            return TriageResult(
                category=category,
                priority=priority,
                raw_output=raw_output,
                success=True
            )
            
        except Exception as e:
            logger.error(f"Triage execution failed: {str(e)}")
            return self._fallback_result(f"Execution error: {str(e)}")
    
    def _validate_category(self, category: str) -> str:
        """Validate and normalize category output"""
        valid_categories = ["Billing", "Technical", "Account", "Access"]
        
        if not category or category not in valid_categories:
            logger.warning(f"Invalid category '{category}', using fallback")
            return "unknown"
        
        return category
    
    def _validate_priority(self, priority: str) -> str:
        """Validate and normalize priority output"""
        valid_priorities = ["High", "Medium", "Low"]
        
        if not priority or priority not in valid_priorities:
            logger.warning(f"Invalid priority '{priority}', using fallback")
            return "medium"
        
        return priority
    
    def _fallback_result(self, error_message: str) -> TriageResult:
        """Generate deterministic fallback result"""
        logger.warning(f"Using fallback result: {error_message}")
        
        return TriageResult(
            category="unknown",
            priority="medium", 
            success=False,
            error_message=error_message
        )