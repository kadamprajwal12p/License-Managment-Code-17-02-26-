import React, { useState, useEffect } from 'react';
import { X, Edit2, Check, XCircle, AlertCircle } from 'lucide-react';
import { getApiBaseUrl } from '../utils/api';
import { getGSTRate, getGSTLabel } from '../utils/gst';

interface ManageLicenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  purchaseId: string;
  onSuccess: () => void;
  type?: 'purchase' | 'sale';
}

function ManageLicenseModal({ isOpen, onClose, purchaseId, onSuccess, type = 'purchase' }: ManageLicenseModalProps) {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editedData, setEditedData] = useState<any | null>(null);
  const modalRef = React.useRef<HTMLDivElement>(null);

  // Auto-scroll to top when error occurs
  useEffect(() => {
    if (error && modalRef.current) {
      modalRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [error]);

  // Helper function to format date for HTML input (YYYY-MM-DD)
  const formatDateForInput = (dateString: string | null | undefined): string => {
    if (!dateString || dateString === '0000-00-00 00:00:00' || dateString === '0000-00-00' || dateString === 'null' || dateString === '') return '';

    // Split to get just the date part (YYYY-MM-DD)
    const datePart = dateString.split(' ')[0];

    // Ensure it's in YYYY-MM-DD format
    if (/^\d{4}-\d{2}-\d{2}$/.test(datePart) && datePart !== '0000-00-00') {
      return datePart;
    }

    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return '';
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    } catch {
      return '';
    }
  };

  const formatDateDisplay = (dateString: string | null | undefined): string => {
    if (!dateString || dateString === '0000-00-00 00:00:00' || dateString === '0000-00-00' || dateString === 'null') return '-';
    try {
      const datePart = dateString.split(' ')[0];
      const [year, month, day] = datePart.split('-');
      return `${day}-${month}-${year}`;
    } catch {
      return '-';
    }
  };

  useEffect(() => {
    if (isOpen && purchaseId) {
      fetchData();
    } else {
      setData(null);
      setError(null);
      setIsEditing(false);
      setEditedData(null);
    }
  }, [isOpen, purchaseId, type]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const endpoint = type === 'purchase' ? '/licenses' : '/sales';
      const response = await fetch(`${getApiBaseUrl()}${endpoint}`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.error || `Failed to fetch ${type}`);

      const targetItem = result.data.find((item: any) => String(item.id) === String(purchaseId));
      if (!targetItem) throw new Error(`${type === 'purchase' ? 'License' : 'Sale'} not found`);
      setData(targetItem);

      // Initialize unit_price for sales to key off for editing
      const initialData = { ...targetItem };
      if (type !== 'purchase') {
        initialData.unit_price = (Number(targetItem.selling_amount) || 0) / (Number(targetItem.quantity) || 1);
      }
      setEditedData(initialData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const updateCalculations = (newData: any) => {
    if (type === 'purchase') {
      const qty = Number(newData.purchased_quantity) || 0;
      const cost = Number(newData.cost_per_user) || 0;
      const subtotal = qty * cost;

      // Get GST rate based on data.gst_treatment
      const gstRate = getGSTRate(data?.gst_treatment || 'Registered Business - Regular');
      const gstAmount = subtotal * gstRate;
      const total = subtotal + gstAmount;

      setEditedData({
        ...newData,
        purchase_amount: subtotal,
        purchase_gst: gstAmount,
        total_cost: total,
        total_cost_inr: total,
        original_amount: subtotal
      });
    } else {
      // For sales
      // For sales: Calculate new selling amount based on Editable Unit Price * Quantity
      const qty = Number(newData.quantity) || 0;

      // Get unit price from edited data (allow editing) or fallback
      const unitPrice = Number(newData.unit_price) || 0;
      const newSellingAmount = qty * unitPrice;

      // We need to maintain the relationship with purchase cost
      const perUnitPurchAmount = (Number(data.purchase_amount) || 0) / (Number(data.quantity) || 1);
      const perUnitPurchGst = (Number(data.purchase_gst) || 0) / (Number(data.quantity) || 1);

      const newPurchAmount = qty * perUnitPurchAmount;
      const newPurchGst = qty * perUnitPurchGst;
      const newPurchTotal = newPurchAmount + newPurchGst;

      const gstRate = getGSTRate(data?.gst_treatment || 'Registered Business - Regular');
      const gstAmount = newSellingAmount * gstRate;
      const totalSelling = newSellingAmount + gstAmount;

      setEditedData({
        ...newData,
        selling_amount: newSellingAmount, // Update selling amount in state
        purchase_amount: newPurchAmount,
        purchase_gst: newPurchGst,
        total_purchase_cost: newPurchTotal,
        selling_gst: gstAmount,
        total_selling_price: totalSelling,
        margin: totalSelling - newPurchTotal,
        net_gst_paid: gstAmount - newPurchGst
      });
    }
  };

  const handleQuantityChange = (val: string) => {
    if (type === 'purchase') {
      const newPurchTotal = parseInt(val) || 0;

      // Robust Logic: Calculate Sold Count from ORIGINAL data and preserve it.
      // Sold = Original Total - Original Available
      const originalTotal = Number(data.purchased_quantity ?? data.quantity ?? 0);
      const originalAvailable = Number(data.quantity ?? 0);
      const soldCount = Math.max(0, originalTotal - originalAvailable);

      // New Available = New Total - Sold Count
      const newAvailable = Math.max(0, newPurchTotal - soldCount);

      updateCalculations({
        ...editedData,
        purchased_quantity: newPurchTotal,
        quantity: newAvailable
      });
    } else {
      const newQty = parseInt(val) || 0;

      // Stock Validation
      const originalSoldQty = Number(data.quantity) || 0;
      const currentAvailable = Number(data.purchase_available_quantity) || 0;
      const maxAllowed = currentAvailable + originalSoldQty;

      if (newQty > maxAllowed) {
        setError(`Cannot increase quantity. Maximum available stock is ${maxAllowed} (Available: ${currentAvailable} + Current Sale: ${originalSoldQty})`);
      } else {
        setError(null);
      }

      updateCalculations({ ...editedData, quantity: newQty });
    }
  };

  const handleUpdate = async () => {
    try {
      setLoading(true);
      setError(null);

      // Ensure calculations are fresh before sending
      const finalData = { ...editedData };

      // Final Validation for Sales Quantity
      if (type !== 'purchase') {
        const originalSoldQty = Number(data.quantity) || 0;
        const currentAvailable = Number(data.purchase_available_quantity) || 0;
        const maxAllowed = currentAvailable + originalSoldQty;
        const newQty = Number(finalData.quantity) || 0;

        if (newQty > maxAllowed) {
          setError(`Insufficient stock. Maximum allowed quantity is ${maxAllowed}.`);
          setLoading(false);
          return;
        }
      }

      const endpoint = type === 'purchase' ? `/licenses/${purchaseId}` : `/sales/${purchaseId}`;
      const response = await fetch(`${getApiBaseUrl()}${endpoint}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(finalData),
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.error || `Failed to update ${type}`);

      setData({ ...finalData });
      setIsEditing(false);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update data');
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 top-0 left-0 w-full h-full bg-black/50 backdrop-blur-[0.5px] flex items-center justify-center z-[9999] p-4 md:p-8 animate-in fade-in duration-300">
      <div
        ref={modalRef}
        className="bg-white rounded-2xl p-6 md:p-8 w-full max-w-2xl overflow-auto h-full max-h-[90vh] shadow-2xl transition-all duration-300 scale-in-center relative"
      >
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-2xl font-bold text-gray-900">Manage {type === 'purchase' ? 'License' : 'Sale'}</h2>
          <div className="flex items-center gap-4">
            {!isEditing ? (
              <button
                onClick={() => setIsEditing(true)}
                className="p-2 rounded-full bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors"
                title="Edit"
              >
                <Edit2 className="h-5 w-5" />
              </button>
            ) : (
              <>
                <button
                  onClick={handleUpdate}
                  disabled={loading}
                  className="p-2 rounded-full bg-green-50 text-green-600 hover:bg-green-100 transition-colors disabled:opacity-50"
                  title="Save"
                >
                  <Check className="h-5 w-5" />
                </button>
                <button
                  onClick={() => {
                    setIsEditing(false);
                    setEditedData({ ...data });
                  }}
                  className="p-2 rounded-full bg-red-50 text-red-600 hover:bg-red-100 transition-colors"
                  title="Cancel"
                >
                  <XCircle className="h-5 w-5" />
                </button>
              </>
            )}
            <button
              onClick={onClose}
              type="button"
              className="p-2 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
              aria-label="Close"
            >
              <X className="h-6 w-6" />
            </button>
          </div>
        </div>

        {error && (
          <div className="sticky top-0 z-50 -mx-6 md:-mx-8 -mt-6 md:-mt-8 mb-6 animate-in slide-in-from-top-4 duration-300">
            <div className="bg-red-600 text-white p-4 shadow-lg flex items-center justify-between rounded-t-2xl">
              <div className="flex items-center gap-3">
                <AlertCircle className="h-5 w-5" />
                <p className="font-bold text-sm md:text-base leading-tight">
                  {error}
                </p>
              </div>
              <button
                onClick={() => setError(null)}
                className="p-1.5 hover:bg-white/20 rounded-lg transition-colors ml-4"
                title="Dismiss error"
              >
                <X className="h-5 w-5 text-white" />
              </button>
            </div>
          </div>
        )}

        {data && (
          <div className="space-y-6">
            <div className="space-y-5">
              <div className="bg-blue-50/50 p-5 rounded-xl border border-blue-100 space-y-4">

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">Invoice Number</label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={editedData.invoice_no || ''}
                      onChange={(e) => setEditedData({ ...editedData, invoice_no: e.target.value })}
                      className="w-full text-base font-medium text-gray-900 bg-white px-4 py-3 rounded-xl border-2 border-blue-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                    />
                  ) : (
                    <p className="text-base font-semibold text-blue-800 bg-blue-100/50 px-4 py-3 rounded-xl border border-blue-200">{data.invoice_no || 'N/A'}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">{type === 'purchase' ? 'Vendor' : 'Client'}</label>
                  <p className="text-base font-medium text-gray-900 bg-white/80 px-4 py-3 rounded-xl border border-gray-200">{type === 'purchase' ? data.vendor : data.client_name}</p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">Item Name</label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={editedData.tool_name || ''}
                      onChange={(e) => setEditedData({ ...editedData, tool_name: e.target.value })}
                      className="w-full text-base font-medium text-gray-900 bg-white px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                    />
                  ) : (
                    <p className="text-base font-medium text-gray-900 bg-white/80 px-4 py-3 rounded-xl border border-gray-200">{data.tool_name}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">{type === 'purchase' ? 'Purchase' : 'Sale'} Quantity</label>
                  {isEditing ? (
                    <input
                      type="number"
                      value={type === 'purchase' ? (editedData.purchased_quantity ?? 0) : (editedData.quantity ?? 0)}
                      onChange={(e) => handleQuantityChange(e.target.value)}
                      className="w-full text-base font-medium text-gray-900 bg-white px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                    />
                  ) : (
                    <p className="text-base font-medium text-gray-900 bg-white/80 px-4 py-3 rounded-xl border border-gray-200">{type === 'purchase' ? (data.purchased_quantity || data.quantity) : data.quantity}</p>
                  )}
                </div>

                {type === 'purchase' && (
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">Available Quantity</label>
                    <div className="text-base font-bold text-green-700 bg-green-50/50 px-4 py-3 rounded-xl border-2 border-green-200">
                      {editedData.quantity ?? data.quantity}
                    </div>
                    <p className="text-xs text-green-600 font-medium px-2 mt-1">Updates automatically based on purchase quantity.</p>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">{type === 'purchase' ? 'Purchase' : 'Sale'} Date</label>
                    {isEditing ? (
                      <input
                        type="date"
                        value={formatDateForInput(type === 'purchase' ? editedData.purchase_date : editedData.sale_date)}
                        onChange={(e) => setEditedData({ ...editedData, [type === 'purchase' ? 'purchase_date' : 'sale_date']: e.target.value })}
                        className="w-full text-base font-medium text-gray-900 bg-white px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                      />
                    ) : (
                      <p className="text-base font-medium text-gray-900 bg-white/80 px-4 py-3 rounded-xl border border-gray-200">
                        {formatDateDisplay(type === 'purchase' ? data.purchase_date : data.sale_date)}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">Expiration Date</label>
                    {isEditing ? (
                      <input
                        type="date"
                        value={formatDateForInput(editedData.expiry_date || editedData.expiration_date)}
                        onChange={(e) => setEditedData({ ...editedData, expiration_date: e.target.value, expiry_date: e.target.value })}
                        className="w-full text-base font-medium text-gray-900 bg-white px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                      />
                    ) : (
                      <p className="text-base font-medium text-gray-900 bg-white/80 px-4 py-3 rounded-xl border border-gray-200">
                        {formatDateDisplay(data.expiration_date || data.expiry_date)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="bg-gray-50/50 p-5 rounded-xl border border-gray-100 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">Payment Status</label>
                      {isEditing ? (
                        <select
                          value={editedData.payment_status || 'Pending'}
                          onChange={(e) => setEditedData({ ...editedData, payment_status: e.target.value })}
                          className={`w-full text-base font-bold px-4 py-3 rounded-xl border-2 transition-all outline-none ${editedData.payment_status === 'Paid'
                              ? 'border-green-200 bg-green-50 text-green-700'
                              : 'border-orange-200 bg-orange-50 text-orange-700'
                            }`}
                        >
                          <option value="Pending">Pending</option>
                          <option value="Paid">Paid</option>
                        </select>
                      ) : (
                        <div className={`text-base font-bold px-4 py-3 rounded-xl border-2 ${data.payment_status === 'Paid'
                            ? 'border-green-200 bg-green-50 text-green-700'
                            : 'border-orange-200 bg-orange-50 text-orange-700'
                          }`}>
                          {data.payment_status || 'Pending'}
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">Payment Note</label>
                    {isEditing ? (
                      <textarea
                        value={editedData.payment_note || ''}
                        onChange={(e) => setEditedData({ ...editedData, payment_note: e.target.value })}
                        className="w-full text-base font-medium text-gray-900 bg-white px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all min-h-[80px]"
                        placeholder="Add payment details, UTR, etc."
                      />
                    ) : (
                      <p className="text-base font-medium text-gray-900 bg-white/80 px-4 py-3 rounded-xl border border-gray-200 whitespace-pre-wrap min-h-[46px]">
                        {data.payment_note || 'No notes added'}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4">
              <h3 className="text-sm font-bold text-gray-900 mb-4 uppercase tracking-widest border-l-4 border-blue-600 pl-3">{type === 'purchase' ? 'Purchase' : 'Sale'} Details (INR)</h3>
              <div className="space-y-4 bg-gradient-to-br from-blue-50 to-indigo-50 p-6 rounded-2xl border border-blue-100 shadow-inner">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-600 uppercase">Per Unit</span>
                  {isEditing ? (
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-gray-500 animate-pulse">₹</span>
                      <input
                        type="number"
                        value={type === 'purchase' ? (editedData.cost_per_user || 0) : (editedData.unit_price || 0)}
                        onChange={(e) => updateCalculations({
                          ...editedData,
                          [type === 'purchase' ? 'cost_per_user' : 'unit_price']: parseFloat(e.target.value) || 0
                        })}
                        className="w-40 pl-8 pr-4 py-2 text-right font-bold border-2 border-blue-400 bg-white rounded-xl focus:border-blue-600 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all shadow-sm"
                      />
                    </div>
                  ) : (
                    <span className="text-lg font-bold text-gray-900">
                      {formatCurrency(type === 'purchase' ? data.cost_per_user : (data.selling_amount / data.quantity))}
                    </span>
                  )}
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-blue-100/50">
                  <span className="text-sm font-medium text-gray-600 uppercase">Subtotal</span>
                  <span className="text-lg font-bold text-gray-900">
                    {formatCurrency(type === 'purchase' ? (editedData.purchase_amount || (editedData.cost_per_user * (editedData.purchased_quantity || editedData.quantity || 1))) : editedData.selling_amount)}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-blue-100/50">
                  <span className="text-sm font-medium text-gray-600 uppercase">
                    {getGSTLabel(data.gst_treatment)}
                  </span>
                  <span className="text-lg font-bold text-gray-900">
                    {formatCurrency(type === 'purchase' ? (Number(editedData.purchase_gst) || (type === 'purchase' ? (Number(editedData.purchase_amount) || (Number(editedData.cost_per_user) * (Number(editedData.purchased_quantity) || Number(editedData.quantity) || 1))) * getGSTRate(data.gst_treatment) : 0)) : (Number(editedData.selling_gst) || (Number(editedData.selling_amount) * getGSTRate(data.gst_treatment))))}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-4 border-t-2 border-blue-200">
                  <span className="text-base font-bold text-blue-900 uppercase tracking-wider">Total</span>
                  <span className="text-2xl font-black text-blue-700">
                    {formatCurrency(
                      type === 'purchase'
                        ? ((Number(editedData.purchase_amount) || (Number(editedData.cost_per_user) * (Number(editedData.purchased_quantity) || Number(editedData.quantity) || 1))) + (Number(editedData.purchase_gst) || (Number(editedData.purchase_amount) || (Number(editedData.cost_per_user) * (Number(editedData.purchased_quantity) || Number(editedData.quantity) || 1))) * getGSTRate(data.gst_treatment)))
                        : (Number(editedData.total_selling_price) || (Number(editedData.selling_amount) + (Number(editedData.selling_gst) || (Number(editedData.selling_amount) * getGSTRate(data.gst_treatment)))))
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default ManageLicenseModal;