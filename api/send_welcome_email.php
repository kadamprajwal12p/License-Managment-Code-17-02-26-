<?php
/**
 * Welcome Email Template for New Clients
 * Send this manually when adding new client to establish email thread
 */

require_once __DIR__ . '/config/constants.php';
require_once __DIR__ . '/utils/EmailNotifications.php';

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'error' => 'Method not allowed']);
    exit;
}

try {
    $input = json_decode(file_get_contents('php://input'), true);

    $clientEmail = $input['client_email'] ?? '';
    $clientName = $input['client_name'] ?? '';
    $licenseName = $input['license_name'] ?? '';
    $quantity = $input['quantity'] ?? 1;
    $purchaseDate = $input['purchase_date'] ?? date('Y-m-d');
    $expiryDate = $input['expiry_date'] ?? '';

    if (empty($clientEmail) || empty($clientName)) {
        throw new Exception('Client email and name are required');
    }

    // Calculate days until expiry
    $daysUntilExpiry = 0;
    if (!empty($expiryDate)) {
        $now = new DateTime();
        $expiry = new DateTime($expiryDate);
        $interval = $now->diff($expiry);
        $daysUntilExpiry = $interval->days;
    }

    // Format dates
    $purchaseDateFormatted = date('F j, Y', strtotime($purchaseDate));
    $expiryDateFormatted = !empty($expiryDate) ? date('F j, Y', strtotime($expiryDate)) : 'N/A';

    // Create welcome email content
    $title = "Welcome to Cybaem Technologies!";

    $content = "
    <div style='text-align: center; margin-bottom: 32px;'>
        <h2 style='color: #2563eb; margin: 0 0 12px 0; font-size: 1.8rem;'>
            Thank You for Your Purchase! 🎉
        </h2>
        <p style='color: #64748b; font-size: 16px; margin: 0;'>
            We're excited to have you as our valued client.
        </p>
    </div>
    
    <div style='background: #f8fafc; padding: 24px; border-radius: 12px; margin-bottom: 32px; border: 1px solid #e2e8f0;'>
        <h3 style='color: #475569; margin: 0 0 20px 0; font-size: 1.1rem; text-align: center; text-transform: uppercase; letter-spacing: 0.05em;'>Your License Details</h3>
        <div style='background: white; padding: 20px; border-radius: 8px; border: 1px solid #e2e8f0;'>
            <table style='width: 100%; border-collapse: collapse;'>
                <tr>
                    <td style='padding: 12px 16px 12px 0; font-weight: 600; color: #64748b; width: 160px; border-bottom: 1px solid #f1f5f9;'>Product Name:</td>
                    <td style='padding: 12px 0; color: #1e293b; font-weight: 700; border-bottom: 1px solid #f1f5f9;'>" . htmlspecialchars($licenseName) . "</td>
                </tr>
                <tr>
                    <td style='padding: 12px 16px 12px 0; font-weight: 600; color: #64748b; border-bottom: 1px solid #f1f5f9;'>Quantity:</td>
                    <td style='padding: 12px 0; color: #1e293b; border-bottom: 1px solid #f1f5f9;'>" . htmlspecialchars($quantity) . " user" . ($quantity > 1 ? 's' : '') . "</td>
                </tr>
                <tr>
                    <td style='padding: 12px 16px 12px 0; font-weight: 600; color: #64748b; border-bottom: 1px solid #f1f5f9;'>Purchase Date:</td>
                    <td style='padding: 12px 0; color: #1e293b; border-bottom: 1px solid #f1f5f9;'>{$purchaseDateFormatted}</td>
                </tr>
                <tr>
                    <td style='padding: 12px 16px 12px 0; font-weight: 600; color: #64748b;'>Expiry Date:</td>
                    <td style='padding: 12px 0; color: #1e293b; font-weight: 700;'>{$expiryDateFormatted}</td>
                </tr>
            </table>
        </div>
    </div>
    
    <div style='background: linear-gradient(135deg, #fef3c7 0%, #fef9c3 100%); padding: 24px; border-radius: 12px; margin-bottom: 32px; border-left: 4px solid #f59e0b;'>
        <h3 style='color: #92400e; margin: 0 0 16px 0; font-size: 1.2rem;'>
            ⚠️ IMPORTANT - 2 Minute Setup Required
        </h3>
        <p style='color: #78350f; margin: 0 0 16px 0; font-size: 15px; line-height: 1.6;'>
            To receive automated renewal reminders and avoid missing important notifications, 
            please complete this <strong>one-time setup</strong>:
        </p>
        <ol style='color: #78350f; margin: 0; padding-left: 20px; font-size: 15px; line-height: 1.8;'>
            <li><strong>Add our email to your contacts:</strong> accounts@cybaemtech.net</li>
            <li><strong>Reply to this email</strong> with \"Confirmed\" (this establishes email thread)</li>
            <li><strong>Check your spam/junk folder</strong> for our emails and mark as \"Not Spam\"</li>
        </ol>
    </div>
    
    <div style='background: #e0f2fe; padding: 20px; border-radius: 12px; margin-bottom: 32px; border-left: 4px solid #0284c7;'>
        <h4 style='color: #075985; margin: 0 0 12px 0; font-size: 1rem;'>
            📧 Why is this setup important?
        </h4>
        <ul style='color: #075985; margin: 0; padding-left: 20px; font-size: 14px; line-height: 1.6;'>
            <li>We send <strong>automated renewal reminders</strong> before your license expires</li>
            <li>Without this setup, our emails may go to your spam folder</li>
            <li>You might <strong>miss important renewal notifications</strong></li>
            <li>This one-time setup ensures all future emails reach your inbox</li>
        </ul>
    </div>
    
    <div style='background: #f1f5f9; padding: 20px; border-radius: 12px; margin-bottom: 32px;'>
        <h4 style='color: #475569; margin: 0 0 12px 0; font-size: 1rem;'>
            🔔 Automated Reminder Schedule:
        </h4>
        <p style='color: #64748b; margin: 0 0 12px 0; font-size: 14px;'>
            You will receive renewal reminders at:
        </p>
        <div style='display: grid; grid-template-columns: 1fr 1fr; gap: 8px;'>
            <div style='background: white; padding: 8px 12px; border-radius: 6px; font-size: 13px; color: #475569;'>✓ 45 days before expiry</div>
            <div style='background: white; padding: 8px 12px; border-radius: 6px; font-size: 13px; color: #475569;'>✓ 30 days before expiry</div>
            <div style='background: white; padding: 8px 12px; border-radius: 6px; font-size: 13px; color: #475569;'>✓ 15 days before expiry</div>
            <div style='background: white; padding: 8px 12px; border-radius: 6px; font-size: 13px; color: #475569;'>✓ 7 days before expiry</div>
            <div style='background: white; padding: 8px 12px; border-radius: 6px; font-size: 13px; color: #475569;'>✓ 5 days before expiry</div>
            <div style='background: white; padding: 8px 12px; border-radius: 6px; font-size: 13px; color: #475569;'>✓ 1 day before expiry</div>
        </div>
    </div>
    
    <div style='text-align: center; margin-top: 32px;'>
        <p style='color: #64748b; font-size: 15px; margin: 0 0 16px 0;'>
            Need assistance? We're here to help!
        </p>
        <p style='color: #2563eb; font-size: 15px; margin: 0;'>
            📧 <strong>accounts@cybaemtech.net</strong>
        </p>
    </div>
    ";

    $footer = "Thank you for choosing Cybaem Technologies. We look forward to serving you!
    
    <br><br>
    <div style='background: #e0f2fe; padding: 12px; border-radius: 6px; border-left: 3px solid #0284c7; margin-top: 16px;'>
        <p style='color: #075985; margin: 0; font-size: 13px;'>
            <strong>📧 Action Required:</strong> Please reply to this email with \"Confirmed\" to ensure you receive all future notifications in your inbox.
        </p>
    </div>";

    $message = generateEmailTemplate($title, $content, $footer);
    $subject = "Welcome to Cybaem Technologies - License Purchase Confirmed";

    $emailSent = sendEmailNotification($clientEmail, $subject, $message);

    if ($emailSent) {
        echo json_encode([
            'success' => true,
            'message' => 'Welcome email sent successfully to ' . $clientEmail,
            'next_steps' => [
                'Follow up with client after 1-2 days',
                'Verify they received the email',
                'Confirm they added sender to contacts',
                'Send test automated reminder after 3 days'
            ]
        ]);
    } else {
        throw new Exception('Failed to send welcome email');
    }

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => $e->getMessage()
    ]);
}
?>