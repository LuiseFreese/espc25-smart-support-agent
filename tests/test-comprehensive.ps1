# Comprehensive Hierarchical Classification Test
# Tests all 70 scenarios across all 15 categories

param(
    [switch]$ShowOnlyFailures,
    [switch]$ExportResults,
    [string]$MinimumConfidence = "0.8"
)

$ErrorActionPreference = "Stop"

# Configuration
$resourceGroup = "rg-smart-agents-dev"
$ragFunctionName = "func-rag-7egpzzovabxku"
$functionUrl = "https://$ragFunctionName.azurewebsites.net/api/hierarchical-classify"

Write-Host "╔════════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║  Comprehensive Hierarchical Classification Test            ║" -ForegroundColor Cyan
Write-Host "║  70 scenarios across 15 categories                         ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host ""

# Get function key
Write-Host "🔑 Getting function key..." -ForegroundColor Gray
$functionKey = az functionapp keys list --name $ragFunctionName --resource-group $resourceGroup --query "functionKeys.default" -o tsv

if (-not $functionKey) {
    Write-Host "❌ Failed to get function key. Make sure you're logged in to Azure CLI." -ForegroundColor Red
    exit 1
}

# Load test scenarios
$scenariosPath = Join-Path $PSScriptRoot "test-scenarios-comprehensive.json"
if (-not (Test-Path $scenariosPath)) {
    Write-Host "❌ Test scenarios file not found: $scenariosPath" -ForegroundColor Red
    exit 1
}

$scenarios = Get-Content $scenariosPath | ConvertFrom-Json
Write-Host "✓ Loaded $($scenarios.Count) test scenarios`n" -ForegroundColor Green

# Results tracking
$results = @()
$passed = 0
$failed = 0
$highConfidence = 0
$mediumConfidence = 0
$lowConfidence = 0
$minConf = [double]$MinimumConfidence

# Category stats
$categoryStats = @{}

Write-Host "Starting tests..." -ForegroundColor Yellow
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor DarkGray
Write-Host ""

foreach ($scenario in $scenarios) {
    $body = @{ text = $scenario.text } | ConvertTo-Json
    
    try {
        $response = Invoke-RestMethod -Uri $functionUrl `
            -Method Post `
            -Headers @{
                "x-functions-key" = $functionKey
                "Content-Type" = "application/json"
            } `
            -Body $body `
            -TimeoutSec 30
        
        $mainMatch = $response.mainCategory -eq $scenario.expectedCategory
        $subMatch = $response.subCategory -eq $scenario.expectedSubCategory
        $confidence = [double]$response.confidence
        
        # Categorize by confidence
        if ($confidence -ge 0.8) {
            $highConfidence++
            $confLevel = "HIGH"
            $confColor = "Green"
        } elseif ($confidence -ge 0.6) {
            $mediumConfidence++
            $confLevel = "MEDIUM"
            $confColor = "Yellow"
        } else {
            $lowConfidence++
            $confLevel = "LOW"
            $confColor = "Red"
        }
        
        # Update category stats
        $catKey = $scenario.expectedCategory
        if (-not $categoryStats.ContainsKey($catKey)) {
            $categoryStats[$catKey] = @{
                Total = 0
                Correct = 0
                TotalConfidence = 0.0
                HighConf = 0
            }
        }
        $categoryStats[$catKey].Total++
        $categoryStats[$catKey].TotalConfidence += $confidence
        if ($mainMatch -and $subMatch) {
            $categoryStats[$catKey].Correct++
        }
        if ($confidence -ge 0.8) {
            $categoryStats[$catKey].HighConf++
        }
        
        # Determine pass/fail
        $testPassed = $mainMatch -and $subMatch -and ($confidence -ge $minConf)
        
        if ($testPassed) {
            $passed++
            $status = "✓ PASS"
            $statusColor = "Green"
        } else {
            $failed++
            $status = "✗ FAIL"
            $statusColor = "Red"
        }
        
        # Store result
        $result = [PSCustomObject]@{
            ID = $scenario.id
            Text = $scenario.text
            ExpectedCategory = $scenario.expectedCategory
            ExpectedSubCategory = $scenario.expectedSubCategory
            ActualCategory = $response.mainCategory
            ActualSubCategory = $response.subCategory
            Confidence = $confidence
            ConfidenceLevel = $confLevel
            MainMatch = $mainMatch
            SubMatch = $subMatch
            Passed = $testPassed
            Status = $status
        }
        $results += $result
        
        # Display result (unless filtered)
        if (-not $ShowOnlyFailures -or -not $testPassed) {
            Write-Host "[$($scenario.id)/70] " -ForegroundColor DarkGray -NoNewline
            Write-Host $status -ForegroundColor $statusColor -NoNewline
            Write-Host " | " -NoNewline
            Write-Host $scenario.text.Substring(0, [Math]::Min(50, $scenario.text.Length)) -ForegroundColor White -NoNewline
            if ($scenario.text.Length -gt 50) {
                Write-Host "..." -ForegroundColor Gray -NoNewline
            }
            Write-Host ""
            
            Write-Host "    Expected: " -ForegroundColor Gray -NoNewline
            Write-Host "$($scenario.expectedCategory) / $($scenario.expectedSubCategory)" -ForegroundColor Cyan
            
            Write-Host "    Got:      " -ForegroundColor Gray -NoNewline
            $matchColor = if ($mainMatch -and $subMatch) { "Green" } else { "Yellow" }
            Write-Host "$($response.mainCategory) / $($response.subCategory)" -ForegroundColor $matchColor
            
            Write-Host "    Confidence: " -ForegroundColor Gray -NoNewline
            Write-Host ("{0:P1}" -f $confidence) -ForegroundColor $confColor -NoNewline
            Write-Host " ($confLevel)" -ForegroundColor DarkGray
            
            if (-not ($mainMatch -and $subMatch)) {
                Write-Host "    ⚠ Category mismatch!" -ForegroundColor Yellow
            }
            if ($confidence -lt $minConf) {
                Write-Host "    ⚠ Below minimum confidence threshold ($MinimumConfidence)" -ForegroundColor Yellow
            }
            
            Write-Host ""
        }
        
        # Small delay to avoid rate limiting
        Start-Sleep -Milliseconds 200
        
    } catch {
        $failed++
        Write-Host "[$($scenario.id)/70] ✗ ERROR | $($scenario.text.Substring(0, 50))..." -ForegroundColor Red
        Write-Host "    Error: $($_.Exception.Message)" -ForegroundColor DarkRed
        Write-Host ""
        
        $results += [PSCustomObject]@{
            ID = $scenario.id
            Text = $scenario.text
            ExpectedCategory = $scenario.expectedCategory
            ExpectedSubCategory = $scenario.expectedSubCategory
            ActualCategory = "ERROR"
            ActualSubCategory = "ERROR"
            Confidence = 0.0
            ConfidenceLevel = "ERROR"
            MainMatch = $false
            SubMatch = $false
            Passed = $false
            Status = "✗ ERROR"
        }
    }
}

# Summary
Write-Host ""
Write-Host "╔════════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║  Test Summary                                              ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host ""

$total = $scenarios.Count
$passRate = [Math]::Round(($passed / $total) * 100, 1)

Write-Host "Total Tests:       " -NoNewline -ForegroundColor Gray
Write-Host $total -ForegroundColor White

Write-Host "Passed:            " -NoNewline -ForegroundColor Gray
Write-Host $passed -ForegroundColor Green -NoNewline
Write-Host " ($passRate%)" -ForegroundColor Green

Write-Host "Failed:            " -NoNewline -ForegroundColor Gray
$failColor = if ($failed -eq 0) { "Green" } else { "Red" }
Write-Host $failed -ForegroundColor $failColor

Write-Host ""
Write-Host "Confidence Breakdown:" -ForegroundColor Yellow
Write-Host "  High (≥80%):     " -NoNewline -ForegroundColor Gray
Write-Host "$highConfidence " -ForegroundColor Green -NoNewline
Write-Host "($([Math]::Round(($highConfidence / $total) * 100, 1))%)" -ForegroundColor DarkGray

Write-Host "  Medium (60-80%): " -NoNewline -ForegroundColor Gray
Write-Host "$mediumConfidence " -ForegroundColor Yellow -NoNewline
Write-Host "($([Math]::Round(($mediumConfidence / $total) * 100, 1))%)" -ForegroundColor DarkGray

Write-Host "  Low (<60%):      " -NoNewline -ForegroundColor Gray
Write-Host "$lowConfidence " -ForegroundColor Red -NoNewline
Write-Host "($([Math]::Round(($lowConfidence / $total) * 100, 1))%)" -ForegroundColor DarkGray

# Category breakdown
Write-Host ""
Write-Host "╔════════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║  Category Performance                                      ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host ""

foreach ($cat in ($categoryStats.Keys | Sort-Object)) {
    $stats = $categoryStats[$cat]
    $avgConf = $stats.TotalConfidence / $stats.Total
    $accuracy = ($stats.Correct / $stats.Total) * 100
    $highRate = ($stats.HighConf / $stats.Total) * 100
    
    $accColor = if ($accuracy -eq 100) { "Green" } elseif ($accuracy -ge 80) { "Yellow" } else { "Red" }
    $confColor = if ($avgConf -ge 0.8) { "Green" } elseif ($avgConf -ge 0.6) { "Yellow" } else { "Red" }
    
    Write-Host "$cat" -ForegroundColor Cyan
    Write-Host "  Accuracy: " -ForegroundColor Gray -NoNewline
    Write-Host ("{0:F1}%" -f $accuracy) -ForegroundColor $accColor -NoNewline
    Write-Host " ($($stats.Correct)/$($stats.Total))" -ForegroundColor DarkGray
    
    Write-Host "  Avg Confidence: " -ForegroundColor Gray -NoNewline
    Write-Host ("{0:P1}" -f $avgConf) -ForegroundColor $confColor
    
    Write-Host "  High Confidence: " -ForegroundColor Gray -NoNewline
    Write-Host ("{0:F1}%" -f $highRate) -ForegroundColor $(if ($highRate -ge 50) { "Green" } else { "Yellow" })
    Write-Host ""
}

# Export results if requested
if ($ExportResults) {
    $timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
    $exportPath = Join-Path $PSScriptRoot "test-results-$timestamp.json"
    
    $exportData = @{
        Timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
        TotalTests = $total
        Passed = $passed
        Failed = $failed
        PassRate = $passRate
        HighConfidence = $highConfidence
        MediumConfidence = $mediumConfidence
        LowConfidence = $lowConfidence
        MinimumConfidenceThreshold = $minConf
        CategoryStats = $categoryStats
        Results = $results
    }
    
    $exportData | ConvertTo-Json -Depth 10 | Out-File $exportPath -Encoding UTF8
    Write-Host "✓ Results exported to: $exportPath" -ForegroundColor Green
    Write-Host ""
}

# Final verdict
Write-Host "╔════════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
if ($passRate -ge 90 -and $highConfidence -ge ($total * 0.5)) {
    Write-Host "║  🎉 EXCELLENT - System is production ready!               ║" -ForegroundColor Green
} elseif ($passRate -ge 80 -and $highConfidence -ge ($total * 0.3)) {
    Write-Host "║  ✓ GOOD - Minor improvements recommended                  ║" -ForegroundColor Yellow
} else {
    Write-Host "║  ⚠ NEEDS WORK - Taxonomy or embedding tuning required     ║" -ForegroundColor Red
}
Write-Host "╚════════════════════════════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host ""

Write-Host "💡 Tips:" -ForegroundColor Yellow
Write-Host "   • Run with -ShowOnlyFailures to see only problematic cases" -ForegroundColor Gray
Write-Host "   • Run with -ExportResults to save detailed JSON report" -ForegroundColor Gray
Write-Host "   • Run with -MinimumConfidence 0.7 to adjust pass threshold" -ForegroundColor Gray
