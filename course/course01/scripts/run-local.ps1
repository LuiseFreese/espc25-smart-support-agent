#!/usr/bin/env pwsh
# PowerShell script to run Course 01 locally

param(
    [int]$Port = 8080,
    [string]$Host = "0.0.0.0"
)

$ErrorActionPreference = "Stop"

Write-Host "Starting Course 01 - Smart Support Triage API" -ForegroundColor Green

# Get the course01 directory path
$CourseDir = Split-Path -Parent $PSScriptRoot
$VenvPath = Join-Path $CourseDir ".venv"
$RequirementsPath = Join-Path $CourseDir "requirements.txt"
$EnvPath = Join-Path $CourseDir ".env"

Write-Host "Course directory: $CourseDir" -ForegroundColor Cyan

# Create virtual environment if it doesn't exist
if (-not (Test-Path $VenvPath)) {
    Write-Host "Creating Python virtual environment..." -ForegroundColor Yellow
    python -m venv $VenvPath
}

# Activate virtual environment
$ActivateScript = Join-Path $VenvPath "Scripts\Activate.ps1"
if (Test-Path $ActivateScript) {
    Write-Host "Activating virtual environment..." -ForegroundColor Yellow
    & $ActivateScript
} else {
    Write-Error "Could not find virtual environment activation script at: $ActivateScript"
    exit 1
}

# Install requirements
if (Test-Path $RequirementsPath) {
    Write-Host "Installing Python requirements..." -ForegroundColor Yellow
    pip install -r $RequirementsPath
} else {
    Write-Error "Requirements file not found at: $RequirementsPath"
    exit 1
}

# Check for .env file
if (Test-Path $EnvPath) {
    Write-Host "Found .env file, environment variables will be loaded" -ForegroundColor Green
} else {
    Write-Warning "No .env file found. Please create one from .env.example and configure Azure OpenAI settings"
    $ExamplePath = Join-Path $CourseDir ".env.example"
    if (Test-Path $ExamplePath) {
        Write-Host "Example file available at: $ExamplePath" -ForegroundColor Cyan
    }
}

# Validate required environment variables
$RequiredVars = @("AZURE_OPENAI_ENDPOINT", "AZURE_OPENAI_API_KEY", "AZURE_OPENAI_DEPLOYMENT")
$MissingVars = @()

foreach ($Var in $RequiredVars) {
    if (-not [System.Environment]::GetEnvironmentVariable($Var)) {
        $MissingVars += $Var
    }
}

if ($MissingVars.Count -gt 0) {
    Write-Warning "Missing required environment variables: $($MissingVars -join ', ')"
    Write-Host "Please set these in your .env file or environment" -ForegroundColor Yellow
}

# Set runtime environment variables
$env:PORT = $Port
$env:HOST = $Host

# Change to src directory and start the server
$SrcDir = Join-Path $CourseDir "src"
Push-Location $SrcDir

try {
    Write-Host "Starting server on ${Host}:${Port}..." -ForegroundColor Green
    Write-Host "API Documentation available at: http://${Host}:${Port}/docs" -ForegroundColor Cyan
    Write-Host "Test endpoint: POST http://${Host}:${Port}/triage" -ForegroundColor Cyan
    Write-Host "Press Ctrl+C to stop the server" -ForegroundColor Yellow
    
    python -m src.server
}
finally {
    Pop-Location
}