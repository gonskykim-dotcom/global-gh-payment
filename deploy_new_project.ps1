# Deploy to New Vercel Project Script
# Run this in PowerShell

Write-Host "Starting Deployment to New Vercel Project..." -ForegroundColor Green

# Check for Vercel CLI
if (-not (Get-Command vercel -ErrorAction SilentlyContinue)) {
    Write-Host "Error: 'vercel' CLI not found. Please install it first: npm i -g vercel" -ForegroundColor Red
    exit
}

Write-Host "`nStep 1: Unlinking existing project (if any)..." -ForegroundColor Yellow
# Remove .vercel folder to unlink from current project
if (Test-Path ".vercel") {
    Remove-Item ".vercel" -Recurse -Force
    Write-Host "Previous project link removed."
}

Write-Host "`nStep 2: Starting new deployment..." -ForegroundColor Yellow
Write-Host "Please follow the prompts:"
Write-Host "  - Set up and deploy? [Y]"
Write-Host "  - Which scope? [Select your account]"
Write-Host "  - Link to existing project? [N] (Critical for new project)"
Write-Host "  - Project name? [Enter new name]"
Write-Host "  - Directory? [Enter]"
Write-Host "  - Modify settings? [N]"
Write-Host "---------------------------------------------------"

vercel

Write-Host "`n---------------------------------------------------"
Write-Host "Step 3: Post-Deployment Actions" -ForegroundColor Green
Write-Host "1. Go to Vercel Dashboard for the new project."
Write-Host "2. Add Environment Variables: FINTREE_PAY_KEY, RESEND_API_KEY"
Write-Host "3. Run 'vercel --prod' to deploy to production."
Write-Host "4. Update your Imweb Footer Code with the new URL."
Write-Host "---------------------------------------------------"
