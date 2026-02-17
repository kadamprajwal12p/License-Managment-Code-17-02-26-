import React, { useState } from 'react';
import { Mail, Send, CheckCircle, AlertCircle, Loader2, X, Info } from 'lucide-react';
import { getApiBaseUrl } from '../utils/api';

interface WelcomeEmailSenderProps {
    clientEmail: string;
    clientName: string;
    licenseName?: string;
    quantity?: number;
    purchaseDate?: string;
    expiryDate?: string;
    onSuccess?: () => void;
}

export function WelcomeEmailSender({
    clientEmail,
    clientName,
    licenseName = '',
    quantity = 1,
    purchaseDate = new Date().toISOString().split('T')[0],
    expiryDate = '',
    onSuccess
}: WelcomeEmailSenderProps) {
    const [sending, setSending] = useState(false);
    const [result, setResult] = useState<{ success: boolean; message: string; nextSteps?: string[] } | null>(null);
    const [showInfo, setShowInfo] = useState(true);

    const sendWelcomeEmail = async () => {
        setSending(true);
        setResult(null);

        try {
            const response = await fetch(`${getApiBaseUrl()}/send_welcome_email.php`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    client_email: clientEmail,
                    client_name: clientName,
                    license_name: licenseName,
                    quantity: quantity,
                    purchase_date: purchaseDate,
                    expiry_date: expiryDate
                }),
            });

            const data = await response.json();

            if (data.success) {
                setResult({
                    success: true,
                    message: data.message,
                    nextSteps: data.next_steps
                });
                if (onSuccess) {
                    onSuccess();
                }
            } else {
                setResult({
                    success: false,
                    message: data.error || 'Failed to send welcome email'
                });
            }
        } catch (error) {
            console.error('Welcome email error:', error);
            setResult({
                success: false,
                message: 'Network error. Please try again.'
            });
        } finally {
            setSending(false);
        }
    };

    return (
        <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-lg p-6 border border-blue-200 dark:border-blue-800">
            <div className="flex items-start gap-3 mb-4">
                <Mail className="w-6 h-6 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-1" />
                <div className="flex-1">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                        Send Welcome Email to Client
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                        Send a professional welcome email with setup instructions to ensure future automated emails reach their inbox.
                    </p>
                </div>
            </div>

            {showInfo && (
                <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4 mb-4">
                    <div className="flex items-start gap-3">
                        <Info className="w-5 h-5 text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" />
                        <div className="flex-1">
                            <h4 className="font-semibold text-yellow-900 dark:text-yellow-100 text-sm mb-2">
                                Why send a welcome email?
                            </h4>
                            <ul className="text-xs text-yellow-800 dark:text-yellow-200 space-y-1 list-disc list-inside">
                                <li>Establishes email thread with client</li>
                                <li>Instructs them to add sender to contacts</li>
                                <li>Prevents future automated emails from going to spam</li>
                                <li>Professional onboarding experience</li>
                            </ul>
                        </div>
                        <button
                            onClick={() => setShowInfo(false)}
                            className="text-yellow-600 dark:text-yellow-400 hover:text-yellow-800 dark:hover:text-yellow-200"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            )}

            <div className="bg-white dark:bg-gray-800 rounded-lg p-4 mb-4 border border-gray-200 dark:border-gray-700">
                <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                        <span className="text-gray-500 dark:text-gray-400">Client:</span>
                        <p className="font-medium text-gray-900 dark:text-white">{clientName}</p>
                    </div>
                    <div>
                        <span className="text-gray-500 dark:text-gray-400">Email:</span>
                        <p className="font-medium text-gray-900 dark:text-white">{clientEmail}</p>
                    </div>
                    {licenseName && (
                        <div className="col-span-2">
                            <span className="text-gray-500 dark:text-gray-400">License:</span>
                            <p className="font-medium text-gray-900 dark:text-white">{licenseName}</p>
                        </div>
                    )}
                </div>
            </div>

            {result && (
                <div className={`mb-4 p-4 rounded-lg border ${result.success
                        ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
                        : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
                    }`}>
                    <div className="flex items-start gap-3">
                        {result.success ? (
                            <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0" />
                        ) : (
                            <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0" />
                        )}
                        <div className="flex-1">
                            <p className={`font-medium text-sm ${result.success
                                    ? 'text-green-900 dark:text-green-100'
                                    : 'text-red-900 dark:text-red-100'
                                }`}>
                                {result.message}
                            </p>
                            {result.success && result.nextSteps && (
                                <div className="mt-3">
                                    <p className="text-xs font-semibold text-green-800 dark:text-green-200 mb-2">
                                        Next Steps:
                                    </p>
                                    <ul className="text-xs text-green-700 dark:text-green-300 space-y-1 list-disc list-inside">
                                        {result.nextSteps.map((step, index) => (
                                            <li key={index}>{step}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <button
                onClick={sendWelcomeEmail}
                disabled={sending || !clientEmail}
                className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium transition-colors"
            >
                {sending ? (
                    <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Sending Welcome Email...
                    </>
                ) : (
                    <>
                        <Send className="w-5 h-5" />
                        Send Welcome Email
                    </>
                )}
            </button>

            <p className="text-xs text-gray-500 dark:text-gray-400 mt-3 text-center">
                This email includes instructions for the client to whitelist our sender address
            </p>
        </div>
    );
}
