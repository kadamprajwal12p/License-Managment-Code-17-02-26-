<?php
/**
 * SMTP Diagnostic Tool (HTML Version)
 */

require_once __DIR__ . '/config/constants.php';
require_once __DIR__ . '/vendor/autoload.php';

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\SMTP;
use PHPMailer\PHPMailer\Exception;

?>
<!DOCTYPE html>
<html>
<head>
    <title>SMTP Connection Test</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background: #f8fafc; color: #1e293b; padding: 40px; line-height: 1.5; }
        .container { max-width: 800px; margin: 0 auto; background: white; padding: 30px; border-radius: 12px; shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1); }
        .success { background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; padding: 20px; border-radius: 8px; margin-top: 20px; text-align: center; }
        .failure { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; padding: 20px; border-radius: 8px; margin-top: 20px; }
        .info { background: #f1f5f9; padding: 15px; border-radius: 8px; margin-bottom: 20px; font-size: 14px; color: #475569; }
        pre { background: #0f172a; color: #38bdf8; padding: 20px; border-radius: 8px; overflow-x: auto; white-space: pre-wrap; font-size: 13px; margin: 20px 0; }
        h1 { margin-top: 0; color: #0f172a; font-size: 24px; }
        .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: bold; background: #e2e8f0; }
    </style>
</head>
<body>
    <div class="container">
        <h1>📧 SMTP Test Result</h1>
        
        <div class="info">
            <strong>Host:</strong> <?php echo SMTP_HOST; ?><br>
            <strong>Port:</strong> <?php echo SMTP_PORT; ?> <span class="badge"><?php echo SMTP_SECURE; ?></span><br>
            <strong>User:</strong> <?php echo SMTP_USER; ?>
        </div>

        <h3>Communication Log:</h3>
        <pre>
<?php
$mail = new PHPMailer(true);

try {
    $mail->SMTPDebug = SMTP::DEBUG_SERVER;
    $mail->Debugoutput = function ($str, $level) {
        echo htmlspecialchars($str);
        if (ob_get_level() > 0)
            ob_flush();
        flush();
    };

    $mail->isSMTP();
    $mail->Host = SMTP_HOST;
    $mail->SMTPAuth = SMTP_AUTH;
    $mail->Username = SMTP_USER;
    $mail->Password = SMTP_PASS;
    $mail->SMTPSecure = SMTP_SECURE;
    $mail->Port = SMTP_PORT;
    $mail->Timeout = 20;

    $mail->setFrom(SMTP_FROM_EMAIL, SMTP_FROM_NAME);
    $to = $_GET['to'] ?? SMTP_USER;
    $mail->addAddress($to);

    $mail->isHTML(true);
    $mail->Subject = 'Manual SMTP Test - ' . date('H:i:s');
    $mail->Body = '<h1>SMTP Test Successful!</h1><p>Your SMTP configuration is working correctly.</p>';

    $mail->send();

    echo "</pre>";
    echo "<div class='success'>
            <div style='font-size: 40px; margin-bottom: 10px;'>✅</div>
            <strong>SUCCESS!</strong><br>
            A test email has been sent to <strong>" . htmlspecialchars($to) . "</strong>.<br>
            Please check your inbox (including spam folder).
          </div>";
} catch (Exception $e) {
    echo "</pre>";
    echo "<div class='failure'>
            <div style='font-size: 40px; margin-bottom: 10px;'>❌</div>
            <strong>MESSAGE FAILED</strong><br>
            " . htmlspecialchars($mail->ErrorInfo) . "
          </div>";
}
?>
    </div>
</body>
</html>