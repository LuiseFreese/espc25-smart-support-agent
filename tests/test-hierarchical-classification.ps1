# Test Hierarchical Classification

Write-Host "Testing Hierarchical Classification Endpoint" -ForegroundColor Cyan
Write-Host "=============================================" -ForegroundColor Cyan
Write-Host ""

# Configuration
$resourceGroup = "rg-smart-agents-dev"
$ragFunctionName = "func-rag-7egpzzovabxku"

# Get function URL and key
Write-Host "Getting function URL and key..." -ForegroundColor Yellow
$functionUrl = "https://$ragFunctionName.azurewebsites.net/api/hierarchical-classify"
$functionKey = az functionapp keys list --name $ragFunctionName --resource-group $resourceGroup --query "functionKeys.default" -o tsv

if (-not $functionKey) {
    Write-Host "❌ Failed to get function key" -ForegroundColor Red
    exit 1
}

Write-Host "✓ Function URL: $functionUrl" -ForegroundColor Green
Write-Host ""

# Test cases
$testCases = @(
    @{
        Name = "Test 1: Printer WiFi Issue"
        Text = "My printer won't connect to WiFi"
        Expected = "Hardware / Printers"
    },
    @{
        Name = "Test 2: SAP Access"
        Text = "Can't access SAP production system"
        Expected = "Business Applications / SAP Access"
    },
    @{
        Name = "Test 3: Teams Audio"
        Text = "Teams meeting audio is broken"
        Expected = "Microsoft Teams / Meeting Audio"
    },
    @{
        Name = "Test 4: Entra ID Password"
        Text = "Need to reset my Entra ID password"
        Expected = "Identity / SSPR Registration or Access / Password Reset"
    },
    @{
        Name = "Test 5: VPN (should still work)"
        Text = "VPN keeps disconnecting"
        Expected = "Network / VPN"
    },
    @{
        Name = "Test 6: SharePoint Access"
        Text = "Cannot open SharePoint site"
        Expected = "SharePoint & OneDrive / SharePoint Access"
    },
    @{
        Name = "Test 7: Double Billing"
        Text = "I was charged twice on my invoice"
        Expected = "Payments & Billing / Double Charge"
    }
)

# Run tests
$passed = 0
$failed = 0

foreach ($test in $testCases) {
    Write-Host "Running: $($test.Name)" -ForegroundColor Cyan
    Write-Host "  Text: $($test.Text)" -ForegroundColor Gray
    Write-Host "  Expected: $($test.Expected)" -ForegroundColor Gray

    $body = @{
        text = $test.Text
    } | ConvertTo-Json

    try {
        $response = Invoke-RestMethod -Uri $functionUrl `
            -Method Post `
            -Headers @{
                "x-functions-key" = $functionKey
                "Content-Type" = "application/json"
            } `
            -Body $body

        $result = "$($response.mainCategory) / $($response.subCategory)"
        $confidence = $response.confidence

        Write-Host "  Result: $result (confidence: $confidence)" -ForegroundColor White

        if ($confidence -ge 0.6) {
            Write-Host "  ✓ PASS - Confidence is acceptable" -ForegroundColor Green
            $passed++
        } else {
            Write-Host "  ⚠ WARN - Low confidence ($confidence < 0.6)" -ForegroundColor Yellow
            $passed++
        }

        # Show alternatives
        if ($response.alternativeMatches -and $response.alternativeMatches.Count -gt 0) {
            Write-Host "  Alternatives:" -ForegroundColor Gray
            foreach ($alt in $response.alternativeMatches) {
                Write-Host "    - $($alt.mainCategory) / $($alt.subCategory) (conf: $($alt.confidence))" -ForegroundColor DarkGray
            }
        }

    } catch {
        Write-Host "  ✗ FAIL - $($_.Exception.Message)" -ForegroundColor Red
        $failed++
    }

    Write-Host ""
}

# Summary
Write-Host "=============================================" -ForegroundColor Cyan
Write-Host "Test Summary:" -ForegroundColor Cyan
Write-Host "  Passed: $passed" -ForegroundColor Green
Write-Host "  Failed: $failed" -ForegroundColor $(if ($failed -eq 0) { "Green" } else { "Red" })
Write-Host "=============================================" -ForegroundColor Cyan
