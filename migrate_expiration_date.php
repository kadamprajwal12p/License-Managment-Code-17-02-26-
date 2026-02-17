<?php
/**
 * Migration Script: Fix Expiration Date NULL Issue
 * This script modifies the expiration_date column to allow NULL values
 */

require_once __DIR__ . '/api/load_env.php';

// Database connection
$host = getenv('MYSQL_HOST');
$dbname = getenv('MYSQL_DATABASE');
$username = getenv('MYSQL_USER');
$password = getenv('MYSQL_PASSWORD');

try {
    $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $username, $password, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);

    echo "Connected to database: $dbname\n\n";

    // Step 1: Modify the column to allow NULL
    echo "Step 1: Modifying expiration_date column to allow NULL values...\n";
    $sql = "ALTER TABLE license_purchases MODIFY COLUMN expiration_date TIMESTAMP NULL DEFAULT NULL";
    $pdo->exec($sql);
    echo "✓ Column modified successfully\n\n";

    // Step 2: Update existing invalid dates to NULL
    echo "Step 2: Updating existing invalid dates to NULL...\n";
    $sql = "UPDATE license_purchases 
            SET expiration_date = NULL 
            WHERE expiration_date = '0000-00-00 00:00:00' 
               OR expiration_date = '0000-00-00'
               OR expiration_date < '1970-01-01 00:00:00'";
    $stmt = $pdo->prepare($sql);
    $stmt->execute();
    $affected = $stmt->rowCount();
    echo "✓ Updated $affected records with invalid dates to NULL\n\n";

    // Step 3: Verify the changes
    echo "Step 3: Verifying changes...\n";
    $sql = "SELECT 
                id,
                tool_name,
                purchase_date,
                expiration_date,
                CASE 
                    WHEN expiration_date IS NULL THEN 'NULL (No expiration)'
                    ELSE DATE_FORMAT(expiration_date, '%Y-%m-%d %H:%i:%s')
                END as expiration_status
            FROM license_purchases
            ORDER BY created_at DESC
            LIMIT 10";
    $stmt = $pdo->query($sql);
    $results = $stmt->fetchAll();

    echo "\nRecent licenses:\n";
    echo str_repeat("-", 100) . "\n";
    printf("%-36s | %-20s | %-20s | %-30s\n", "ID", "Tool Name", "Purchase Date", "Expiration Status");
    echo str_repeat("-", 100) . "\n";

    foreach ($results as $row) {
        printf(
            "%-36s | %-20s | %-20s | %-30s\n",
            substr($row['id'], 0, 36),
            substr($row['tool_name'], 0, 20),
            substr($row['purchase_date'], 0, 20),
            $row['expiration_status']
        );
    }

    echo str_repeat("-", 100) . "\n";
    echo "\n✅ Migration completed successfully!\n";
    echo "\nYou can now create licenses without expiration dates, and they will show '-' instead of 'Expires today (0 days)'.\n";

} catch (PDOException $e) {
    echo "❌ Error: " . $e->getMessage() . "\n";
    exit(1);
}
?>