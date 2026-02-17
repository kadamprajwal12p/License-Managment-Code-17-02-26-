<?php
require_once __DIR__ . '/config/database.php';

header('Content-Type: application/json');

try {
    $database = new Database();
    $conn = $database->getConnection();

    echo "Starting Inventory Repair...\n";

    // 1. Get all purchases
    $stmt = $conn->query("SELECT id, tool_name, purchased_quantity, quantity FROM license_purchases");
    $purchases = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $updatedCount = 0;

    foreach ($purchases as $purchase) {
        $pid = $purchase['id'];
        $originalTotal = floatval($purchase['purchased_quantity']);
        $currentAvailable = floatval($purchase['quantity']);

        // 2. Get total sold for this purchase
        $sStmt = $conn->prepare("SELECT SUM(quantity) as total_sold FROM sales WHERE purchase_id = ?");
        $sStmt->execute([$pid]);
        $result = $sStmt->fetch(PDO::FETCH_ASSOC);
        $totalSold = floatval($result['total_sold'] ?? 0);

        // 3. Calculate Correct Available
        $correctAvailable = max(0, $originalTotal - $totalSold);

        // 4. Update if different
        if (abs($currentAvailable - $correctAvailable) > 0.001) {
            echo "Fixing {$purchase['tool_name']} (ID: $pid): Was $currentAvailable, Should be $correctAvailable (Total: $originalTotal - Sold: $totalSold)\n";

            $uStmt = $conn->prepare("UPDATE license_purchases SET quantity = :qty WHERE id = :id");
            $uStmt->bindValue(':qty', $correctAvailable);
            $uStmt->bindValue(':id', $pid);
            $uStmt->execute();

            $updatedCount++;
        }
    }

    echo "Repair Complete. Updated $updatedCount licenses.\n";

} catch (Exception $e) {
    echo "Error: " . $e->getMessage();
}
?>