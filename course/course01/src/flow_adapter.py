import json
import logging
import subprocess
import os
import asyncio
from typing import Dict, Any, Optional
from pathlib import Path

logger = logging.getLogger(__name__)

class FlowAdapter:
    """
    Adapter that maps external API requests to PromptFlow inputs/outputs
    and handles response validation and fallback logic.
    """
    
    def __init__(self):
        self.flow_path = Path(__file__).parent.parent / "flow"
        self.flow_dag_path = self.flow_path / "flow.dag.yaml"
        
        if not self.flow_dag_path.exists():
            raise FileNotFoundError(f"Flow definition not found at {self.flow_dag_path}")
    
    async def execute_flow(self, ticket_text: str) -> Dict[str, Any]:
        """
        Execute the PromptFlow with the given ticket text.
        Uses subprocess to call PromptFlow CLI as it's more stable than programmatic execution.
        """
        try:
            logger.info("Executing PromptFlow via CLI")
            
            # Prepare flow inputs
            inputs = self.prepare_flow_inputs(ticket_text)
            inputs_json = json.dumps(inputs)
            
            # Execute PromptFlow via CLI
            cmd = [
                "pf", "flow", "test", 
                "-f", str(self.flow_dag_path),
                "--inputs", inputs_json
            ]
            
            logger.debug(f"Running command: {' '.join(cmd)}")
            
            # Run in async subprocess
            process = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
                cwd=str(self.flow_path)
            )
            
            stdout, stderr = await process.communicate()
            
            if process.returncode != 0:
                logger.error(f"PromptFlow execution failed: {stderr.decode()}")
                return self._get_fallback_flow_output(f"CLI execution failed: {stderr.decode()}")
            
            # Parse stdout for flow output
            output_text = stdout.decode().strip()
            logger.debug(f"Flow output: {output_text}")
            
            # Try to parse JSON output from the last line (common PromptFlow pattern)
            lines = output_text.split('\n')
            for line in reversed(lines):
                if line.strip().startswith('{') and line.strip().endswith('}'):
                    try:
                        return json.loads(line.strip())
                    except json.JSONDecodeError:
                        continue
            
            # If no JSON found, return fallback
            return self._get_fallback_flow_output("No valid JSON output found")
            
        except Exception as e:
            logger.error(f"Flow execution error: {str(e)}")
            return self._get_fallback_flow_output(str(e))
    
    def _get_fallback_flow_output(self, error_message: str) -> Dict[str, Any]:
        """Generate fallback flow output"""
        logger.warning(f"Using fallback flow output: {error_message}")
        return {
            "category": "unknown",
            "priority": "medium"
        }
    
    @staticmethod
    def prepare_flow_inputs(ticket_text: str) -> Dict[str, Any]:
        """
        Convert external request to flow input format.
        Based on flow.dag.yaml: inputs.ticket_text
        """
        return {
            "ticket_text": ticket_text
        }
    
    @staticmethod
    def parse_flow_outputs(flow_result: Dict[str, Any]) -> TriageResult:
        """
        Parse PromptFlow output and apply validation/fallback logic.
        Based on flow.dag.yaml: outputs.category and outputs.priority
        """
        try:
            # Extract category and priority from flow output
            category = flow_result.get("category", "").strip()
            priority = flow_result.get("priority", "").strip()
            
            # Validate category
            valid_categories = ["Billing", "Technical", "Account", "Access"]
            if category not in valid_categories:
                logger.warning(f"Invalid category '{category}', using fallback")
                category = "unknown"
            
            # Validate priority
            valid_priorities = ["High", "Medium", "Low"]
            if priority not in valid_priorities:
                logger.warning(f"Invalid priority '{priority}', using fallback")
                priority = "medium"
            
            return TriageResult(
                category=category,
                priority=priority,
                raw_output=flow_result,
                success=True
            )
            
        except Exception as e:
            logger.error(f"Error parsing flow outputs: {e}")
            return FlowAdapter._get_fallback_result(str(e))
    
    @staticmethod
    def parse_llm_json_output(llm_output: str) -> TriageResult:
        """
        Parse JSON output from LLM response and apply validation.
        This handles cases where we get raw LLM output instead of structured flow output.
        """
        try:
            # Try to parse JSON from LLM output
            if isinstance(llm_output, str):
                parsed = json.loads(llm_output.strip())
            else:
                parsed = llm_output
                
            category = parsed.get("category", "").strip()
            priority = parsed.get("priority", "").strip()
            
            # Validate and apply fallbacks
            valid_categories = ["Billing", "Technical", "Account", "Access"]
            if category not in valid_categories:
                logger.warning(f"Invalid category '{category}', using fallback")
                category = "unknown"
            
            valid_priorities = ["High", "Medium", "Low"]  
            if priority not in valid_priorities:
                logger.warning(f"Invalid priority '{priority}', using fallback")
                priority = "medium"
                
            return TriageResult(
                category=category,
                priority=priority,
                raw_output=parsed,
                success=True
            )
            
        except json.JSONDecodeError as e:
            logger.error(f"Invalid JSON in LLM output: {e}")
            return FlowAdapter._get_fallback_result(f"JSON parsing error: {e}")
        except Exception as e:
            logger.error(f"Error parsing LLM output: {e}")
            return FlowAdapter._get_fallback_result(str(e))
    
    @staticmethod
    def _get_fallback_result(error_message: str) -> TriageResult:
        """
        Return deterministic fallback result when parsing fails.
        """
        return TriageResult(
            category="unknown",
            priority="medium", 
            raw_output=None,
            success=False,
            error_message=error_message
        )