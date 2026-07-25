'use client';

import Link from 'next/link';

export default function ReportsHubPage() {
    const reportModules = [
        {
            title: 'Daily Business & Closing Report (روزانہ کلوزنگ رپورٹ)',
            description: 'End-of-day summary showing total bills, gross sales, daily commission earned, and Naqad vs. Jama breakdowns.',
            href: '/admin/reports/daily',
            icon: '📈',
            color: 'border-l-blue-600',
        },
        {
            title: 'Zamindar Statement Report (زمیندار ڈیٹ رینج رپورٹ)',
            description: 'Generate periodic statements for any supplier showing bill dates, net amounts (Saafi Bikri), paid sums, and statuses over custom time spans.',
            href: '/admin/reports/zamindar',
            icon: '👨‍🌾',
            color: 'border-l-emerald-600',
        },
        {
            title: 'Munshee Supply Report (منشی سپلائی رپورٹ)',
            description: 'Track total tonnage, deliveries, and associated sales brought in by each supply agent over weekly or monthly periods.',
            href: '/admin/reports/munshee',
            icon: '📋',
            color: 'border-l-orange-600',
        },
    ];

    return (
        <main className="p-8 max-w-6xl mx-auto space-y-8 font-sans">
            <div className="border-b pb-4">
                <h1 className="text-3xl font-bold">Reports Center (رپورٹس سنٹر)</h1>
                <p className="text-gray-600">Generate printable business summaries, supplier statements, and supply performance logs.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {reportModules.map((mod) => (
                    <Link
                        key={mod.href}
                        href={mod.href}
                        className={`bg-white p-6 rounded-xl border shadow-sm hover:shadow-md transition space-y-3 border-l-4 ${mod.color} flex flex-col justify-between`}
                    >
                        <div className="space-y-2">
                            <span className="text-3xl">{mod.icon}</span>
                            <h3 className="text-lg font-bold text-slate-800">{mod.title}</h3>
                            <p className="text-xs text-gray-500 leading-relaxed">{mod.description}</p>
                        </div>
                        <div className="pt-4 border-t flex items-center justify-between text-xs font-bold text-blue-600">
                            <span>Open Report Module</span>
                            <span>→</span>
                        </div>
                    </Link>
                ))}
            </div>
        </main>
    );
}