import { useState, useEffect } from 'react';
import {
    Plus,
    Search,
    Package,
    Edit2,
    Trash2,
    AlertCircle,
    Loader2,
    X,
    MoreVertical,
    ChevronRight,
    Filter,
    ArrowUpDown
} from 'lucide-react';
import { getApiBaseUrl } from '../utils/api';
import { apiRequest } from '../utils/apiHelper';
import { usePermissions } from '../contexts/PermissionContext';

interface Item {
    id: string;
    name: string;
    description: string;
    vendor: string;
    cost_per_user: string | number;
    created_at: string;
    updated_at: string;
}

export default function Items() {
    const [items, setItems] = useState<Item[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [currentItem, setCurrentItem] = useState<Partial<Item>>({});
    const [submitting, setSubmitting] = useState(false);
    const { hasActionAccess } = usePermissions();

    useEffect(() => {
        fetchItems();
    }, []);

    const fetchItems = async () => {
        try {
            setLoading(true);
            const response = await apiRequest('/items');
            if (response.success) {
                setItems(response.data || []);
            } else {
                throw new Error(response.error || 'Failed to fetch items');
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'An error occurred');
        } finally {
            setLoading(false);
        }
    };

    const handleCreateItem = () => {
        setIsEditing(false);
        setCurrentItem({
            name: '',
            description: '',
            vendor: '',
            cost_per_user: ''
        });
        setIsModalOpen(true);
    };

    const handleEditItem = (item: Item) => {
        setIsEditing(true);
        setCurrentItem(item);
        setIsModalOpen(true);
    };

    const handleDeleteItem = async (id: string) => {
        if (!window.confirm('Are you sure you want to delete this item?')) return;

        try {
            const response = await apiRequest(`/items/${id}`, { method: 'DELETE' });
            if (response.success) {
                setItems(items.filter(item => item.id !== id));
            } else {
                throw new Error(response.error || 'Failed to delete item');
            }
        } catch (err) {
            alert(err instanceof Error ? err.message : 'An error occurred');
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        setError(null);

        try {
            const url = isEditing ? `/items/${currentItem.id}` : '/items';
            const method = isEditing ? 'PUT' : 'POST';

            const response = await apiRequest(url, {
                method,
                body: JSON.stringify(currentItem)
            });

            if (response.success) {
                setIsModalOpen(false);
                fetchItems();
            } else {
                throw new Error(response.error || 'Failed to save item');
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'An error occurred');
        } finally {
            setSubmitting(false);
        }
    };

    const filteredItems = items.filter(item =>
        item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.vendor.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.description.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (loading && items.length === 0) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
        );
    }

    return (
        <div className="p-2 sm:p-4 xl:p-6 space-y-4 sm:space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-dark-800 p-4 rounded-2xl border border-gray-100 dark:border-dark-700 shadow-sm">
                <div>
                    <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        <Package className="h-6 w-6 text-blue-600" />
                        Items & Inventory
                    </h1>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Manage your software tools and licenses catalog</p>
                </div>
                <button
                    onClick={handleCreateItem}
                    className="flex items-center justify-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold transition-all shadow-lg shadow-blue-200 dark:shadow-none"
                >
                    <Plus className="h-5 w-5" />
                    Add New Item
                </button>
            </div>

            <div className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-100 dark:border-dark-700 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-gray-100 dark:border-dark-700 flex flex-col sm:flex-row gap-4 justify-between items-center">
                    <div className="relative w-full sm:w-96">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search items, vendors, or descriptions..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-dark-600 rounded-xl bg-gray-50 dark:bg-dark-900 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all text-sm"
                        />
                    </div>
                    <div className="flex gap-2 w-full sm:w-auto">
                        <button className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-dark-900 border border-gray-200 dark:border-dark-600 rounded-xl hover:bg-gray-100 dark:hover:bg-dark-700 transition-all">
                            <Filter className="h-4 w-4" />
                            Filter
                        </button>
                        <button className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-dark-900 border border-gray-200 dark:border-dark-600 rounded-xl hover:bg-gray-100 dark:hover:bg-dark-700 transition-all">
                            <ArrowUpDown className="h-4 w-4" />
                            Sort
                        </button>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-50/50 dark:bg-dark-900/50">
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider border-b border-gray-100 dark:border-dark-700">Item Name</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider border-b border-gray-100 dark:border-dark-700 hidden md:table-cell">Vendor</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider border-b border-gray-100 dark:border-dark-700 hidden lg:table-cell">Description</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider border-b border-gray-100 dark:border-dark-700">Cost/User</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider border-b border-gray-100 dark:border-dark-700 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-dark-700">
                            {filteredItems.map((item) => (
                                <tr key={item.id} className="hover:bg-blue-50/30 dark:hover:bg-blue-900/5 transition-colors group">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400">
                                                <Package className="h-5 w-5" />
                                            </div>
                                            <span className="font-bold text-gray-900 dark:text-white">{item.name}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 hidden md:table-cell">
                                        <span className="px-3 py-1 bg-gray-100 dark:bg-dark-700 rounded-full text-xs font-medium text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-dark-600">
                                            {item.vendor || 'N/A'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 hidden lg:table-cell max-w-xs xl:max-w-md">
                                        <p className="text-sm text-gray-500 dark:text-gray-400 truncate">{item.description || 'No description provided'}</p>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className="font-bold text-gray-900 dark:text-white">₹{parseFloat(item.cost_per_user as string).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button
                                                onClick={() => handleEditItem(item)}
                                                className="p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-all"
                                                title="Edit Item"
                                            >
                                                <Edit2 className="h-4 w-4" />
                                            </button>
                                            <button
                                                onClick={() => handleDeleteItem(item.id)}
                                                className="p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-all"
                                                title="Delete Item"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                            <button className="p-2 text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-700 rounded-lg transition-all">
                                                <MoreVertical className="h-4 w-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {filteredItems.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="px-6 py-20 text-center">
                                        <div className="flex flex-col items-center gap-3">
                                            <Package className="h-12 w-12 text-gray-200 dark:text-dark-600" />
                                            <p className="text-gray-500 dark:text-gray-400 font-medium">No items found matching your search</p>
                                            <button onClick={handleCreateItem} className="text-blue-600 font-bold hover:underline">Add your first item</button>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-dark-800 w-full max-w-lg rounded-2xl shadow-2xl border border-gray-100 dark:border-dark-700 overflow-hidden transform animate-in zoom-in-95 duration-200">
                        <div className="px-6 py-4 border-b border-gray-100 dark:border-dark-700 flex items-center justify-between bg-gray-50/50 dark:bg-dark-900/50">
                            <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                                <Package className="h-5 w-5 text-blue-600" />
                                {isEditing ? 'Edit Item' : 'Add New Item'}
                            </h2>
                            <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-dark-700 rounded-full transition-colors">
                                <X className="h-5 w-5 text-gray-500" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-5">
                            {error && (
                                <div className="bg-red-50 dark:bg-red-900/10 border-l-4 border-red-500 p-4 rounded-lg flex items-center gap-3">
                                    <AlertCircle className="h-5 w-5 text-red-500" />
                                    <p className="text-red-700 dark:text-red-400 text-sm font-medium">{error}</p>
                                </div>
                            )}

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Item Name *</label>
                                    <input
                                        type="text"
                                        required
                                        value={currentItem.name || ''}
                                        onChange={(e) => setCurrentItem({ ...currentItem, name: e.target.value })}
                                        className="w-full px-4 py-2.5 border-2 border-gray-100 dark:border-dark-600 rounded-xl bg-gray-50 dark:bg-dark-900 focus:outline-none focus:border-blue-500 transition-all text-sm"
                                        placeholder="e.g. Adobe Creative Cloud"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Vendor *</label>
                                    <input
                                        type="text"
                                        required
                                        value={currentItem.vendor || ''}
                                        onChange={(e) => setCurrentItem({ ...currentItem, vendor: e.target.value })}
                                        className="w-full px-4 py-2.5 border-2 border-gray-100 dark:border-dark-600 rounded-xl bg-gray-50 dark:bg-dark-900 focus:outline-none focus:border-blue-500 transition-all text-sm"
                                        placeholder="e.g. Adobe Inc."
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Cost per User (₹) *</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        required
                                        value={currentItem.cost_per_user || ''}
                                        onChange={(e) => setCurrentItem({ ...currentItem, cost_per_user: e.target.value })}
                                        className="w-full px-4 py-2.5 border-2 border-gray-100 dark:border-dark-600 rounded-xl bg-gray-50 dark:bg-dark-900 focus:outline-none focus:border-blue-500 transition-all text-sm"
                                        placeholder="0.00"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Description</label>
                                    <textarea
                                        rows={3}
                                        value={currentItem.description || ''}
                                        onChange={(e) => setCurrentItem({ ...currentItem, description: e.target.value })}
                                        className="w-full px-4 py-2.5 border-2 border-gray-100 dark:border-dark-600 rounded-xl bg-gray-50 dark:bg-dark-900 focus:outline-none focus:border-blue-500 transition-all text-sm resize-none"
                                        placeholder="Brief details about the tool or service..."
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-dark-700">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-6 py-2.5 text-sm font-semibold text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-700 rounded-xl transition-all"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="px-8 py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl shadow-lg shadow-blue-200 dark:shadow-none transition-all flex items-center gap-2"
                                >
                                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : isEditing ? 'Update Item' : 'Create Item'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
