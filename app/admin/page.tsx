'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

interface DashboardStats {
    todayBillsCount: number;
    todayGrossSales: number;
    todayCommission: number;
    totalBalanceDue: number;
}

interface RecentBill {
    id: string;
    bill_number: number;
    created_at: string;
    payment_status: 'JAMA' | 'NAQAD';
    true_net_payable: number;
    net_payable: number;
    zamindars: { zamindar_code: number; name_urdu: number | string; };
}

interface DailyTrend {
    dateStr: string;
    displayDate: string;
    grossSales: number;
    commission: number;
}

export default function AdminDashboard() {
    const [stats, setStats] = useState<DashboardStats>({
        todayBillsCount: 0,
        todayGrossSales: 0,
        todayCommission: 0,
        totalBalanceDue: 0,
    });
    const [recentBills, setRecentBills] = useState<RecentBill[]>([]);
    const [trendData, setTrendData] = useState<DailyTrend[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchDashboardData();
    }, []);

    async function fetchDashboardData() {
        setLoading(true);
        try {
            const todayStr = new Date().toISOString().split('T')[0];
            const startToday = `${todayStr}T00:00:00`;
            const endToday = `${todayStr}T23:59:59`;

            // 1. Fetch Today's Bills
            const { data: todayBills } = await supabase
                .from('bills')
                .select(`
          id,
          bill_number,
          created_at,
          payment_status,
          true_net_payable,
          net_payable,
          zamindars ( zamindar_code, name_urdu ),
          bill_items ( kham_bikri )
        `)
                .gte('created_at', startToday)
                .lte('created_at', endToday);

            let grossSum = 0;
            todayBills?.forEach((b: any) => {
                const bGross = b.bill_items?.reduce((sum: number, item: any) => sum + (item.kham_bikri || 0), 0) || 0;
                grossSum += bGross;
            });

            const billsCount = todayBills?.length || 0;
            const estCommission = grossSum * 0.06;

            // 2. Calculate Total Balance Due System-wide
            const { data: allBills } = await supabase.from('bills').select('net_payable, payment_status, true_net_payable, naqad');
            const { data: allPayments } = await supabase.from('zamindar_payments').select('amount');

            let totalDue = 0;
            allBills?.forEach((b: any) => {
                const trueNet = b.true_net_payable ?? b.net_payable ?? 0;
                const isNaqad = b.payment_status === 'NAQAD';
                const paidAmt = isNaqad ? trueNet : (b.naqad || 0);
                totalDue += (isNaqad ? 0 : (trueNet - paidAmt));
            });
            allPayments?.forEach((p: any) => {
                totalDue -= (p.amount || 0);
            });

            setStats({
                todayBillsCount: billsCount,
                todayGrossSales: grossSum,
                todayCommission: Math.round(estCommission),
                totalBalanceDue: Math.max(0, totalDue),
            });

            // 3. Fetch Recent Bills (Top 5)
            const { data: recent } = await supabase
                .from('bills')
                .select(`
          id,
          bill_number,
          created_at,
          payment_status,
          true_net_payable,
          net_payable,
          zamindars ( zamindar_code, name_urdu )
        `)
                .order('created_at', { ascending: false })
                .limit(5);

            setRecentBills((recent as any) || []);

            // 4. Fetch Past 15 Days Trend Data
            const past15Days: DailyTrend[] = [];
            for (let i = 14; i >= 0; i--) {
                const d = new Date();
                d.setDate(d.getDate() - i);
                const dateString = d.toISOString().split('T')[0];
                const displayLabel = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
                past15Days.push({ dateStr: dateString, displayDate: displayLabel, grossSales: 0, commission: 0 });
            }

            const startDate15 = past15Days[0].dateStr + 'T00:00:00';
            const { data: trendBills } = await supabase
                .from('bills')
                .select(`
          created_at,
          bill_items ( kham_bikri )
        `)
                .gte('created_at', startDate15);

            trendBills?.forEach((b: any) => {
                const bDate = b.created_at.split('T')[0];
                const bGross = b.bill_items?.reduce((sum: number, item: any) => sum + (item.kham_bikri || 0), 0) || 0;
                const targetDay = past15Days.find(d => d.dateStr === bDate);
                if (targetDay) {
                    targetDay.grossSales += bGross;
                    targetDay.commission += (bGross * 0.06);
                }
            });

            setTrendData(past15Days);

        } catch (err: any) {
            console.error('Dashboard load error:', err.message);
        } finally {
            setLoading(false);
        }
    }

    // Find max values for independent graph scaling
    const maxSales = Math.max(...trendData.map(d => d.grossSales), 1000);
    const maxCommission = Math.max(...trendData.map(d => d.commission), 100);

    return (
        <main className="p-8 max-w-7xl mx-auto space-y-8 font-sans">

            {/* HEADER */}
            <div className="flex justify-between items-center border-b pb-4">
                <div>
                    <h1 className="text-3xl font-bold">Shop Dashboard (ڈیش بورڈ)</h1>
                    <p className="text-gray-600">Welcome back! Here is a live overview of your commission shop activity.</p>
                </div>
                <div>
                    <Link
                        href="/admin/billing"
                        className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg font-bold shadow transition flex items-center gap-2"
                    >
                        <span>📝 Create New Bill</span>
                    </Link>
                </div>
            </div>

            {/* STAT CARDS */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="bg-white p-6 rounded-xl border shadow-sm border-l-4 border-l-blue-600 space-y-1">
                    <span className="text-xs text-gray-500 uppercase font-bold">Today's Bills</span>
                    <p className="text-3xl font-black text-slate-800">{loading ? '...' : stats.todayBillsCount}</p>
                    <p className="text-xs text-gray-400">Generated today</p>
                </div>

                <div className="bg-white p-6 rounded-xl border shadow-sm border-l-4 border-l-emerald-600 space-y-1">
                    <span className="text-xs text-gray-500 uppercase font-bold">Today's Gross Sales (خام بکری)</span>
                    <p className="text-3xl font-black text-emerald-700">Rs. {loading ? '...' : stats.todayGrossSales.toLocaleString()}</p>
                    <p className="text-xs text-gray-400">Total market turnover today</p>
                </div>

                <div className="bg-white p-6 rounded-xl border shadow-sm border-l-4 border-l-purple-600 space-y-1">
                    <span className="text-xs text-gray-500 uppercase font-bold">Est. Today's Commission (کمشن)</span>
                    <p className="text-3xl font-black text-purple-700">Rs. {loading ? '...' : stats.todayCommission.toLocaleString()}</p>
                    <p className="text-xs text-gray-400">Estimated 10% shop earnings</p>
                </div>

                <div className="bg-white p-6 rounded-xl border shadow-sm border-l-4 border-l-amber-600 space-y-1">
                    <span className="text-xs text-gray-500 uppercase font-bold">Total Zamindar Balance Due</span>
                    <p className="text-3xl font-black text-amber-800">Rs. {loading ? '...' : stats.totalBalanceDue.toLocaleString()}</p>
                    <p className="text-xs text-gray-400">Total unpaid khata liability</p>
                </div>
            </div>

            {/* --- SIDE-BY-SIDE 15-DAY GRAPHS (SALES & COMMISSION) --- */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

                {/* Gross Sales Graph */}
                <div className="bg-white p-6 rounded-xl border shadow-sm space-y-4">
                    <div className="border-b pb-3 flex justify-between items-center">
                        <div>
                            <h3 className="text-base font-bold text-slate-800">15-Day Gross Sales (خام بکری ٹرینڈ)</h3>
                            <p className="text-xs text-gray-500">Daily market turnover performance.</p>
                        </div>
                        <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-2 py-1 rounded">Sales</span>
                    </div>

                    {loading ? (
                        <div className="h-60 flex items-center justify-center text-gray-400">Loading chart...</div>
                    ) : (
                        <div className="h-60 w-full flex items-end justify-between gap-1.5 pt-6 pb-2 px-1 border-b border-slate-200 overflow-x-auto">
                            {trendData.map((d, idx) => {
                                const heightPct = Math.min(100, Math.max(4, (d.grossSales / maxSales) * 100));

                                return (
                                    <div key={idx} className="flex-1 flex flex-col items-center h-full justify-end group relative min-w-[28px]">
                                        <div className="absolute -top-10 bg-slate-900 text-white text-[10px] rounded p-1 opacity-0 group-hover:opacity-100 transition pointer-events-none z-10 whitespace-nowrap shadow">
                                            <p className="font-bold">{d.displayDate}</p>
                                            <p className="text-emerald-300">Rs. {d.grossSales.toLocaleString()}</p>
                                        </div>

                                        <div
                                            style={{ height: `${heightPct}%` }}
                                            className="w-full bg-emerald-500 hover:bg-emerald-600 rounded-t transition-all duration-300"
                                        ></div>

                                        <span className="text-[9px] text-gray-500 font-medium mt-1.5 truncate w-full text-center">
                                            {d.displayDate.split(' ')[0]}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Commission Graph */}
                <div className="bg-white p-6 rounded-xl border shadow-sm space-y-4">
                    <div className="border-b pb-3 flex justify-between items-center">
                        <div>
                            <h3 className="text-base font-bold text-slate-800">15-Day Commission Earned (کمشن ٹرینڈ)</h3>
                            <p className="text-xs text-gray-500">Daily shop earnings (6% est.).</p>
                        </div>
                        <span className="bg-purple-100 text-purple-800 text-xs font-bold px-2 py-1 rounded">Commission</span>
                    </div>

                    {loading ? (
                        <div className="h-60 flex items-center justify-center text-gray-400">Loading chart...</div>
                    ) : (
                        <div className="h-60 w-full flex items-end justify-between gap-1.5 pt-6 pb-2 px-1 border-b border-slate-200 overflow-x-auto">
                            {trendData.map((d, idx) => {
                                const heightPct = Math.min(100, Math.max(4, (d.commission / maxCommission) * 100));

                                return (
                                    <div key={idx} className="flex-1 flex flex-col items-center h-full justify-end group relative min-w-[28px]">
                                        <div className="absolute -top-10 bg-slate-900 text-white text-[10px] rounded p-1 opacity-0 group-hover:opacity-100 transition pointer-events-none z-10 whitespace-nowrap shadow">
                                            <p className="font-bold">{d.displayDate}</p>
                                            <p className="text-purple-300">Rs. {Math.round(d.commission).toLocaleString()}</p>
                                        </div>

                                        <div
                                            style={{ height: `${heightPct}%` }}
                                            className="w-full bg-purple-600 hover:bg-purple-700 rounded-t transition-all duration-300"
                                        ></div>

                                        <span className="text-[9px] text-gray-500 font-medium mt-1.5 truncate w-full text-center">
                                            {d.displayDate.split(' ')[0]}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

            </div>

            {/* QUICK SHORTCUT CARDS */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Link
                    href="/admin/reports"
                    className="bg-slate-800 hover:bg-slate-900 text-white p-6 rounded-xl shadow transition flex items-center justify-between"
                >
                    <div className="space-y-1">
                        <span className="text-2xl">📊</span>
                        <h3 className="text-lg font-bold">Reports Center</h3>
                        <p className="text-xs text-slate-300">Generate daily closing, zamindar, and munshee reports.</p>
                    </div>
                    <span className="text-xl font-bold">→</span>
                </Link>

                <Link
                    href="/admin/bills"
                    className="bg-white hover:bg-slate-50 border p-6 rounded-xl shadow-sm transition flex items-center justify-between"
                >
                    <div className="space-y-1">
                        <span className="text-2xl">🗂️</span>
                        <h3 className="text-lg font-bold text-slate-800">Bill Archive</h3>
                        <p className="text-xs text-gray-500">Search past bills, filter by Naqad/Jama, and re-print.</p>
                    </div>
                    <span className="text-xl font-bold text-blue-600">→</span>
                </Link>

                <Link
                    href="/admin/zamindars"
                    className="bg-white hover:bg-slate-50 border p-6 rounded-xl shadow-sm transition flex items-center justify-between"
                >
                    <div className="space-y-1">
                        <span className="text-2xl">👨‍🌾</span>
                        <h3 className="text-lg font-bold text-slate-800">Zamindar Ledgers</h3>
                        <p className="text-xs text-gray-500">Manage supplier accounts, khata balances, and payouts.</p>
                    </div>
                    <span className="text-xl font-bold text-blue-600">→</span>
                </Link>
            </div>

            {/* RECENT BILLS TABLE */}
            <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
                <div className="p-4 bg-slate-100 border-b flex justify-between items-center">
                    <h3 className="font-bold text-slate-800">Recent Transactions (हालیہ بل)</h3>
                    <Link href="/admin/bills" className="text-xs font-bold text-blue-600 hover:underline">
                        View All Bills →
                    </Link>
                </div>

                {loading ? (
                    <p className="p-6 text-gray-500">Loading recent activity...</p>
                ) : recentBills.length === 0 ? (
                    <p className="p-6 text-gray-500">No recent bills found.</p>
                ) : (
                    <table className="w-full text-left border-collapse text-sm">
                        <thead>
                            <tr className="bg-slate-50 text-slate-600 text-xs uppercase font-semibold border-b">
                                <th className="p-3">Bill #</th>
                                <th className="p-3">Time</th>
                                <th className="p-3 text-center">Status</th>
                                <th className="p-3 text-right">Zamindar (زمیندار)</th>
                                <th className="p-3 text-right">Net Payable</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {recentBills.map((bill) => {
                                const formattedTime = new Date(bill.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                                const isNaqad = bill.payment_status === 'NAQAD';

                                return (
                                    <tr key={bill.id} className="hover:bg-slate-50 transition">
                                        <td className="p-3 font-bold text-slate-800">#{bill.bill_number}</td>
                                        <td className="p-3 text-gray-600 text-xs">{formattedTime}</td>
                                        <td className="p-3 text-center">
                                            <span className={`px-2.5 py-0.5 rounded text-xs font-bold ${isNaqad ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>
                                                {isNaqad ? 'Naqad' : 'Jama'}
                                            </span>
                                        </td>
                                        <td className="p-3 text-right font-medium text-slate-800" dir="rtl">
                                            {bill.zamindars ? `${bill.zamindars.zamindar_code} - ${bill.zamindars.name_urdu}` : '-'}
                                        </td>
                                        <td className="p-3 text-right font-black text-blue-700">
                                            Rs. {(bill.true_net_payable ?? bill.net_payable).toLocaleString()}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>

        </main>
    );
}