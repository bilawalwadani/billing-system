'import client'; // if it's a client component, or keep it standard if handling state locally
import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
// import your icons or keep your existing layout structure

export default function AdminLayout({ children }: { children: React.ReactNode }) {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const pathname = usePathname();

    const navItems = [
        { name: 'Dashboard (ڈیش بورڈ)', href: '/admin' },
        { name: 'Daily Billing (کچا پرچہ)', href: '/admin/billing' },
        { name: 'Bill History (بل ہسٹری)', href: '/admin/bills' },
        { name: 'Reports (رپورٹس)', href: '/admin/reports' },
        { name: 'Zamindars (زمیندار ماسٹر)', href: '/admin/zamindar' },
        { name: 'Munshees (منشی ماسٹر)', href: '/admin/munshees' },
        { name: 'Products (جنس ماسٹر)', href: '/admin/products' },
    ];

    return (
        <div className="min-h-screen bg-gray-100 flex flex-col md:flex-row">
            {/* Mobile Top Header bar with Hamburger Toggle */}
            <div className="md:hidden bg-slate-900 text-white flex items-center justify-between p-4 sticky top-0 z-50 shadow-md">
                <div>
                    <h1 className="text-sm font-bold">خواجہ برکت علی واڈانی اینڈ سنز</h1>
                    <p className="text-xs text-gray-400">Mandi Management System</p>
                </div>
                <button
                    onClick={() => setSidebarOpen(!sidebarOpen)}
                    className="p-2 rounded-lg bg-slate-800 text-white focus:outline-none"
                >
                    {sidebarOpen ? '✕ Close' : '☰ Menu'}
                </button>
            </div>

            {/* Backdrop overlay for mobile when sidebar is open */}
            {sidebarOpen && (
                <div
                    onClick={() => setSidebarOpen(false)}
                    className="fixed inset-0 bg-black/50 z-40 md:hidden"
                />
            )}

            {/* Sidebar - Hidden on mobile by default, slides in when toggled, always visible on desktop */}
            <aside
                className={`fixed md:static inset-y-0 left-0 z-50 w-72 bg-slate-900 text-white flex flex-col transition-transform duration-300 ease-in-out ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
                    }`}
            >
                <div className="p-6 border-b border-slate-800 hidden md:block">
                    <h1 className="text-base font-bold">خواجہ برکت علی واڈانی اینڈ سنز</h1>
                    <p className="text-xs text-gray-400 mt-1">Mandi Management System</p>
                </div>

                <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
                    {navItems.map((item) => {
                        const isActive = pathname === item.href;
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                onClick={() => setSidebarOpen(false)} // Close sidebar on mobile click
                                className={`flex items-center px-4 py-3 rounded-xl text-sm font-medium transition-colors ${isActive
                                        ? 'bg-blue-600 text-white shadow-lg'
                                        : 'text-gray-300 hover:bg-slate-800 hover:text-white'
                                    }`}
                            >
                                {item.name}
                            </Link>
                        );
                    })}
                </nav>
            </aside>

            {/* Main Content Area */}
            <main className="flex-1 p-4 md:p-8 overflow-x-hidden">
                {children}
            </main>
        </div>
    );
}