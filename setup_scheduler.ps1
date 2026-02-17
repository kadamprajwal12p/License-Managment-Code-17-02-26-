# ========================================
# LicenseHub - Automatic Task Scheduler Setup
# ========================================
# Ye script Windows Task Scheduler mein automatic task create karega
# Jo har 5 minute mein email check karega

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "LicenseHub Email Scheduler Setup" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check if running as Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $isAdmin) {
    Write-Host "ERROR: This script must be run as Administrator!" -ForegroundColor Red
    Write-Host "Right-click on PowerShell and select 'Run as Administrator'" -ForegroundColor Yellow
    Write-Host ""
    Read-Host "Press Enter to exit"
    exit 1
}

# Get the current directory
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$batchFile = Join-Path $scriptDir "run_email_scheduler.bat"

# Check if batch file exists
if (-not (Test-Path $batchFile)) {
    Write-Host "ERROR: Batch file not found at: $batchFile" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host "Batch file found: $batchFile" -ForegroundColor Green
Write-Host ""

# Task details
$taskName = "LicenseHub_Email_Scheduler"
$taskDescription = "Automatically sends license expiration notification emails every 5 minutes (checks if it's the configured time)"

Write-Host "Creating scheduled task..." -ForegroundColor Yellow
Write-Host "Task Name: $taskName" -ForegroundColor White
Write-Host "Description: $taskDescription" -ForegroundColor White
Write-Host "Frequency: Every 5 minutes" -ForegroundColor White
Write-Host ""

try {
    # Delete existing task if it exists
    $existingTask = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
    if ($existingTask) {
        Write-Host "Removing existing task..." -ForegroundColor Yellow
        Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
    }

    # Create action
    $action = New-ScheduledTaskAction -Execute $batchFile -WorkingDirectory $scriptDir

    # Create trigger - Every 5 minutes
    $trigger = New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Minutes 5) -RepetitionDuration ([TimeSpan]::MaxValue)

    # Create settings
    $settings = New-ScheduledTaskSettingsSet `
        -AllowStartIfOnBatteries `
        -DontStopIfGoingOnBatteries `
        -StartWhenAvailable `
        -RunOnlyIfNetworkAvailable `
        -MultipleInstances IgnoreNew

    # Create principal (run as current user)
    $principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Highest

    # Register the task
    Register-ScheduledTask `
        -TaskName $taskName `
        -Description $taskDescription `
        -Action $action `
        -Trigger $trigger `
        -Settings $settings `
        -Principal $principal `
        -Force | Out-Null

    Write-Host ""
    Write-Host "========================================" -ForegroundColor Green
    Write-Host "SUCCESS! Task created successfully!" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Green
    Write-Host ""
    Write-Host "The scheduler will:" -ForegroundColor Cyan
    Write-Host "  ✓ Run every 5 minutes" -ForegroundColor White
    Write-Host "  ✓ Check if it's time to send emails (configured time in Notification Settings)" -ForegroundColor White
    Write-Host "  ✓ Send emails automatically if time matches" -ForegroundColor White
    Write-Host "  ✓ Log all activities to: logs/auto_email_log.txt" -ForegroundColor White
    Write-Host ""
    Write-Host "To view the task:" -ForegroundColor Yellow
    Write-Host "  1. Open Task Scheduler (taskschd.msc)" -ForegroundColor White
    Write-Host "  2. Look for: $taskName" -ForegroundColor White
    Write-Host ""
    Write-Host "To disable automatic emails:" -ForegroundColor Yellow
    Write-Host "  1. Go to Notification Center in your app" -ForegroundColor White
    Write-Host "  2. Toggle 'Enable Automatic Email Notifications' OFF" -ForegroundColor White
    Write-Host ""
    Write-Host "To remove this task completely, run:" -ForegroundColor Yellow
    Write-Host "  Unregister-ScheduledTask -TaskName '$taskName' -Confirm:`$false" -ForegroundColor White
    Write-Host ""

} catch {
    Write-Host ""
    Write-Host "ERROR: Failed to create scheduled task!" -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor Red
    Write-Host ""
}

Read-Host "Press Enter to exit"
