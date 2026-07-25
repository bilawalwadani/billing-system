'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';

interface BillRecord {
    id: string;
    bill_number: number;
    created_at: string;
    bizgar: string;
    market_fee: number;
    total_expenses: number;
    net_payable: number;
    true_net_payable: number; // <-- Added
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

export default function BillHistoryPage() {
    const [bills, setBills] = useState<BillRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedDate, setSelectedDate] = useState('');
    const [statusFilter, setStatusFilter] = useState<'ALL' | 'JAMA' | 'NAQAD'>('ALL');
    const [selectedBillForPrint, setSelectedBillForPrint] = useState<BillRecord | null>(null);

    useEffect(() => {
        fetchBills();
    }, [selectedDate, statusFilter]);

    async function fetchBills() {
        setLoading(true);
        try {
            let query = supabase
                .from('bills')
                .select(`
          id,
          bill_number,
          created_at,
          bizgar,
          market_fee,
          total_expenses,
          net_payable,
          true_net_payable,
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
                .order('created_at', { ascending: false });

            if (selectedDate) {
                const start = `${selectedDate}T00:00:00`;
                const end = `${selectedDate}T23:59:59`;
                query = query.gte('created_at', start).lte('created_at', end);
            }

            if (statusFilter !== 'ALL') {
                query = query.eq('payment_status', statusFilter);
            }

            const { data, error } = await query;
            if (error) {
                console.error('Supabase query error:', error.message);
                setBills([]);
            } else {
                setBills((data as any) || []);
            }
        } catch (err: any) {
            console.error('Fetch exception:', err.message);
            setBills([]);
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="p-8 max-w-7xl mx-auto space-y-6 font-sans">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end border-b pb-4 gap-4">
                <div>
                    <h1 className="text-3xl font-bold">Bill History & Archive (بل ہسٹری)</h1>
                    <p className="text-gray-600">Review, search, and re-print previous daily bills sorted by date and status.</p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    {/* Status Filter */}
                    <div className="flex bg-slate-200 p-1 rounded-lg">
                        <button
                            onClick={() => setStatusFilter('ALL')}
                            className={`px-3 py-1 rounded-md text-xs font-bold transition ${statusFilter === 'ALL' ? 'bg-white shadow text-slate-900' : 'text-slate-600'}`}
                        >
                            All
                        </button>
                        <button
                            onClick={() => setStatusFilter('JAMA')}
                            className={`px-3 py-1 rounded-md text-xs font-bold transition ${statusFilter === 'JAMA' ? 'bg-amber-500 shadow text-white' : 'text-slate-600'}`}
                        >
                            Jama (جمع)
                        </button>
                        <button
                            onClick={() => setStatusFilter('NAQAD')}
                            className={`px-3 py-1 rounded-md text-xs font-bold transition ${statusFilter === 'NAQAD' ? 'bg-emerald-600 shadow text-white' : 'text-slate-600'}`}
                        >
                            Naqad (نقد)
                        </button>
                    </div>

                    {/* Date Picker */}
                    <input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        className="p-2 border rounded-md shadow-sm bg-white text-sm"
                    />
                    {selectedDate && (
                        <button
                            onClick={() => setSelectedDate('')}
                            className="text-sm text-blue-600 hover:underline font-medium"
                        >
                            Clear
                        </button>
                    )}
                </div>
            </div>

            {/* BILLS TABLE */}
            <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
                {loading ? (
                    <p className="p-6 text-gray-500">Loading bills archive...</p>
                ) : bills.length === 0 ? (
                    <p className="p-6 text-gray-500">No bills found for the selected criteria.</p>
                ) : (
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-800 text-white text-xs uppercase font-semibold">
                                <th className="p-4">Bill #</th>
                                <th className="p-4">Date & Time</th>
                                <th className="p-4 text-center">Status (قسم)</th>
                                <th className="p-4 text-right">Zamindar (زمیندار)</th>
                                <th className="p-4 text-right">Amount</th>
                                <th className="p-4 text-center">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {bills.map((bill) => {
                                const formattedDate = new Date(bill.created_at).toLocaleDateString('en-GB');
                                const formattedTime = new Date(bill.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                                const isNaqad = bill.payment_status === 'NAQAD';

                                return (
                                    <tr key={bill.id} className="hover:bg-slate-50 transition">
                                        <td className="p-4 font-bold text-slate-800">#{bill.bill_number}</td>
                                        <td className="p-4 text-gray-600 text-sm">{formattedDate} <span className="text-xs text-gray-400">({formattedTime})</span></td>
                                        <td className="p-4 text-center">
                                            <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${isNaqad ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>
                                                {isNaqad ? '💵 Naqad' : '📁 Jama'}
                                            </span>
                                        </td>
                                        <td className="p-4 text-right font-medium text-slate-800" dir="rtl">
                                            {bill.zamindars ? `${bill.zamindars.zamindar_code} - ${bill.zamindars.name_urdu}` : 'Unknown'}
                                        </td>
                                        <td className="p-4 text-right font-bold text-blue-700">
                                            Rs. {(bill.true_net_payable ?? bill.net_payable).toLocaleString()}
                                        </td>
                                        <td className="p-4 text-center">
                                            <button
                                                onClick={() => setSelectedBillForPrint(bill)}
                                                className="bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-1.5 rounded text-xs font-bold transition border"
                                            >
                                                🖨️ View & Print
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>

            {/* --- RE-PRINT PREVIEW MODAL --- */}
            {selectedBillForPrint && (
                <div className="fixed inset-0 bg-black/70 flex justify-center items-start overflow-y-auto p-4 z-50">
                    <div className="bg-white w-[190mm] min-h-[280mm] p-5 shadow-2xl relative text-black font-sans my-4 print:m-0 print:shadow-none print:w-full print:bg-none">

                        <div className="flex justify-between items-center bg-slate-100 p-4 rounded-lg mb-6 border print:hidden z-20 relative">
                            <div>
                                <span className="font-bold text-lg text-slate-800">Bill Archive Preview (#{selectedBillForPrint.bill_number})</span>
                                <p className="text-xs text-gray-500">Re-printing historical Kacha Parcha receipt.</p>
                            </div>
                            <div className="space-x-3">
                                <button
                                    onClick={() => window.print()}
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2 rounded font-bold shadow"
                                >
                                    Print Bill 🖨️
                                </button>
                                <button
                                    onClick={() => setSelectedBillForPrint(null)}
                                    className="bg-gray-400 hover:bg-gray-500 text-white px-4 py-2 rounded font-bold"
                                >
                                    Close ✕
                                </button>
                            </div>
                        </div>

                        <div className="absolute inset-0 pointer-events-none print:hidden z-0 opacity-80 overflow-hidden">
                            <img
                                src="/letterhead.jpeg"
                                alt="Letterhead Overlay"
                                className="w-full h-full object-contain object-top"
                                onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                            />
                        </div>

                        <div className="relative z-10 pt-28 space-y-3">

                            <div className="border border-black text-xs">
                                <div className="flex border-b border-black py-1 px-2 justify-between bg-gray-50/50">
                                    <div><span>Date: </span><span className="font-bold">{new Date(selectedBillForPrint.created_at).toLocaleDateString('en-GB')}</span></div>
                                    <div><span>برکر: </span><span className="font-bold">{selectedBillForPrint.bizgar || 'خود'}</span></div>
                                    <div dir="rtl"><span>زمیندار: </span><span className="font-bold">{selectedBillForPrint.zamindars?.name_urdu}</span></div>
                                </div>
                                <div className="flex py-1 px-2 justify-between bg-gray-50/50">
                                    <div dir="rtl">
                                        <span>قسم: </span>
                                        <span className="font-bold">
                                            {selectedBillForPrint.payment_status === 'NAQAD' ? 'نقد (Naqad)' : 'جمع (Jama)'}
                                        </span>
                                    </div>
                                    <div><span>زمیندار کوڈ: </span><span className="font-bold">{selectedBillForPrint.zamindars?.zamindar_code}</span></div>
                                    <div dir="rtl"><span>منشی: </span><span className="font-bold">{selectedBillForPrint.munshees?.name_urdu || '-'}</span></div>
                                </div>
                            </div>

                            <table className="w-full text-center border-collapse text-sm mt-2 border border-black">
                                <thead>
                                    <tr className="border-b border-black bg-gray-100/50 font-bold">
                                        <th className="p-1.5 border-r border-black">نگ</th>
                                        <th className="p-1.5 border-r border-black text-right pr-3">جنس</th>
                                        <th className="p-1.5 border-r border-black">وزن</th>
                                        <th className="p-1.5 border-r border-black">ریت</th>
                                        <th className="p-1.5 text-right pl-3">خام بکری</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-black">
                                    {selectedBillForPrint.bill_items.map((item, idx) => {
                                        const rowGross = item.kham_bikri || 0;
                                        return (
                                            <tr key={idx} className="h-8">
                                                <td className="p-1.5 border-r border-black">{item.nag || '-'}</td>
                                                <td className="p-1.5 border-r border-black text-right font-bold pr-3" dir="rtl">{item.products?.name_urdu}</td>
                                                <td className="p-1.5 border-r border-black">{item.wazn || '-'}</td>
                                                <td className="p-1.5 border-r border-black">{item.rate || '-'}</td>
                                                <td className="p-1.5 text-right font-bold pl-3">Rs. {rowGross.toLocaleString()}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>

                            <div className="grid grid-cols-2 gap-4 mt-4 items-start">
                                <div className="space-y-3 pt-2">
                                    <div className="border-2 border-black rounded p-2 flex justify-between items-center bg-white shadow-sm">
                                        <span className="font-black text-emerald-700 text-base">
                                            Rs. {selectedBillForPrint.bill_items.reduce((sum, i) => sum + i.kham_bikri, 0).toLocaleString()}
                                        </span>
                                        <span className="font-bold text-sm">خام بکری</span>
                                    </div>

                                    <div className="border-2 border-black rounded p-2 flex justify-between items-center bg-white shadow-sm">
                                        <span className="font-black text-red-600 text-base">- Rs. {selectedBillForPrint.total_expenses.toLocaleString()}</span>
                                        <span className="font-bold text-sm">میزان خرچہ</span>
                                    </div>

                                    <div className="border-2 border-black rounded p-2 flex justify-between items-center bg-blue-50/50 shadow-sm">
                                        <span className="font-black text-blue-900 text-lg">Rs. {selectedBillForPrint.net_payable.toLocaleString()}</span>
                                        <span className="font-bold text-base">
                                            {selectedBillForPrint.payment_status === 'NAQAD' ? 'نقد ادا شدہ (Naqad)' : 'بقایا جمع (Jama)'}
                                        </span>
                                    </div>
                                </div>

                                <div className="border border-black bg-white/70 backdrop-blur-sm text-xs p-3 space-y-2">
                                    <div className="flex justify-between font-bold border-b pb-1">
                                        <span>Payment Status:</span>
                                        <span className={selectedBillForPrint.payment_status === 'NAQAD' ? 'text-emerald-700' : 'text-amber-700'}>
                                            {selectedBillForPrint.payment_status}
                                        </span>
                                    </div>
                                    <div className="flex justify-between font-bold border-b pb-1">
                                        <span>Total Expenses:</span>
                                        <span>Rs. {selectedBillForPrint.total_expenses}</span>
                                    </div>
                                    <div className="flex justify-between font-bold text-blue-800">
                                        <span>Ledger Debit Added:</span>
                                        <span>Rs. {selectedBillForPrint.net_payable}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="pt-12 flex justify-between text-xs font-bold px-4">
                                <div>دستخط: ____________________</div>
                            </div>

                        </div>

                    </div>
                </div>
            )}

        </main>
    );
}