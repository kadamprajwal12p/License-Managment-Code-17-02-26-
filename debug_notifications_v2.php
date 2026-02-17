<?php
require_once __DIR__ . '/api/config/database.php';
require_once __DIR__ . '/api/services/LicenseNotificationService.php';

try {
    $database = new Database();
    $pdo = $database->getConnection();

    echo "=== License Expiration Test ===\n";

    // Get settings
    $stmt = $pdo->prepare("SELECT * FROM notification_settings ORDER BY created_at DESC LIMIT 1");
    $stmt->execute();
    $settings = $stmt->fetch();

    if ($settings) {
        echo "Settings Found:\n";
        echo "- Enabled: " . ($settings['email_notifications_enabled'] ? 'Yes' : 'No') . "\n";
        echo "- Time: " . $settings['notification_time'] . "\n";
        echo "- Timezone: " . $settings['timezone'] . "\n";

        $days = [];
        if ($settings['notify_45_days'])
            $days[] = 45;
        if ($settings['notify_30_days'])
            $days[] = 30;
        if ($settings['notify_15_days'])
            $days[] = 15;
        if ($settings['notify_7_days'])
            $days[] = 7;
        if ($settings['notify_5_days'])
            $days[] = 5;
        if ($settings['notify_1_day'])
            $days[] = 1;
        if ($settings['notify_0_days'])
            $days[] = 0;
        echo "- Configured Days: " . implode(', ', $days) . "\n";
    } else {
        echo "No settings found in database.\n";
    }

    // Get expiring licenses from SALES (selling licenses)
    $sql = "SELECT 
                s.tool_name, 
                s.expiry_date, 
                DATEDIFF(s.expiry_date, CURDATE()) as days_left,
                c.name as client
            FROM sales s
            LEFT JOIN clients c ON s.client_id = c.id
            WHERE s.expiry_date IS NOT NULL
            AND DATEDIFF(s.expiry_date, CURDATE()) BETWEEN -7 AND 45";

    $stmt = $pdo->query($sql);
    $licenses = $stmt->fetchAll();

    echo "\nLicenses in Notification Window (-7 to 45 days):\n";
    if (empty($licenses)) {
        echo "None found.\n";
    } else {
        foreach ($licenses as $l) {
            $isTriggerDay = in_array((int) $l['days_left'], $days);
            echo "- " . $l['tool_name'] . " | " . $l['client'] . " | " . $l['expiry_date'] . " | " . $l['days_left'] . " days left" . ($isTriggerDay ? " [TRIGGER DAY!]" : "") . "\n";
        }
    }

    // Check logs
    $stmt = $pdo->query("SELECT * FROM email_notification_log WHERE DATE(sent_at) = CURDATE()");
    $logs = $stmt->fetchAll();
    echo "\nLogs for Today:\n";
    if (empty($logs)) {
        echo "No emails logged today.\n";
    } else {
        foreach ($logs as $log) {
            echo "- To: " . $log['recipient_email'] . " | Days bucket: " . $log['days_until_expiry'] . " | Sent: " . $log['sent_at'] . "\n";
        }
    }

} catch (Exception $e) {
    echo "ERROR: " . $e->getMessage() . "\n";
}
