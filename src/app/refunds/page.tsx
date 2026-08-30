"use client";

import { useEffect, useState } from 'react';
import { CreditCard } from 'lucide-react';

export default function RefundsPage() {
  const [receipts, setReceipts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadReceipts() {
      setLoading(true);
      try {
        const res = await fetch('/api/refunds/receipts');
        const json = await res.json();
        setReceipts(json.data || []);
      } catch (err) {
        console.error('Failed to load receipts', err);
      } finally {
        setLoading(false);
      }
    }

    loadReceipts();
  }, []);

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-50 rounded-md">
            <CreditCard className="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Refund Receipts</h1>
            <p className="text-sm text-slate-500">Ledger of refunded payments, settlement and processor details</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading receipts...</div>
        ) : receipts.length === 0 ? (
          <div className="p-8 text-center text-slate-500">No refund receipts found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3">Payment ID</th>
                  <th className="px-4 py-3">Refund ID</th>
                  <th className="px-4 py-3">Order #</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Processor</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Processed At</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-200">
                {receipts.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{r.paymentId}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{r.refundId}</td>
                    <td className="px-4 py-3">{r.orderNumber}</td>
                    <td className="px-4 py-3">{r.productName} <span className="text-xs text-slate-400">({r.sku})</span></td>
                    <td className="px-4 py-3 font-semibold">${Number(r.amount || 0).toFixed(2)}</td>
                    <td className="px-4 py-3">{r.paymentMethod}</td>
                    <td className="px-4 py-3">{r.processor}</td>
                    <td className="px-4 py-3"><span className="px-2 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold uppercase">{r.status}</span></td>
                    <td className="px-4 py-3 text-xs text-slate-500">{r.processedAt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
