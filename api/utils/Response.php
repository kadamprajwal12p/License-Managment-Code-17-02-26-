<?php

class Response
{
    /**
     * Send a success response
     */
    public static function success($data = null, $message = 'Success', $statusCode = 200)
    {
        // Clear ALL existing output buffers to ensure clean JSON
        while (ob_get_level() > 0) {
            ob_end_clean();
        }

        header('Content-Type: application/json; charset=UTF-8');
        header('X-Content-Type-Options: nosniff');
        http_response_code($statusCode);

        $response = [
            'success' => true,
            'message' => $message,
            'data' => $data,
            'timestamp' => date('Y-m-d H:i:s')
        ];

        // Ensure data is UTF-8 safe before encoding
        $response = self::utf8_encode_recursive($response);

        $json = json_encode($response);

        if ($json === false) {
            error_log("JSON Encoding Error: " . json_last_error_msg());
            // Fallback with minimal data if encoding fails
            $json = json_encode([
                'success' => true,
                'message' => $message . ' (Note: Some details could not be encoded)',
                'data' => [
                    'imported' => $data['imported'] ?? 0,
                    'failed' => $data['failed'] ?? 0,
                    'total' => $data['total'] ?? 0,
                    'encoding_error' => json_last_error_msg()
                ],
                'timestamp' => date('Y-m-d H:i:s')
            ]);
        }

        echo $json;
        exit;
    }

    /**
     * Send an error response
     */
    public static function error($message = 'Error occurred', $statusCode = 500, $data = null)
    {
        while (ob_get_level() > 0) {
            ob_end_clean();
        }

        header('Content-Type: application/json; charset=UTF-8');
        header('X-Content-Type-Options: nosniff');
        http_response_code($statusCode);

        $response = [
            'success' => false,
            'message' => $message,
            'error' => $message,
            'data' => $data,
            'timestamp' => date('Y-m-d H:i:s')
        ];

        $response = self::utf8_encode_recursive($response);
        $json = json_encode($response);

        if ($json === false) {
            $json = json_encode([
                'success' => false,
                'message' => 'Internal Server Error (Encoding Failed)',
                'timestamp' => date('Y-m-d H:i:s')
            ]);
        }

        echo $json;
        exit;
    }

    /**
     * Recursively UTF-8 encode data
     */
    private static function utf8_encode_recursive($data)
    {
        if (is_string($data)) {
            return mb_convert_encoding($data, 'UTF-8', 'UTF-8');
        } elseif (is_array($data)) {
            foreach ($data as $key => $value) {
                $data[$key] = self::utf8_encode_recursive($value);
            }
        } elseif (is_object($data)) {
            foreach ($data as $key => $value) {
                $data->$key = self::utf8_encode_recursive($value);
            }
        }
        return $data;
    }

    public static function notFound($message = 'Resource not found')
    {
        self::error($message, 404);
    }

    public static function unauthorized($message = 'Unauthorized')
    {
        self::error($message, 401);
    }

    public static function badRequest($message = 'Bad request')
    {
        self::error($message, 400);
    }

    public static function forbidden($message = 'Forbidden')
    {
        self::error($message, 403);
    }
}
