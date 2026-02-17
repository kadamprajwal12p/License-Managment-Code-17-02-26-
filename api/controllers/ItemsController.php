<?php

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../utils/Response.php';
require_once __DIR__ . '/../utils/Auth.php';
require_once __DIR__ . '/../utils/PermissionHelper.php';

class ItemsController
{
    private $conn;

    public function __construct()
    {
        $database = new Database();
        $this->conn = $database->getConnection();
    }

    public function index()
    {
        try {
            $userId = Auth::getUserId();
            if (!$userId) {
                Response::unauthorized('Authentication required');
                return;
            }

            // Fetch items from tools table
            $sql = "SELECT * FROM tools ORDER BY created_at DESC";
            $stmt = $this->conn->prepare($sql);
            $stmt->execute();
            $items = $stmt->fetchAll(PDO::FETCH_ASSOC);

            Response::success($items, 'Items retrieved successfully');
        } catch (PDOException $e) {
            error_log("Get items error: " . $e->getMessage());
            Response::error('Failed to fetch items: ' . $e->getMessage());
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

            $sql = "SELECT * FROM tools WHERE id = ? LIMIT 1";
            $stmt = $this->conn->prepare($sql);
            $stmt->execute([$id]);
            $item = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$item) {
                Response::notFound('Item not found');
                return;
            }

            Response::success($item, 'Item retrieved successfully');
        } catch (PDOException $e) {
            error_log("Get item error: " . $e->getMessage());
            Response::error('Failed to fetch item: ' . $e->getMessage());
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

            $rawInput = file_get_contents('php://input');
            $input = json_decode($rawInput, true);

            if (!$input) {
                Response::badRequest('Invalid JSON input');
                return;
            }

            $name = trim($input['name'] ?? '');
            $description = trim($input['description'] ?? '');
            $vendor = trim($input['vendor'] ?? '');
            $cost_per_user = floatval($input['cost_per_user'] ?? 0);

            if (empty($name)) {
                Response::badRequest('Item name is required');
                return;
            }

            $itemId = $this->generateUUID();

            $sql = "INSERT INTO tools (id, name, description, vendor, cost_per_user) VALUES (?, ?, ?, ?, ?)";
            $stmt = $this->conn->prepare($sql);
            $stmt->execute([$itemId, $name, $description, $vendor, $cost_per_user]);

            $stmt = $this->conn->prepare("SELECT * FROM tools WHERE id = ?");
            $stmt->execute([$itemId]);
            $item = $stmt->fetch(PDO::FETCH_ASSOC);

            Response::success($item, 'Item created successfully', 201);
        } catch (PDOException $e) {
            error_log("Create item error: " . $e->getMessage());
            Response::error('Failed to create item: ' . $e->getMessage());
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

            $rawInput = file_get_contents('php://input');
            $input = json_decode($rawInput, true);

            if (!$input) {
                Response::badRequest('Invalid JSON input');
                return;
            }

            $updates = [];
            $params = [];

            if (isset($input['name'])) {
                $updates[] = "name = ?";
                $params[] = $input['name'];
            }
            if (isset($input['description'])) {
                $updates[] = "description = ?";
                $params[] = $input['description'];
            }
            if (isset($input['vendor'])) {
                $updates[] = "vendor = ?";
                $params[] = $input['vendor'];
            }
            if (isset($input['cost_per_user'])) {
                $updates[] = "cost_per_user = ?";
                $params[] = $input['cost_per_user'];
            }

            if (empty($updates)) {
                Response::badRequest('No fields to update');
                return;
            }

            $sql = "UPDATE tools SET " . implode(', ', $updates) . " WHERE id = ?";
            $params[] = $id;

            $stmt = $this->conn->prepare($sql);
            $stmt->execute($params);

            $stmt = $this->conn->prepare("SELECT * FROM tools WHERE id = ?");
            $stmt->execute([$id]);
            $item = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$item) {
                Response::notFound('Item not found');
                return;
            }

            Response::success($item, 'Item updated successfully');
        } catch (PDOException $e) {
            error_log("Update item error: " . $e->getMessage());
            Response::error('Failed to update item: ' . $e->getMessage());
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

            $sql = "DELETE FROM tools WHERE id = ?";
            $stmt = $this->conn->prepare($sql);
            $stmt->execute([$id]);

            if ($stmt->rowCount() === 0) {
                Response::notFound('Item not found');
                return;
            }

            Response::success(null, 'Item deleted successfully');
        } catch (PDOException $e) {
            error_log("Delete item error: " . $e->getMessage());
            Response::error('Failed to delete item: ' . $e->getMessage());
        }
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
