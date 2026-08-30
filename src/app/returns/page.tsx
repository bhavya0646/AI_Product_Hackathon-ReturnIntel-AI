"use client";

import { useEffect, useState } from 'react';
import { Search, Eye, CheckCircle, Clock, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import Toast from '@/components/Toast';

export default function ReturnsPage() {
  const [returns, setReturns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    sentiment: '',
    status: '',
    productId: '',
  });
  const [selectedReturn, setSelectedReturn] = useState<any>(null);

  // Toast state
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'info'|'success'|'error'>('info');
  function showToast(message: string, type: 'info'|'success'|'error' = 'info') { setToastMessage(message); setToastType(type); setToastVisible(true); }

  useEffect(() => {
    async function fetchReturns() {
      setLoading(true);
      const params = new URLSearchParams();
      if (filters.sentiment) params.append('sentiment', filters.sentiment);
      if (filters.status) params.append('status', filters.status);
      if (filters.productId) params.append('productId', filters.productId);

      try {
        const res = await fetch(`/api/returns?${params.toString()}`);
        const json = await res.json();
        setReturns(json.data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    fetchReturns();
  }, [filters]);

  async function viewDetail(id: string) {
    const res = await fetch(`/api/returns/${id}`);
    const json = await res.json();
    setSelectedReturn(json);
  }

  const [fulfillModalOpen, setFulfillModalOpen] = useState(false);
  const [fulfillLoading, setFulfillLoading] = useState(false);
  const [fulfillData, setFulfillData] = useState<{ id: string; amount: number | null; paymentMethod: string; sentiment?: string; confidenceScore?: number } | null>(null);

  async function openFulfillModal(id: string) {
    try {
      setFulfillLoading(true);
      // fetch return details
      const res = await fetch(`/api/returns/${id}`);
      const json = await res.json();
      const ret = json.return as any;
      // fetch product to get refundAmount
      let refundAmount: number | null = null;
      try {
        const prodRes = await fetch(`/api/products?id=${encodeURIComponent(ret.productId)}`);
        if (prodRes.ok) {
          const prod = await prodRes.json();
          refundAmount = prod.refundAmount ?? (prod.price ? Number((prod.price * 0.2).toFixed(2)) : null);
        }
      } catch (e) {}

      // fallback to order total
      if (refundAmount == null) {
        try {
          const ordRes = await fetch(`/api/returns/${id}`);
          const ordJson = await ordRes.json();
          // orders not included; try calling orders table via returns endpoint? use 0 as fallback
          refundAmount = 0;
        } catch (e) { refundAmount = 0; }
      }

      // determine sentiment and confidence mapping
      const SENTIMENT_CONFIDENCE: Record<string, number> = { 'NEGATIVE': 0.9, 'NEUTRAL': 0.7, 'POSITIVE': 0.95 };
      const detectedSentiment = (ret.analysis?.sentiment || 'NEGATIVE').toUpperCase();
      const detectedConfidence = ret.analysis?.confidenceScore != null ? Number(ret.analysis.confidenceScore) : (SENTIMENT_CONFIDENCE[detectedSentiment] ?? 0.85);

      setFulfillData({ id, amount: refundAmount, paymentMethod: 'Visa •••• 4242', sentiment: detectedSentiment, confidenceScore: Number(detectedConfidence) });
      setFulfillModalOpen(true);
    } catch (err) {
      console.error('Failed to open fulfill modal', err);
    } finally {
      setFulfillLoading(false);
    }
  }

  async function confirmFulfill() {
    if (!fulfillData) return;
    try {
      setFulfillLoading(true);
      const res = await fetch(`/api/returns/${fulfillData.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'FULFILLED', amount: fulfillData.amount, paymentMethod: fulfillData.paymentMethod, sentiment: fulfillData.sentiment, confidenceScore: fulfillData.confidenceScore }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to fulfill');

      const id = fulfillData.id;
      setReturns((prev) => prev.map((ret) => ret.id === id ? { ...ret, status: 'FULFILLED', refundId: json.refundId || ret.refundId, fulfilledAt: json.fulfilledAt || ret.fulfilledAt || new Date().toISOString() } : ret));

      if (selectedReturn && selectedReturn.return.id === id) {
        setSelectedReturn({
          ...selectedReturn,
          return: {
            ...selectedReturn.return,
            status: 'FULFILLED',
            refundId: json.refundId || selectedReturn.return.refundId,
            fulfilledAt: json.fulfilledAt || selectedReturn.return.fulfilledAt || new Date().toISOString(),
          },
        });
      }

      window.dispatchEvent(new CustomEvent('return-status-updated'));
      setFulfillModalOpen(false);
      setFulfillData(null);
      showToast('Order fulfilled successfully', 'success');
      // Refresh the page shortly after showing the toast so the dashboard and lists reflect the change
      setTimeout(() => {
        try { window.location.reload(); } catch (e) { /* ignore */ }
      }, 700);
    } catch (err) {
      console.error('confirmFulfill error', err);
      showToast('Failed to fulfill return', 'error');
    } finally {
      setFulfillLoading(false);
    }
  }

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Returns Explorer</h1>
          <p className="text-slate-500">Manage and analyze individual return requests</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap gap-4 p-4 bg-white rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2 px-3 py-2 bg-slate-100 rounded-md border border-slate-200">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search product ID..."
            className="bg-transparent border-none outline-none text-sm"
            onChange={(e) => setFilters({ ...filters, productId: e.target.value })}
          />
        </div>

        <select
          className="px-3 py-2 bg-slate-100 rounded-md border border-slate-200 text-sm outline-none"
          onChange={(e) => setFilters({ ...filters, sentiment: e.target.value })}
        >
          <option value="">All Sentiments</option>
          <option value="POSITIVE">Positive</option>
          <option value="NEUTRAL">Neutral</option>
          <option value="NEGATIVE">Negative</option>
        </select>

        <select
          className="px-3 py-2 bg-slate-100 rounded-md border border-slate-200 text-sm outline-none"
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
        >
          <option value="">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="PROCESSED">Processed</option>
          <option value="MANUAL_REVIEW">Manual Review</option>
          <option value="FULFILLED">Fulfilled</option>
        </select>
      </div>

      {/* Returns Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium">
            <tr>
              <th className="px-6 py-3">Return ID</th>
              <th className="px-6 py-3">Product</th>
              <th className="px-6 py-3">Reason</th>
              <th className="px-6 py-3">Sentiment</th>
              <th className="px-6 py-3">Refund</th>
              <th className="px-6 py-3">Status</th>
              <th className="px-6 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-6 py-10 text-center text-slate-400">Loading returns...</td>
              </tr>
            ) : returns.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-10 text-center text-slate-400">No returns found.</td>
              </tr>
            ) : (
              returns.map((ret) => (
                <tr key={ret.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 font-mono text-xs text-slate-500">{ret.id.slice(0, 8)}...</td>
                  <td className="px-6 py-4 font-medium">{ret.productId}</td>
                  <td className="px-6 py-4">{ret.primaryReason || 'Pending AI...'}</td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "px-2 py-1 rounded-full text-[10px] font-bold uppercase",
                      ret.sentiment === 'NEGATIVE' ? "bg-rose-100 text-rose-600" :
                      ret.sentiment === 'POSITIVE' ? "bg-emerald-100 text-emerald-600" : "bg-slate-100 text-slate-600"
                    )}>
                      {ret.sentiment || 'N/A'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-xs font-mono text-slate-500">{ret.refundId || '—'}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      {ret.status === 'FULFILLED' && <CheckCircle className="w-3 h-3 text-emerald-500" />}
                      {ret.status === 'PROCESSED' && <CheckCircle className="w-3 h-3 text-emerald-500" />}
                      {ret.status === 'PENDING' && <Clock className="w-3 h-3 text-amber-500" />}
                      {ret.status === 'MANUAL_REVIEW' && <AlertCircle className="w-3 h-3 text-rose-500" />}
                      <span className="text-xs">{ret.status}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => viewDetail(ret.id)}
                        className="p-2 hover:bg-slate-200 rounded-md transition-colors"
                      >
                        <Eye className="w-4 h-4 text-slate-600" />
                      </button>
                      {ret.status !== 'FULFILLED' && (
                        <button
                          onClick={() => openFulfillModal(ret.id)}
                          className="px-2 py-1 rounded-md bg-emerald-600 text-white text-[10px] font-bold uppercase hover:bg-emerald-700"
                        >
                          Fulfill
                        </button>
                      )}
                      <button
                        onClick={async () => {
                          if (!window.confirm('Delete this return permanently? This cannot be undone.')) return;
                          try {
                            const res = await fetch(`/api/returns/${ret.id}`, { method: 'DELETE' });
                            const json = await res.json();
                            if (!res.ok) throw new Error(json.error || 'Failed to delete return');
                            setReturns((prev) => prev.filter((item) => item.id !== ret.id));
                            if (selectedReturn && selectedReturn.return?.id === ret.id) setSelectedReturn(null);
                            showToast('Return deleted permanently', 'success');
                          } catch (err) {
                            console.error('Delete return failed', err);
                            showToast('Failed to delete return', 'error');
                          }
                        }}
                        className="px-2 py-1 rounded-md border border-rose-200 bg-rose-50 text-[10px] font-bold uppercase text-rose-700 hover:bg-rose-100"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Detail Panel */}
      {selectedReturn && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/20 backdrop-blur-sm">
          <div className="w-full max-w-md h-full bg-white shadow-2xl p-8 overflow-y-auto animate-in slide-in-from-right duration-300">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-2xl font-bold">Return Detail</h2>
              <button
                onClick={() => setSelectedReturn(null)}
                className="p-2 hover:bg-slate-100 rounded-full"
              >
                ✕
              </button>
            </div>

            <div className="space-y-6">
              <section>
                <label className="text-xs font-bold text-slate-400 uppercase">Customer Comment</label>
                <p className="p-4 bg-slate-50 rounded-lg italic text-slate-700 mt-2 border border-slate-100">
                  {selectedReturn.return.customerComment}
                </p>
              </section>

              <section className="p-4 bg-blue-50 rounded-xl border border-blue-100 space-y-4">
                <h3 className="text-sm font-bold text-blue-800 flex items-center gap-2">
                  <div className="w-2 h-2 bg-blue-600 rounded-full" />
                  AI Analysis
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-[10px] text-blue-500 uppercase font-bold">Primary Reason</span>
                    <p className="text-sm font-medium">{selectedReturn.analysis?.primaryReason || 'N/A'}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-blue-500 uppercase font-bold">Sentiment</span>
                    <p className="text-sm font-medium">{selectedReturn.analysis?.sentiment || 'N/A'}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-blue-500 uppercase font-bold">Confidence</span>
                    <p className="text-sm font-medium">{selectedReturn.analysis?.confidenceScore ? `${(selectedReturn.analysis.confidenceScore * 100).toFixed(0)}%` : 'N/A'}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-blue-500 uppercase font-bold">Keywords</span>
                    <p className="text-sm font-medium">{selectedReturn.analysis?.keywords || 'N/A'}</p>
                  </div>
                </div>

                <div className="pt-4 border-t border-blue-200">
                  <span className="text-[10px] text-blue-500 uppercase font-bold">AI Explanation</span>
                  <p className="text-sm text-blue-900 mt-1 leading-relaxed">
                    {selectedReturn.analysis?.explanation || 'No explanation available.'}
                  </p>
                </div>
              </section>

              <section>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-slate-400 uppercase">Product Info</label>
                  <span className="text-[10px] bg-slate-100 px-2 py-1 rounded text-slate-500 font-mono">
                    {selectedReturn.product?.sku}
                  </span>
                </div>
                <p className="font-medium text-slate-900">{selectedReturn.product?.name}</p>
                <p className="text-xs text-slate-500">{selectedReturn.product?.category}</p>
              </section>

              <section className="p-4 bg-emerald-50 rounded-xl border border-emerald-100">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-[10px] text-emerald-500 uppercase font-bold">Refund ID</span>
                    <p className="text-sm font-medium font-mono">{selectedReturn.return?.refundId || 'Not generated yet'}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-emerald-500 uppercase font-bold">Status</span>
                    <p className="text-sm font-medium">{selectedReturn.return?.status || 'N/A'}</p>
                  </div>
                </div>
                <div className="mt-4">
                  <span className="text-[10px] text-emerald-500 uppercase font-bold">Fulfilled At</span>
                  <p className="text-sm font-medium">{selectedReturn.return?.fulfilledAt ? new Date(selectedReturn.return.fulfilledAt).toLocaleString() : 'Not fulfilled yet'}</p>
                </div>
              </section>
            </div>
          </div>
        </div>
      )}

      {/* Fulfill modal */}
      {fulfillModalOpen && fulfillData && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-lg bg-white rounded-xl p-6 shadow-xl">
            <h3 className="text-lg font-bold">Confirm Refund & Fulfillment</h3>
            <p className="text-sm text-slate-500">Adjust refund details before issuing the payment and marking the return fulfilled.</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              <label className="space-y-1">
                <span className="text-xs text-slate-500">Refund Amount</span>
                <input type="number" value={fulfillData.amount ?? 0} onChange={(e) => setFulfillData((d) => d ? { ...d, amount: Number(e.target.value) } : d)} className="w-full rounded-md border px-3 py-2" />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-slate-500">Payment Method</span>
                <input type="text" value={fulfillData.paymentMethod} onChange={(e) => setFulfillData((d) => d ? { ...d, paymentMethod: e.target.value } : d)} className="w-full rounded-md border px-3 py-2" />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              <label className="space-y-1">
                <span className="text-xs text-slate-500">Sentiment</span>
                <select value={fulfillData.sentiment} onChange={(e) => {
                  const s = e.target.value;
                  const mapping: Record<string, number> = { 'NEGATIVE': 0.9, 'NEUTRAL': 0.7, 'POSITIVE': 0.95 };
                  setFulfillData((d) => d ? { ...d, sentiment: s, confidenceScore: mapping[s] ?? 0.85 } : d);
                }} className="w-full rounded-md border px-3 py-2">
                  <option value="NEGATIVE">Negative</option>
                  <option value="NEUTRAL">Neutral</option>
                  <option value="POSITIVE">Positive</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-xs text-slate-500">Confidence</span>
                <input type="number" step="0.01" min="0" max="1" value={fulfillData.confidenceScore ?? 0} onChange={(e) => setFulfillData((d) => d ? { ...d, confidenceScore: Number(e.target.value) } : d)} className="w-full rounded-md border px-3 py-2" />
              </label>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => { setFulfillModalOpen(false); setFulfillData(null); }} className="px-4 py-2 border rounded-md">Cancel</button>
              <button onClick={confirmFulfill} className="px-4 py-2 bg-emerald-600 text-white rounded-md">Issue Refund & Fulfill</button>
            </div>
          </div>
        </div>
      )}

      <Toast message={toastMessage} type={toastType} visible={toastVisible} onClose={() => setToastVisible(false)} />

    </div>
  );
}
