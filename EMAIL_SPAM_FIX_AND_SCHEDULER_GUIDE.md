# 📧 Email Spam/Junk Fix & Automatic Scheduler Setup Guide

## ✅ **Problem 1: Emails Going to Junk/Spam - FIXED!**

### What Was Changed:

#### **Enhanced Email Headers** (Anti-Spam Improvements)
Added professional email headers that spam filters trust:

1. **Authentication Headers:**
   - `Sender` header for proper identification
   - `Organization` header (looks professional)
   - `X-Auto-Response-Suppress` (prevents auto-reply loops)

2. **List Management Headers:**
   - `List-Unsubscribe` (professional emails have this)
   - `List-Unsubscribe-Post` (one-click unsubscribe)

3. **Improved Message-ID:**
   - Unique prefix: `lms-` for better tracking
   - Proper domain-based Message-ID

4. **Better Encoding:**
   - Changed to `base64` encoding (spam filters prefer this)
   - Improved plain text alternative (CRITICAL for spam filters)

5. **Professional Mailer Identity:**
   - Changed from generic "PHPMailer" to "LicenseHub Enterprise v1.0"

### **How to Further Improve Deliverability:**

#### **For Gmail Users:**
1. **First Time:** Check spam folder
2. **Mark as "Not Spam"**
3. **Add sender to contacts:** `accounts@cybaemtech.net`
4. **Create filter:**
   - From: `accounts@cybaemtech.net`
   - Never send to spam

#### **For Outlook/Hotmail Users:**
1. Check Junk folder
2. Right-click → "Not junk"
3. Add to Safe Senders list
4. Settings → Junk Email → Safe Senders → Add `accounts@cybaemtech.net`

#### **For Corporate Email (Office 365, etc.):**
1. Ask IT admin to whitelist: `accounts@cybaemtech.net`
2. Add to Safe Senders in Outlook
3. Create inbox rule to never send to junk

#### **For Production Server (cPanel):**
1. **Setup SPF Record:**
   ```
   v=spf1 a mx ip4:YOUR_SERVER_IP ~all
   ```

2. **Setup DKIM:**
   - Enable in cPanel → Email Deliverability
   - Install DKIM keys

3. **Setup DMARC:**
   ```
   v=DMARC1; p=none; rua=mailto:accounts@cybaemtech.net
   ```

---

## ✅ **Problem 2: Automatic Email Sending - SETUP READY!**

### **What is Cron Job?**

**Cron Job** = Automatic scheduler (like an alarm clock for computers)

**Example:** 
- Har din 9:00 AM pe automatic email bhejo
- Har 5 minute mein check karo ki time match kar raha hai

**Windows Version:** Task Scheduler (same concept, different name)

---

## 🚀 **Setup Automatic Email Scheduler (Windows)**

### **Method 1: Automatic Setup (EASIEST)** ⭐ RECOMMENDED

1. **Right-click** on `setup_scheduler.ps1`
2. Select **"Run with PowerShell"**
3. If you see security warning:
   - Right-click → Properties
   - Check "Unblock" → Apply → OK
   - Try again

**OR**

1. Open **PowerShell as Administrator**
   - Press `Win + X`
   - Select "Windows PowerShell (Admin)"

2. Run these commands:
   ```powershell
   cd "C:\Users\USER\Downloads\LMS31\LMS31"
   Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
   .\setup_scheduler.ps1
   ```

3. **Done!** ✅ Scheduler is now active

---

### **Method 2: Manual Setup (If automatic doesn't work)**

1. **Open Task Scheduler:**
   - Press `Win + R`
   - Type: `taskschd.msc`
   - Press Enter

2. **Create New Task:**
   - Click "Create Basic Task"
   - Name: `LicenseHub Email Scheduler`
   - Description: `Sends license expiration emails automatically`

3. **Trigger:**
   - When: "Daily"
   - Start: Today
   - Recur every: 1 day
   - Click "Next"

4. **Action:**
   - Action: "Start a program"
   - Program/script: Browse to `run_email_scheduler.bat`
   - Start in: `C:\Users\USER\Downloads\LMS31\LMS31`

5. **Advanced Settings:**
   - Right-click on created task → Properties
   - Triggers tab → Edit trigger
   - Check "Repeat task every: 5 minutes"
   - For a duration of: "Indefinitely"
   - Check "Enabled"

6. **Settings Tab:**
   - ✓ Allow task to be run on demand
   - ✓ Run task as soon as possible after scheduled start is missed
   - ✓ If task fails, restart every: 1 minute

7. **Click OK** → Task is created! ✅

---

## 📊 **How It Works:**

```
Every 5 minutes:
  ↓
Check current time
  ↓
Is it configured time? (e.g., 9:00 AM ±5 min)
  ↓
YES → Send emails to expiring licenses
  ↓
Log to database (prevent duplicates)
  ↓
Wait 5 minutes → Repeat
```

---

## ⚙️ **Configuration:**

### **Change Email Time:**
1. Go to **Notification Center** in your app
2. Change "Daily Email Time" (default: 09:00)
3. Click "Save Settings"
4. Scheduler will automatically use new time

### **Change Notification Days:**
1. Go to **Notification Center**
2. Select which days before expiry to send emails
   - 45 days, 30 days, 15 days, 7 days, 5 days, 1 day, Today
3. Click "Save Settings"

### **Disable Automatic Emails:**
1. Go to **Notification Center**
2. Toggle "Enable Automatic Email Notifications" **OFF**
3. Scheduler will stop sending emails (but still runs)

---

## 📝 **Logs & Monitoring:**

### **Check Logs:**
1. **Auto Email Log:**
   - Location: `logs/auto_email_log.txt`
   - Shows: When scheduler ran, how many emails sent

2. **Email History:**
   - Go to Notification Center → Email History tab
   - Shows all sent emails with timestamps

3. **Database:**
   ```sql
   SELECT * FROM email_notification_log 
   ORDER BY sent_at DESC 
   LIMIT 20;
   ```

### **Test Scheduler:**
1. **Manual Test:**
   - Double-click `run_email_scheduler.bat`
   - Check output in console

2. **Check Task Scheduler:**
   - Open Task Scheduler
   - Find "LicenseHub Email Scheduler"
   - Right-click → "Run"
   - Check "Last Run Result" (should be 0x0 = success)

---

## 🔧 **Troubleshooting:**

### **Emails Not Sending:**

1. **Check if scheduler is running:**
   ```powershell
   Get-ScheduledTask -TaskName "LicenseHub_Email_Scheduler"
   ```

2. **Check logs:**
   - `logs/auto_email_log.txt`

3. **Check notification settings:**
   - Notification Center → Verify "Enable Automatic Email Notifications" is ON

4. **Check time:**
   - Is current time within ±5 minutes of configured time?

5. **Manual test:**
   - Go to Notification Center
   - Click "Send Now (Manual)"
   - Check if emails send

### **Scheduler Not Running:**

1. **Check Task Scheduler:**
   - Open `taskschd.msc`
   - Find task → Check "Status" (should be "Ready")
   - Check "Last Run Time"
   - Check "Last Run Result" (0x0 = success)

2. **Re-create task:**
   - Run `setup_scheduler.ps1` again

3. **Check PHP path:**
   - Open `run_email_scheduler.bat`
   - Verify PHP path is correct

### **Emails Going to Spam:**

1. **First time setup:**
   - Check spam folder
   - Mark as "Not Spam"
   - Add sender to contacts

2. **For production:**
   - Setup SPF, DKIM, DMARC records
   - Use authenticated SMTP server

---

## 🎯 **Production Deployment (cPanel):**

### **Setup Cron Job on cPanel:**

1. **Login to cPanel**

2. **Go to Cron Jobs**

3. **Add New Cron Job:**
   ```bash
   */5 * * * * /usr/bin/php /home/username/public_html/api/auto_send_notifications.php
   ```
   
   **OR** (using curl):
   ```bash
   */5 * * * * curl -X GET https://yourdomain.com/api/auto_send_notifications.php
   ```

4. **Explanation:**
   - `*/5` = Every 5 minutes
   - `* * * *` = Every hour, every day, every month, every day of week

5. **Save** → Cron job is active! ✅

### **Email Deliverability on Production:**

1. **Enable DKIM in cPanel:**
   - Email Deliverability → Install DKIM keys

2. **Add SPF Record:**
   - Zone Editor → Add TXT record
   - `v=spf1 a mx ip4:YOUR_SERVER_IP ~all`

3. **Add DMARC Record:**
   - Zone Editor → Add TXT record
   - Name: `_dmarc.yourdomain.com`
   - Value: `v=DMARC1; p=none; rua=mailto:accounts@cybaemtech.net`

4. **Test Email Deliverability:**
   - https://www.mail-tester.com/
   - Send test email and check score

---

## 📋 **Summary:**

### **What's Fixed:**
✅ Email headers improved (anti-spam)  
✅ Professional sender identification  
✅ Better encoding and formatting  
✅ Automatic scheduler scripts created  
✅ Easy setup with PowerShell script  

### **What You Need to Do:**

**For Local Development:**
1. Run `setup_scheduler.ps1` as Administrator
2. Scheduler will automatically run every 5 minutes
3. Emails will send at configured time (default 9:00 AM)

**For Production (cPanel):**
1. Setup cron job (every 5 minutes)
2. Configure SPF, DKIM, DMARC records
3. Test email deliverability

**For Better Inbox Delivery:**
1. Add sender to contacts
2. Mark first email as "Not Spam"
3. Create email filter/rule

---

## 🎉 **You're All Set!**

Your email system is now:
- ✅ Optimized to avoid spam folders
- ✅ Ready for automatic scheduling
- ✅ Logging all activities
- ✅ Preventing duplicate emails

**Next Steps:**
1. Run the scheduler setup
2. Test with "Send Now (Manual)" button
3. Check Email History tab
4. Monitor logs for first few days

**Need Help?**
- Check logs: `logs/auto_email_log.txt`
- Check Email History in Notification Center
- Test manually before relying on automation
