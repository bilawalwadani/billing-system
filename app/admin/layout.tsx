'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();

    const menuItems = [
        { name: 'Dashboard (ڈیش بورڈ)', href: '/admin', icon: '📊' },
        { name: 'Daily Billing (کچا پرچہ)', href: '/admin/billing', icon: '📝' },
        { name: 'Bill History (بل ہسٹری)', href: '/admin/bills', icon: '🗂️' },
        { name: 'Reports (رپورٹس)', href: '/admin/reports', icon: '📊' },
        { name: 'Zamindars (زمیندار ماسٹر)', href: '/admin/zamindar', icon: '👨‍🌾' },
        { name: 'Munshees (منشی ماسٹر)', href: '/admin/munshees', icon: '📋' },
        { name: 'Products (جنس ماسٹر)', href: '/admin/products', icon: '🌾' },
    ];

    return (
        <div className="flex h-screen bg-slate-100 font-sans overflow-hidden">

            {/* SIDEBAR */}
            <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col justify-between border-r border-slate-800 print:hidden flex-shrink-0">
                <div>
                    {/* Brand Header */}
                    <div className="p-6 border-b border-slate-800">
                        <h2 className="text-white font-bold text-base leading-snug">خواجہ برکت علی واڈانی اینڈ سنز</h2>
                        <p className="text-xs text-slate-400 mt-1">Mandi Management System</p>
                    </div>

                    {/* Navigation Links */}
                    <nav className="p-4 space-y-1.5">
                        {menuItems.map((item) => {
                            const isActive = pathname === item.href;
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition ${isActive
                                        ? 'bg-blue-600 text-white shadow-md'
                                        : 'hover:bg-slate-800 hover:text-white text-slate-300'
                                        }`}
                                >
                                    <span className="text-lg">{item.icon}</span>
                                    <span>{item.name}</span>
                                </Link>
                            );
                        })}
                    </nav>
                </div>

                {/* Footer info in sidebar */}
                <div className="p-4 border-t border-slate-800 text-xs text-slate-500 text-center">
                    Super Highway Mandi, Karachi
                </div>
            </aside>

            {/* MAIN CONTENT AREA */}
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
                <header className="bg-white border-b h-16 flex items-center px-8 justify-between shadow-sm print:hidden flex-shrink-0">
                    <h1 className="font-semibold text-slate-700">Admin Control Panel</h1>
                    <span className="text-xs bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full font-bold">System Online</span>
                </header>

                <div className="flex-1 overflow-y-auto">
                    {children}
                </div>
            </div>

        </div>
    );
}