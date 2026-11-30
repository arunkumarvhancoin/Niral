'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '../../components/layout/app-shell';
import { useWorkspace } from '../../components/providers/workspace-provider';
import { Order } from '../../lib/types/crm';
import { toast } from '../../lib/stores/toast-store';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { TableSkeleton } from '../../components/ui/skeleton';
import { isBharatPlay } from '../../lib/permissions';
import {
  Package,
  Search,
  Download,
  RefreshCw,
  Trash2,
  Copy,
  Check,
  MapPin,
  CheckCircle2,
  Clock,
  X,
  Phone,
  Mail,
  MessageSquare,
  Eye,
  Calendar,
  CreditCard,
  Truck,
  ChevronDown,
} from 'lucide-react';

export type DeliveryStatusOption = 'Pending' | 'Shipped' | 'Delivered';

export const getDeliveryStatus = (status?: string | null): DeliveryStatusOption => {
  if (!status) return 'Pending';
  const s = status.trim().toLowerCase();
  if (s === 'shipped') return 'Shipped';
  if (s === 'delivered') return 'Delivered';
  return 'Pending';
};

export const statusConfig: Record<
  DeliveryStatusOption,
  { label: string; badgeClass: string; dotClass: string; icon: any }
> = {
  Pending: {
    label: 'Pending',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100/70',
    dotClass: 'bg-amber-500',
    icon: Clock,
  },
  Shipped: {
    label: 'Shipped',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100/70',
    dotClass: 'bg-blue-500',
    icon: Truck,
  },
  Delivered: {
    label: 'Delivered',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100/70',
    dotClass: 'bg-emerald-500',
    icon: CheckCircle2,
  },
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'paid' | 'unpaid'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Pending' | 'Shipped' | 'Delivered'>('all');
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  // Selected order for the details modal
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Copy feedback state
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Confirm delete dialog state
  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean;
    orderId: string;
    customerName: string;
    productName: string;
  }>({
    isOpen: false,
    orderId: '',
    customerName: '',
    productName: '',
  });
  const [isDeleting, setIsDeleting] = useState(false);

  const router = useRouter();
  const { currentOrg, currentRole, isLoading: isWorkspaceLoading } = useWorkspace();

  const loadOrders = useCallback(async () => {
    if (!currentOrg?.id) return;
    setIsLoading(true);

    try {
      const res = await fetch(`/api/orders?orgId=${currentOrg.id}`);
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to fetch orders');
      }

      setOrders(json.orders || []);
    } catch (err: any) {
      console.error('Error fetching orders:', err);
      toast.error(err.message || 'Failed to load orders');
    } finally {
      setIsLoading(false);
    }
  }, [currentOrg?.id]);

  useEffect(() => {
    if (isWorkspaceLoading) return;

    if (currentOrg && !isBharatPlay(currentOrg)) {
      router.replace('/dashboard');
      return;
    }

    if (currentOrg?.id) {
      loadOrders();
    }
  }, [isWorkspaceLoading, currentOrg, router, loadOrders]);

  const isTableLoading = isWorkspaceLoading || isLoading;

  // Handle open details modal
  const handleOpenDetails = (order: Order) => {
    setSelectedOrder(order);
  };

  // Handle delete execution
  const handleDeleteConfirm = async () => {
    const { orderId, customerName } = deleteConfirm;
    if (!orderId) return;

    setIsDeleting(true);
    const prevOrders = orders;
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    if (selectedOrder?.id === orderId) {
      setSelectedOrder(null);
    }

    try {
      const orgParam = currentOrg?.id ? `&orgId=${currentOrg.id}` : '';
      const res = await fetch(`/api/orders?id=${orderId}${orgParam}`, { method: 'DELETE' });
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to delete order');
      }

      toast.success(`Order for "${customerName}" removed`);
      setDeleteConfirm({ isOpen: false, orderId: '', customerName: '', productName: '' });
    } catch (err: any) {
      setOrders(prevOrders);
      toast.error(err.message || 'Error deleting order');
    } finally {
      setIsDeleting(false);
    }
  };

  // Handle status update (Pending, Shipped, Delivered)
  const handleUpdateStatus = async (orderId: string, newStatus: DeliveryStatusOption) => {
    setUpdatingOrderId(orderId);
    const prevOrders = orders;
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, delivery_status: newStatus } : o))
    );
    if (selectedOrder?.id === orderId) {
      setSelectedOrder((prev) => (prev ? { ...prev, delivery_status: newStatus } : null));
    }

    try {
      const res = await fetch('/api/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: orderId,
          orgId: currentOrg?.id,
          delivery_status: newStatus,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to update order status');
      }
      toast.success(`Order marked as "${newStatus}"`);
    } catch (err: any) {
      setOrders(prevOrders);
      if (selectedOrder?.id === orderId) {
        const orig = prevOrders.find((o) => o.id === orderId);
        if (orig) setSelectedOrder(orig);
      }
      toast.error(err.message || 'Error updating order status');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // Copy helper
  const handleCopy = (text: string, fieldKey: string) => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(text);
      setCopiedField(fieldKey);
      toast.success('Copied to clipboard');
      setTimeout(() => setCopiedField(null), 1800);
    }
  };

  // Format delivery address into a clean readable string
  const formatAddress = (order: Order): string => {
    const parts = [
      order.address_building,
      order.address_street,
      order.address_landmark ? `Near ${order.address_landmark}` : null,
      order.address_city,
      order.address_state,
      order.address_pincode ? `PIN: ${order.address_pincode}` : null,
    ].filter(Boolean);

    if (parts.length > 0) return parts.join(', ');

    if (order.notes) {
      const match = order.notes.match(/• Delivery Address:\s*([^\n]+)/);
      if (match && match[1]?.trim()) return match[1].trim();
    }

    return 'No address entered';
  };

  // Helper to sanitize notes (strip screenshot data URLs / proof badges)
  const cleanNotes = (notes?: string | null): string => {
    if (!notes) return '';
    return notes
      .split('\n')
      .filter(
        (l) =>
          !l.includes('Payment Screenshot:') &&
          !l.includes('data:image') &&
          !l.includes('paymentProof')
      )
      .join('\n')
      .trim();
  };

  // Export to CSV
  const handleExportCSV = () => {
    if (orders.length === 0) {
      toast.error('No orders to export');
      return;
    }

    const headers = [
      'Order ID',
      'Date (IST)',
      'Customer Name',
      'Email',
      'Phone',
      'Product Name',
      'Quantity',
      'Total Amount (INR)',
      'Payment Status',
      'Delivery Status',
      'Payment Method',
      'Delivery Address',
      'Address Building',
      'Address Street',
      'Address Landmark',
      'City',
      'State',
      'Pincode',
      'Notes',
    ];

    const rows = orders.map((o) => [
      `"${o.order_id || o.id}"`,
      `"${new Date(o.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}"`,
      `"${o.customer_name || ''}"`,
      `"${o.email || ''}"`,
      `"${o.phone || ''}"`,
      `"${o.product_name || 'City Runners'}"`,
      o.quantity || 1,
      o.amount || 0,
      `"${o.payment_status || (o.is_paid ? 'PAID' : 'NOT PAID')}"`,
      `"${getDeliveryStatus(o.delivery_status)}"`,
      `"${o.payment_method || 'Cashfree'}"`,
      `"${formatAddress(o).replace(/"/g, '""')}"`,
      `"${o.address_building || ''}"`,
      `"${o.address_street || ''}"`,
      `"${o.address_landmark || ''}"`,
      `"${o.address_city || ''}"`,
      `"${o.address_state || ''}"`,
      `"${o.address_pincode || ''}"`,
      `"${cleanNotes(o.notes).replace(/"/g, '""')}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Bharat_Play_Orders_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Downloaded Orders CSV');
  };

  // Filtered orders
  const filteredOrders = orders.filter((o) => {
    const q = search.toLowerCase().trim();
    const fullName = (o.customer_name || '').toLowerCase();
    const email = (o.email || '').toLowerCase();
    const phone = (o.phone || '').toLowerCase();
    const orderId = (o.order_id || '').toLowerCase();
    const prodName = (o.product_name || '').toLowerCase();
    const city = (o.address_city || '').toLowerCase();
    const state = (o.address_state || '').toLowerCase();
    const pincode = (o.address_pincode || '').toLowerCase();
    const street = (o.address_street || '').toLowerCase();
    const building = (o.address_building || '').toLowerCase();

    const matchesSearch =
      !q ||
      fullName.includes(q) ||
      email.includes(q) ||
      phone.includes(q) ||
      orderId.includes(q) ||
      prodName.includes(q) ||
      city.includes(q) ||
      state.includes(q) ||
      pincode.includes(q) ||
      street.includes(q) ||
      building.includes(q);

    const isPaid = o.is_paid || (o.payment_status || '').toUpperCase() === 'PAID';
    const matchesPayment =
      paymentFilter === 'all' ||
      (paymentFilter === 'paid' && isPaid) ||
      (paymentFilter === 'unpaid' && !isPaid);

    const matchesDelivery =
      statusFilter === 'all' ||
      getDeliveryStatus(o.delivery_status) === statusFilter;

    return matchesSearch && matchesPayment && matchesDelivery;
  });

  // KPI Calculations
  const totalOrders = orders.length;
  const paidOrdersList = orders.filter((o) => o.is_paid || (o.payment_status || '').toUpperCase() === 'PAID');
  const paidRevenue = paidOrdersList.reduce((sum, o) => sum + (Number(o.amount) || 0), 0);
  const paidCount = paidOrdersList.length;
  const pendingCount = totalOrders - paidCount;

  // Delivery status counts
  const pendingDeliveryCount = orders.filter(
    (o) => getDeliveryStatus(o.delivery_status) === 'Pending'
  ).length;
  const shippedDeliveryCount = orders.filter(
    (o) => getDeliveryStatus(o.delivery_status) === 'Shipped'
  ).length;
  const deliveredCount = orders.filter(
    (o) => getDeliveryStatus(o.delivery_status) === 'Delivered'
  ).length;

  // Non-Bharat Play organization check
  if (!isBharatPlay(currentOrg)) {
    return (
      <AppShell>
        <div className="max-w-md mx-auto py-20 px-4 text-center">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4 ring-1 ring-amber-500/20 shadow-xs">
            <Package className="w-8 h-8 text-amber-500" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Module Not Available</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
            The <strong>Orders</strong> module is a game store integration built exclusively for the{' '}
            <strong>Bharat Play</strong> workspace. It is disabled for{' '}
            <strong>{currentOrg?.name || 'this organization'}</strong>.
          </p>
          <div className="mt-6">
            <button
              onClick={() => router.push('/dashboard')}
              className="inline-flex items-center px-4 py-2 text-xs font-semibold rounded-lg bg-primary-600 text-white hover:bg-primary-700 transition-colors shadow-xs"
            >
              Return to Dashboard
            </button>
          </div>
        </div>
      </AppShell>
    );
  }

  const canDelete = currentRole === 'Owner' || currentRole === 'Admin' || currentRole === 'Manager';

  return (
    <AppShell>
      <div className="space-y-4 sm:space-y-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-xl font-semibold text-[#171B26] tracking-tight">Game Orders</h1>
              <span className="px-2 py-0.5 text-[11px] font-semibold bg-[#F0F4FE] text-[#3659C9] border border-[#C7D6F5] rounded-full">
                Bharat Play Store
              </span>
            </div>
            <p className="text-[13px] text-[#697386] mt-0.5">
              Physical board game sales (City Runners) and buyer delivery addresses.
            </p>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-2.5">
            <button
              onClick={handleExportCSV}
              className="flex-1 sm:flex-none inline-flex items-center justify-center space-x-1.5 px-3 py-1.5 rounded-md bg-white hover:bg-[#F1F3F7] border border-[#E7EAF0] text-[#171B26] text-[13px] font-medium transition-colors shadow-xs"
            >
              <Download className="w-3.5 h-3.5 text-[#697386]" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={loadOrders}
              disabled={isTableLoading}
              className="flex-1 sm:flex-none inline-flex items-center justify-center space-x-1.5 px-3 py-1.5 rounded-md bg-[#3659C9] hover:bg-[#2B47A1] text-white text-[13px] font-medium transition-colors disabled:opacity-50 shadow-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isTableLoading ? 'animate-spin' : ''}`} />
              <span>{isTableLoading ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {/* Metric KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          <div className="bg-white p-3.5 rounded-lg border border-[#E7EAF0] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium text-[#697386] uppercase tracking-wider">Total Orders</p>
              <Package className="w-4 h-4 text-[#697386]" />
            </div>
            {isTableLoading ? (
              <div className="h-6 w-12 bg-slate-200/80 rounded animate-pulse mt-1.5" />
            ) : (
              <p className="text-xl font-semibold text-[#171B26] mt-1.5 tabular-nums">{totalOrders}</p>
            )}
          </div>

          <div className="bg-white p-3.5 rounded-lg border border-[#E7EAF0] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium text-[#697386] uppercase tracking-wider">Paid Revenue</p>
              <CreditCard className="w-4 h-4 text-emerald-600" />
            </div>
            {isTableLoading ? (
              <div className="h-6 w-20 bg-slate-200/80 rounded animate-pulse mt-1.5" />
            ) : (
              <p className="text-xl font-semibold text-emerald-700 mt-1.5 tabular-nums">
                ₹{paidRevenue.toLocaleString('en-IN')}
              </p>
            )}
          </div>

          <div className="bg-white p-3.5 rounded-lg border border-[#E7EAF0] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium text-[#697386] uppercase tracking-wider">Paid Orders</p>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            {isTableLoading ? (
              <div className="h-6 w-12 bg-slate-200/80 rounded animate-pulse mt-1.5" />
            ) : (
              <p className="text-xl font-semibold text-[#171B26] mt-1.5 tabular-nums">
                {paidCount} <span className="text-[12px] font-normal text-emerald-600">Completed</span>
              </p>
            )}
          </div>

          <div className="bg-white p-3.5 rounded-lg border border-[#E7EAF0] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium text-[#697386] uppercase tracking-wider">Unpaid / Incomplete</p>
              <Clock className="w-4 h-4 text-amber-500" />
            </div>
            {isTableLoading ? (
              <div className="h-6 w-12 bg-slate-200/80 rounded animate-pulse mt-1.5" />
            ) : (
              <p className="text-xl font-semibold text-[#171B26] mt-1.5 tabular-nums">
                {pendingCount} <span className="text-[12px] font-normal text-amber-600">Pending</span>
              </p>
            )}
          </div>
        </div>

        {/* Filter Bar */}
        <div className="bg-white p-3 rounded-lg border border-[#E7EAF0] shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-2.5">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#9AA2B1] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by customer name, order ID, phone, city, or address..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-[13px] rounded-md border border-[#E7EAF0] bg-white text-[#171B26] placeholder-[#9AA2B1] focus:outline-none focus:border-[#3659C9] focus:ring-1 focus:ring-[#3659C9] transition-all"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Delivery Status Filter (Pending / Shipped / Delivered) */}
            <div className="flex items-center bg-[#F7F8FA] p-0.5 rounded-md border border-[#E7EAF0] text-[12px]">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 rounded font-medium transition-all ${
                  statusFilter === 'all'
                    ? 'bg-white text-[#171B26] shadow-xs'
                    : 'text-[#697386] hover:text-[#171B26]'
                }`}
              >
                All Statuses
              </button>
              <button
                onClick={() => setStatusFilter('Pending')}
                className={`px-2.5 py-1 rounded font-medium transition-all ${
                  statusFilter === 'Pending'
                    ? 'bg-amber-50 text-amber-700 shadow-xs border border-amber-200/60'
                    : 'text-[#697386] hover:text-amber-700'
                }`}
              >
                Pending ({pendingDeliveryCount})
              </button>
              <button
                onClick={() => setStatusFilter('Shipped')}
                className={`px-2.5 py-1 rounded font-medium transition-all ${
                  statusFilter === 'Shipped'
                    ? 'bg-blue-50 text-blue-700 shadow-xs border border-blue-200/60'
                    : 'text-[#697386] hover:text-blue-700'
                }`}
              >
                Shipped ({shippedDeliveryCount})
              </button>
              <button
                onClick={() => setStatusFilter('Delivered')}
                className={`px-2.5 py-1 rounded font-medium transition-all ${
                  statusFilter === 'Delivered'
                    ? 'bg-emerald-50 text-emerald-700 shadow-xs border border-emerald-200/60'
                    : 'text-[#697386] hover:text-emerald-700'
                }`}
              >
                Delivered ({deliveredCount})
              </button>
            </div>

            {/* Payment Status Segmented Control */}
            <div className="flex items-center bg-[#F7F8FA] p-0.5 rounded-md border border-[#E7EAF0] text-[12px]">
              <button
                onClick={() => setPaymentFilter('all')}
                className={`px-2.5 py-1 rounded font-medium transition-all ${
                  paymentFilter === 'all'
                    ? 'bg-white text-[#171B26] shadow-xs'
                    : 'text-[#697386] hover:text-[#171B26]'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setPaymentFilter('paid')}
                className={`px-2.5 py-1 rounded font-medium transition-all ${
                  paymentFilter === 'paid'
                    ? 'bg-emerald-50 text-emerald-700 shadow-xs border border-emerald-200/60'
                    : 'text-[#697386] hover:text-emerald-700'
                }`}
              >
                Paid ({paidCount})
              </button>
              <button
                onClick={() => setPaymentFilter('unpaid')}
                className={`px-2.5 py-1 rounded font-medium transition-all ${
                  paymentFilter === 'unpaid'
                    ? 'bg-rose-50 text-rose-700 shadow-xs border border-rose-200/60'
                    : 'text-[#697386] hover:text-rose-700'
                }`}
              >
                Unpaid ({pendingCount})
              </button>
            </div>
          </div>
        </div>

        {/* Orders Table with Inner Scroll & Sticky Header */}
        <div className="bg-white rounded-lg border border-[#E7EAF0] shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
          <div className="inner-table-container">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead className="sticky-table-header">
                <tr className="border-b border-[#E7EAF0] text-[#697386] font-medium text-[11px] uppercase tracking-wider">
                  <th className="py-2.5 px-3.5">Order ID & Date</th>
                  <th className="py-2.5 px-3.5">Customer</th>
                  <th className="py-2.5 px-3.5">Item & Qty</th>
                  <th className="py-2.5 px-3.5">Amount</th>
                  <th className="py-2.5 px-3.5">Payment</th>
                  <th className="py-2.5 px-3.5">Status</th>
                  <th className="py-2.5 px-4 min-w-[220px]">Delivery Address</th>
                  <th className="py-2.5 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAF0]">
                {isTableLoading ? (
                  <TableSkeleton rows={6} columns={8} showAvatar={false} />
                ) : filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 px-4 text-center">
                      <div className="space-y-3 max-w-sm mx-auto">
                        <div className="w-12 h-12 rounded-full bg-[#F7F8FA] border border-[#E7EAF0] flex items-center justify-center mx-auto text-[#697386]">
                          <Package className="w-6 h-6" />
                        </div>
                        <h3 className="text-base font-semibold text-[#171B26]">No Game Orders Found</h3>
                        <p className="text-[13px] text-[#697386]">
                          {orders.length === 0
                            ? 'No game orders have been placed yet. When buyers purchase "City Runners" from the Bharat Play store, orders will appear here automatically.'
                            : 'No orders match your search and filter criteria.'}
                        </p>
                        {orders.length > 0 && (
                          <button
                            onClick={() => {
                              setSearch('');
                              setPaymentFilter('all');
                              setStatusFilter('all');
                            }}
                            className="inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-md text-[#3659C9] bg-[#F0F4FE] hover:bg-[#E2EAFA] transition-colors"
                          >
                            Clear all filters
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => {
                    const isPaid = order.is_paid || (order.payment_status || '').toUpperCase() === 'PAID';
                    const fullAddress = formatAddress(order);

                    return (
                      <tr
                        key={order.id}
                        onClick={() => handleOpenDetails(order)}
                        className="hover:bg-[#F7F8FA]/80 transition-colors cursor-pointer group"
                      >
                        {/* Order ID & Date */}
                        <td className="py-3 px-3.5 align-top whitespace-nowrap">
                          <div className="flex items-center space-x-1.5">
                            <span className="font-mono text-xs font-medium text-[#171B26]">
                              {order.order_id || order.id.slice(0, 8)}
                            </span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopy(order.order_id || order.id, `order-${order.id}`);
                              }}
                              className="text-[#9AA2B1] hover:text-[#171B26] p-0.5 rounded transition-colors"
                              title="Copy Order ID"
                            >
                              {copiedField === `order-${order.id}` ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                          <div className="text-[11px] text-[#697386] mt-0.5 flex items-center space-x-1">
                            <Calendar className="w-3 h-3 text-[#9AA2B1]" />
                            <span>
                              {new Date(order.created_at).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        </td>

                        {/* Customer */}
                        <td className="py-3 px-3.5 align-top">
                          <div className="font-medium text-[#171B26]">
                            {order.customer_name || 'Guest Buyer'}
                          </div>
                          <div className="text-[11px] text-[#697386] mt-0.5 flex flex-col space-y-0.5">
                            {order.phone && (
                              <div className="flex items-center space-x-1">
                                <span>{order.phone}</span>
                                <a
                                  href={`https://wa.me/91${order.phone.replace(/[^0-9]/g, '').slice(-10)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-emerald-600 hover:text-emerald-700 inline-flex items-center"
                                  title="WhatsApp"
                                >
                                  <MessageSquare className="w-3 h-3 ml-0.5" />
                                </a>
                              </div>
                            )}
                            {order.email && <span className="truncate max-w-[180px]">{order.email}</span>}
                          </div>
                        </td>

                        {/* Item & Qty */}
                        <td className="py-3 px-3.5 align-top">
                          <div className="font-medium text-[#171B26]">
                            {order.product_name || 'City Runners'}
                          </div>
                          <div className="text-[11px] text-[#697386] mt-0.5 flex items-center space-x-1">
                            <span className="inline-flex items-center px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 font-medium">
                              Qty: {order.quantity || 1}
                            </span>
                          </div>
                        </td>

                        {/* Amount */}
                        <td className="py-3 px-3.5 align-top font-semibold text-[#171B26] tabular-nums whitespace-nowrap">
                          ₹{Number(order.amount || 0).toLocaleString('en-IN')}
                        </td>

                        {/* Payment */}
                        <td className="py-3 px-3.5 align-top whitespace-nowrap">
                          <span
                            className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                              isPaid
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isPaid ? 'bg-emerald-500' : 'bg-rose-500'
                              }`}
                            />
                            <span>{isPaid ? 'PAID' : 'NOT PAID'}</span>
                          </span>
                          {order.payment_method && (
                            <div className="text-[10px] text-[#9AA2B1] mt-0.5 capitalize">
                              {order.payment_method}
                            </div>
                          )}
                        </td>

                        {/* Order Status: Pending, Shipped, Delivered */}
                        <td className="py-3 px-3.5 align-top whitespace-nowrap">
                          {(() => {
                            const curStatus = getDeliveryStatus(order.delivery_status);
                            const cfg = statusConfig[curStatus];
                            const isUpdating = updatingOrderId === order.id;

                            return (
                              <div
                                className="relative inline-flex items-center"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <select
                                  value={curStatus}
                                  onChange={(e) =>
                                    handleUpdateStatus(
                                      order.id,
                                      e.target.value as DeliveryStatusOption
                                    )
                                  }
                                  disabled={isUpdating}
                                  className={`text-xs font-semibold rounded-full pl-2.5 pr-6 py-1 border transition-all cursor-pointer appearance-none outline-none focus:ring-1 focus:ring-offset-1 disabled:opacity-50 ${cfg.badgeClass}`}
                                  title="Change order delivery status"
                                >
                                  <option value="Pending" className="bg-white text-slate-800 font-medium">
                                    Pending
                                  </option>
                                  <option value="Shipped" className="bg-white text-slate-800 font-medium">
                                    Shipped
                                  </option>
                                  <option value="Delivered" className="bg-white text-slate-800 font-medium">
                                    Delivered
                                  </option>
                                </select>
                                <ChevronDown className="w-3 h-3 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none opacity-60" />
                              </div>
                            );
                          })()}
                        </td>

                        {/* Delivery Address */}
                        <td className="py-3 px-4 align-top">
                          <div className="flex items-start space-x-1.5 text-xs text-[#171B26] max-w-sm leading-relaxed">
                            <MapPin className="w-3.5 h-3.5 text-[#3659C9] mt-0.5 flex-shrink-0" />
                            <span className="line-clamp-2" title={fullAddress}>
                              {fullAddress}
                            </span>
                          </div>
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-3.5 align-top text-right whitespace-nowrap">
                          <div className="flex items-center justify-end space-x-1">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenDetails(order);
                              }}
                              className="p-1 rounded text-[#697386] hover:text-[#3659C9] hover:bg-[#F0F4FE] transition-colors"
                              title="View Details"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {canDelete && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeleteConfirm({
                                    isOpen: true,
                                    orderId: order.id,
                                    customerName: order.customer_name || 'Customer',
                                    productName: order.product_name || 'Game',
                                  });
                                }}
                                className="p-1 rounded text-[#697386] hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                title="Delete Order"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Details Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-[#171B26]/40 backdrop-blur-[2px] flex items-center justify-center z-50 p-3 sm:p-4 animate-in fade-in-50 duration-150">
          <div className="bg-white rounded-xl shadow-[0_12px_36px_rgba(0,0,0,0.15)] border border-[#E7EAF0] max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-[#E7EAF0] bg-[#F8FAFC] flex items-center justify-between flex-shrink-0">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#F0F4FE] text-[#3659C9] border border-[#C7D6F5] flex items-center justify-center">
                  <Package className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#171B26]">Order Details</h3>
                  <div className="flex items-center space-x-2 text-[11px] text-[#697386]">
                    <span className="font-mono">{selectedOrder.order_id || selectedOrder.id}</span>
                    <span>•</span>
                    <span>
                      {new Date(selectedOrder.created_at).toLocaleString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 rounded-md text-[#9AA2B1] hover:text-[#171B26] hover:bg-[#E7EAF0]/60 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-5 space-y-4 overflow-y-auto flex-1 text-[13px]">
              {/* Product & Payment summary card */}
              <div className="p-3.5 bg-[#F8FAFC] rounded-lg border border-[#E7EAF0] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="font-semibold text-[#171B26] text-sm">
                    {selectedOrder.product_name || 'City Runners Board Game'}
                  </div>
                  <div className="text-base font-bold text-[#171B26] tabular-nums">
                    ₹{Number(selectedOrder.amount || 0).toLocaleString('en-IN')}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#E7EAF0] text-xs">
                  <span className="text-[#697386]">
                    Quantity: <strong className="text-[#171B26]">{selectedOrder.quantity || 1} Unit(s)</strong>
                  </span>
                  <span className="text-[#697386]">•</span>
                  <span
                    className={`inline-flex items-center space-x-1 px-2 py-0.2 rounded font-semibold text-[11px] border ${
                      selectedOrder.is_paid || (selectedOrder.payment_status || '').toUpperCase() === 'PAID'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    <span>
                      {selectedOrder.is_paid || (selectedOrder.payment_status || '').toUpperCase() === 'PAID'
                        ? 'PAID'
                        : 'NOT PAID'}
                    </span>
                  </span>
                  {selectedOrder.payment_method && (
                    <span className="text-[#697386] capitalize">
                      Method: <strong>{selectedOrder.payment_method}</strong>
                    </span>
                  )}
                  {selectedOrder.payment_id && (
                    <span className="text-[#697386] font-mono text-[10px]">
                      Ref: {selectedOrder.payment_id}
                    </span>
                  )}
                </div>
              </div>

              {/* Order Status: 3 Options (Pending, Shipped, Delivered) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] uppercase tracking-wider font-semibold text-[#697386]">
                    Order Status
                  </div>
                  <span className="text-[11px] text-[#697386]">
                    Select to update
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['Pending', 'Shipped', 'Delivered'] as DeliveryStatusOption[]).map((statusOption) => {
                    const isSelected = getDeliveryStatus(selectedOrder.delivery_status) === statusOption;
                    const optCfg = statusConfig[statusOption];
                    const OptionIcon = optCfg.icon;
                    const isUpdating = updatingOrderId === selectedOrder.id;

                    return (
                      <button
                        key={statusOption}
                        type="button"
                        onClick={() => handleUpdateStatus(selectedOrder.id, statusOption)}
                        disabled={isUpdating}
                        className={`flex items-center justify-center space-x-1.5 py-2 px-3 rounded-lg border text-xs font-semibold transition-all ${
                          isSelected
                            ? `${optCfg.badgeClass} ring-2 ring-[#3659C9]/25 shadow-xs`
                            : 'bg-white border-[#E7EAF0] text-[#697386] hover:bg-[#F7F8FA] hover:text-[#171B26]'
                        }`}
                      >
                        <OptionIcon className="w-3.5 h-3.5" />
                        <span>{statusOption}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Customer Contact */}
              <div className="space-y-1.5">
                <div className="text-[11px] uppercase tracking-wider font-semibold text-[#697386]">
                  Customer Contact
                </div>
                <div className="p-3 bg-white rounded-lg border border-[#E7EAF0] space-y-2">
                  <div className="font-medium text-[#171B26] text-sm">
                    {selectedOrder.customer_name || 'Guest Buyer'}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {selectedOrder.phone && (
                      <div className="flex items-center space-x-1.5 bg-[#F7F8FA] px-2.5 py-1 rounded border border-[#E7EAF0]">
                        <Phone className="w-3.5 h-3.5 text-[#3659C9]" />
                        <a
                          href={`tel:${selectedOrder.phone}`}
                          className="font-mono text-[#171B26] hover:underline"
                        >
                          {selectedOrder.phone}
                        </a>
                        <a
                          href={`https://wa.me/91${selectedOrder.phone.replace(/[^0-9]/g, '').slice(-10)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-600 hover:text-emerald-700 ml-1"
                          title="Open in WhatsApp"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    )}

                    {selectedOrder.email && (
                      <div className="flex items-center space-x-1.5 bg-[#F7F8FA] px-2.5 py-1 rounded border border-[#E7EAF0]">
                        <Mail className="w-3.5 h-3.5 text-[#3659C9]" />
                        <a
                          href={`mailto:${selectedOrder.email}`}
                          className="text-[#171B26] hover:underline"
                        >
                          {selectedOrder.email}
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Delivery / Shipping Address */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] uppercase tracking-wider font-semibold text-[#697386]">
                    Delivery / Shipping Address
                  </div>
                  <button
                    onClick={() => handleCopy(formatAddress(selectedOrder), 'modal-address')}
                    className="inline-flex items-center space-x-1 text-[11px] font-medium text-[#3659C9] hover:underline"
                  >
                    {copiedField === 'modal-address' ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span className="text-emerald-600">Copied Address</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy Address</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="p-3.5 bg-white rounded-lg border border-[#E7EAF0] space-y-2 text-xs">
                  <div className="flex items-start space-x-2.5">
                    <MapPin className="w-4 h-4 text-[#3659C9] mt-0.5 flex-shrink-0" />
                    <div className="space-y-1 leading-relaxed text-[#171B26]">
                      {selectedOrder.address_building && (
                        <div className="font-medium text-slate-900">{selectedOrder.address_building}</div>
                      )}
                      {selectedOrder.address_street && (
                        <div className="text-slate-700">{selectedOrder.address_street}</div>
                      )}
                      {selectedOrder.address_landmark && (
                        <div className="text-[#697386]">Landmark: Near {selectedOrder.address_landmark}</div>
                      )}
                      {(selectedOrder.address_city || selectedOrder.address_state || selectedOrder.address_pincode) && (
                        <div className="font-semibold text-slate-900 pt-0.5">
                          {[
                            selectedOrder.address_city,
                            selectedOrder.address_state,
                            selectedOrder.address_pincode ? `PIN: ${selectedOrder.address_pincode}` : null,
                          ]
                            .filter(Boolean)
                            .join(', ')}
                        </div>
                      )}
                      {!selectedOrder.address_building &&
                        !selectedOrder.address_street &&
                        !selectedOrder.address_city && (
                          <div className="text-[#697386] italic">
                            {formatAddress(selectedOrder) !== 'No address entered'
                              ? formatAddress(selectedOrder)
                              : 'No physical delivery address was recorded for this order.'}
                          </div>
                        )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Order Notes */}
              {cleanNotes(selectedOrder.notes) && (
                <div className="space-y-1.5">
                  <div className="text-[11px] uppercase tracking-wider font-semibold text-[#697386]">
                    Order Notes
                  </div>
                  <div className="text-xs text-[#697386] font-mono whitespace-pre-wrap bg-[#F8FAFC] p-3 rounded-lg border border-[#E7EAF0]">
                    {cleanNotes(selectedOrder.notes)}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3 border-t border-[#E7EAF0] bg-slate-50 flex items-center justify-between flex-shrink-0">
              <span className="text-[11px] text-[#697386]">Bharat Play Order Record</span>
              <button
                onClick={() => setSelectedOrder(null)}
                className="px-4 py-1.5 rounded-md border border-[#BAC0CE] text-[#171B26] text-xs font-medium hover:bg-white transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        title="Delete Game Order"
        message={`Are you sure you want to delete the order for "${deleteConfirm.customerName}" (${deleteConfirm.productName})? This action cannot be undone.`}
        confirmText="Delete Order"
        cancelText="Cancel"
        isLoading={isDeleting}
        loadingText="Deleting..."
        variant="danger"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteConfirm({ isOpen: false, orderId: '', customerName: '', productName: '' })}
      />
    </AppShell>
  );
}
