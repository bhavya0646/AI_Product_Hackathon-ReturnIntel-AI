"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  ArrowLeftRight,
  AlertTriangle,
  Lightbulb,
  Upload,
  Settings,
  CreditCard,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const menuItems = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Returns Explorer', href: '/returns', icon: ArrowLeftRight },
  { name: 'Product Risk', href: '/risk', icon: AlertTriangle },
  { name: 'AI Insights', href: '/recommendations', icon: Lightbulb },
  { name: 'Upload Data', href: '/upload', icon: Upload },
  { name: 'Refunds', href: '/refunds', icon: CreditCard },
  { name: 'Settings', href: '/settings', icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <div className="w-64 h-screen bg-slate-900 text-slate-300 flex flex-col border-r border-slate-800">
      <div className="p-6">
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white">
            AI
          </div>
          ReturnIntel
        </h1>
      </div>

      <nav className="flex-1 px-4 space-y-1">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-md transition-colors",
                isActive
                  ? "bg-blue-600 text-white"
                  : "hover:bg-slate-800 hover:text-white"
              )}
            >
              <Icon className="w-5 h-5" />
              <span className="text-sm font-medium">{item.name}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800">
        <div className="flex items-center gap-3 px-3 py-2">
          <div className="w-8 h-8 rounded-full bg-slate-700" />
          <div className="flex flex-col">
            <span className="text-xs font-medium text-white">Admin User</span>
            <span className="text-[10px] text-slate-500">Store Manager</span>
          </div>
        </div>
      </div>
    </div>
  );
}
