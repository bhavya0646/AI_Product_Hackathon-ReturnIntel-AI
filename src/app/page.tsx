"use client";

import { useEffect, useState } from 'react';
import {
  Package,
  ArrowDownCircle,
  AlertCircle,
  MessageSquare,
  ShieldAlert,
  CheckCircle
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell
} from 'recharts';
import StatCard from '@/components/dashboard/StatCard';

const COLORS = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];

export default function Dashboard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchDashboard() {
      try {
        const res = await fetch('/api/analytics/dashboard');
        const json = await res.json();
        setData(json);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }

    fetchDashboard();
    const handleStatusUpdate = () => fetchDashboard();
    window.addEventListener('return-status-updated', handleStatusUpdate);

    return () => window.removeEventListener('return-status-updated', handleStatusUpdate);
  }, []);

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!data) {
    return <div className="p-8 text-center">Failed to load dashboard data.</div>;
  }

  const { kpis, charts } = data;

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Business Intelligence</h1>
          <p className="text-slate-500">Real-time return analytics and AI insights</p>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
        <StatCard
          title="Total Returns"
          value={kpis.totalReturns}
          description="Across all product categories"
          icon={ArrowDownCircle}
        />
        <StatCard
          title="Fulfilled Returns"
          value={kpis.fulfilledReturns}
          description="Completed refund cases"
          icon={CheckCircle}
        />
        <StatCard
          title="Refunds Issued"
          value={kpis.refundsIssued}
          description="Auto-generated payment refunds"
          icon={CheckCircle}
        />
        <StatCard
          title="Return Rate"
          value={kpis.returnRate}
          description="Percentage of total orders"
          icon={Package}
        />
        <StatCard
          title="Critical Products"
          value={kpis.highRiskProducts}
          description="Products with risk score ≥ 2"
          icon={ShieldAlert}
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Trend Chart */}
        <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm">
          <h3 className="text-lg font-semibold mb-6">Return Trends</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={charts.returnTrends}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px' }}
                />
                <Line type="monotone" dataKey="count" stroke="#3b82f6" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Distribution Chart */}
        <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm">
          <h3 className="text-lg font-semibold mb-6">Reason Distribution</h3>
          <div className="h-[300px] w-full flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.reasonDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                  label={(entry: any) => entry.payload?.label}
                  labelLine={false}
                >
                  {charts.reasonDistribution.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                {/* Add a legend showing reason labels */}
                <div style={{ position: 'absolute', right: 16, top: 40 }}>
                  {charts.reasonDistribution.map((entry: any, idx: number) => (
                    <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <div style={{ width: 12, height: 12, background: COLORS[idx % COLORS.length], borderRadius: 2 }} />
                      <div style={{ fontSize: 13, color: '#334155' }}>{entry.label} ({entry.value})</div>
                    </div>
                  ))}
                </div>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Product Ranking */}
        <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm lg:col-span-2">
          <h3 className="text-lg font-semibold mb-6">Highest Return Rates by Product</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.productRanking} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                <XAxis type="number" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis dataKey="label" type="category" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} width={150} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px' }}
                />
                <Bar dataKey="value" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
