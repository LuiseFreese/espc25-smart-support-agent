# Quick Test: Hierarchical Classification
# This script allows you to test classification interactively or with predefined questions

param(
    [string]$Question = "",
    [switch]$Interactive
)

# Configuration
$resourceGroup = "rg-smart-agents-dev"
$ragFunctionName = "func-rag-7egpzzovabxku"
$functionUrl = "https://$ragFunctionName.azurewebsites.net/api/hierarchical-classify"

# Get function key
Write-Host "Getting function key..." -ForegroundColor Gray
$functionKey = az functionapp keys list --name $ragFunctionName --resource-group $resourceGroup --query "functionKeys.default" -o tsv

if (-not $functionKey) {
    Write-Host "❌ Failed to get function key. Make sure you're logged in to Azure CLI." -ForegroundColor Red
    exit 1
}

function Test-Classification {
    param([string]$Text)

    Write-Host "`nQuestion: " -ForegroundColor Cyan -NoNewline
    Write-Host $Text -ForegroundColor White
    Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor DarkGray

    $body = @{ text = $Text } | ConvertTo-Json

    try {
        $response = Invoke-RestMethod -Uri $functionUrl `
            -Method Post `
            -Headers @{
                "x-functions-key" = $functionKey
                "Content-Type" = "application/json"
            } `
            -Body $body

        # Main result
        Write-Host "📊 Classification:" -ForegroundColor Yellow
        Write-Host "   Main Category: " -ForegroundColor Gray -NoNewline
        Write-Host $response.mainCategory -ForegroundColor Green
        Write-Host "   Sub Category:  " -ForegroundColor Gray -NoNewline
        Write-Host $response.subCategory -ForegroundColor Green
        Write-Host "   Confidence:    " -ForegroundColor Gray -NoNewline

        $confColor = if ($response.confidence -ge 0.7) { "Green" }
                     elseif ($response.confidence -ge 0.5) { "Yellow" }
                     else { "Red" }
        Write-Host ("{0:P1}" -f $response.confidence) -ForegroundColor $confColor

        # Alternative matches
        if ($response.alternativeMatches -and $response.alternativeMatches.Count -gt 0) {
            Write-Host "`n🔄 Alternatives:" -ForegroundColor Yellow
            foreach ($alt in $response.alternativeMatches) {
                Write-Host ("   • {0} / {1} ({2:P1})" -f $alt.mainCategory, $alt.subCategory, $alt.confidence) -ForegroundColor DarkGray
            }
        }

    } catch {
        Write-Host "❌ Error: $($_.Exception.Message)" -ForegroundColor Red
        if ($_.Exception.Response) {
            $reader = [System.IO.StreamReader]::new($_.Exception.Response.GetResponseStream())
            $errorBody = $reader.ReadToEnd()
            Write-Host "Response: $errorBody" -ForegroundColor DarkRed
        }
    }
}

# Interactive mode
if ($Interactive) {
    Write-Host "╔═══════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
    Write-Host "║  Interactive Hierarchical Classification Test             ║" -ForegroundColor Cyan
    Write-Host "╚═══════════════════════════════════════════════════════════╝" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Type your support questions to see how they're classified." -ForegroundColor Gray
    Write-Host "Type 'exit' or 'quit' to stop." -ForegroundColor Gray
    Write-Host ""

    while ($true) {
        Write-Host "> " -ForegroundColor Cyan -NoNewline
        $input = Read-Host

        if ($input -in @('exit', 'quit', 'q', '')) {
            Write-Host "`nGoodbye! 👋" -ForegroundColor Green
            break
        }

        Test-Classification -Text $input
        Write-Host ""
    }
    exit
}

# Single question mode
if ($Question) {
    Test-Classification -Text $Question
    exit
}

# Predefined test scenarios
Write-Host "╔═══════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║  Hierarchical Classification Test Suite                   ║" -ForegroundColor Cyan
Write-Host "╚═══════════════════════════════════════════════════════════╝" -ForegroundColor Cyan

$testQuestions = @(
    "My printer won't connect to the WiFi network",
    "Cannot access SAP production environment",
    "Teams meeting audio is not working",
    "Need to reset my Entra ID password",
    "VPN connection keeps dropping every 5 minutes",
    "Cannot sync files to OneDrive",
    "I was billed twice this month",
    "Laptop screen is flickering",
    "Cannot schedule a Teams meeting",
    "Outlook emails are not syncing",
    "Need to install Adobe Creative Cloud",
    "Getting malware warning on my computer",
    "Cannot login to company portal",
    "Remote desktop connection failed",
    "Printer is showing offline status"
)

$total = $testQuestions.Count
$current = 0

foreach ($question in $testQuestions) {
    $current++
    Write-Host "`n[$current/$total] " -ForegroundColor DarkGray -NoNewline
    Test-Classification -Text $question

    # Small delay to avoid rate limiting
    if ($current -lt $total) {
        Start-Sleep -Milliseconds 500
    }
}

Write-Host "`n╔═══════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║  Test Complete ✓                                          ║" -ForegroundColor Cyan
Write-Host "╚═══════════════════════════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host "`nTip: Run with -Interactive flag for manual testing" -ForegroundColor Gray
Write-Host "     Run with -Question 'your text' to test a single question" -ForegroundColor Gray
