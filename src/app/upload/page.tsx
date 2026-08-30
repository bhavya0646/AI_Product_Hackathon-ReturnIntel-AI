"use client";

import { useState } from 'react';
import { Upload, FileText, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import Toast from '@/components/Toast';

type UploadMode = 'file' | 'manual';

export default function UploadPage() {
  const [mode, setMode] = useState<UploadMode>('file');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [manualForm, setManualForm] = useState({
    productSku: '',
    productName: '',
    category: 'General',
    price: '',
    customerComment: '',
    primaryReason: 'Other',
    secondaryReason: '',
    sentiment: 'NEGATIVE',
    confidenceScore: '0.85',
    orderNumber: '',
    customerId: '',
    returnDate: new Date().toISOString().slice(0, 10),
    status: 'PENDING',
    returnReasonRaw: '',
    refundAmount: '' as any,
  });

  // Toast state
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'info' | 'success' | 'error'>('info');
  function showToast(message: string, type: 'info' | 'success' | 'error' = 'info') {
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);
  }

  async function handleFileUpload() {
    if (!file) return;

    setUploading(true);
    setResult(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();
      setResult(json);
    } catch (e) {
      console.error(e);
      setResult({ error: 'An unexpected error occurred during upload' });
    } finally {
      setUploading(false);
    }
  }

  async function handleManualSubmit() {
    if (!manualForm.customerComment.trim()) {
      setResult({ error: 'Customer comment is required for a manual return entry.' });
      return;
    }

    setUploading(true);
    setResult(null);

    try {
      const res = await fetch('/api/returns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...manualForm,
          productSku: manualForm.productSku,
          productName: manualForm.productName || 'Manual Product',
          price: manualForm.price ? Number(manualForm.price) : undefined,
          customerComment: manualForm.customerComment,
          returnDate: `${manualForm.returnDate}T00:00:00.000Z`,
          confidenceScore: Number(manualForm.confidenceScore || 0.85),
          amount: manualForm.refundAmount ? Number(manualForm.refundAmount) : undefined,
          refundAmount: manualForm.refundAmount ? Number(manualForm.refundAmount) : undefined,
        }),
      });
      const json = await res.json();
      setResult(json);
    } catch (e) {
      console.error(e);
      setResult({ error: 'An unexpected error occurred while saving the manual return.' });
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Data Ingestion</h1>
          <p className="text-slate-500">Upload return datasets or add a manual return record</p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto space-y-8">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setMode('file')}
            className={cn(
              'px-4 py-2 rounded-md text-sm font-medium transition-colors',
              mode === 'file' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            )}
          >
            Upload File
          </button>
          <button
            type="button"
            onClick={() => setMode('manual')}
            className={cn(
              'px-4 py-2 rounded-md text-sm font-medium transition-colors',
              mode === 'manual' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            )}
          >
            Add Manually
          </button>
        </div>

        {mode === 'file' ? (
          <>
            <div
              className={cn(
                'relative border-2 border-dashed rounded-2xl p-12 text-center transition-all',
                file ? 'border-blue-500 bg-blue-50' : 'border-slate-300 bg-white hover:border-blue-400'
              )}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                  setFile(e.dataTransfer.files[0]);
                }
              }}
            >
              <input
                type="file"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                accept=".csv,.json"
                onChange={(e) => e.target.files && setFile(e.target.files[0])}
              />
              <div className="flex flex-col items-center gap-4">
                <div className="p-4 bg-blue-100 text-blue-600 rounded-full">
                  <Upload className="w-8 h-8" />
                </div>
                <div>
                  <p className="text-lg font-semibold text-slate-900">
                    {file ? file.name : 'Drag and drop your file here'}
                  </p>
                  <p className="text-sm text-slate-500">Supported formats: .csv, .json (Max 10MB)</p>
                </div>
                {!file && (
                  <button type="button" className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50">
                    Browse Files
                  </button>
                )}
              </div>
            </div>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleFileUpload}
                disabled={!file || uploading}
                className={cn(
                  'px-8 py-3 rounded-xl font-bold text-white transition-all flex items-center gap-2',
                  !file || uploading ? 'bg-slate-300 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-200'
                )}
              >
                {uploading && <Loader2 className="w-5 h-5 animate-spin" />}
                {uploading ? 'Processing Data...' : 'Start AI Analysis'}
              </button>
            </div>
          </>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="space-y-2">
                <span className="text-sm font-medium text-slate-700">SKU / Product ID</span>
                <div className="flex gap-2">
                  <input
                    value={manualForm.productSku}
                    onChange={(e) => setManualForm({ ...manualForm, productSku: e.target.value })}
                    className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 outline-none focus:border-blue-500"
                    placeholder="APP-DRS-001"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const v = manualForm.productSku?.trim();
                      if (!v) return showToast('Enter SKU to lookup', 'error');
                      try {
                        const res = await fetch(`/api/products?sku=${encodeURIComponent(v)}`);
                        if (!res.ok) return showToast('Product not found', 'error');
                        const p = await res.json();
                        setManualForm((prev) => ({ ...prev, productName: p.name || prev.productName, category: p.category || prev.category, refundAmount: p.refundAmount ?? (p.price ? Number((p.price * 0.2).toFixed(2)) : prev.refundAmount) }));
                      } catch (err) {
                        console.error('Lookup failed', err);
                        showToast('Lookup failed', 'error');
                      }
                    }}
                    className="px-3 py-2 rounded-lg border bg-white text-sm"
                  >
                    Lookup
                  </button>
                </div>
              </label>
              <label className="space-y-2">
                <span className="text-sm font-medium text-slate-700">Product Name</span>
                <input
                  value={manualForm.productName}
                  onChange={(e) => setManualForm({ ...manualForm, productName: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 outline-none focus:border-blue-500"
                  placeholder="Summer Silk Dress"
                />
              </label>
              <label className="space-y-2">
                <span className="text-sm font-medium text-slate-700">Category</span>
                <input
                  value={manualForm.category}
                  onChange={(e) => setManualForm({ ...manualForm, category: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 outline-none focus:border-blue-500"
                  placeholder="Apparel"
                />
              </label>
              <label className="space-y-2">
                <span className="text-sm font-medium text-slate-700">Product Price</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={manualForm.price}
                  onChange={(e) => setManualForm({ ...manualForm, price: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 outline-none focus:border-blue-500"
                  placeholder="79.99"
                />
              </label>
              <label className="space-y-2">
                <span className="text-sm font-medium text-slate-700">Order Number</span>
                <input
                  value={manualForm.orderNumber}
                  onChange={(e) => setManualForm({ ...manualForm, orderNumber: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 outline-none focus:border-blue-500"
                  placeholder="ORD-10001"
                />
              </label>
              <label className="space-y-2">
                <span className="text-sm font-medium text-slate-700">Customer ID</span>
                <input
                  value={manualForm.customerId}
                  onChange={(e) => setManualForm({ ...manualForm, customerId: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 outline-none focus:border-blue-500"
                  placeholder="CUST-123"
                />
              </label>
              <label className="space-y-2">
                <span className="text-sm font-medium text-slate-700">Return Date</span>
                <input
                  type="date"
                  value={manualForm.returnDate}
                  onChange={(e) => setManualForm({ ...manualForm, returnDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 outline-none focus:border-blue-500"
                />
              </label>
              <label className="space-y-2 md:col-span-2">
                <span className="text-sm font-medium text-slate-700">Customer Comment</span>
                <textarea
                  value={manualForm.customerComment}
                  onChange={(e) => setManualForm({ ...manualForm, customerComment: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 outline-none focus:border-blue-500 min-h-28"
                  placeholder="The product arrived damaged and the sizing did not match the description."
                />
              </label>

              <label className="space-y-2">
                <span className="text-sm font-medium text-slate-700">Refund Amount</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={manualForm.refundAmount ?? ''}
                  onChange={(e) => setManualForm({ ...manualForm, refundAmount: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 outline-none focus:border-blue-500"
                  placeholder="0.00"
                />
              </label>
              <label className="space-y-2">
                <span className="text-sm font-medium text-slate-700">Primary Reason</span>
                <select
                  value={manualForm.primaryReason}
                  onChange={(e) => setManualForm({ ...manualForm, primaryReason: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 outline-none focus:border-blue-500"
                >
                  <option>Damaged Product</option>
                  <option>Defective Product</option>
                  <option>Wrong Product</option>
                  <option>Wrong Size</option>
                  <option>Poor Quality</option>
                  <option>Product Not as Described</option>
                  <option>Missing Items</option>
                  <option>Late Delivery</option>
                  <option>Packaging Issue</option>
                  <option>Color Difference</option>
                  <option>Customer Changed Mind</option>
                  <option>Fit Issue</option>
                  <option>Other</option>
                </select>
              </label>
              <label className="space-y-2">
                <span className="text-sm font-medium text-slate-700">Sentiment</span>
                <select
                  value={manualForm.sentiment}
                  onChange={(e) => {
                    const s = e.target.value;
                    const mapping: Record<string, number> = { 'NEGATIVE': 0.9, 'NEUTRAL': 0.7, 'POSITIVE': 0.95 };
                    setManualForm({ ...manualForm, sentiment: s, confidenceScore: String(mapping[s] ?? 0.85) });
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 outline-none focus:border-blue-500"
                >
                  <option value="NEGATIVE">Negative</option>
                  <option value="NEUTRAL">Neutral</option>
                  <option value="POSITIVE">Positive</option>
                </select>
              </label>              <label className="space-y-2">
                <span className="text-sm font-medium text-slate-700">Confidence Score</span>
                <input
                  type="number"
                  min="0"
                  max="1"
                  step="0.01"
                  value={manualForm.confidenceScore}
                  onChange={(e) => setManualForm({ ...manualForm, confidenceScore: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 outline-none focus:border-blue-500"
                />
              </label>
              <label className="space-y-2">
                <span className="text-sm font-medium text-slate-700">Status</span>
                <select
                  value={manualForm.status}
                  onChange={(e) => setManualForm({ ...manualForm, status: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 outline-none focus:border-blue-500"
                >
                  <option value="PENDING">Pending</option>
                  <option value="PROCESSED">Processed</option>
                  <option value="MANUAL_REVIEW">Manual Review</option>
                  <option value="FULFILLED">Fulfilled</option>
                </select>
              </label>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={handleManualSubmit}
                disabled={uploading}
                className={cn(
                  'px-8 py-3 rounded-xl font-bold text-white transition-all flex items-center gap-2',
                  uploading ? 'bg-slate-300 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-200'
                )}
              >
                {uploading && <Loader2 className="w-5 h-5 animate-spin" />}
                {uploading ? 'Saving Return...' : 'Add Return'}
              </button>
            </div>
          </div>
        )}

        {result && (
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-6 animate-in fade-in slide-in-from-bottom-4">
            {result.error ? (
              <div className="flex items-center gap-3 text-rose-600 p-4 bg-rose-50 rounded-lg border border-rose-100">
                <AlertCircle className="w-5 h-5" />
                <span className="font-medium">{result.error}</span>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-emerald-600" />
                  <div>
                    <h3 className="text-lg font-semibold">{mode === 'file' ? 'Upload Result' : 'Manual Return Saved'}</h3>
                    <p className="text-sm text-slate-500">{result.message || 'Operation completed successfully'}</p>
                  </div>
                </div>
                <div className="text-sm font-mono text-slate-600">{result.returnId ? result.returnId : ''}</div>
              </div>
            )}
          </div>
        )}

        <Toast message={toastMessage} type={toastType} visible={toastVisible} onClose={() => setToastVisible(false)} />

      </div>
    </div>
  );
}
