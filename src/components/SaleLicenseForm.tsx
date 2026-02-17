import React, { useState, useEffect, useRef } from 'react';
import { AlertCircle, X, Loader2, Search, Plus, Check, User, Phone, Mail, MapPin, Building2, Receipt, ArrowRight } from 'lucide-react';
import { getApiBaseUrl } from '../utils/api';
import { getGSTInfo } from '../utils/gst';

interface SaleLicenseFormProps {
    onSuccess: () => void;
    onCancel: () => void;
}

function SaleLicenseForm({ onSuccess, onCancel }: SaleLicenseFormProps) {
    const [clients, setClients] = useState<any[]>([]);
    const [purchases, setPurchases] = useState<any[]>([]);
    const [selectedClientId, setSelectedClientId] = useState('');
    const [selectedPurchaseId, setSelectedPurchaseId] = useState('');
    const [manualItemName, setManualItemName] = useState('');
    const [sellingAmount, setSellingAmount] = useState('');
    const [quantity, setQuantity] = useState('1');
    const [saleDate, setSaleDate] = useState(new Date().toISOString().split('T')[0]);
    const [expiryDate, setExpiryDate] = useState('');
    const [invoiceNo, setInvoiceNo] = useState('');
    const [durationMonths, setDurationMonths] = useState('');
    const [paymentStatus, setPaymentStatus] = useState('Pending');
    const [paymentNote, setPaymentNote] = useState('');

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Search/Dropdown state
    const [purchaseSearchTerm, setPurchaseSearchTerm] = useState('');
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const clientsResponse = await fetch(`${getApiBaseUrl()}/clients`);
                const clientsResult = await clientsResponse.json();
                if (clientsResult.success) setClients(clientsResult.data || []);

                const purchasesResponse = await fetch(`${getApiBaseUrl()}/licenses`);
                const purchasesResult = await purchasesResponse.json();
                if (purchasesResult.success) setPurchases(purchasesResult.data || []);

                const invoiceResponse = await fetch(`${getApiBaseUrl()}/sales/next-invoice`);
                const invoiceResult = await invoiceResponse.json();
                if (invoiceResult.success && invoiceResult.data) {
                    setInvoiceNo(invoiceResult.data.invoice_no);
                } else {
                    setInvoiceNo('CYB0001');
                }
            } catch (err) {
                console.error('Failed to fetch data:', err);
                setInvoiceNo('CYB0001');
            }
        };
        fetchData();
    }, []);

    // Close dropdown on outside click
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsDropdownOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        if (selectedPurchaseId && purchases.length > 0) {
            const selectedPurchase = purchases.find(p => String(p.id) === String(selectedPurchaseId));
            if (selectedPurchase?.expiration_date) {
                const expDate = selectedPurchase.expiration_date;
                const purDate = selectedPurchase.purchase_date;
                if (expDate && expDate !== '0000-00-00' && expDate !== 'null' && !(purDate && expDate.split(' ')[0] === purDate.split(' ')[0])) {
                    setExpiryDate(expDate.split(' ')[0]);
                } else {
                    setExpiryDate('');
                }
            } else {
                setExpiryDate('');
            }
        }
    }, [selectedPurchaseId, purchases]);

    const getSelectedPurchase = () => purchases.find(p => String(p.id) === String(selectedPurchaseId));
    const getSelectedClient = () => clients.find(c => String(c.id) === String(selectedClientId));

    const calculatePurchaseAmount = () => {
        const p = getSelectedPurchase();
        if (!p) return 0; // Manual service has 0 purchase cost
        return (parseFloat(p?.cost_per_user) || 0) * (parseInt(quantity) || 0);
    };

    const currentPurchase = getSelectedPurchase();
    // For manual services, default vendor is CybaemTech and GST is Registered Business - Regular
    const vendorGSTInfo = getGSTInfo(currentPurchase?.vendor_gst_treatment || 'Registered Business - Regular');
    const clientGSTInfo = getGSTInfo(getSelectedClient()?.gst_treatment || 'Registered Business - Regular');

    const calculatePurchaseGST = () => calculatePurchaseAmount() * vendorGSTInfo.rate;
    const calculateSellingAmountTotal = () => (parseFloat(sellingAmount) || 0) * (parseInt(quantity) || 0);
    const calculateSellingGST = () => calculateSellingAmountTotal() * clientGSTInfo.rate;
    const calculateMargin = () => calculateSellingAmountTotal() - calculatePurchaseAmount();

    const filteredPurchases = purchases.filter(p =>
    (p.tool_name.toLowerCase().includes(purchaseSearchTerm.toLowerCase()) ||
        p.vendor.toLowerCase().includes(purchaseSearchTerm.toLowerCase()))
    );

    const handleSelectPurchase = (p: any) => {
        setSelectedPurchaseId(String(p.id));
        setManualItemName('');
        setPurchaseSearchTerm(`${p.tool_name} - ${p.vendor}`);
        setIsDropdownOpen(false);
    };

    const handleCreateNewService = () => {
        setSelectedPurchaseId('');
        setManualItemName(purchaseSearchTerm);
        setIsDropdownOpen(false);
    };

    const handleApplyDuration = () => {
        if (!saleDate || !durationMonths) return;

        const date = new Date(saleDate);
        const months = parseInt(durationMonths);
        if (isNaN(months)) return;

        const targetDate = new Date(date.getFullYear(), date.getMonth() + months, date.getDate());

        if (targetDate.getDate() !== date.getDate()) {
            targetDate.setDate(0);
        }

        setExpiryDate(targetDate.toISOString().split('T')[0]);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (!selectedClientId) { setError('Please select a client'); return; }
        if (!selectedPurchaseId && !manualItemName) { setError('Please select or enter an item/service'); return; }
        if (!sellingAmount || parseFloat(sellingAmount) <= 0) { setError('Selling amount must be > 0'); return; }
        if (!quantity || parseInt(quantity) <= 0) { setError('Quantity must be > 0'); return; }

        if (selectedPurchaseId) {
            const p = getSelectedPurchase();
            if (p && parseInt(quantity) > (parseInt(p.quantity) || 0)) {
                setError(`Only ${p.quantity} items available in stock`);
                return;
            }
        }

        setLoading(true);
        try {
            const currentP = getSelectedPurchase();
            const toolNameFinal = currentP ? currentP.tool_name : manualItemName;
            const vendorFinal = currentP ? currentP.vendor : 'CybaemTech';

            // DEBUG: Log current state before submission
            console.log('=== SALE SUBMISSION DEBUG ===');
            console.log('selectedPurchaseId:', selectedPurchaseId);
            console.log('manualItemName:', manualItemName);
            console.log('currentPurchase:', currentP);
            console.log('Will send purchase_id:', selectedPurchaseId || null);
            console.log('===========================');

            const saleData = {
                client_id: selectedClientId,
                purchase_id: selectedPurchaseId || null,
                tool_name: toolNameFinal,
                vendor: vendorFinal,
                invoice_no: invoiceNo.trim() || null,
                quantity: parseInt(quantity),
                purchase_amount: calculatePurchaseAmount(),
                purchase_gst: calculatePurchaseGST(),
                total_purchase_cost: calculatePurchaseAmount() + calculatePurchaseGST(),
                selling_amount: calculateSellingAmountTotal(),
                selling_gst: calculateSellingGST(),
                total_selling_price: calculateSellingAmountTotal() + calculateSellingGST(),
                net_gst_paid: calculateSellingGST() - calculatePurchaseGST(),
                margin: calculateMargin(),
                sale_date: saleDate,
                expiry_date: expiryDate || null,
                payment_status: paymentStatus,
                payment_note: paymentNote || null
            };

            const response = await fetch(`${getApiBaseUrl()}/sales`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(saleData),
            });

            const result = await response.json();
            if (!result.success) throw new Error(result.error || 'Failed to create sale');
            onSuccess();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to create sale');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="bg-blue-50 dark:bg-blue-900/10 rounded-xl p-5 border-2 border-blue-200 dark:border-blue-800">
                <label className="block text-sm font-semibold text-blue-700 dark:text-blue-300 mb-2">Invoice Number (Auto)</label>
                <input type="text" value={invoiceNo} readOnly className="block w-full rounded-xl bg-white dark:bg-dark-800 px-4 py-3 text-lg font-bold text-blue-600 dark:text-blue-400 border-2 border-blue-100" />
            </div>

            {error && (
                <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-lg flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <AlertCircle className="h-5 w-5 text-red-500" />
                        <p className="text-red-700 text-sm font-medium">{error}</p>
                    </div>
                    <button onClick={() => setError(null)}><X className="h-5 w-5 text-red-400" /></button>
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="md:col-span-2">
                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">Client *</label>
                        <select
                            value={selectedClientId}
                            onChange={(e) => setSelectedClientId(e.target.value)}
                            className="block w-full rounded-xl border-2 border-gray-200 dark:border-dark-600 bg-white dark:bg-dark-800 px-4 py-3 focus:border-blue-500 outline-none transition-all"
                            required
                        >
                            <option value="">Select a client</option>
                            {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </div>

                    {selectedClientId && clients.find(c => String(c.id) === String(selectedClientId)) && (
                        <div className="md:col-span-2 animate-in fade-in slide-in-from-top-2 duration-300">
                            <div className="bg-blue-50 dark:bg-dark-700/50 rounded-xl p-4 border border-blue-200 dark:border-dark-600 space-y-3">
                                <div className="flex items-center gap-2 pb-2 border-b border-blue-200 dark:border-dark-600">
                                    <Building2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                                    <span className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">Client Details</span>
                                </div>

                                {(() => {
                                    const c = clients.find(client => String(client.id) === String(selectedClientId));
                                    return (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-6">
                                            <div className="flex items-start gap-3">
                                                <div className="p-1.5 bg-purple-100 dark:bg-purple-900/30 rounded-lg shrink-0">
                                                    <User className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" />
                                                </div>
                                                <div>
                                                    <p className="text-[10px] uppercase font-bold text-gray-400 dark:text-gray-500 tracking-tight">Contact Person</p>
                                                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{c.contact_person || 'Not provided'}</p>
                                                </div>
                                            </div>

                                            <div className="flex items-start gap-3">
                                                <div className="p-1.5 bg-green-100 dark:bg-green-900/30 rounded-lg shrink-0">
                                                    <Mail className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-[10px] uppercase font-bold text-gray-400 dark:text-gray-500 tracking-tight">Email Address</p>
                                                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300 truncate">{c.email || 'Not provided'}</p>
                                                </div>
                                            </div>

                                            <div className="flex items-start gap-3">
                                                <div className="p-1.5 bg-orange-100 dark:bg-orange-900/30 rounded-lg shrink-0">
                                                    <Phone className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
                                                </div>
                                                <div>
                                                    <p className="text-[10px] uppercase font-bold text-gray-400 dark:text-gray-500 tracking-tight">Phone Number</p>
                                                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{c.phone || 'Not provided'}</p>
                                                </div>
                                            </div>

                                            <div className="flex items-start gap-3">
                                                <div className="p-1.5 bg-yellow-100 dark:bg-yellow-900/30 rounded-lg shrink-0">
                                                    <Receipt className="h-3.5 w-3.5 text-yellow-600 dark:text-yellow-400" />
                                                </div>
                                                <div>
                                                    <p className="text-[10px] uppercase font-bold text-gray-400 dark:text-gray-500 tracking-tight">GST Treatment</p>
                                                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{c.gst_treatment || 'Not specified'}</p>
                                                </div>
                                            </div>

                                            <div className="flex items-start gap-3 sm:col-span-2">
                                                <div className="p-1.5 bg-blue-100 dark:bg-blue-900/30 rounded-lg shrink-0">
                                                    <MapPin className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                                                </div>
                                                <div>
                                                    <p className="text-[10px] uppercase font-bold text-gray-400 dark:text-gray-500 tracking-tight">Address</p>
                                                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300 leading-relaxed">{c.address || 'Not provided'}</p>
                                                </div>
                                            </div>

                                            {c.gst && (
                                                <div className="flex items-start gap-3 sm:col-span-2">
                                                    <div className="p-1.5 bg-pink-100 dark:bg-pink-900/30 rounded-lg shrink-0">
                                                        <span className="text-[10px] font-bold text-pink-600 dark:text-pink-400">GST</span>
                                                    </div>
                                                    <div>
                                                        <p className="text-[10px] uppercase font-bold text-gray-400 dark:text-gray-500 tracking-tight">GST Number</p>
                                                        <p className="text-sm font-bold text-gray-700 dark:text-gray-300 font-mono">{c.gst}</p>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })()}
                            </div>
                        </div>
                    )}

                    <div className="md:col-span-2 relative" ref={dropdownRef}>
                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">Purchase Item / Service *</label>
                        <div className="relative">
                            <input
                                type="text"
                                value={purchaseSearchTerm}
                                onChange={(e) => {
                                    setPurchaseSearchTerm(e.target.value);
                                    setIsDropdownOpen(true);
                                    if (selectedPurchaseId) setSelectedPurchaseId('');
                                    if (manualItemName) setManualItemName('');
                                }}
                                onFocus={() => setIsDropdownOpen(true)}
                                placeholder="Search purchase or type new service name..."
                                className="block w-full rounded-xl border-2 border-gray-200 dark:border-dark-600 bg-white dark:bg-dark-800 pl-11 pr-4 py-3 focus:border-blue-500 outline-none transition-all"
                            />
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                            {(selectedPurchaseId || manualItemName) && (
                                <Check className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-green-500" />
                            )}
                        </div>

                        {isDropdownOpen && (purchaseSearchTerm || filteredPurchases.length > 0) && (
                            <div className="absolute z-50 w-full mt-2 bg-white dark:bg-dark-800 border-2 border-gray-100 dark:border-dark-700 rounded-xl shadow-xl max-h-60 overflow-y-auto overflow-x-hidden">
                                {filteredPurchases.map(p => (
                                    <button
                                        key={p.id}
                                        type="button"
                                        onClick={() => handleSelectPurchase(p)}
                                        className="w-full text-left px-4 py-3 hover:bg-blue-50 dark:hover:bg-blue-900/10 flex items-center justify-between border-b border-gray-50 dark:border-dark-700 last:border-0 transition-colors"
                                    >
                                        <div>
                                            <div className="font-bold text-gray-900 dark:text-white">{p.tool_name}</div>
                                            <div className="text-xs text-gray-500 dark:text-gray-400">
                                                Vendor: {p.vendor} | Purchased: {p.purchased_quantity || p.quantity} | Available: {p.quantity}
                                            </div>
                                        </div>
                                        {selectedPurchaseId === String(p.id) && <Check className="h-4 w-4 text-blue-600" />}
                                    </button>
                                ))}

                                {purchaseSearchTerm && !filteredPurchases.find(p => `${p.tool_name} - ${p.vendor}` === purchaseSearchTerm) && (
                                    <button
                                        type="button"
                                        onClick={handleCreateNewService}
                                        className="w-full text-left px-4 py-4 hover:bg-green-50 dark:hover:bg-green-900/10 flex items-center gap-3 text-green-600 dark:text-green-400 font-semibold transition-colors"
                                    >
                                        <Plus className="h-5 w-5" />
                                        <span>Add "{purchaseSearchTerm}" as In-house Service</span>
                                    </button>
                                )}
                            </div>
                        )}
                        {manualItemName && !isDropdownOpen && (
                            <div className="mt-1 text-xs text-green-600 dark:text-green-400 flex items-center gap-1">
                                <Plus className="h-3 w-3" /> New In-house Service selected: {manualItemName}
                            </div>
                        )}
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">Selling Amount (₹) *</label>
                        <input
                            type="number"
                            step="0.01"
                            value={sellingAmount}
                            onChange={(e) => setSellingAmount(e.target.value)}
                            className="block w-full rounded-xl border-2 border-gray-200 dark:border-dark-600 bg-white dark:bg-dark-800 px-4 py-3 focus:border-blue-500 outline-none transition-all"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">Quantity *</label>
                        <input
                            type="number"
                            min="1"
                            max={selectedPurchaseId && currentPurchase ? parseInt(currentPurchase.quantity) : undefined}
                            value={quantity}
                            onChange={(e) => setQuantity(e.target.value)}
                            className="block w-full rounded-xl border-2 border-gray-200 dark:border-dark-600 bg-white dark:bg-dark-800 px-4 py-3 focus:border-blue-500 outline-none transition-all"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">Sale Date *</label>
                        <input
                            type="date"
                            value={saleDate}
                            onChange={(e) => setSaleDate(e.target.value)}
                            className="block w-full rounded-xl border-2 border-gray-200 dark:border-dark-600 bg-white dark:bg-dark-800 px-4 py-3 focus:border-blue-500 outline-none transition-all"
                            required
                        />
                    </div>

                    <div className="flex items-end gap-2">
                        <div className="flex-1">
                            <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">Duration (Months)</label>
                            <input
                                type="number"
                                min="1"
                                value={durationMonths}
                                onChange={(e) => setDurationMonths(e.target.value)}
                                className="block w-full rounded-xl border-2 border-gray-200 dark:border-dark-600 bg-white dark:bg-dark-800 px-4 py-3 focus:border-blue-500 outline-none transition-all"
                                placeholder="Months"
                            />
                        </div>
                        <button
                            type="button"
                            onClick={handleApplyDuration}
                            className="p-3.5 mb-[0.5px] rounded-xl bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-900/50 transition-all border border-green-200 dark:border-green-800"
                            title="Apply Duration to Expiry Date"
                        >
                            <ArrowRight className="h-5 w-5" />
                        </button>
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">Expiry Date</label>
                        <input
                            type="date"
                            value={expiryDate}
                            onChange={(e) => setExpiryDate(e.target.value)}
                            className="block w-full rounded-xl border-2 border-gray-200 dark:border-dark-600 bg-white dark:bg-dark-800 px-4 py-3 focus:border-blue-500 outline-none transition-all"
                        />
                    </div>

                    {/* <div className="md:col-span-1">
                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">Payment Status *</label>
                        <select
                            value={paymentStatus}
                            onChange={(e) => setPaymentStatus(e.target.value)}
                            className={`block w-full rounded-xl border-2 px-4 py-3 font-bold transition-all ${paymentStatus === 'Paid'
                                    ? 'border-green-200 bg-green-50 text-green-700 dark:bg-green-900/10 dark:text-green-400'
                                    : 'border-orange-200 bg-orange-50 text-orange-700 dark:bg-orange-900/10 dark:text-orange-400'
                                }`}
                            required
                        >
                            <option value="Pending">Pending</option>
                            <option value="Paid">Paid</option>
                        </select>
                    </div> */}

                    {/* <div className="md:col-span-2">
                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">Payment Note (Optional)</label>
                        <textarea
                            value={paymentNote}
                            onChange={(e) => setPaymentNote(e.target.value)}
                            className="block w-full rounded-xl border-2 border-gray-200 dark:border-dark-600 bg-white dark:bg-dark-800 px-4 py-3 min-h-[80px]"
                            placeholder="Add any payment details, transaction reference, etc."
                        />
                    </div> */}
                </div>

                <div className="bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-900/10 dark:to-pink-900/10 p-5 rounded-xl border-2 border-purple-100 dark:border-purple-900 shadow-sm transition-all hover:shadow-md">
                    <div className="flex justify-between items-center text-sm mb-2">
                        <span className="text-gray-600 dark:text-gray-400 font-medium">Total Selling:</span>
                        <span className="font-bold text-gray-900 dark:text-white">₹{calculateSellingAmountTotal().toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm mb-2">
                        <span className="text-gray-600 dark:text-gray-400 font-medium">GST ({clientGSTInfo.label}):</span>
                        <span className="font-bold text-gray-900 dark:text-white">₹{calculateSellingGST().toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                    <div className="flex justify-between items-center pt-3 border-t-2 border-purple-100 dark:border-purple-800">
                        <span className="text-lg font-bold text-gray-900 dark:text-white">Margin (Profit):</span>
                        <span className={`text-xl font-bold ${calculateMargin() >= 0 ? 'text-purple-600' : 'text-red-600'}`}>
                            ₹{calculateMargin().toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>
                    </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-dark-700">
                    <button
                        type="button"
                        onClick={onCancel}
                        className="px-6 py-3 rounded-xl bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 font-semibold hover:bg-gray-200 transition-all"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={loading}
                        className="px-8 py-3 rounded-xl bg-green-600 text-white font-semibold hover:bg-green-700 disabled:opacity-50 shadow-lg shadow-green-200 dark:shadow-none transition-all"
                    >
                        {loading ? <Loader2 className="h-5 w-5 animate-spin mx-auto" /> : 'Create Sale'}
                    </button>
                </div>
            </form>
        </div>
    );
}

export default SaleLicenseForm;
