import os
import logging
from fastapi import FastAPI, HTTPException
from fastapi.responses import JSONResponse
import uvicorn
from dotenv import load_dotenv

from .contracts import TriageRequest, TriageResponse
from .triage_runner import TriageRunner

# Load environment variables
load_dotenv()

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize FastAPI app
app = FastAPI(
    title="Course 01 - Smart Support Triage API",
    description="Local HTTP endpoint for support ticket triage classification",
    version="1.0.0"
)

# Initialize triage runner
triage_runner = TriageRunner()

@app.get("/")
async def root():
    """Health check endpoint"""
    return {"message": "Course 01 Triage API is running"}

@app.post("/triage", response_model=TriageResponse)
async def classify_ticket(request: TriageRequest):
    """
    Classify a support ticket into category and priority.
    
    Args:
        request: TriageRequest containing ticketText
        
    Returns:
        TriageResponse with category, priority, and optional raw debug output
    """
    try:
        logger.info(f"Processing triage request for ticket: {request.ticketText[:50]}...")
        
        # Run triage classification
        result = await triage_runner.run_triage(request.ticketText)
        
        if not result.success:
            logger.error(f"Triage failed: {result.error_message}")
            raise HTTPException(status_code=500, detail=f"Triage processing failed: {result.error_message}")
        
        # Build response
        response = TriageResponse(
            category=result.category,
            priority=result.priority,
            raw=result.raw_output
        )
        
        logger.info(f"Triage completed - Category: {response.category}, Priority: {response.priority}")
        return response
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Unexpected error in triage endpoint: {str(e)}")
        raise HTTPException(status_code=500, detail="Internal server error")

@app.exception_handler(422)
async def validation_exception_handler(request, exc):
    """Handle validation errors with HTTP 400"""
    return JSONResponse(
        status_code=400,
        content={"detail": "Invalid request format", "errors": exc.errors()}
    )

def main():
    """Main entry point for local development"""
    port = int(os.getenv("PORT", 8080))
    host = os.getenv("HOST", "0.0.0.0")
    
    logger.info(f"Starting Course 01 Triage API on {host}:{port}")
    
    uvicorn.run(
        "server:app",
        host=host,
        port=port,
        reload=os.getenv("RELOAD", "true").lower() == "true",
        log_level="info"
    )

if __name__ == "__main__":
    main()
            logger.error(f"Triage failed: {result.error_message}")
            raise HTTPException(
                status_code=500, 
                detail=f"Triage processing failed: {result.error_message}"
            )
        
        # Prepare response
        include_debug = os.getenv("DEBUG_OUTPUT", "false").lower() == "true"
        response = TriageResponse(
            category=result.category,
            priority=result.priority,
            raw=result.raw_output if include_debug else None
        )
        
        logger.info(f"Triage completed: category={result.category}, priority={result.priority}")
        return response
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Unexpected error in triage endpoint: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@app.exception_handler(422)
async def validation_exception_handler(request, exc):
    """Handle validation errors with proper HTTP 400 response"""
    logger.warning(f"Validation error: {exc}")
    return JSONResponse(
        status_code=400,
        content={"detail": "Invalid request format. Please provide 'ticketText' field."}
    )

def main():
    """Main entry point for running the server locally"""
    port = int(os.getenv("PORT", 8080))
    host = os.getenv("HOST", "127.0.0.1")
    
    logger.info(f"Starting Course 01 Triage Server on {host}:{port}")
    
    # Validate required environment variables
    required_env_vars = [
        "AZURE_OPENAI_ENDPOINT",
        "AZURE_OPENAI_API_KEY", 
        "AZURE_OPENAI_DEPLOYMENT"
    ]
    
    missing_vars = [var for var in required_env_vars if not os.getenv(var)]
    if missing_vars:
        logger.error(f"Missing required environment variables: {missing_vars}")
        logger.error("Please check your .env file or environment configuration")
        exit(1)
    
    uvicorn.run(
        "server:app",
        host=host,
        port=port,
        reload=True,
        log_level="info"
    )

if __name__ == "__main__":
    main()