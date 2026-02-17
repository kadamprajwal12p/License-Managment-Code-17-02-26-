<?php
require_once 'api/config/database.php';

try {
    $database = new Database();
    $pdo = $database->getConnection();

    $licenseId = '7cade813-daa3-4871-9496-52ef2a4930ff'; // From screenshot URL

    echo "Checking schema for expiration_date...\n";
    $stmt = $pdo->query("SHOW COLUMNS FROM license_purchases LIKE 'expiration_date'");
    $column = $stmt->fetch(PDO::FETCH_ASSOC);
    print_r($column);

    echo "\nAttempting to UPDATE expiration_date to NULL for ID: $licenseId\n";

    $sql = "UPDATE license_purchases SET 
            client_id = :client_id, tool_name = :tool_name, make = :make, model = :model, 
            version = :version, vendor = :vendor, 
            cost_per_user = :cost_per_user, 
            total_cost = :total_cost, total_cost_inr = :total_cost_inr,
            purchase_date = :purchase_date, expiration_date = :expiration_date, 
            invoice_no = :invoice_no, serial_no = :serial_no, currency_code = :currency_code,
            original_amount = :original_amount, updated_at = CURRENT_TIMESTAMP()
            WHERE id = :id";

    $stmt = $pdo->prepare($sql);
    $result = $stmt->execute([
        ':id' => $licenseId,
        ':client_id' => null,
        ':tool_name' => 'laptop',
        ':make' => null,
        ':model' => null,
        ':version' => null,
        ':vendor' => 'prajwal kadam',
        ':cost_per_user' => 13233.00,
        ':total_cost' => 0,
        ':total_cost_inr' => 13233.00,
        ':purchase_date' => '', // TEST CASE: EMPTY STRING
        ':expiration_date' => null,
        ':invoice_no' => '1223fsed',
        ':serial_no' => null,
        ':currency_code' => 'INR',
        ':original_amount' => 13233.00
    ]);

    if ($result) {
        echo "Update SUCCESS! Rows affected: " . $stmt->rowCount() . "\n";
    } else {
        echo "Update FAILED!\n";
        print_r($stmt->errorInfo());
    }

} catch (PDOException $e) {
    echo "PDO Exception: " . $e->getMessage() . "\n";
}
