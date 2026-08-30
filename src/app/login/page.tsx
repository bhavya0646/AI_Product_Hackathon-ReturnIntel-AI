"use client";

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [captcha, setCaptcha] = useState('');
  const [challenge, setChallenge] = useState<{ q: string; a: string }>({ q: '3 + 4', a: '7' });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // If already logged in, redirect
    const auth = typeof window !== 'undefined' ? localStorage.getItem('ri_auth') : null;
    if (auth === 'true') router.push('/');

    // create a simple random captcha challenge
    const a = Math.floor(Math.random() * 9) + 1;
    const b = Math.floor(Math.random() * 9) + 1;
    setChallenge({ q: `${a} + ${b}`, a: String(a + b) });
  }, [router]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (email !== 'adminuser@gmail.com' || password !== 'admin@user') {
      setError('Invalid credentials');
      return;
    }

    if (captcha.trim() !== challenge.a) {
      setError('Captcha is incorrect');
      return;
    }

    // success: set localStorage and redirect
    localStorage.setItem('ri_auth', 'true');
    router.push('/');
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg p-8">
        <h2 className="text-2xl font-bold mb-2">ReturnIntel — Sign in</h2>
        <p className="text-sm text-slate-500 mb-6">Enter your admin credentials to continue (demo)</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="text-sm text-slate-600">Email</span>
            <input value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 block w-full rounded-md border px-3 py-2" placeholder="adminuser@gmail.com" />
          </label>

          <label className="block">
            <span className="text-sm text-slate-600">Password</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 block w-full rounded-md border px-3 py-2" placeholder="admin@user" />
          </label>

          <label className="block">
            <span className="text-sm text-slate-600">Captcha — solve: {challenge.q}</span>
            <input value={captcha} onChange={(e) => setCaptcha(e.target.value)} className="mt-1 block w-full rounded-md border px-3 py-2" placeholder="Enter the answer" />
          </label>

          {error && <div className="text-rose-600 text-sm">{error}</div>}

          <div className="flex items-center justify-between">
            <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-md">Sign in</button>
            <button type="button" onClick={() => { setEmail('adminuser@gmail.com'); setPassword('admin@user'); }} className="text-sm text-slate-500">Fill demo creds</button>
          </div>
        </form>

        <p className="mt-6 text-xs text-slate-400">This demo stores session locally (localStorage). When hosting, replace with real auth and secure session cookies.</p>
      </div>
    </div>
  );
}
