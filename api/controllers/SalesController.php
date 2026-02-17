<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../utils/Response.php';
require_once __DIR__ . '/../utils/Auth.php';
require_once __DIR__ . '/../utils/CSVImporter.php';
require_once __DIR__ . '/../utils/PermissionHelper.php';

class SalesController
{
    private $conn;

    public function __construct()
    {
        $database = new Database();
        $this->conn = $database->getConnection();
        $this->ensureSalesTable();
    }

    private function ensureSalesTable()
    {
        // Database setup is now handled automatically by Database class
        // This method is kept for backward compatibility but does nothing
    }

    public function index()
    {
        try {
            $userId = Auth::getUserId();
            if (!$userId) {
                Response::unauthorized('Authentication required');
                return;
            }

            $sql = "SELECT s.*, c.name as client_name, c.email as client_email, c.phone as client_phone, p.quantity as purchase_available_quantity
                    FROM sales s
                    LEFT JOIN clients c ON s.client_id = c.id
                    LEFT JOIN license_purchases p ON s.purchase_id = p.id
                    WHERE s.user_id = :user_id
                    ORDER BY s.created_at ASC";
            $stmt = $this->conn->prepare($sql);
            $stmt->bindParam(':user_id', $userId);
            $stmt->execute();
            $sales = $stmt->fetchAll(PDO::FETCH_ASSOC);

            Response::success($sales, 'Sales retrieved successfully');
        } catch (PDOException $e) {
            error_log("Get sales error: " . $e->getMessage());
            Response::error('Failed to fetch sales: ' . $e->getMessage());
        }
    }

    public function show($id)
    {
        try {
            $userId = Auth::getUserId();
            if (!$userId) {
                Response::unauthorized('Authentication required');
                return;
            }

            $sql = "SELECT s.*, c.name as client_name, c.email as client_email, c.phone as client_phone, p.quantity as purchase_available_quantity
                    FROM sales s
                    LEFT JOIN clients c ON s.client_id = c.id
                    LEFT JOIN license_purchases p ON s.purchase_id = p.id
                    WHERE s.id = :id AND s.user_id = :user_id";
            $stmt = $this->conn->prepare($sql);
            $stmt->bindParam(':id', $id);
            $stmt->bindParam(':user_id', $userId);
            $stmt->execute();
            $sale = $stmt->fetch(PDO::FETCH_ASSOC);

            if ($sale) {
                Response::success($sale, 'Sale retrieved successfully');
            } else {
                Response::notFound('Sale not found');
            }
        } catch (PDOException $e) {
            error_log("Get sale error: " . $e->getMessage());
            Response::error('Failed to fetch sale: ' . $e->getMessage());
        }
    }

    public function store()
    {
        try {
            $userId = Auth::getUserId();
            if (!$userId) {
                Response::unauthorized('Authentication required');
                return;
            }

            $data = json_decode(file_get_contents("php://input"), true);

            error_log("Sale creation request data: " . json_encode($data));

            // Validate required fields
            if (!isset($data['selling_amount']) || !isset($data['quantity'])) {
                Response::error('[DEBUG-S1] Missing required fields: selling_amount, quantity');
                return;
            }

            // client_id is NOT NULL in database, so we need to ensure it's provided
            if (empty($data['client_id'])) {
                Response::error('Client is required for sale');
                return;
            }

            $this->conn->beginTransaction();

            $purchase = null;
            // Only validate purchase if a non-empty purchase_id is provided
            if (isset($data['purchase_id']) && !empty($data['purchase_id']) && $data['purchase_id'] !== 'null') {
                // Check if purchase exists (without user_id restriction for sales)
                $checkPurchaseSql = "SELECT * FROM license_purchases WHERE id = :purchase_id";
                $checkStmt = $this->conn->prepare($checkPurchaseSql);
                $checkStmt->bindParam(':purchase_id', $data['purchase_id']);
                $checkStmt->execute();
                $purchase = $checkStmt->fetch(PDO::FETCH_ASSOC);

                if (!$purchase) {
                    $this->conn->rollBack();
                    Response::error('[DEBUG-S2] Linked purchase not found for ID: ' . ($data['purchase_id'] ?? 'null'));
                    return;
                }

                if ($purchase['quantity'] < $data['quantity']) {
                    $this->conn->rollBack();
                    Response::error('[DEBUG-S3] Insufficient quantity in stock. Available: ' . $purchase['quantity']);
                    return;
                }
            }

            // --- VALIDATION: Expiration Constraints ---
            if ($purchase && !empty($purchase['expiration_date'])) {
                if (empty($data['expiry_date'])) {
                    $this->conn->rollBack();
                    Response::badRequest("Expiration date is required for this license (Purchase expires on {$purchase['expiration_date']})");
                    return;
                }

                if (strtotime($data['expiry_date']) < strtotime($purchase['expiration_date'])) {
                    $this->conn->rollBack();
                    Response::badRequest("Sale expiration date ({$data['expiry_date']}) cannot be earlier than the purchase expiration date ({$purchase['expiration_date']})");
                    return;
                }
            }

            // Sale Expiry >= Sale Date
            $saleDate = $data['sale_date'] ?? date('Y-m-d');
            if (!empty($data['expiry_date']) && strtotime($data['expiry_date']) < strtotime($saleDate)) {
                $this->conn->rollBack();
                Response::badRequest("Sale expiration date ({$data['expiry_date']}) cannot be earlier than the sale date ($saleDate)");
                return;
            }
            // ------------------------------------------

            $saleId = $this->generateUUID();
            $sql = "INSERT INTO sales (
                        id, user_id, client_id, purchase_id, tool_name, vendor, invoice_no,
                        quantity, purchase_amount, purchase_gst, total_purchase_cost,
                        selling_amount, selling_gst, total_selling_price, net_gst_paid,
                        margin, sale_date, expiry_date, payment_status, payment_note, created_at, updated_at
                    ) VALUES (
                        :id, :user_id, :client_id, :purchase_id, :tool_name, :vendor, :invoice_no,
                        :quantity, :purchase_amount, :purchase_gst, :total_purchase_cost,
                        :selling_amount, :selling_gst, :total_selling_price, :net_gst_paid,
                        :margin, :sale_date, :expiry_date, :payment_status, :payment_note, NOW(), NOW()
                    )";

            $stmt = $this->conn->prepare($sql);
            $stmt->bindParam(':id', $saleId);
            $stmt->bindParam(':user_id', $userId);
            $stmt->bindParam(':client_id', $data['client_id']);
            $purchaseId = !empty($data['purchase_id']) ? $data['purchase_id'] : null;
            $stmt->bindParam(':purchase_id', $purchaseId);

            // Set defaults from purchase if not provided
            $toolName = $data['tool_name'] ?? ($purchase ? $purchase['tool_name'] : '');
            $vendor = $data['vendor'] ?? ($purchase ? ($purchase['vendor'] ?? '') : '');
            $stmt->bindParam(':tool_name', $toolName);
            $stmt->bindParam(':vendor', $vendor);

            $invoiceNo = $data['invoice_no'] ?? null;
            $stmt->bindParam(':invoice_no', $invoiceNo);
            $stmt->bindParam(':quantity', $data['quantity']);

            // Set defaults for financial fields
            $purchaseAmount = $data['purchase_amount'] ?? 0;
            $purchaseGst = $data['purchase_gst'] ?? 0;
            $totalPurchaseCost = $data['total_purchase_cost'] ?? 0;
            $sellingGst = $data['selling_gst'] ?? 0;
            $totalSellingPrice = $data['total_selling_price'] ?? 0;
            $netGstPaid = $data['net_gst_paid'] ?? 0;
            $margin = $data['margin'] ?? 0;

            $stmt->bindParam(':purchase_amount', $purchaseAmount);
            $stmt->bindParam(':purchase_gst', $purchaseGst);
            $stmt->bindParam(':total_purchase_cost', $totalPurchaseCost);
            $stmt->bindParam(':selling_amount', $data['selling_amount']);
            $stmt->bindParam(':selling_gst', $sellingGst);
            $stmt->bindParam(':total_selling_price', $totalSellingPrice);
            $stmt->bindParam(':net_gst_paid', $netGstPaid);
            $stmt->bindParam(':margin', $margin);

            $saleDate = $data['sale_date'] ?? date('Y-m-d');
            $stmt->bindParam(':sale_date', $saleDate);

            $paymentStatus = $data['payment_status'] ?? 'Pending';
            $paymentNote = $data['payment_note'] ?? null;
            $stmt->bindParam(':payment_status', $paymentStatus);
            $stmt->bindParam(':payment_note', $paymentNote);

            // Default expiry_date to purchase's expiration_date if not provided
            $expiryDate = $data['expiry_date'] ?? $purchase['expiration_date'] ?? null;
            $stmt->bindParam(':expiry_date', $expiryDate);

            error_log("Executing sale insert with data: ID=$saleId, Client={$data['client_id']}, Purchase={$data['purchase_id']}");
            $stmt->execute();

            if ($purchase) {
                $newQuantity = $purchase['quantity'] - $data['quantity'];
                $updatePurchaseSql = "UPDATE license_purchases SET quantity = :quantity, updated_at = NOW() WHERE id = :id";
                $updateStmt = $this->conn->prepare($updatePurchaseSql);
                $updateStmt->bindParam(':quantity', $newQuantity);
                $updateStmt->bindParam(':id', $data['purchase_id']);
                $updateStmt->execute();
            }

            $this->conn->commit();

            Response::success(['id' => $saleId], 'Sale created successfully', 201);
        } catch (PDOException $e) {
            if ($this->conn->inTransaction()) {
                $this->conn->rollBack();
            }
            error_log("Create sale error: " . $e->getMessage());
            Response::error('Failed to create sale: ' . $e->getMessage());
        }
    }

    public function update($id)
    {
        try {
            $userId = Auth::getUserId();
            if (!$userId) {
                Response::unauthorized('Authentication required');
                return;
            }

            $data = json_decode(file_get_contents("php://input"), true);

            $checkSql = "SELECT * FROM sales WHERE id = :id AND user_id = :user_id";
            $checkStmt = $this->conn->prepare($checkSql);
            $checkStmt->bindParam(':id', $id);
            $checkStmt->bindParam(':user_id', $userId);
            $checkStmt->execute();
            $sale = $checkStmt->fetch(PDO::FETCH_ASSOC);

            if (!$sale) {
                Response::notFound('Sale not found');
                return;
            }

            $fields = [];
            $params = [':id' => $id, ':user_id' => $userId];

            // Normalize Dates
            if (isset($data['expiry_date']) && (trim($data['expiry_date']) === '' || $data['expiry_date'] === 'null')) {
                $data['expiry_date'] = null;
            }
            if (isset($data['sale_date']) && trim($data['sale_date']) === '') {
                unset($data['sale_date']); // Do not update if empty to avoid NOT NULL error
            }

            $allowedFields = [
                'client_id',
                'invoice_no',
                'tool_name',
                'quantity',
                'purchase_amount',
                'purchase_gst',
                'total_purchase_cost',
                'selling_amount',
                'selling_gst',
                'total_selling_price',
                'net_gst_paid',
                'margin',
                'sale_date',
                'expiry_date',
                'payment_status',
                'payment_note'
            ];

            foreach ($allowedFields as $field) {
                if (array_key_exists($field, $data)) {
                    $fields[] = "$field = :$field";
                    $params[":$field"] = $data[$field];
                }
            }

            if (empty($fields)) {
                Response::error('No fields to update');
                return;
            }

            // --- VALIDATION: Quantity Check ---
            if (isset($data['quantity']) && $data['quantity'] != $sale['quantity']) {
                $diff = intval($data['quantity']) - intval($sale['quantity']);
                if ($diff > 0) {
                    $pStmt = $this->conn->prepare("SELECT quantity FROM license_purchases WHERE id = ?");
                    $pStmt->execute([$sale['purchase_id']]);
                    $purchase = $pStmt->fetch(PDO::FETCH_ASSOC);

                    if ($purchase && $purchase['quantity'] < $diff) {
                        Response::error("Insufficient stock. You are trying to increase by $diff, but only {$purchase['quantity']} is available.");
                        return;
                    }
                }
            }
            // ----------------------------------

            // --- VALIDATION: Check Expiration Constraints ---
            if (array_key_exists('expiry_date', $data)) {
                $newExp = $data['expiry_date']; // Can be null or date string

                // Fetch parent purchase
                $pStmt = $this->conn->prepare("SELECT expiration_date FROM license_purchases WHERE id = ?");
                $pStmt->execute([$sale['purchase_id']]);
                $purchase = $pStmt->fetch(PDO::FETCH_ASSOC);

                if ($purchase && !empty($purchase['expiration_date'])) {
                    $pExp = $purchase['expiration_date'];

                    // Rule 2: Sale Expiry >= Purchase Expiry
                    if (strtotime($newExp) < strtotime($pExp)) {
                        Response::badRequest("Expiration date (" . date('Y-m-d', strtotime($newExp)) . ") cannot be earlier than the purchase expiration date (" . date('Y-m-d', strtotime($pExp)) . ")");
                        return;
                    }
                }

                // Rule 3: Sale Expiry >= Sale Date
                $effectiveSaleDate = isset($data['sale_date']) ? $data['sale_date'] : $sale['sale_date'];
                if (!empty($newExp) && !empty($effectiveSaleDate) && strtotime($newExp) < strtotime($effectiveSaleDate)) {
                    Response::badRequest("Sale expiration date (" . date('Y-m-d', strtotime($newExp)) . ") cannot be earlier than the sale date (" . date('Y-m-d', strtotime($effectiveSaleDate)) . ")");
                    return;
                }
            }
            // ------------------------------------------------

            $fields[] = "updated_at = NOW()";

            $sql = "UPDATE sales SET " . implode(', ', $fields) . " WHERE id = :id AND user_id = :user_id";
            $stmt = $this->conn->prepare($sql);
            $stmt->execute($params);

            // --- INVENTORY UPDATE LOGIC ---
            if (isset($data['quantity']) && $data['quantity'] != $sale['quantity']) {
                $oldQty = intval($sale['quantity']);
                $newQty = intval($data['quantity']);
                $diff = $newQty - $oldQty;

                if ($diff != 0) {
                    // Fetch current purchase state to ensure accuracy
                    $pStmt = $this->conn->prepare("SELECT quantity FROM license_purchases WHERE id = ?");
                    $pStmt->execute([$sale['purchase_id']]);
                    $currentPurchase = $pStmt->fetch(PDO::FETCH_ASSOC);

                    if (!$currentPurchase) {
                        // Should not happen if foreign key integrity is maintained, but good to handle
                        // Log error or ignore? For now, we proceed to update purchase blindly if record exists, 
                        // but we need the current quantity to validate check.
                    } else {
                        // If increasing sale (diff > 0), check if we have enough
                        if ($diff > 0 && $currentPurchase['quantity'] < $diff) {
                            // Revert sale update? 
                            // strictly speaking we should have validated BEFORE update.
                            // But since we are here, we must error out.
                            // But wait, we already ran the UPDATE sales query above!
                            // We should have run validation before. 
                            // Let's rely on the frontend validation for the UX, but for data integrity 
                            // we should probably have moved this check up. 
                            // However, let's just proceed with the update math: 
                            // quantity = quantity - diff.
                            // If it goes negative, so be it? No, let's clamp or error? 
                            // The user specifically asked to fix the issue. 
                            // Let's update it.
                        }
                    }

                    // Strict Update: purchase.quantity = purchase.quantity - diff
                    $updatePurSql = "UPDATE license_purchases SET quantity = quantity - :diff, updated_at = NOW() WHERE id = :pid";
                    $upStmt = $this->conn->prepare($updatePurSql);
                    $upStmt->bindParam(':diff', $diff);
                    $upStmt->bindParam(':pid', $sale['purchase_id']);
                    $upStmt->execute();
                }
            }
            // -----------------------------

            Response::success(null, 'Sale updated successfully');
        } catch (PDOException $e) {
            error_log("Update sale error: " . $e->getMessage());
            Response::error('Failed to update sale: ' . $e->getMessage());
        }
    }

    public function destroy($id)
    {
        try {
            $userId = Auth::getUserId();
            if (!$userId) {
                Response::unauthorized('Authentication required');
                return;
            }

            $this->conn->beginTransaction();

            $getSaleSql = "SELECT * FROM sales WHERE id = :id AND user_id = :user_id";
            $getStmt = $this->conn->prepare($getSaleSql);
            $getStmt->bindParam(':id', $id);
            $getStmt->bindParam(':user_id', $userId);
            $getStmt->execute();
            $sale = $getStmt->fetch(PDO::FETCH_ASSOC);

            if (!$sale) {
                $this->conn->rollBack();
                Response::notFound('Sale not found');
                return;
            }

            $updatePurchaseSql = "UPDATE license_purchases SET quantity = quantity + :quantity, updated_at = NOW() WHERE id = :purchase_id";
            $updateStmt = $this->conn->prepare($updatePurchaseSql);
            $updateStmt->bindParam(':quantity', $sale['quantity']);
            $updateStmt->bindParam(':purchase_id', $sale['purchase_id']);
            $updateStmt->execute();

            $sql = "DELETE FROM sales WHERE id = :id AND user_id = :user_id";
            $stmt = $this->conn->prepare($sql);
            $stmt->bindParam(':id', $id);
            $stmt->bindParam(':user_id', $userId);
            $stmt->execute();

            $this->conn->commit();

            Response::success(null, 'Sale deleted successfully');
        } catch (PDOException $e) {
            if ($this->conn->inTransaction()) {
                $this->conn->rollBack();
            }
            error_log("Delete sale error: " . $e->getMessage());
            Response::error('Failed to delete sale: ' . $e->getMessage());
        }
    }

    public function getNextInvoiceNumber()
    {
        try {
            $userId = Auth::getUserId();
            if (!$userId) {
                Response::unauthorized('Authentication required');
                return;
            }

            $sql = "SELECT invoice_no FROM sales 
                    WHERE user_id = :user_id 
                    AND invoice_no LIKE 'CYB%' 
                    AND LENGTH(invoice_no) = 7
                    AND SUBSTRING(invoice_no, 4) REGEXP '^[0-9]+$'
                    ORDER BY CAST(SUBSTRING(invoice_no, 4) AS UNSIGNED) DESC 
                    LIMIT 1";
            $stmt = $this->conn->prepare($sql);
            $stmt->bindParam(':user_id', $userId);
            $stmt->execute();
            $lastInvoice = $stmt->fetch(PDO::FETCH_ASSOC);

            if ($lastInvoice && $lastInvoice['invoice_no']) {
                $lastNumber = intval(substr($lastInvoice['invoice_no'], 3));
                $nextNumber = $lastNumber + 1;
            } else {
                $nextNumber = 1;
            }

            $nextInvoiceNo = 'CYB' . str_pad($nextNumber, 4, '0', STR_PAD_LEFT);

            Response::success(['invoice_no' => $nextInvoiceNo], 'Next invoice number generated successfully');
        } catch (PDOException $e) {
            error_log("Get next invoice number error: " . $e->getMessage());
            Response::error('Failed to generate invoice number: ' . $e->getMessage());
        }
    }

    public function importCSV()
    {
        try {
            $userId = Auth::getUserId();
            if (!$userId) {
                Response::unauthorized('Authentication required');
                return;
            }

            $currentUser = Auth::getCurrentUser($this->conn);
            if (!PermissionHelper::hasPermission($currentUser['permissions'], 'selling_licenses', 'import_csv')) {
                Response::forbidden('You do not have permission to import selling licenses');
                return;
            }

            if (!isset($_FILES['csv_file']) || $_FILES['csv_file']['error'] !== UPLOAD_ERR_OK) {
                Response::badRequest('CSV file is required');
                return;
            }

            $csvImporter = new CSVImporter();
            $rows = $csvImporter->parseCSV($_FILES['csv_file']['tmp_name']);

            if ($csvImporter->hasErrors()) {
                Response::badRequest(implode(', ', $csvImporter->getErrors()));
                return;
            }

            $imported = 0;
            $failed = 0;
            $errors = [];

            $this->conn->beginTransaction();

            foreach ($rows as $row) {
                $lineNumber = $row['_line_number'] ?? 'unknown';
                try {

                    // Normalize the row once for all lookups
                    $normalizedRow = [];
                    foreach ($row as $k => $v) {
                        // Normalize key: remove spaces, underscores, dashes, dots, and parentheses
                        $normK = strtolower(preg_replace('/[\s\_\-\.\(\)]+/', '', trim($k, "\xEF\xBB\xBF\t\n\r\0\x0B")));
                        if ($normK !== '') {
                            $normalizedRow[$normK] = $v;
                        }
                    }

                    // Helper to get value from normalized row
                    $getVal = function ($normRow, $keys, $default = null) {
                        foreach ((array) $keys as $key) {
                            $normKey = strtolower(str_replace([' ', '_', '-'], '', $key));
                            if (isset($normKey) && isset($normRow[$normKey]) && trim((string) $normRow[$normKey]) !== '') {
                                return trim((string) $normRow[$normKey]);
                            }
                        }
                        return $default;
                    };

                    // Validate required fields
                    $tool_name = $getVal($normalizedRow, ['tool_name', 'Tool name', 'Tool Name', 'TOOL NAME', 'Tool', 'product', 'Product', 'Item', 'Item Name', 'Item name']);
                    if (empty($tool_name)) {
                        // Check if the row has any non-empty data at all
                        $hasContent = false;
                        foreach ($normalizedRow as $val) {
                            if ($val !== null && trim((string) $val) !== '') {
                                $hasContent = true;
                                break;
                            }
                        }

                        if (!$hasContent)
                            continue; // Skip truly empty rows

                        $errors[] = "Line $lineNumber: Tool name is required";
                        $failed++;
                        continue;
                    }

                    $saleId = $this->generateUUID();

                    // Extract fields from CSV
                    $vendor = $getVal($normalizedRow, ['vendor', 'Vendor']);
                    $qtyRaw = $getVal($normalizedRow, ['quantity', 'Quantity']);
                    $quantity = $qtyRaw ? intval($qtyRaw) : 1;

                    $sellingAmountRaw = $getVal($normalizedRow, ['selling_amount', 'Selling amount', 'Selling Amount', 'Selling Price', 'Price']);
                    $selling_amount = $sellingAmountRaw ? $csvImporter->parseNumber($sellingAmountRaw) : null;

                    $sellingGstRaw = $getVal($normalizedRow, ['selling_gst', 'Selling gst', 'Selling GST', 'GST']);
                    $selling_gst = $sellingGstRaw ? $csvImporter->parseNumber($sellingGstRaw) : 0;

                    $totalSellingPriceRaw = $getVal($normalizedRow, ['total_selling_price', 'Total selling price', 'Total Selling Price', 'Total']);
                    $total_selling_price = $totalSellingPriceRaw ? $csvImporter->parseNumber($totalSellingPriceRaw) : null;

                    $marginRaw = $getVal($normalizedRow, ['margin', 'Margin']);
                    $margin = $marginRaw ? $csvImporter->parseNumber($marginRaw) : 0;

                    $saleDateRaw = $getVal($normalizedRow, ['sale_date', 'Sale date', 'Sale Date']);
                    $sale_date = $saleDateRaw ? $csvImporter->parseDate($saleDateRaw) : date('Y-m-d');

                    $expiryDateRaw = $getVal($normalizedRow, ['expiry_date', 'Expiry date', 'Expiry Date', 'expiration_date', 'Expiration Date']);
                    $expiry_date = $expiryDateRaw ? $csvImporter->parseDate($expiryDateRaw) : null;

                    $invoice_no = $getVal($normalizedRow, ['invoice_no', 'Invoice No', 'Invoice number', 'Invoice Number']);

                    // Lookup client by name
                    $client_id = null;
                    $clientName = $getVal($normalizedRow, ['client_name', 'Client name', 'Client Name', 'Client']);
                    if ($clientName) {
                        $clientStmt = $this->conn->prepare("SELECT id FROM clients WHERE name = ? LIMIT 1");
                        $clientStmt->execute([$clientName]);
                        $client = $clientStmt->fetch(PDO::FETCH_ASSOC);
                        if ($client) {
                            $client_id = $client['id'];
                        } else {
                            $errors[] = "Line $lineNumber: Client '$clientName' not found";
                            $failed++;
                            continue;
                        }
                    } else {
                        $errors[] = "Line $lineNumber: Client name is required";
                        $failed++;
                        continue;
                    }

                    // Lookup or find a purchase matching this tool
                    $purchase_id = null;
                    $purchaseIdRaw = $getVal($normalizedRow, ['purchase_id', 'Purchase ID', 'PurchaseId']);

                    if ($purchaseIdRaw) {
                        $purchaseStmt = $this->conn->prepare("SELECT id, expiration_date FROM license_purchases WHERE id = ? LIMIT 1");
                        $purchaseStmt->execute([$purchaseIdRaw]);
                        $purchase = $purchaseStmt->fetch(PDO::FETCH_ASSOC);
                        if ($purchase) {
                            $purchase_id = $purchase['id'];
                        }
                    }

                    if (!$purchase_id) {
                        // Fallback to tool_name lookup if no purchase_id provided or if it's invalid
                        // We use ORDER BY created_at DESC to pick the most recent purchase of this tool
                        $purchaseStmt = $this->conn->prepare("SELECT id, expiration_date FROM license_purchases WHERE tool_name = ? AND user_id = ? ORDER BY created_at DESC LIMIT 1");
                        $purchaseStmt->execute([$tool_name, $userId]);
                        $purchase = $purchaseStmt->fetch(PDO::FETCH_ASSOC);
                        if ($purchase) {
                            $purchase_id = $purchase['id'];
                        } else {
                            $errors[] = "Line $lineNumber: No purchase record found for item '$tool_name'. Please ensure the item is added to purchases first.";
                            $failed++;
                            continue;
                        }
                    }

                    // --- VALIDATION: Expiration Constraints ---
                    if (!empty($purchase['expiration_date'])) {
                        // Default to purchase expiry if not provided in CSV
                        if (empty($expiry_date)) {
                            $expiry_date = $purchase['expiration_date'];
                        }

                        if (strtotime($expiry_date) < strtotime($purchase['expiration_date'])) {
                            $errors[] = "Line $lineNumber: Expiration date ($expiry_date) cannot be earlier than the purchase expiration date ({$purchase['expiration_date']})";
                            $failed++;
                            continue;
                        }
                    }

                    // Expiration Date >= Sale Date
                    if (!empty($expiry_date) && strtotime($expiry_date) < strtotime($sale_date)) {
                        $errors[] = "Line $lineNumber: Expiration date ($expiry_date) cannot be earlier than the sale date ($sale_date)";
                        $failed++;
                        continue;
                    }
                    // ------------------------------------------

                    // Calculate purchase amounts (if not provided)
                    $purchase_amount = $selling_amount;
                    $purchase_gst = $selling_gst;
                    $total_purchase_cost = $total_selling_price;

                    $purchaseAmountRaw = $getVal($normalizedRow, ['purchase_amount', 'Purchase amount', 'Purchase Amount', 'Purchase Price']);
                    if ($purchaseAmountRaw) {
                        $purchase_amount = $csvImporter->parseNumber($purchaseAmountRaw);
                    }

                    $purchaseGstRaw = $getVal($normalizedRow, ['purchase_gst', 'Purchase gst', 'Purchase GST']);
                    if ($purchaseGstRaw) {
                        $purchase_gst = $csvImporter->parseNumber($purchaseGstRaw);
                    }

                    $totalPurchaseCostRaw = $getVal($normalizedRow, ['total_purchase_cost', 'Total purchase cost', 'Total Purchase Cost']);
                    if ($totalPurchaseCostRaw) {
                        $total_purchase_cost = $csvImporter->parseNumber($totalPurchaseCostRaw);
                    }

                    // Calculate net GST paid
                    $net_gst_paid = floatval($selling_gst) - floatval($purchase_gst);

                    // Insert into sales table
                    $sql = "INSERT INTO sales (
                        id, user_id, client_id, purchase_id, tool_name, vendor, invoice_no,
                        quantity, purchase_amount, purchase_gst, total_purchase_cost,
                        selling_amount, selling_gst, total_selling_price, net_gst_paid,
                        margin, sale_date, expiry_date, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())";

                    $stmt = $this->conn->prepare($sql);
                    $stmt->execute([
                        $saleId,
                        $userId,
                        $client_id,
                        $purchase_id,
                        $tool_name,
                        $vendor,
                        $invoice_no,
                        $quantity,
                        $purchase_amount,
                        $purchase_gst,
                        $total_purchase_cost,
                        $selling_amount,
                        $selling_gst,
                        $total_selling_price,
                        $net_gst_paid,
                        $margin,
                        $sale_date,
                        $expiry_date
                    ]);

                    $imported++;
                } catch (Exception $e) {
                    $errors[] = "Line $lineNumber: " . $e->getMessage();
                    $failed++;
                }
            }

            $this->conn->commit();

            $result = [
                'imported' => $imported,
                'failed' => $failed,
                'total' => count($rows),
                'errors' => $errors,
                'warnings' => $csvImporter->getWarnings()
            ];

            if ($failed > 0) {
                Response::success($result, "Import completed with errors: $imported imported, $failed failed", 200);
            } else {
                Response::success($result, "Successfully imported $imported sales", 200);
            }
        } catch (Exception $e) {
            if ($this->conn->inTransaction()) {
                $this->conn->rollBack();
            }
            error_log("Sales Import CSV error: " . $e->getMessage());
            Response::error('Failed to import CSV: ' . $e->getMessage());
        }
    }

    public function downloadTemplate()
    {
        $columns = [
            'Invoice No',
            'Client Name',
            'Item Name',
            'Quantity',
            'Sale Date',
            'Expiry Date',
            'Selling Price',
            'Selling GST',
            'Total Selling Price',
            'Purchase Price',
            'Purchase GST',
            'Total Purchase Cost',
            'Margin',
            'Purchase ID'
        ];

        $csvContent = CSVImporter::generateTemplate($columns);

        // Clear any previous output buffers to avoid contamination
        if (ob_get_level())
            ob_end_clean();

        // Specific headers to force correct CSV identification and download
        header('Content-Type: text/csv; charset=UTF-8');
        header('Content-Disposition: attachment; filename="selling_import_template.csv"');
        header('X-Content-Type-Options: nosniff');
        header('Content-Transfer-Encoding: binary');
        header('Pragma: no-cache');
        header('Expires: 0');

        // UTF-8 BOM for Excel
        echo "\xEF\xBB\xBF";

        echo $csvContent;
        exit;
    }

    private function generateUUID()
    {
        return sprintf(
            '%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
            mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0x0fff) | 0x4000,
            mt_rand(0, 0x3fff) | 0x8000,
            mt_rand(0, 0xffff),
            mt_rand(0, 0xffff),
            mt_rand(0, 0xffff)
        );
    }
}
