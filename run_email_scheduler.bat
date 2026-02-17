@echo off
REM ========================================
REM LicenseHub - Automatic Email Scheduler
REM ========================================
REM Ye script har 5 minute mein check karega ki email bhejne ka time hai ya nahi
REM Agar configured time (default 9:00 AM) hai, toh emails automatically send ho jayenge

echo [%date% %time%] Starting LicenseHub Email Scheduler...

REM Get the directory where this script is located
set SCRIPT_DIR=%~dp0

REM PHP executable path - Update this if your PHP is in a different location
set PHP_PATH=C:\xampp\php\php.exe

REM If PHP is not found at default location, try to find it
if not exist "%PHP_PATH%" (
    echo PHP not found at %PHP_PATH%
    echo Trying to find PHP in PATH...
    where php >nul 2>&1
    if %ERRORLEVEL% EQU 0 (
        set PHP_PATH=php
        echo Found PHP in system PATH
    ) else (
        echo ERROR: PHP not found! Please install PHP or update PHP_PATH in this script.
        pause
        exit /b 1
    )
)

REM Path to the auto_send_notifications.php file
set NOTIFICATION_SCRIPT=%SCRIPT_DIR%api\auto_send_notifications.php

REM Check if the script exists
if not exist "%NOTIFICATION_SCRIPT%" (
    echo ERROR: Notification script not found at: %NOTIFICATION_SCRIPT%
    pause
    exit /b 1
)

echo Using PHP: %PHP_PATH%
echo Script: %NOTIFICATION_SCRIPT%
echo.

REM Run the notification script
echo Checking for emails to send...
"%PHP_PATH%" "%NOTIFICATION_SCRIPT%"

if %ERRORLEVEL% EQU 0 (
    echo [%date% %time%] Email check completed successfully
) else (
    echo [%date% %time%] Email check failed with error code: %ERRORLEVEL%
)

echo.
echo ========================================
echo Script execution completed
echo ========================================
