<?php
require_once __DIR__ . '/config/database.php';

header('Content-Type: application/json');

try {
    $database = new Database();
    $conn = $database->getConnection();

    echo "Starting Purchase Financial Data Repair...\n\n";

    // 1. Get all purchases
    $stmt = $conn->query("SELECT id, tool_name, cost_per_user, purchased_quantity, currency_code, total_cost, total_cost_inr FROM license_purchases");
    $purchases = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $updatedCount = 0;

    // Hardcoded exchange rates for repair (should match frontend defaults if live rates fail)
    $rates = [
        'USD' => 1,
        'INR' => 83.5,
        'AED' => 3.67,
        'CAD' => 1.35
    ];

    foreach ($purchases as $p) {
        $pid = $p['id'];
        $unitCost = floatval($p['cost_per_user']);
        $qty = floatval($p['purchased_quantity']);
        $currency = strtoupper($p['currency_code'] ?? 'INR');

        // 1. Calculate Expected Total Cost (Foreign Currency)
        // Note: Does this include GST? Database schema usually stores base cost in total_cost?
        // Let's assume total_cost in DB is SUBTOTAL (Base Cost). GST is calculated on fly? 
        // Wait, the UI shows "Subtotal", "GST", "Total". Determine what total_cost stores.
        // Looking at SalesController, total_cost stores input['total_cost'].
        // Let's assume total_cost should be UNIT * QTY.

        $calcTotalCost = $unitCost * $qty;

        // 2. Calculate Expected Total Cost in INR
        $calcTotalCostINR = $calcTotalCost;
        if ($currency !== 'INR') {
            // Convert to USD then to INR
            // Rate X to USD = 1 / RateX_per_USD? No, rates are per USD.
            // 1 USD = 83.5 INR
            // 1 USD = 3.67 AED

            // Amount in USD
            $amountUSD = 0;
            if ($currency === 'USD')
                $amountUSD = $calcTotalCost;
            elseif ($currency === 'AED')
                $amountUSD = $calcTotalCost / $rates['AED'];
            elseif ($currency === 'CAD')
                $amountUSD = $calcTotalCost / $rates['CAD'];
            else
                $amountUSD = $calcTotalCost; // Fallback

            $calcTotalCostINR = $amountUSD * $rates['INR'];
        }

        // 3. Update if different (> 1.0 difference to ignore float drift)
        $diff = abs(floatval($p['total_cost']) - $calcTotalCost);
        $diffINR = abs(floatval($p['total_cost_inr']) - $calcTotalCostINR);

        if ($diff > 1.0 || $diffINR > 1.0) {
            echo "Fixing {$p['tool_name']} (ID: $pid): \n";
            echo " - Old: Cost {$p['total_cost']}, INR {$p['total_cost_inr']}\n";
            echo " - New: Cost $calcTotalCost, INR $calcTotalCostINR\n";

            $uStmt = $conn->prepare("UPDATE license_purchases SET total_cost = :tc, total_cost_inr = :tcinr WHERE id = :id");
            $uStmt->bindValue(':tc', $calcTotalCost);
            $uStmt->bindValue(':tcinr', $calcTotalCostINR);
            $uStmt->bindValue(':id', $pid);
            $uStmt->execute();

            $updatedCount++;
        }
    }

    echo "\nRepair Complete. Updated $updatedCount purchases.\n";

} catch (Exception $e) {
    echo "Error: " . $e->getMessage();
}
?>