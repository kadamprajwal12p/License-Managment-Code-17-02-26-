import React, { useState, useEffect } from 'react';
import { X, Building, Tag } from 'lucide-react';
import PurchaseLicenseForm from './PurchaseLicenseForm';
import SaleLicenseForm from './SaleLicenseForm';

interface AddLicenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialTab?: 'purchase' | 'sale';
}

function AddLicenseModal({ isOpen, onClose, onSuccess, initialTab = 'purchase' }: AddLicenseModalProps) {
  const [activeTab, setActiveTab] = useState<'purchase' | 'sale'>(initialTab);
  const modalRef = React.useRef<HTMLDivElement>(null);

  // Sync activeTab with initialTab when modal opens
  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-[2px] flex items-center justify-center z-[9999] p-0 md:p-4 animate-in fade-in duration-300">
      <div
        ref={modalRef}
        className="bg-white dark:bg-dark-800 rounded-none md:rounded-2xl shadow-2xl w-full max-w-4xl h-full md:h-auto md:max-h-[95vh] overflow-hidden flex flex-col relative"
      >
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b border-gray-100 dark:border-dark-700 bg-white dark:bg-dark-800 shrink-0">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
            Add New License
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-dark-700 transition-colors"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="px-6 pt-2 bg-gray-50/50 dark:bg-dark-900/50 border-b border-gray-100 dark:border-dark-700 shrink-0">
          <div className="flex gap-4">
            <button
              onClick={() => setActiveTab('purchase')}
              className={`pb-3 pt-2 px-4 text-sm font-bold flex items-center gap-2 transition-all relative ${activeTab === 'purchase'
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
                }`}
            >
              <Building className="h-4 w-4" />
              Purchase License
              {activeTab === 'purchase' && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-blue-600 dark:bg-blue-400 rounded-t-full" />
              )}
            </button>
            <button
              onClick={() => setActiveTab('sale')}
              className={`pb-3 pt-2 px-4 text-sm font-bold flex items-center gap-2 transition-all relative ${activeTab === 'sale'
                ? 'text-green-600 dark:text-green-400'
                : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
                }`}
            >
              <Tag className="h-4 w-4" />
              Sell License
              {activeTab === 'sale' && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-green-600 dark:bg-green-400 rounded-t-full" />
              )}
            </button>
          </div>
        </div>

        {/* Form Content */}
        <div className="flex-1 overflow-y-auto p-6 scrollbar-thin scrollbar-thumb-gray-200 dark:scrollbar-thumb-dark-600">
          {activeTab === 'purchase' ? (
            <PurchaseLicenseForm
              onSuccess={() => {
                // Refresh background data
                onSuccess();
                // Switch to sale tab automatically as requested by user
                setActiveTab('sale');
              }}
              onCancel={onClose}
              onSkipToSell={() => setActiveTab('sale')}
            />
          ) : (
            <SaleLicenseForm
              onSuccess={() => {
                onSuccess();
                onClose();
              }}
              onCancel={onClose}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default AddLicenseModal;