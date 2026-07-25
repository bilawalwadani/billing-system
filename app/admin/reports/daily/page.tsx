'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';

interface DailyBillReport {
    id: string;
    bill_number: number;
    created_at: string;
    bizgar: string;
    total_expenses: number;
    net_payable: number;
    true_net_payable: number;
    naqad: number;
    payment_status: 'JAMA' | 'NAQAD';
    zamindars: { zamindar_code: number; name_urdu: string; region: string; };
    munshees: { name_urdu: string; } | null;
    bill_items: {
        nag: number;
        wazn: number;
        rate: number;
        kham_bikri: number;
        products: { name_urdu: string; };
    }[];
}

export default function DailyClosingReportPage() {
    const todayStr = new Date().toISOString().split('T')[0];
    const [selectedDate, setSelectedDate] = useState(todayStr);
    const [bills, setBills] = useState<DailyBillReport[]>([]);
    const [loading, setLoading] = useState(true);
    const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

    useEffect(() => {
        fetchDailyBills();
    }, [selectedDate]);

    async function fetchDailyBills() {
        setLoading(true);
        try {
            const start = `${selectedDate}T00:00:00`;
            const end = `${selectedDate}T23:59:59`;

            const { data, error } = await supabase
                .from('bills')
                .select(`
          id,
          bill_number,
          created_at,
          bizgar,
          total_expenses,
          net_payable,
          true_net_payable,
          naqad,
          payment_status,
          zamindars ( zamindar_code, name_urdu, region ),
          munshees ( name_urdu ),
          bill_items (
            nag,
            wazn,
            rate,
            kham_bikri,
            products ( name_urdu )
          )
        `)
                .gte('created_at', start)
                .lte('created_at', end)
                .order('bill_number', { ascending: true });

            if (error) throw error;
            setBills((data as any) || []);
        } catch (err: any) {
            console.error('Error fetching daily report:', err.message);
            setBills([]);
        } finally {
            setLoading(false);
        }
    }

    const totalBillsCount = bills.length;

    const totalGrossSales = bills.reduce((sum, b) => {
        const billGross = b.bill_items?.reduce((iSum, item) => iSum + (item.kham_bikri || 0), 0) || 0;
        return sum + billGross;
    }, 0);

    const totalCommissionEarned = bills.reduce((sum, b) => {
        const billGross = b.bill_items?.reduce((iSum, item) => iSum + (item.kham_bikri || 0), 0) || 0;
        return sum + (billGross * 0.06);
    }, 0);

    const totalNetPayableSum = bills.reduce((sum, b) => sum + (b.true_net_payable ?? b.net_payable ?? 0), 0);

    const naqadBills = bills.filter(b => b.payment_status === 'NAQAD');
    const jamaBills = bills.filter(b => b.payment_status === 'JAMA');

    const totalNaqadSum = naqadBills.reduce((sum, b) => sum + (b.true_net_payable ?? b.net_payable ?? 0), 0);
    const totalJamaSum = jamaBills.reduce((sum, b) => sum + (b.true_net_payable ?? b.net_payable ?? 0), 0);

    const formattedReportDate = new Date(selectedDate).toLocaleDateString('en-GB');

    return (
        <main className="p-8 max-w-7xl mx-auto space-y-6 font-sans">

            {/* HEADER & CONTROLS */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end border-b pb-4 gap-4 print:hidden">
                <div>
                    <h1 className="text-3xl font-bold">Daily Closing Report (روزانہ کلوزنگ رپورٹ)</h1>
                    <p className="text-gray-600">End-of-day financial summary, sales volume, and transaction breakdowns.</p>
                </div>

                <div className="flex items-center gap-3">
                    <label className="text-sm font-bold text-gray-700">Select Date:</label>
                    <input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        className="p-2 border rounded-md shadow-sm bg-white font-bold"
                    />
                    <button
                        onClick={() => setIsPrintModalOpen(true)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-lg font-bold shadow transition flex items-center gap-2"
                    >
                        <span>🖨️ Print Letterhead Report</span>
                    </button>
                </div>
            </div>

            {/* WEB DASHBOARD VIEW */}
            <div className="space-y-6 print:hidden">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="bg-white p-5 rounded-lg border shadow-sm border-l-4 border-l-blue-600">
                        <span className="text-xs text-gray-500 uppercase font-bold">Total Bills Created</span>
                        <p className="text-2xl font-black text-slate-800">{totalBillsCount}</p>
                        <span className="text-xs text-gray-400">({naqadBills.length} Naqad, {jamaBills.length} Jama)</span>
                    </div>

                    <div className="bg-white p-5 rounded-lg border shadow-sm border-l-4 border-l-emerald-600">
                        <span className="text-xs text-gray-500 uppercase font-bold">Total Gross Sales (خام بکری)</span>
                        <p className="text-2xl font-black text-emerald-700">Rs. {totalGrossSales.toLocaleString()}</p>
                    </div>

                    <div className="bg-white p-5 rounded-lg border shadow-sm border-l-4 border-l-purple-600">
                        <span className="text-xs text-gray-500 uppercase font-bold">Est. Commission (کمشن 6%)</span>
                        <p className="text-2xl font-black text-purple-700">Rs. {Math.round(totalCommissionEarned).toLocaleString()}</p>
                    </div>

                    <div className="bg-white p-5 rounded-lg border shadow-sm border-l-4 border-l-amber-600">
                        <span className="text-xs text-gray-500 uppercase font-bold">Total Net Payable (صافی بکری)</span>
                        <p className="text-2xl font-black text-amber-800">Rs. {totalNetPayableSum.toLocaleString()}</p>
                    </div>
                </div>

                <div className="bg-slate-50 p-4 rounded-lg border grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex justify-between items-center bg-emerald-50 p-3 rounded border border-emerald-200">
                        <div>
                            <span className="text-xs font-bold text-emerald-800 uppercase">Total Naqad (Cash Paid) Sales</span>
                            <p className="text-lg font-black text-emerald-900">Rs. {totalNaqadSum.toLocaleString()}</p>
                        </div>
                        <span className="text-xs bg-emerald-200 text-emerald-900 px-2 py-1 rounded font-bold">{naqadBills.length} Bills</span>
                    </div>

                    <div className="flex justify-between items-center bg-amber-50 p-3 rounded border border-amber-200">
                        <div>
                            <span className="text-xs font-bold text-amber-900 uppercase">Total Jama (Credited) Sales</span>
                            <p className="text-lg font-black text-amber-950">Rs. {totalJamaSum.toLocaleString()}</p>
                        </div>
                        <span className="text-xs bg-amber-200 text-amber-950 px-2 py-1 rounded font-bold">{jamaBills.length} Bills</span>
                    </div>
                </div>

                <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
                    <div className="p-4 bg-slate-800 text-white font-bold text-sm">
                        Detailed Transactions for {formattedReportDate}
                    </div>

                    {loading ? (
                        <p className="p-6 text-gray-500">Loading daily transactions...</p>
                    ) : bills.length === 0 ? (
                        <p className="p-6 text-gray-500">No bills recorded for this date.</p>
                    ) : (
                        <table className="w-full text-left border-collapse text-sm">
                            <thead>
                                <tr className="bg-slate-100 text-slate-700 text-xs uppercase font-semibold border-b">
                                    <th className="p-3">Bill #</th>
                                    <th className="p-3">Time</th>
                                    <th className="p-3 text-center">Status</th>
                                    <th className="p-3 text-right">Zamindar (زمیندار)</th>
                                    <th className="p-3 text-right">Munshee</th>
                                    <th className="p-3 text-right">Gross Sales</th>
                                    <th className="p-3 text-right">Net Payable</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {bills.map((bill) => {
                                    const formattedTime = new Date(bill.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                                    const isNaqad = bill.payment_status === 'NAQAD';
                                    const billGross = bill.bill_items?.reduce((sum, item) => sum + (item.kham_bikri || 0), 0) || 0;

                                    return (
                                        <tr key={bill.id} className="hover:bg-slate-50 transition">
                                            <td className="p-3 font-bold text-slate-800">#{bill.bill_number}</td>
                                            <td className="p-3 text-gray-600 text-xs">{formattedTime}</td>
                                            <td className="p-3 text-center">
                                                <span className={`px-2 py-0.5 rounded text-xs font-bold ${isNaqad ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>
                                                    {isNaqad ? 'Naqad' : 'Jama'}
                                                </span>
                                            </td>
                                            <td className="p-3 text-right font-medium text-slate-800" dir="rtl">
                                                {bill.zamindars ? `${bill.zamindars.zamindar_code} - ${bill.zamindars.name_urdu}` : '-'}
                                            </td>
                                            <td className="p-3 text-right text-gray-600" dir="rtl">
                                                {bill.munshees ? bill.munshees.name_urdu : '-'}
                                            </td>
                                            <td className="p-3 text-right font-bold text-slate-700">
                                                Rs. {billGross.toLocaleString()}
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
            </div>

            {/* --- LETTERHEAD PRINT MODAL (Formatted for A5) --- */}
            {isPrintModalOpen && (
                <div className="fixed inset-0 bg-black/70 flex justify-center items-start overflow-y-auto p-4 z-50">
                    <div className="bg-white w-[148mm] min-h-[210mm] p-5 shadow-2xl relative text-black font-sans my-4 print:m-0 print:shadow-none print:w-full print:bg-none">

                        {/* Modal Controls (Hidden during print) */}
                        <div className="flex justify-between items-center bg-slate-100 p-3 rounded-lg mb-4 border print:hidden z-20 relative">
                            <div>
                                <span className="font-bold text-base text-slate-800">A5 Letterhead Report Preview</span>
                                <p className="text-xs text-gray-500">Optimized for half-sheet A5 letterheads.</p>
                            </div>
                            <div className="space-x-2">
                                <button
                                    onClick={() => window.print()}
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-1.5 rounded text-xs font-bold shadow"
                                >
                                    Print 🖨️
                                </button>
                                <button
                                    onClick={() => setIsPrintModalOpen(false)}
                                    className="bg-gray-400 hover:bg-gray-500 text-white px-3 py-1.5 rounded text-xs font-bold"
                                >
                                    Close ✕
                                </button>
                            </div>
                        </div>

                        {/* Letterhead Background Overlay */}
                        <div className="absolute inset-0 pointer-events-none print:fixed print:inset-0 z-0 opacity-80 overflow-hidden">
                            <img
                                src="/letterhead.jpeg"
                                alt="Letterhead Overlay"
                                className="w-full h-full object-contain object-top"
                                onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                            />
                        </div>

                        {/* Printable Content Body (A5 Scale) */}
                        <div className="relative z-10 pt-20 space-y-4 text-xs">

                            {/* Report Title & Date Box */}
                            <div className="border border-black p-2 bg-gray-50/50 flex justify-between items-center" dir="rtl">
                                <div>
                                    <span className="font-bold">تاریخ: </span>
                                    <span>{formattedReportDate}</span>
                                </div>
                                <div>
                                    <h2 className="text-sm font-black">روزانہ کلوزنگ رپورٹ</h2>
                                </div>
                                <div>
                                    <span className="font-bold">بل: </span>
                                    <span>{totalBillsCount}</span>
                                </div>
                            </div>

                            {/* Summary Grid */}
                            <div className="grid grid-cols-2 gap-2">
                                <div className="border border-black p-1.5 bg-white flex justify-between items-center">
                                    <span className="font-bold text-emerald-700 text-xs">Rs. {totalGrossSales.toLocaleString()}</span>
                                    <span className="font-bold">خام بکری</span>
                                </div>
                                <div className="border border-black p-1.5 bg-white flex justify-between items-center">
                                    <span className="font-bold text-purple-700 text-xs">Rs. {Math.round(totalCommissionEarned).toLocaleString()}</span>
                                    <span className="font-bold">کمشن (6%)</span>
                                </div>
                                <div className="border border-black p-1.5 bg-white flex justify-between items-center">
                                    <span className="font-bold text-blue-700 text-xs">Rs. {totalNetPayableSum.toLocaleString()}</span>
                                    <span className="font-bold">صافی بکری</span>
                                </div>
                                {/* <div className="border border-black p-1.5 bg-white flex justify-between items-center">
                                    <span className="font-bold text-amber-800 text-xs">Rs. {totalMarketFees.toLocaleString()}</span>
                                    <span className="font-bold">کل اخراجات</span>
                                </div> */}
                            </div>

                            {/* Breakdown */}
                            <div className="grid grid-cols-2 gap-2">
                                <div className="border border-black p-1.5 bg-emerald-50/60 flex justify-between items-center">
                                    <span className="font-bold text-emerald-900 text-xs">Rs. {totalNaqadSum.toLocaleString()}</span>
                                    <span className="font-bold">نقد ({naqadBills.length})</span>
                                </div>
                                <div className="border border-black p-1.5 bg-amber-50/60 flex justify-between items-center">
                                    <span className="font-bold text-amber-950 text-xs">Rs. {totalJamaSum.toLocaleString()}</span>
                                    <span className="font-bold">جمع ({jamaBills.length})</span>
                                </div>
                            </div>

                            {/* Transactions Table for A5 Print */}
                            <div className="space-y-1">
                                <h3 className="text-[11px] font-black border-b border-black pb-0.5 text-right" dir="rtl">تفصیلی بل ریکارڈ</h3>

                                <table className="w-full text-center border-collapse text-[10px] border border-black">
                                    <thead>
                                        <tr className="border-b border-black bg-gray-100 font-bold">
                                            <th className="p-1 border-r border-black">نمبر</th>
                                            <th className="p-1 border-r border-black">قسم</th>
                                            <th className="p-1 border-r border-black text-right pr-1.5">زمیندار</th>
                                            <th className="p-1 border-r border-black">خام بکری</th>
                                            <th className="p-1 text-right pl-1.5">صافی بکری</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-black">
                                        {bills.map((bill) => {
                                            const isNaqad = bill.payment_status === 'NAQAD';
                                            const billGross = bill.bill_items?.reduce((sum, item) => sum + (item.kham_bikri || 0), 0) || 0;

                                            return (
                                                <tr key={bill.id} className="h-6">
                                                    <td className="p-0.5 border-r border-black font-bold">#{bill.bill_number}</td>
                                                    <td className="p-0.5 border-r border-black font-bold">{isNaqad ? 'نقد' : 'جمع'}</td>
                                                    <td className="p-0.5 border-r border-black text-right font-bold pr-1.5" dir="rtl">
                                                        {bill.zamindars ? `${bill.zamindars.zamindar_code}-${bill.zamindars.name_urdu}` : '-'}
                                                    </td>
                                                    <td className="p-0.5 border-r border-black">Rs. {billGross.toLocaleString()}</td>
                                                    <td className="p-0.5 text-right font-bold pl-1.5">Rs. {(bill.true_net_payable ?? bill.net_payable).toLocaleString()}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                    <tfoot>
                                        <tr className="border-t-2 border-black bg-gray-100 font-bold">
                                            <td colSpan={3} className="p-1 text-right pr-2">کل میز میزان:</td>
                                            <td className="p-1 border-l border-black">Rs. {totalGrossSales.toLocaleString()}</td>
                                            <td className="p-1 text-right pl-1.5">Rs. {totalNetPayableSum.toLocaleString()}</td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>

                            {/* Signatures */}
                            <div className="pt-10 flex justify-between text-[10px] font-bold px-2">
                                <div>دستخط اکاؤنٹنٹ: ________________</div>
                                <div>دستخط مالک: ________________</div>
                            </div>

                        </div>

                    </div>
                </div>
            )}
        </main>
    );
}