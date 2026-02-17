import React, { useState, useEffect } from 'react';
import { Upload, FileText, Camera, Loader2, AlertCircle, X, User, Phone, Mail, MapPin, Building2, Receipt, ArrowRight, Search, Plus, Check } from 'lucide-react';
import { getApiBaseUrl } from '../utils/api';
import { getGSTInfo } from '../utils/gst';

interface PurchaseLicenseFormProps {
    onSuccess: () => void;
    onCancel: () => void;
    onSkipToSell?: () => void;
}

function PurchaseLicenseForm({ onSuccess, onCancel, onSkipToSell }: PurchaseLicenseFormProps) {
    // Form state
    const [vendors, setVendors] = useState<any[]>([]);
    const [currencies, setCurrencies] = useState<any[]>([]);
    const [selectedVendorId, setSelectedVendorId] = useState('');
    const [invoiceNo, setInvoiceNo] = useState('');
    const [toolName, setToolName] = useState('');
    const [costPerUser, setCostPerUser] = useState('');
    const [quantity, setQuantity] = useState('1');
    const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().split('T')[0]);
    const [expirationDate, setExpirationDate] = useState('');
    const [billFile, setBillFile] = useState<File | null>(null);
    const [billFileName, setBillFileName] = useState<string>('');
    const [durationMonths, setDurationMonths] = useState('');
    const [paymentStatus, setPaymentStatus] = useState('Pending');
    const [paymentNote, setPaymentNote] = useState('');

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isScanning, setIsScanning] = useState(false);

    // Items search/dropdown state
    const [items, setItems] = useState<any[]>([]);
    const [isItemsDropdownOpen, setIsItemsDropdownOpen] = useState(false);
    const itemsDropdownRef = React.useRef<HTMLDivElement>(null);

    const fileInputRef = React.useRef<HTMLInputElement>(null);

    const handleScanClick = () => {
        fileInputRef.current?.click();
    };

    const handleFileScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsScanning(true);
        setError(null);

        try {
            const formData = new FormData();
            formData.append('image', file);

            const response = await fetch(`${getApiBaseUrl()}/ai/scan-invoice`, {
                method: 'POST',
                body: formData
            });

            const result = await response.json();
            if (result.success && result.data) {
                const { ocr_data, match, confidence } = result.data;

                if (ocr_data.invoice_no) setInvoiceNo(ocr_data.invoice_no);
                if (ocr_data.tool_name) setToolName(ocr_data.tool_name);
                if (ocr_data.total_amount) setCostPerUser(ocr_data.total_amount.toString());
                if (ocr_data.date) setPurchaseDate(ocr_data.date);

                if (match.vendor && confidence >= 90) {
                    setSelectedVendorId(match.vendor.id.toString());
                } else {
                    alert("No high-confidence vendor match found in system. Please verify or add new vendor.");
                }
            } else {
                throw new Error(result.error || 'Failed to extract data');
            }
        } catch (err) {
            console.error('Scan error:', err);
            setError('Could not scan invoice. Entering details manually.');
        } finally {
            setIsScanning(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    useEffect(() => {
        const fetchData = async () => {
            try {
                const vendorsResponse = await fetch(`${getApiBaseUrl()}/vendors`);
                const vendorsResult = await vendorsResponse.json();
                if (vendorsResult.success) {
                    setVendors(vendorsResult.data || []);
                }

                const currenciesResponse = await fetch(`${getApiBaseUrl()}/currencies`);
                const currenciesResult = await currenciesResponse.json();
                if (currenciesResult.success) {
                    setCurrencies(currenciesResult.data || []);
                }

                const itemsResponse = await fetch(`${getApiBaseUrl()}/items`);
                const itemsResult = await itemsResponse.json();
                if (itemsResult.success) {
                    setItems(itemsResult.data || []);
                }
            } catch (err) {
                console.error('Failed to fetch data:', err);
            }
        };
        fetchData();
    }, []);

    // Close dropdown on outside click
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (itemsDropdownRef.current && !itemsDropdownRef.current.contains(event.target as Node)) {
                setIsItemsDropdownOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        if (selectedVendorId && vendors.length > 0) {
            const selectedVendor = vendors.find(v => String(v.id) === String(selectedVendorId));
            if (selectedVendor) {
                if (selectedVendor.amount && parseFloat(selectedVendor.amount) > 0) {
                    setCostPerUser(String(selectedVendor.amount));
                }
                if (selectedVendor.quantity && parseInt(selectedVendor.quantity) > 0) {
                    setQuantity(String(selectedVendor.quantity));
                }
            }
        }
    }, [selectedVendorId, vendors]);

    const filteredItems = items.filter(item =>
        item.name.toLowerCase().includes(toolName.toLowerCase()) ||
        (item.vendor && item.vendor.toLowerCase().includes(toolName.toLowerCase()))
    );

    const handleSelectItem = (item: any) => {
        setToolName(item.name);
        setIsItemsDropdownOpen(false);
    };

    const handleCreateNewItem = () => {
        setIsItemsDropdownOpen(false);
    };

    const getVendorCurrency = () => {
        if (!selectedVendorId || vendors.length === 0) return null;
        const vendor = vendors.find(v => String(v.id) === String(selectedVendorId));
        if (!vendor || !vendor.currency_id) return null;
        return currencies.find(c => String(c.id) === String(vendor.currency_id));
    };


    const convertToINR = (amount: number) => {
        const vendorCurrency = getVendorCurrency();
        if (!vendorCurrency || vendorCurrency.code === 'INR') return amount;
        const exchangeRate = parseFloat(vendorCurrency.exchange_rate_to_inr) || 1;
        return amount * exchangeRate;
    };

    const calculateAmount = () => (parseFloat(costPerUser) || 0) * (parseInt(quantity) || 0);
    const calculateAmountINR = () => convertToINR(calculateAmount());

    const getSelectedVendorGSTInfo = () => {
        if (!selectedVendorId || vendors.length === 0) return getGSTInfo('Registered Business - Regular');
        const vendor = vendors.find(v => String(v.id) === String(selectedVendorId));
        return getGSTInfo(vendor?.gst_treatment || 'Registered Business - Regular');
    };

    const handleApplyDuration = () => {
        if (!purchaseDate || !durationMonths) return;

        const date = new Date(purchaseDate);
        const months = parseInt(durationMonths);
        if (isNaN(months)) return;

        // Using a robust method to add months
        const targetDate = new Date(date.getFullYear(), date.getMonth() + months, date.getDate());

        // Handle month-end overflow (e.g., Jan 31 + 1 month = Feb 28/29 instead of March 2)
        if (targetDate.getDate() !== date.getDate()) {
            targetDate.setDate(0);
        }

        setExpirationDate(targetDate.toISOString().split('T')[0]);
    };

    const calculateGSTAmount = () => calculateAmountINR() * getSelectedVendorGSTInfo().rate;

    const handleBillFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
            if (!allowedTypes.includes(file.type)) {
                setError('Only PDF, JPG, PNG, DOC, and DOCX files are allowed');
                return;
            }
            setBillFile(file);
            setBillFileName(file.name);
            setError(null);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (!selectedVendorId) { setError('Please select a vendor'); return; }
        if (!toolName.trim()) { setError('Item Name is required'); return; }
        if (!costPerUser || parseFloat(costPerUser) <= 0) { setError('Cost is required and must be greater than 0'); return; }
        if (!quantity || parseInt(quantity) <= 0) { setError('Quantity is required and must be greater than 0'); return; }
        if (!purchaseDate) { setError('Purchase Date is required'); return; }

        setLoading(true);

        try {
            const selectedVendor = vendors.find(v => String(v.id) === selectedVendorId);
            const vendorName = selectedVendor?.name || '';
            const gstAmount = calculateGSTAmount();
            const total = calculateAmountINR() + gstAmount;
            const costPerUserINR = convertToINR(parseFloat(costPerUser));
            const vendorCurrency = getVendorCurrency();
            const currencyCode = vendorCurrency ? vendorCurrency.code : 'INR';

            let response;
            if (billFile) {
                const formData = new FormData();
                formData.append('vendor_id', selectedVendorId);
                formData.append('vendor', vendorName);
                formData.append('invoice_no', invoiceNo.trim() || '');
                formData.append('tool_name', toolName.trim());
                formData.append('cost_per_user', costPerUserINR.toString());
                formData.append('quantity', parseInt(quantity).toString());
                formData.append('purchase_amount', calculateAmountINR().toString());
                formData.append('purchase_gst', gstAmount.toString());
                formData.append('total_cost', total.toString());
                formData.append('total_cost_inr', total.toString());
                formData.append('purchase_date', purchaseDate);
                if (expirationDate) formData.append('expiration_date', expirationDate);
                formData.append('currency_code', currencyCode);
                formData.append('original_amount', calculateAmount().toString());
                formData.append('payment_status', paymentStatus);
                if (paymentNote) formData.append('payment_note', paymentNote);
                formData.append('bill_file', billFile);

                response = await fetch(`${getApiBaseUrl()}/licenses`, { method: 'POST', body: formData });
            } else {
                const data = {
                    vendor_id: selectedVendorId,
                    vendor: vendorName,
                    invoice_no: invoiceNo.trim() || null,
                    tool_name: toolName.trim(),
                    cost_per_user: costPerUserINR,
                    quantity: parseInt(quantity),
                    purchase_amount: calculateAmountINR(),
                    purchase_gst: gstAmount,
                    total_cost: total,
                    total_cost_inr: total,
                    purchase_date: purchaseDate,
                    expiration_date: expirationDate || null,
                    currency_code: currencyCode,
                    original_amount: calculateAmount(),
                    payment_status: paymentStatus,
                    payment_note: paymentNote || null
                };
                response = await fetch(`${getApiBaseUrl()}/licenses`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data),
                });
            }

            const result = await response.json();
            if (!result.success) throw new Error(result.error || 'Failed to create license');
            onSuccess();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to create license');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-4 mb-4">
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">Purchase Details</h3>
                <button
                    type="button"
                    onClick={handleScanClick}
                    disabled={isScanning}
                    className="p-2 rounded-full bg-blue-100 text-blue-600 hover:bg-blue-200 transition-colors disabled:opacity-50"
                    title="Scan Invoice"
                >
                    {isScanning ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}
                </button>
                <input type="file" ref={fileInputRef} onChange={handleFileScan} className="hidden" accept="image/*,.pdf" />
            </div>

            {error && (
                <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-lg flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                        <AlertCircle className="h-5 w-5 text-red-500" />
                        <p className="text-red-700 text-sm font-medium">{error}</p>
                    </div>
                    <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600">
                        <X className="h-5 w-5" />
                    </button>
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
                <div className="bg-blue-50 dark:bg-blue-900/10 rounded-xl p-5 border-2 border-blue-200 dark:border-blue-800">
                    <label htmlFor="invoiceNo" className="block text-sm font-semibold text-blue-700 dark:text-blue-300 mb-2">
                        Invoice Number <span className="text-red-500">*</span>
                    </label>
                    <input
                        id="invoiceNo"
                        type="text"
                        value={invoiceNo}
                        onChange={(e) => setInvoiceNo(e.target.value)}
                        className="block w-full rounded-xl border-2 border-blue-200 dark:border-blue-700 bg-white dark:bg-dark-800 px-4 py-3 text-lg font-bold text-blue-600 dark:text-blue-400"
                        placeholder="Enter invoice number"
                        required
                    />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="md:col-span-2">
                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">Vendor *</label>
                        <select
                            value={selectedVendorId}
                            onChange={(e) => setSelectedVendorId(e.target.value)}
                            className="block w-full rounded-xl border-2 border-gray-200 dark:border-dark-600 bg-white dark:bg-dark-800 px-4 py-3"
                            required
                        >
                            <option value="">Select a vendor</option>
                            {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                        </select>
                    </div>

                    {selectedVendorId && vendors.find(v => String(v.id) === String(selectedVendorId)) && (
                        <div className="md:col-span-2 animate-in fade-in slide-in-from-top-2 duration-300">
                            <div className="bg-gray-50 dark:bg-dark-700/50 rounded-xl p-4 border border-gray-200 dark:border-dark-600 space-y-3">
                                <div className="flex items-center gap-2 pb-2 border-b border-gray-200 dark:border-dark-600">
                                    <Building2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                                    <span className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">Vendor Details</span>
                                </div>

                                {(() => {
                                    const v = vendors.find(vendor => String(vendor.id) === String(selectedVendorId));
                                    return (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-6">
                                            <div className="flex items-start gap-3">
                                                <div className="p-1.5 bg-purple-100 dark:bg-purple-900/30 rounded-lg shrink-0">
                                                    <User className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" />
                                                </div>
                                                <div>
                                                    <p className="text-[10px] uppercase font-bold text-gray-400 dark:text-gray-500 tracking-tight">Contact Person</p>
                                                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{v.contact_person || 'Not provided'}</p>
                                                </div>
                                            </div>

                                            <div className="flex items-start gap-3">
                                                <div className="p-1.5 bg-green-100 dark:bg-green-900/30 rounded-lg shrink-0">
                                                    <Mail className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-[10px] uppercase font-bold text-gray-400 dark:text-gray-500 tracking-tight">Email Address</p>
                                                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300 truncate">{v.email || 'Not provided'}</p>
                                                </div>
                                            </div>

                                            <div className="flex items-start gap-3">
                                                <div className="p-1.5 bg-orange-100 dark:bg-orange-900/30 rounded-lg shrink-0">
                                                    <Phone className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
                                                </div>
                                                <div>
                                                    <p className="text-[10px] uppercase font-bold text-gray-400 dark:text-gray-500 tracking-tight">Phone Number</p>
                                                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{v.phone || 'Not provided'}</p>
                                                </div>
                                            </div>

                                            <div className="flex items-start gap-3">
                                                <div className="p-1.5 bg-yellow-100 dark:bg-yellow-900/30 rounded-lg shrink-0">
                                                    <Receipt className="h-3.5 w-3.5 text-yellow-600 dark:text-yellow-400" />
                                                </div>
                                                <div>
                                                    <p className="text-[10px] uppercase font-bold text-gray-400 dark:text-gray-500 tracking-tight">GST Treatment</p>
                                                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{v.gst_treatment || 'Not specified'}</p>
                                                </div>
                                            </div>

                                            <div className="flex items-start gap-3 sm:col-span-2">
                                                <div className="p-1.5 bg-blue-100 dark:bg-blue-900/30 rounded-lg shrink-0">
                                                    <MapPin className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                                                </div>
                                                <div>
                                                    <p className="text-[10px] uppercase font-bold text-gray-400 dark:text-gray-500 tracking-tight">Address</p>
                                                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300 leading-relaxed">{v.address || 'Not provided'}</p>
                                                </div>
                                            </div>

                                            {v.gst && (
                                                <div className="flex items-start gap-3 sm:col-span-2">
                                                    <div className="p-1.5 bg-pink-100 dark:bg-pink-900/30 rounded-lg shrink-0">
                                                        <span className="text-[10px] font-bold text-pink-600 dark:text-pink-400">GST</span>
                                                    </div>
                                                    <div>
                                                        <p className="text-[10px] uppercase font-bold text-gray-400 dark:text-gray-500 tracking-tight">GST Number</p>
                                                        <p className="text-sm font-bold text-gray-700 dark:text-gray-300 font-mono">{v.gst}</p>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })()}
                            </div>
                        </div>
                    )}

                    <div className="md:col-span-2 relative" ref={itemsDropdownRef}>
                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">Item Name *</label>
                        <div className="relative">
                            <input
                                type="text"
                                value={toolName}
                                onChange={(e) => {
                                    setToolName(e.target.value);
                                    setIsItemsDropdownOpen(true);
                                }}
                                onFocus={() => setIsItemsDropdownOpen(true)}
                                className="block w-full rounded-xl border-2 border-gray-200 dark:border-dark-600 bg-white dark:bg-dark-800 pl-11 pr-4 py-3 focus:border-blue-500 outline-none transition-all"
                                placeholder="Search existing item or type new one..."
                                required
                            />
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                            {items.some(i => i.name.toLowerCase() === toolName.toLowerCase()) && (
                                <Check className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-green-500" />
                            )}
                        </div>

                        {isItemsDropdownOpen && (toolName || filteredItems.length > 0) && (
                            <div className="absolute z-50 w-full mt-2 bg-white dark:bg-dark-800 border-2 border-gray-100 dark:border-dark-700 rounded-xl shadow-xl max-h-60 overflow-y-auto overflow-x-hidden">
                                {filteredItems.map(item => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => handleSelectItem(item)}
                                        className="w-full text-left px-4 py-3 hover:bg-blue-50 dark:hover:bg-blue-900/10 flex items-center justify-between border-b border-gray-50 dark:border-dark-700 last:border-0 transition-colors"
                                    >
                                        <div>
                                            <div className="font-bold text-gray-900 dark:text-white">{item.name}</div>
                                            {item.vendor && (
                                                <div className="text-xs text-gray-500 dark:text-gray-400">Regular Vendor: {item.vendor}</div>
                                            )}
                                        </div>
                                        {toolName.toLowerCase() === item.name.toLowerCase() && <Check className="h-4 w-4 text-blue-600" />}
                                    </button>
                                ))}

                                {toolName && !items.some(i => i.name.toLowerCase() === toolName.toLowerCase()) && (
                                    <button
                                        type="button"
                                        onClick={handleCreateNewItem}
                                        className="w-full text-left px-4 py-4 hover:bg-green-50 dark:hover:bg-green-900/10 flex items-center gap-3 text-green-600 dark:text-green-400 font-semibold transition-colors"
                                    >
                                        <Plus className="h-5 w-5" />
                                        <span>Add "{toolName}" as New Item</span>
                                    </button>
                                )}
                            </div>
                        )}
                        {toolName && !items.some(i => i.name.toLowerCase() === toolName.toLowerCase()) && !isItemsDropdownOpen && (
                            <div className="mt-1 text-xs text-green-600 dark:text-green-400 flex items-center gap-1">
                                <Plus className="h-3 w-3" /> New Item will be created automatically
                            </div>
                        )}
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">
                            Cost ({getVendorCurrency()?.code || 'INR'}) *
                        </label>
                        <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">{getVendorCurrency()?.symbol || '₹'}</span>
                            <input
                                type="number"
                                step="0.01"
                                value={costPerUser}
                                onChange={(e) => setCostPerUser(e.target.value)}
                                className="pl-10 block w-full rounded-xl border-2 border-gray-200 dark:border-dark-600 bg-white dark:bg-dark-800 px-4 py-3"
                                required
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">Quantity *</label>
                        <input
                            type="number"
                            min="1"
                            value={quantity}
                            onChange={(e) => setQuantity(e.target.value)}
                            className="block w-full rounded-xl border-2 border-gray-200 dark:border-dark-600 bg-white dark:bg-dark-800 px-4 py-3"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">Purchase Date *</label>
                        <input
                            type="date"
                            value={purchaseDate}
                            onChange={(e) => setPurchaseDate(e.target.value)}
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
                            className="p-3.5 mb-[0.5px] rounded-xl bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 hover:bg-blue-200 dark:hover:bg-blue-900/50 transition-all border border-blue-200 dark:border-blue-800"
                            title="Apply Duration to Expiration Date"
                        >
                            <ArrowRight className="h-5 w-5" />
                        </button>
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">Expiration Date</label>
                        <input
                            type="date"
                            value={expirationDate}
                            onChange={(e) => setExpirationDate(e.target.value)}
                            className="block w-full rounded-xl border-2 border-gray-200 dark:border-dark-600 bg-white dark:bg-dark-800 px-4 py-3 focus:border-blue-500 outline-none transition-all"
                        />
                    </div>

                    <div className="md:col-span-2">
                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">
                            Upload Bill/Invoice (Optional)
                        </label>
                        <div className="relative">
                            <label
                                className={`flex items-center justify-center w-full px-4 py-3 border-2 border-dashed rounded-xl cursor-pointer transition-all ${billFile
                                    ? 'border-blue-400 bg-blue-50 dark:bg-blue-900/10'
                                    : 'border-gray-200 dark:border-dark-600 hover:border-blue-400'
                                    }`}
                            >
                                <div className="flex items-center gap-2">
                                    {billFile ? (
                                        <>
                                            <FileText className="h-5 w-5 text-blue-600" />
                                            <span className="text-sm font-medium text-blue-700 truncate max-w-[200px]">
                                                {billFileName}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    setBillFile(null);
                                                    setBillFileName('');
                                                }}
                                                className="p-1 hover:bg-blue-100 rounded-full"
                                            >
                                                <X className="h-4 w-4 text-blue-600" />
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <Upload className="h-5 w-5 text-gray-400" />
                                            <span className="text-sm text-gray-500">Choose invoice file...</span>
                                        </>
                                    )}
                                </div>
                                <input
                                    type="file"
                                    className="hidden"
                                    onChange={handleBillFileChange}
                                    accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                                />
                            </label>
                        </div>
                    </div>
                </div>

                <div className="bg-white dark:bg-dark-800 p-5 rounded-xl border-2 border-blue-100 dark:border-blue-900 space-y-3 shadow-sm">
                    <div className="flex justify-between items-center text-sm">
                        <span className="text-gray-600 dark:text-gray-400 font-medium">Amount (INR):</span>
                        <span className="font-bold text-gray-900 dark:text-white">₹{calculateAmountINR().toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                        <span className="text-gray-600 dark:text-gray-400 font-medium">GST Amount:</span>
                        <span className="font-bold text-gray-900 dark:text-white">₹{calculateGSTAmount().toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                    <div className="flex justify-between items-center pt-3 border-t-2 border-blue-50 dark:border-blue-900">
                        <span className="text-lg font-bold text-gray-900 dark:text-white">Total Amount (INR):</span>
                        <span className="text-xl font-bold text-blue-600 dark:text-blue-400">₹{(calculateAmountINR() + calculateGSTAmount()).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                </div>

                <div className="flex justify-end items-center gap-3 pt-4 border-t border-gray-100 dark:border-dark-700">
                    <button
                        type="button"
                        onClick={onCancel}
                        className="px-6 py-3 rounded-xl bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 font-semibold hover:bg-gray-200 transition-all font-inter"
                    >
                        Cancel
                    </button>
                    {onSkipToSell && (
                        <button
                            type="button"
                            onClick={onSkipToSell}
                            className="px-6 py-3 rounded-xl bg-green-50 text-green-600 dark:bg-green-900/20 dark:text-green-400 font-semibold hover:bg-green-100 transition-all font-inter border border-green-200 dark:border-green-800"
                        >
                            Skip to Selling
                        </button>
                    )}
                    <button
                        type="submit"
                        disabled={loading}
                        className="px-8 py-3 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-50 transition-all shadow-md shadow-blue-200 font-inter"
                    >
                        {loading ? <Loader2 className="h-5 w-5 animate-spin mx-auto" /> : 'Create Purchase'}
                    </button>
                </div>

                {/* <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-6">
                    <div className="md:col-span-1">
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
                    </div>

                    <div className="md:col-span-2">
                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">Payment Note (Optional)</label>
                        <textarea
                            value={paymentNote}
                            onChange={(e) => setPaymentNote(e.target.value)}
                            className="block w-full rounded-xl border-2 border-gray-200 dark:border-dark-600 bg-white dark:bg-dark-800 px-4 py-3 min-h-[80px]"
                            placeholder="Add any payment details, UTR number, etc."
                        />
                    </div>
                </div> */}
            </form>
        </div>
    );
}

export default PurchaseLicenseForm;
