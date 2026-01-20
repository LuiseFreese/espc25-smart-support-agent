from pydantic import BaseModel, Field
from typing import Literal, Optional, Dict, Any

class TriageRequest(BaseModel):
    """Request model for triage endpoint"""
    ticketText: str = Field(..., min_length=1, description="The support ticket text to classify")

class TriageResponse(BaseModel):
    """Response model for triage endpoint"""
    category: Literal["Billing", "Technical", "Account", "Access", "unknown"] = Field(..., description="The classified category")
    priority: Literal["High", "Medium", "Low", "medium"] = Field(..., description="The classified priority")
    raw: Optional[Dict[str, Any]] = Field(None, description="Optional raw debug output")

class TriageResult(BaseModel):
    """Internal result model for triage processing"""
    category: str
    priority: str
    raw_output: Optional[Dict[str, Any]] = None
    success: bool = True
    error_message: Optional[str] = None