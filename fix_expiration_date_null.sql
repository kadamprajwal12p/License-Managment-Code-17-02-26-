-- Migration to allow NULL expiration dates
-- This fixes the issue where licenses without expiration dates show "Expires today (0 days)"

USE cybaemtechnet_LMS_Project;

-- Modify the expiration_date column to allow NULL values
ALTER TABLE license_purchases 
MODIFY COLUMN expiration_date TIMESTAMP NULL DEFAULT NULL;

-- Update existing invalid dates to NULL
UPDATE license_purchases 
SET expiration_date = NULL 
WHERE expiration_date = '0000-00-00 00:00:00' 
   OR expiration_date = '0000-00-00'
   OR expiration_date < '1970-01-01 00:00:00';

-- Verify the changes
SELECT 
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
LIMIT 10;

SELECT 'Migration completed successfully!' as Status;
