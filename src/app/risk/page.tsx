"use client";

import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle, Lightbulb, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';

type RiskProduct = {
  id: string;
  productId?: string;
  name: string;
  category: string;
  sku: string;
  riskScore: number;
  returnRate: number;
  volume: number;
  severityIndex: number;
  mostCommonReason: string;
  patternSummary: string;
  recommendedAction: string;
  topReason: string;
  recommendationId?: string;
};

export default function RiskPage() {
  const [products, setProducts] = useState<RiskProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState<RiskProduct | null>(null);

  async function fetchRisk() {
    try {
      const res = await fetch('/api/analytics/products/risk');
      const data: RiskProduct[] = await res.json();
      setProducts(data);
      setSelectedProduct((current) => current ?? data[0] ?? null);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchRisk();
  }, []);

  async function markImplemented() {
    if (!selectedProduct?.recommendationId) {
      setSelectedProduct(null);
      return;
    }

    try {
      const res = await fetch('/api/analytics/recommendations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: selectedProduct.recommendationId }),
      });

      if (res.ok) {
        setProducts((current) => current.filter((item) => item.id !== selectedProduct.id));
        setSelectedProduct((current) => {
          const next = products.filter((item) => item.id !== selectedProduct.id)[0] ?? null;
          return next;
        });
      }
    } catch (e) {
      console.error(e);
    }
  }

  const getRiskColor = (score: number) => {
    if (score >= 3) return 'bg-rose-100 text-rose-700 border-rose-200';
    if (score >= 2) return 'bg-amber-100 text-amber-700 border-amber-200';
    if (score >= 1) return 'bg-blue-100 text-blue-700 border-blue-200';
    return 'bg-emerald-100 text-emerald-700 border-emerald-200';
  };

  const getRiskLabel = (score: number) => {
    if (score >= 3) return 'Critical';
    if (score >= 2) return 'High Risk';
    if (score >= 1) return 'Medium Risk';
    return 'Low Risk';
  };

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Product Risk Intelligence</h1>
          <p className="text-slate-500">Identify and mitigate problematic products</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            Risk Ranking
          </h2>
          <div className="space-y-3">
            {loading ? (
              <div className="text-center py-10 text-slate-400">Loading risk data...</div>
            ) : products.length === 0 ? (
              <div className="text-center py-10 text-slate-400">No risk data available.</div>
            ) : (
              products.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setSelectedProduct(p)}
                  className={cn(
                    'w-full text-left p-4 rounded-xl border transition-all',
                    selectedProduct?.id === p.id
                      ? 'ring-2 ring-blue-500 border-transparent bg-blue-50'
                      : 'bg-white hover:bg-slate-50 border-slate-200'
                  )}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-bold truncate max-w-[150px]">{p.name}</span>
                    <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border', getRiskColor(p.riskScore))}>
                      {getRiskLabel(p.riskScore)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Rate: {(p.returnRate * 100).toFixed(1)}%</span>
                    <span>Vol: {p.volume} returns</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-2">
          {selectedProduct ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 space-y-8 animate-in fade-in slide-in-from-bottom-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">{selectedProduct.name}</h2>
                  <p className="text-slate-500">{selectedProduct.category} • {selectedProduct.sku}</p>
                </div>
                <div className={cn('px-4 py-2 rounded-full text-sm font-bold border', getRiskColor(selectedProduct.riskScore))}>
                  Risk Score: {selectedProduct.riskScore} / 3
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center">
                  <span className="text-xs font-bold text-slate-400 uppercase">Return Rate</span>
                  <p className="text-xl font-bold text-slate-900">{(selectedProduct.returnRate * 100).toFixed(1)}%</p>
                </div>
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center">
                  <span className="text-xs font-bold text-slate-400 uppercase">Total Returns</span>
                  <p className="text-xl font-bold text-slate-900">{selectedProduct.volume}</p>
                </div>
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center">
                  <span className="text-xs font-bold text-slate-400 uppercase">Severity</span>
                  <p className="text-xl font-bold text-slate-900">{selectedProduct.severityIndex.toFixed(2)}</p>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-blue-500" />
                  Identified Patterns
                </h3>
                <div className="p-4 bg-blue-50 rounded-xl border border-blue-100 text-sm text-blue-800">
                  {selectedProduct.patternSummary}
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <Lightbulb className="w-5 h-5 text-amber-500" />
                  AI Recommendations
                </h3>
                <div className="p-6 bg-amber-50 rounded-xl border border-amber-100 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-amber-200 rounded-lg text-amber-700">
                      <CheckCircle className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-amber-900">{selectedProduct.topReason}</p>
                      <p className="text-sm text-amber-800 mt-1">{selectedProduct.recommendedAction}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-4 border-t border-amber-200">
                    <span className="text-xs font-bold text-amber-600 uppercase">Priority: {selectedProduct.riskScore >= 2 ? 'HIGH' : selectedProduct.riskScore === 1 ? 'MEDIUM' : 'LOW'}</span>
                    <button
                      type="button"
                      onClick={markImplemented}
                      className="px-4 py-2 bg-amber-600 text-white text-xs font-bold rounded-lg hover:bg-amber-700 transition-colors"
                    >
                      Mark as Implemented
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center p-12 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
              <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                <AlertTriangle className="w-8 h-8 text-slate-300" />
              </div>
              <h3 className="text-lg font-medium text-slate-900">Select a Product</h3>
              <p className="text-slate-500 text-sm max-w-xs">
                Select a product from the risk ranking list to view detailed AI analysis and recommendations.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
