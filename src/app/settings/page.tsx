"use client";

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Settings, User, Bell, Lock, CheckCircle2, ShieldCheck, CreditCard, AlertTriangle, ChevronRight, RefreshCcw, KeyRound, Smartphone } from 'lucide-react';
import { cn } from '@/lib/utils';
import Toast from '@/components/Toast';

type TabKey = 'profile' | 'notifications' | 'security';

export default function SettingsPage() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<TabKey>('profile');
  const [returns, setReturns] = useState<any[]>([]);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [securityState, setSecurityState] = useState({
    mfa: true,
    sso: true,
    deviceTrust: true,
    approvalWorkflow: false,
  });

  // Toast state for inline UI feedback
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'info' | 'success' | 'error'>('info');

  function showToast(message: string, type: 'info' | 'success' | 'error' = 'info') {
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);
  }

  useEffect(() => {
    async function loadData() {
      try {
        const [returnsRes, receiptsRes] = await Promise.all([
          fetch('/api/returns?limit=50'),
          fetch('/api/refunds/receipts'),
        ]);
        const returnsJson = await returnsRes.json();
        const receiptsJson = await receiptsRes.json();
        setReturns(returnsJson.data || []);
        setReceipts(receiptsJson.data || []);

        // load saved profile & security from localStorage
        // load saved profile & security from server (demo user)
        try {
          const settingsRes = await fetch('/api/settings?email=adminuser@gmail.com');
          if (settingsRes.ok) {
            const settingsJson = await settingsRes.json();
            const data = settingsJson.data || {};
            const profile = data.profile;
            const sec = data.security;
            if (profile) {
              // populate uncontrolled inputs
              const nameEl = document.getElementById('ri_profile_name') as HTMLInputElement | null;
              const emailEl = document.getElementById('ri_profile_email') as HTMLInputElement | null;
              const roleEl = document.getElementById('ri_profile_role') as HTMLSelectElement | null;
              if (nameEl && profile.name) nameEl.value = profile.name;
              if (emailEl && profile.email) emailEl.value = profile.email;
              if (roleEl && profile.role) roleEl.value = profile.role;
            }

            if (sec) {
              setSecurityState((prev) => ({ ...prev, ...sec }));
            }
          }
        } catch (e) {
          console.warn('Failed to load server settings, falling back to localStorage', e);
          const profile = typeof window !== 'undefined' ? localStorage.getItem('ri_profile') : null;
          const sec = typeof window !== 'undefined' ? localStorage.getItem('ri_security') : null;
          if (profile) {
            try { const p = JSON.parse(profile); const nameEl = document.getElementById('ri_profile_name') as HTMLInputElement | null; const emailEl = document.getElementById('ri_profile_email') as HTMLInputElement | null; const roleEl = document.getElementById('ri_profile_role') as HTMLSelectElement | null; if (nameEl) nameEl.value = p.name || 'Admin User'; if (emailEl) emailEl.value = p.email || 'admin@returnintel.ai'; if (roleEl) roleEl.value = p.role || 'Store Manager (Admin)'; } catch (e) {}
          }

          if (sec) {
            try {
              const s = JSON.parse(sec);
              setSecurityState((prev) => ({ ...prev, ...s }));
            } catch (e) {}
          }
        }
      } catch (error) {
        console.error('Failed to load settings data', error);
      }
    }

    loadData();
  }, []);

  const notifications = useMemo(() => {
    return [...returns]
      .sort((a, b) => new Date(b.createdAt || b.returnDate).getTime() - new Date(a.createdAt || a.returnDate).getTime())
      .map((ret) => ({
        id: ret.id,
        title: ret.status === 'FULFILLED' ? 'Refund fulfilled successfully' : 'New return received',
        detail: ret.status === 'FULFILLED'
          ? `Refund ${ret.refundId || 'RFND-UNKNOWN'} has been processed for ${ret.productId}.`
          : `${ret.customerComment || 'Customer return'} was received and queued for review.`,
        time: ret.status === 'FULFILLED' ? ret.fulfilledAt || ret.returnDate : ret.createdAt || ret.returnDate,
        severity: ret.status === 'FULFILLED' ? 'success' : 'info',
      }));
  }, [returns]);

  const securitySummary = [
    { label: 'MFA enforcement', value: securityState.mfa ? 'Enabled' : 'Disabled', tone: securityState.mfa ? 'emerald' : 'amber' },
    { label: 'SSO access', value: securityState.sso ? 'Connected' : 'Disconnected', tone: securityState.sso ? 'emerald' : 'slate' },
    { label: 'Device trust', value: securityState.deviceTrust ? 'Verified' : 'Unverified', tone: securityState.deviceTrust ? 'emerald' : 'amber' },
  ];

  const renderTabContent = () => {
    if (activeTab === 'profile') {
      return (
        <div className="space-y-6">
          <h3 className="text-lg font-bold">Profile Settings</h3>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 uppercase">Full Name</label>
                <input id="ri_profile_name" type="text" defaultValue="Admin User" className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 uppercase">Email Address</label>
                <input id="ri_profile_email" type="email" defaultValue="admin@returnintel.ai" className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase">Role</label>
              <select id="ri_profile_role" className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                <option>Store Manager (Admin)</option>
                <option>Return Analyst</option>
              </select>
            </div>
            <div className="flex items-center gap-3">
              <button id="ri_save_profile" onClick={async () => {
                try {
                  const nameEl = document.getElementById('ri_profile_name') as HTMLInputElement | null;
                  const emailEl = document.getElementById('ri_profile_email') as HTMLInputElement | null;
                  const roleEl = document.getElementById('ri_profile_role') as HTMLSelectElement | null;
                  const payload = {
                    name: nameEl?.value || 'Admin User',
                    email: emailEl?.value || 'admin@returnintel.ai',
                    role: roleEl?.value || 'Store Manager (Admin)'
                  };

                  // Save to server settings (demo)
                  const res = await fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: payload.email || 'adminuser@gmail.com', key: 'profile', value: payload }) });
                  if (!res.ok) {
                    throw new Error('Failed to save profile');
                  }

                  // keep a local fallback as well
                  localStorage.setItem('ri_profile', JSON.stringify(payload));
                  showToast('Profile saved (server + local).', 'success');
                } catch (e) {
                  console.error(e); showToast('Failed to save profile', 'error');
                }
              }} className="px-4 py-2 bg-blue-600 text-white rounded-lg font-bold text-sm hover:bg-blue-700 transition-colors">
                Save Changes
              </button>

              <button onClick={async () => {
                try {
                  // reset on server
                  const res = await fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'adminuser@gmail.com', key: 'profile', value: { name: 'Admin User', email: 'admin@returnintel.ai', role: 'Store Manager (Admin)' } }) });
                  if (!res.ok) throw new Error('Failed to reset');
                  localStorage.removeItem('ri_profile');
                  const nameEl = document.getElementById('ri_profile_name') as HTMLInputElement | null;
                  const emailEl = document.getElementById('ri_profile_email') as HTMLInputElement | null;
                  const roleEl = document.getElementById('ri_profile_role') as HTMLSelectElement | null;
                  if (nameEl) nameEl.value = 'Admin User';
                  if (emailEl) emailEl.value = 'admin@returnintel.ai';
                  if (roleEl) roleEl.value = 'Store Manager (Admin)';
                  showToast('Profile reset to defaults', 'success');
                } catch (e) { console.error(e); showToast('Failed to reset profile', 'error'); }
              }} className="px-4 py-2 border border-slate-200 rounded-lg text-sm">Reset</button>
            </div>
          </div>
        </div>
      );
    }

    if (activeTab === 'notifications') {
      return (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">Return Notifications</h3>
            <span className="rounded-full bg-blue-50 text-blue-700 px-2.5 py-1 text-xs font-semibold">{notifications.length} events</span>
          </div>

          <div className="space-y-3">
            {notifications.length === 0 ? (
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-slate-500">No return events yet.</div>
            ) : notifications.map((item) => (
              <div key={item.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex gap-3">
                <div className={cn(
                  'mt-1 h-2.5 w-2.5 rounded-full',
                  item.severity === 'success' ? 'bg-emerald-500' : 'bg-blue-500'
                )} />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-4">
                    <p className="font-semibold text-slate-800">{item.title}</p>
                    <span className="text-[10px] uppercase tracking-wide font-bold text-slate-500">{item.severity}</span>
                  </div>
                  <p className="text-sm text-slate-600 mt-1">{item.detail}</p>
                  <p className="text-xs text-slate-400 mt-2">{new Date(item.time).toLocaleString()}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold">Security & Compliance</h3>
          <button className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            <RefreshCcw className="w-4 h-4" />
            Rotate keys
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {securitySummary.map((item) => (
            <div key={item.label} className="rounded-xl border border-slate-200 p-4 bg-slate-50">
              <p className="text-xs uppercase tracking-wide text-slate-400">{item.label}</p>
              <div className="mt-3 flex items-center gap-2">
                <span className={cn('h-2.5 w-2.5 rounded-full',
                  item.tone === 'emerald' ? 'bg-emerald-500' : item.tone === 'amber' ? 'bg-amber-500' : 'bg-slate-400')}
                />
                <span className="font-semibold text-slate-800">{item.value}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-500" />
              <span className="font-semibold text-slate-800">Account protection</span>
            </div>
            <span className="text-xs text-emerald-600 font-bold uppercase">Compliant</span>
          </div>

          <div className="space-y-3">
            {[
              ['Multi-factor authentication', 'mfa'],
              ['SSO for return ops team', 'sso'],
              ['Device trust check', 'deviceTrust'],
              ['Approval workflow for high-value refunds', 'approvalWorkflow'],
            ].map(([label, key]) => (
              <label key={key} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 bg-slate-50">
                <span className="text-sm font-medium text-slate-700">{label}</span>
                <button
                  type="button"
                  onClick={() => setSecurityState((prev) => ({ ...prev, [key]: !prev[key as keyof typeof prev] }))}
                  className={cn(
                    'relative inline-flex h-6 w-11 items-center rounded-full transition-colors',
                    securityState[key as keyof typeof securityState] ? 'bg-emerald-500' : 'bg-slate-300'
                  )}
                  aria-label={String(label)}
                >
                  <span className={cn(
                    'inline-block h-5 w-5 transform rounded-full bg-white transition-transform',
                    securityState[key as keyof typeof securityState] ? 'translate-x-5' : 'translate-x-1'
                  )} />
                </button>
              </label>
            ))}

            <div className="flex items-center gap-3">
              <button
                onClick={async () => {
                  try {
                    // Save to server
                    const res = await fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'adminuser@gmail.com', key: 'security', value: securityState }) });
                    if (!res.ok) throw new Error('Failed to save security settings');
                    localStorage.setItem('ri_security', JSON.stringify(securityState));
                    showToast('Security settings saved (server + local).', 'success');
                  } catch (e) { console.error(e); showToast('Failed to save security settings', 'error'); }
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg font-bold text-sm hover:bg-blue-700 transition-colors"
              >
                Save Security Settings
              </button>

              <button
                onClick={async () => {
                  try {
                    const res = await fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'adminuser@gmail.com', key: 'security', value: { mfa: true, sso: true, deviceTrust: true, approvalWorkflow: false } }) });
                    if (!res.ok) throw new Error('Failed');
                    localStorage.removeItem('ri_security');
                    setSecurityState({ mfa: true, sso: true, deviceTrust: true, approvalWorkflow: false });
                    showToast('Security settings reset to defaults', 'success');
                  } catch (e) { console.error(e); showToast('Failed to reset security settings', 'error'); }
                }}
                className="px-4 py-2 border border-slate-200 rounded-lg text-sm"
              >
                Reset
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-3">
          <h4 className="text-sm font-bold uppercase tracking-wide text-slate-500">Security actions</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <button className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50">
              <span className="flex items-center gap-2"><KeyRound className="w-4 h-4 text-blue-500" />Rotate payment API keys</span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </button>
            <button className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50">
              <span className="flex items-center gap-2"><Smartphone className="w-4 h-4 text-blue-500" />Review trusted devices</span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="p-8 space-y-8 max-w-6xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Settings</h1>
          <p className="text-slate-500">Manage your account, notifications, and refund security posture</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => {
            // Export settings or other quick actions could go here
            showToast('Settings exported (demo)', 'info');
          }} className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-700 hover:bg-slate-50">Export</button>

          <button onClick={async () => {
            try {
              // Clear demo auth and stored profile/security
              if (typeof window !== 'undefined') {
                localStorage.removeItem('ri_auth');
                localStorage.removeItem('ri_profile');
                localStorage.removeItem('ri_security');
              }
              showToast('Logged out', 'success');
              // small delay so toast can appear before redirect
              setTimeout(() => router.push('/login'), 600);
            } catch (e) {
              console.error('Logout failed', e);
              showToast('Logout failed', 'error');
            }
          }} className="px-4 py-2 bg-rose-600 text-white rounded-lg font-semibold text-sm hover:bg-rose-700">Logout</button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="space-y-2">
          {[
            { key: 'profile', label: 'Profile', Icon: User },
            { key: 'notifications', label: 'Notifications', Icon: Bell },
            { key: 'security', label: 'Security', Icon: Lock },
          ].map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key as TabKey)}
              className={cn(
                'w-full flex items-center gap-3 px-4 py-3 rounded-xl border font-bold shadow-sm transition-colors',
                activeTab === key
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              )}
            >
              <Icon className="w-5 h-5" />
              {label}
            </button>
          ))}
        </div>

        <div className="md:col-span-2 p-8 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-6">
          {renderTabContent()}

          {activeTab !== 'security' && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <div>
                  <p className="font-semibold text-emerald-800">Refund reconciliation is active</p>
                  <p className="text-sm text-emerald-700">Ledger and payment processor statuses are being synchronized in real time.</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'notifications' && receipts.length > 0 && (
            <div className="space-y-4 pt-2 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <h4 className="text-base font-bold text-slate-800">Fulfilled refund receipts</h4>
                <span className="text-xs uppercase tracking-wide text-slate-500">{receipts.length} receipts</span>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Payment ID</th>
                      <th className="px-4 py-3">Refund ID</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3">Mode</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {receipts.map((receipt) => (
                      <tr key={receipt.id}>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600">{receipt.paymentId}</td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600">{receipt.refundId}</td>
                        <td className="px-4 py-3 font-semibold text-slate-800">${Number(receipt.amount || 0).toFixed(2)}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <CreditCard className="w-4 h-4 text-slate-500" />
                            <span className="text-slate-700">{receipt.paymentMethod}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-emerald-100 text-emerald-700 px-2 py-1 text-[10px] font-bold uppercase">{receipt.status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
      <Toast message={toastMessage} type={toastType} visible={toastVisible} onClose={() => setToastVisible(false)} />
    </div>
  );
}
