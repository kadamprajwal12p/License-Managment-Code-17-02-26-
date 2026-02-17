<?php
require_once __DIR__ . '/api/load_env.php';

$pdo = new PDO(
    'mysql:host=' . getenv('MYSQL_HOST') . ';dbname=' . getenv('MYSQL_DATABASE'),
    getenv('MYSQL_USER'),
    getenv('MYSQL_PASSWORD')
);

// Get today's date
$today = date('Y-m-d');

echo "Today's date: $today\n\n";
echo "=== Licenses with 'Expires today (0 days)' issue ===\n\n";

// Check licenses that might show "Expires today"
$stmt = $pdo->query("
    SELECT 
        tool_name,
        DATE(purchase_date) as purchase_date,
        expiration_date,
        DATE(expiration_date) as expiry_date_only,
        DATEDIFF(DATE(expiration_date), '$today') as days_diff
    FROM license_purchases 
    WHERE tool_name IN ('keyboard', 'calander', 'laptop')
    ORDER BY created_at DESC
    LIMIT 10
");

echo str_pad("Tool", 20) . " | " . str_pad("Purchase", 12) . " | " . str_pad("Expiration DateTime", 20) . " | " . str_pad("Days Diff", 10) . " | Status\n";
echo str_repeat("-", 100) . "\n";

while ($row = $stmt->fetch()) {
    $status = '';
    if ($row['expiration_date'] === null) {
        $status = 'NULL - Should show "-"';
        $expiry_display = 'NULL';
    } elseif ($row['expiration_date'] === '0000-00-00 00:00:00' || $row['expiration_date'] === '0000-00-00') {
        $status = 'INVALID - Should show "-"';
        $expiry_display = $row['expiration_date'];
    } elseif ($row['days_diff'] == 0) {
        $status = 'TODAY - Shows "Expires today (0 days)"';
        $expiry_display = $row['expiration_date'];
    } else {
        $status = "In {$row['days_diff']} days";
        $expiry_display = $row['expiration_date'];
    }

    echo str_pad($row['tool_name'], 20) . " | ";
    echo str_pad($row['purchase_date'], 12) . " | ";
    echo str_pad($expiry_display, 20) . " | ";
    echo str_pad($row['days_diff'] ?? 'N/A', 10) . " | ";
    echo $status . "\n";
}

echo "\n=== Solution ===\n";
echo "If expiration_date is set to today's date (2026-01-05), it will correctly show 'Expires today (0 days)'.\n";
echo "If you want it to show '-', you need to leave the expiration date EMPTY when creating the license.\n";
?>