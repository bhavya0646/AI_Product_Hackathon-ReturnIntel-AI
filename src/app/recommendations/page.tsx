"use client";

import { useEffect, useState } from 'react';
import { Lightbulb, CheckCircle, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

type Recommendation = {
  id: string;
  productName: string;
  productCategory: string;
  recommendationText: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  createdAt: string;
};

export default function RecommendationsPage() {
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);

  async function fetchRecs() {
    try {
      const res = await fetch('/api/analytics/recommendations');
      const data: Recommendation[] = await res.json();
      setRecs(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchRecs();
  }, []);

  async function markImplemented(id: string) {
    try {
      const res = await fetch('/api/analytics/recommendations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });

      if (res.ok) {
        setRecs((current) => current.filter((rec) => rec.id !== id));
      }
    } catch (e) {
      console.error(e);
    }
  }

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">AI Business Recommendations</h1>
          <p className="text-slate-500">Actionable steps to reduce future returns</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      ) : recs.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-slate-200">
          <Lightbulb className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-slate-900">No recommendations yet</h3>
          <p className="text-slate-500">Upload more data to generate AI insights.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {recs.map((rec) => (
            <div key={rec.id} className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-4 hover:border-blue-300 transition-all">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-amber-100 text-amber-600 rounded-lg">
                    <Lightbulb className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900">{rec.productName}</h3>
                    <p className="text-xs text-slate-500 uppercase font-bold">{rec.productCategory}</p>
                  </div>
                </div>
                <span className={cn(
                  'px-2 py-1 rounded-full text-[10px] font-bold uppercase border',
                  rec.priority === 'HIGH'
                    ? 'bg-rose-100 text-rose-700 border-rose-200'
                    : rec.priority === 'MEDIUM'
                      ? 'bg-amber-100 text-amber-700 border-amber-200'
                      : 'bg-blue-100 text-blue-700 border-blue-200'
                )}>
                  Priority: {rec.priority}
                </span>
              </div>

              <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                <p className="text-sm text-slate-700 leading-relaxed">{rec.recommendationText}</p>
              </div>

              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Clock className="w-3 h-3" />
                  <span>Added {new Date(rec.createdAt).toLocaleDateString()}</span>
                </div>
                <button
                  onClick={() => markImplemented(rec.id)}
                  className="px-3 py-1.5 bg-white border border-slate-200 text-xs font-bold rounded-lg hover:bg-slate-50 transition-colors flex items-center gap-2"
                >
                  <CheckCircle className="w-3 h-3 text-emerald-500" />
                  Mark Implemented
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
