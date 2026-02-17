<?php
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/utils/Auth.php';

header('Content-Type: application/json');

// Helper function to calculate GST Rate from formatted string or treatment type
function getGSTRate($gstTreatment)
{
    if (!$gstTreatment)
        return 0.18; // Default

    // Check various formats
    $normalized = strtolower($gstTreatment);

    if (strpos($normalized, 'composite') !== false)
        return 0.01;
    if (strpos($normalized, 'unregistered') !== false)
        return 0.0;
    if (strpos($normalized, 'consumer') !== false)
        return 0.0;
    if (strpos($normalized, 'overseas') !== false)
        return 0.0;
    if (strpos($normalized, 'sez') !== false)
        return 0.0;

    // Regular registered business
    return 0.18;
}

try {
    $database = new Database();
    $conn = $database->getConnection();

    echo "Starting Sales Financial Data Repair...\n\n";

    // 1. Get all sales with their parent purchase details and client/vendor gst treatment
    // We need:
    // - Sale Qty, Sale Amount
    // - Purchase Cost Per User (to calc proper purchase cost for this sale)
    // - Purchase GST Treatment (to calc proper purchase GST)
    // - Sale/Client GST Treatment (to calc proper selling GST)

    $sql = "SELECT 
                s.id as sale_id,
                s.quantity as sale_qty,
                s.selling_amount as sale_amount, 
                s.selling_gst as current_selling_gst,
                
                lp.cost_per_user as purch_unit_cost,
                lp.vendor as vendor_name, 
                
                v.gst_treatment as vendor_gst_treatment,
                
                c.gst_treatment as client_gst_treatment
                
            FROM sales s
            JOIN license_purchases lp ON s.purchase_id = lp.id
            LEFT JOIN vendors v ON lp.vendor = v.name
            LEFT JOIN clients c ON s.client_id = c.id";

    $stmt = $conn->query($sql);
    $sales = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $updatedCount = 0;

    foreach ($sales as $row) {
        $sid = $row['sale_id'];
        $qty = floatval($row['sale_qty']);
        $sellingAmount = floatval($row['sale_amount']);
        $purchUnitCost = floatval($row['purch_unit_cost']);

        // --- 1. Calculate Purchase Side for this Sale ---
        $calcPurchaseAmount = $qty * $purchUnitCost;

        // Purchase GST
        $vendorGstRate = getGSTRate($row['vendor_gst_treatment'] ?? 'Registered Business - Regular');
        $calcPurchaseGst = $calcPurchaseAmount * $vendorGstRate;

        $calcTotalPurchaseCost = $calcPurchaseAmount + $calcPurchaseGst;

        // --- 2. Calculate Selling Side (Verify GST) ---
        // We assume Selling Amount is correct (user entered it), but GST might be drifting if auto-calc failed
        $clientGstRate = getGSTRate($row['client_gst_treatment'] ?? 'Registered Business - Regular');
        $calcSellingGst = $sellingAmount * $clientGstRate;
        $calcTotalSellingPrice = $sellingAmount + $calcSellingGst;

        // --- 3. Calculate Derived Metrics ---
        $calcMargin = $calcTotalSellingPrice - $calcTotalPurchaseCost;
        $calcNetGstPaid = $calcSellingGst - $calcPurchaseGst;

        // --- 4. Update DB ---
        // We update ALL financial fields to ensure strict consistency
        $uStmt = $conn->prepare("UPDATE sales SET 
            purchase_amount = :pam,
            purchase_gst = :pgst,
            total_purchase_cost = :tpc,
            selling_gst = :sgst,
            total_selling_price = :tsp,
            margin = :margin,
            net_gst_paid = :ngp
            WHERE id = :id");

        $uStmt->bindValue(':pam', $calcPurchaseAmount);
        $uStmt->bindValue(':pgst', $calcPurchaseGst);
        $uStmt->bindValue(':tpc', $calcTotalPurchaseCost);
        $uStmt->bindValue(':sgst', $calcSellingGst);
        $uStmt->bindValue(':tsp', $calcTotalSellingPrice);
        $uStmt->bindValue(':margin', $calcMargin);
        $uStmt->bindValue(':ngp', $calcNetGstPaid);
        $uStmt->bindValue(':id', $sid);

        $uStmt->execute();
        $updatedCount++;

        echo "Fixed Sale ID $sid: revenue $sellingAmount | cost $calcPurchaseAmount | margin $calcMargin\n";
    }

    echo "\nRepair Complete. Updated $updatedCount sales records.\n";

} catch (Exception $e) {
    echo "Error: " . $e->getMessage();
}
?>