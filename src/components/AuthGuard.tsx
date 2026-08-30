"use client";

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const auth = typeof window !== 'undefined' ? localStorage.getItem('ri_auth') : null;
    const isLogin = pathname === '/login';
    const isPublic = isLogin || pathname?.startsWith('/_next') || pathname?.startsWith('/api');

    if (isLogin && auth === 'true') {
      router.replace('/');
      return;
    }

    if (!isPublic && auth !== 'true') {
      router.replace('/login');
      return;
    }

    setReady(true);
  }, [pathname, router]);

  if (pathname === '/login') return <>{children}</>;
  if (!ready) return null;

  return <>{children}</>;
}
