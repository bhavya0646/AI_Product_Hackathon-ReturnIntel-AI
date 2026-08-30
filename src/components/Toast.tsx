"use client";

import { useEffect } from 'react';

export type ToastType = 'info' | 'success' | 'error';

interface ToastProps {
  message: string;
  type?: ToastType;
  visible: boolean;
  onClose?: () => void;
}

export default function Toast({ message, type = 'info', visible, onClose }: ToastProps) {
  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => onClose && onClose(), 3500);
    return () => clearTimeout(t);
  }, [visible, onClose]);

  if (!visible) return null;

  const bg = type === 'success' ? 'bg-emerald-600' : type === 'error' ? 'bg-rose-600' : 'bg-slate-800';

  return (
    <div style={{ position: 'fixed', right: 20, bottom: 20, zIndex: 9999 }}>
      <div className={`${bg} text-white px-4 py-3 rounded-lg shadow-lg max-w-xs`}> 
        <div className="text-sm">{message}</div>
      </div>
    </div>
  );
}
