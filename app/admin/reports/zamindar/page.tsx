'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';

interface Zamindar {
    id: string;
    zamindar_code: number;
    name_urdu: string;
    region: string;
}

interface StatementTransaction {
    id: string;
    date: string;
    type: 'BILL' | 'PAYMENT';
    referenceNumber: string;
    paymentStatus?: 'JAMA' | 'NAQAD';
    netAmount: number;
    paidAmount: number;
    debit: number;
    credit: number;
}

export default function ZamindarReportPage() {
    const [zamindars, setZamindars] = useState<Zamindar[]>([]);
    const [selectedZamindarId, setSelectedZamindarId] = useState('');
    const [zamindar, setZamindar] = useState<Zamindar | null>(null);

    const [transactions, setTransactions] = useState<StatementTransaction[]>([]);
    const [loading, setLoading] = useState(false);

    // Timeframe filter state
    const [filterType, setFilterType] = useState<'ALL' | 'WEEK' | 'MONTH' | 'CUSTOM'>('ALL');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    useEffect(() => {
        fetchZamindars();
    }, []);

    useEffect(() => {
        if (selectedZamindarId) {
            fetchZamindarStatement(selectedZamindarId);
        } else {
            setTransactions([]);
            setZamindar(null);
        }
    }, [selectedZamindarId]);

    async function fetchZamindars() {
        const { data } = await supabase.from('zamindars').select('*').order('zamindar_code', { ascending: true });
        if (data) setZamindars(data);
    }

    async function fetchZamindarStatement(id: string) {
        setLoading(true);
        try {
            const { data: zamData } = await supabase.from('zamindars').select('*').eq('id', id).single();
            setZamindar(zamData);

            const { data: billsData } = await supabase
                .from('bills')
                .select('id, bill_number, created_at, net_payable, true_net_payable, naqad, payment_status')
                .eq('zamindar_id', id)
                .order('created_at', { ascending: true });

            const { data: payData } = await supabase
                .from('zamindar_payments')
                .select('*')
                .eq('zamindar_id', id)
                .order('created_at', { ascending: true });

            const combined: StatementTransaction[] = [];

            billsData?.forEach((b) => {
                const trueNet = b.true_net_payable ?? b.net_payable ?? 0;
                const isNaqad = b.payment_status === 'NAQAD';
                const paidAmt = isNaqad ? trueNet : (b.naqad || 0);
                const debitVal = isNaqad ? 0 : (trueNet - paidAmt);

                combined.push({
                    id: b.id,
                    date: b.created_at,
                    type: 'BILL',
                    referenceNumber: `Bill #${b.bill_number}`,
                    paymentStatus: b.payment_status || 'JAMA',
                    netAmount: trueNet,
                    paidAmount: paidAmt,
                    debit: debitVal,
                    credit: 0,
                });
            });

            payData?.forEach((p) => {
                combined.push({
                    id: p.id,
                    date: p.created_at,
                    type: 'PAYMENT',
                    referenceNumber: `Payout`,
                    netAmount: 0,
                    paidAmount: p.amount,
                    debit: 0,
                    credit: p.amount,
                });
            });

            combined.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
            setTransactions(combined);
        } catch (err: any) {
            console.error('Error loading zamindar statement:', err.message);
        } finally {
            setLoading(false);
        }
    }

    // Filter transactions based on date filter
    const filteredTransactions = transactions.filter((tx) => {
        if (filterType === 'ALL') return true;
        const txDate = new Date(tx.date);
        const now = new Date();

        if (filterType === 'WEEK') {
            const oneWeekAgo = new Date();
            oneWeekAgo.setDate(now.getDate() - 7);
            return txDate >= oneWeekAgo && txDate <= now;
        }
        if (filterType === 'MONTH') {
            return txDate.getMonth() === now.getMonth() && txDate.getFullYear() === now.getFullYear();
        }
        if (filterType === 'CUSTOM') {
            if (!startDate && !endDate) return true;
            const start = startDate ? new Date(startDate) : new Date('2000-01-01');
            const end = endDate ? new Date(endDate) : new Date('2100-01-01');
            end.setHours(23, 59, 59);
            return txDate >= start && txDate <= end;
        }
        return true;
    });

    let runningBalance = 0;
    const ledgerWithBalance = filteredTransactions.map((tx) => {
        runningBalance = runningBalance + tx.debit - tx.credit;
        return { ...tx, balance: runningBalance };
    });

    const totalPeriodNet = filteredTransactions.reduce((sum, tx) => sum + tx.netAmount, 0);
    const totalPeriodPaid = filteredTransactions.reduce((sum, tx) => sum + tx.paidAmount, 0);

    return (
        <main className="p-8 max-w-7xl mx-auto space-y-6 font-sans">

            {/* HEADER & SELECTOR */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end border-b pb-4 gap-4 print:hidden">
                <div>
                    <h1 className="text-3xl font-bold">Zamindar Statement Report (زمیندار ڈیٹ رینج رپورٹ)</h1>
                    <p className="text-gray-600">Generate periodic financial statements and audit supplier account activity.</p>
                </div>

                <div className="flex items-center gap-3">
                    <label className="text-sm font-bold text-gray-700">Select Zamindar:</label>
                    <select
                        value={selectedZamindarId}
                        onChange={e => setSelectedZamindarId(e.target.value)}
                        className="p-2 border rounded-md shadow-sm bg-white font-bold text-right"
                        dir="rtl"
                    >
                        <option value="">-- زمیندار منتخب کریں --</option>
                        {zamindars.map(z => (
                            <option key={z.id} value={z.id}>{z.zamindar_code} - {z.name_urdu}</option>
                        ))}
                    </select>

                    {zamindar && (
                        <button
                            onClick={() => window.print()}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-lg font-bold shadow transition"
                        >
                            🖨️ Print Statement
                        </button>
                    )}
                </div>
            </div>

            {!selectedZamindarId ? (
                <div className="bg-white p-12 rounded-lg border text-center text-gray-500">
                    Please select a Zamindar above to generate their statement report.
                </div>
            ) : (
                <div className="space-y-6">

                    {/* TIMEFRAME FILTERS (Hidden during print) */}
                    <div className="bg-white p-4 rounded-lg border shadow-sm flex flex-wrap items-center justify-between gap-4 print:hidden">
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-bold uppercase text-gray-600">Time Span:</span>
                            <div className="flex bg-slate-100 p-1 rounded-lg">
                                <button
                                    onClick={() => setFilterType('ALL')}
                                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition ${filterType === 'ALL' ? 'bg-white shadow text-slate-900' : 'text-slate-600'}`}
                                >
                                    All Time
                                </button>
                                <button
                                    onClick={() => setFilterType('WEEK')}
                                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition ${filterType === 'WEEK' ? 'bg-white shadow text-slate-900' : 'text-slate-600'}`}
                                >
                                    This Week (ہفتہ وار)
                                </button>
                                <button
                                    onClick={() => setFilterType('MONTH')}
                                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition ${filterType === 'MONTH' ? 'bg-white shadow text-slate-900' : 'text-slate-600'}`}
                                >
                                    This Month (ماہانہ)
                                </button>
                                <button
                                    onClick={() => setFilterType('CUSTOM')}
                                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition ${filterType === 'CUSTOM' ? 'bg-white shadow text-slate-900' : 'text-slate-600'}`}
                                >
                                    Custom Range
                                </button>
                            </div>
                        </div>

                        {filterType === 'CUSTOM' && (
                            <div className="flex items-center gap-2">
                                <input
                                    type="date"
                                    value={startDate}
                                    onChange={e => setStartDate(e.target.value)}
                                    className="p-1.5 border rounded text-xs bg-white"
                                />
                                <span className="text-xs text-gray-500">to</span>
                                <input
                                    type="date"
                                    value={endDate}
                                    onChange={e => setEndDate(e.target.value)}
                                    className="p-1.5 border rounded text-xs bg-white"
                                />
                            </div>
                        )}
                    </div>

                    {/* DASHBOARD TABLE VIEW */}
                    <div className="bg-white rounded-lg border shadow-sm overflow-hidden print:hidden">
                        {zamindar && (
                            <div className="p-4 bg-slate-800 text-white flex justify-between items-center">
                                <div>
                                    <span className="text-xs text-slate-300">Statement for:</span>
                                    <h3 className="text-lg font-bold" dir="rtl">{zamindar.name_urdu} (#{zamindar.zamindar_code})</h3>
                                </div>
                                <div className="text-right">
                                    <span className="text-xs text-slate-300">Current Balance Due:</span>
                                    <p className="text-xl font-black text-amber-400">Rs. {runningBalance.toLocaleString()}</p>
                                </div>
                            </div>
                        )}

                        {loading ? (
                            <p className="p-6 text-gray-500">Loading statement data...</p>
                        ) : ledgerWithBalance.length === 0 ? (
                            <p className="p-6 text-gray-500">No records found for the selected span.</p>
                        ) : (
                            <table className="w-full text-left border-collapse text-sm">
                                <thead>
                                    <tr className="bg-slate-100 text-slate-700 text-xs uppercase font-semibold border-b">
                                        <th className="p-3">Date & Time</th>
                                        <th className="p-3">Reference</th>
                                        <th className="p-3 text-center">Status</th>
                                        <th className="p-3 text-right">Net Amount (Saafi)</th>
                                        <th className="p-3 text-right">Amount Paid</th>
                                        <th className="p-3 text-right">Running Balance</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {ledgerWithBalance.map((tx) => {
                                        const formattedDate = new Date(tx.date).toLocaleDateString('en-GB');
                                        const formattedTime = new Date(tx.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                                        const isNaqad = tx.paymentStatus === 'NAQAD';

                                        return (
                                            <tr key={tx.id} className="hover:bg-slate-50 transition">
                                                <td className="p-3 text-gray-600">{formattedDate} <span className="text-xs text-gray-400">({formattedTime})</span></td>
                                                <td className="p-3 font-bold text-slate-800">{tx.referenceNumber}</td>
                                                <td className="p-3 text-center">
                                                    {tx.type === 'BILL' ? (
                                                        <span className={`px-2 py-0.5 rounded text-xs font-bold ${isNaqad ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>
                                                            {isNaqad ? 'Naqad' : 'Jama'}
                                                        </span>
                                                    ) : (
                                                        <span className="px-2 py-0.5 rounded text-xs font-bold bg-blue-100 text-blue-800">
                                                            Payout
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="p-3 text-right font-bold text-emerald-700">
                                                    {tx.netAmount > 0 ? `Rs. ${tx.netAmount.toLocaleString()}` : '-'}
                                                </td>
                                                <td className="p-3 text-right font-bold text-red-600">
                                                    {tx.paidAmount > 0 ? `Rs. ${tx.paidAmount.toLocaleString()}` : '-'}
                                                </td>
                                                <td className="p-3 text-right font-black text-slate-900 bg-slate-50/50">
                                                    Rs. {tx.balance.toLocaleString()}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                                <tfoot>
                                    <tr className="bg-slate-100 font-bold border-t-2 border-slate-300">
                                        <td colSpan={3} className="p-3 text-right">Period Totals:</td>
                                        <td className="p-3 text-right text-emerald-700">Rs. {totalPeriodNet.toLocaleString()}</td>
                                        <td className="p-3 text-right text-red-600">Rs. {totalPeriodPaid.toLocaleString()}</td>
                                        <td className="p-3 text-right text-blue-900 text-base">Rs. {runningBalance.toLocaleString()}</td>
                                    </tr>
                                </tfoot>
                            </table>
                        )}
                    </div>

                    {/* --- A5 LETTERHEAD PRINT VIEW MODAL / CONTAINER --- */}
                    <div className="hidden print:block fixed inset-0 bg-white z-50 p-6">
                        <div className="w-[148mm] min-h-[210mm] mx-auto relative text-black font-sans">

                            <div className="absolute inset-0 pointer-events-none fixed inset-0 z-0 opacity-80 overflow-hidden">
                                <img
                                    src="/letterhead.jpeg"
                                    alt="Letterhead Overlay"
                                    className="w-full h-full object-contain object-top"
                                />
                            </div>

                            <div className="relative z-10 pt-55 space-y-4 text-xs">

                                <div className="border border-black p-2 bg-gray-50/50 flex justify-between items-center" dir="rtl">
                                    <div>
                                        <span className="font-bold">زمیندار: </span>
                                        <span className="font-black">{zamindar?.name_urdu} (#{zamindar?.zamindar_code})</span>
                                    </div>
                                    <div>
                                        <h2 className="text-sm font-black">زمیندار حساب اسٹیٹمنٹ</h2>
                                    </div>
                                    <div>
                                        <span className="font-bold">علاقہ: </span>
                                        <span>{zamindar?.region || '-'}</span>
                                    </div>
                                </div>

                                <table className="w-full text-center border-collapse text-[10px] border border-black">
                                    <thead>
                                        <tr className="border-b border-black bg-gray-100 font-bold">
                                            <th className="p-1 border-r border-black">تاریخ</th>
                                            <th className="p-1 border-r border-black">بل / حوالہ</th>
                                            <th className="p-1 border-r border-black">قسم</th>
                                            <th className="p-1 border-r border-black text-right pr-1.5">صافی رقم</th>
                                            <th className="p-1 border-r border-black">ادائیگی</th>
                                            <th className="p-1 text-right pl-1.5">بقیہ واجب</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-black">
                                        {ledgerWithBalance.map((tx) => {
                                            const formattedDate = new Date(tx.date).toLocaleDateString('en-GB');
                                            const isNaqad = tx.paymentStatus === 'NAQAD';

                                            return (
                                                <tr key={tx.id} className="h-6">
                                                    <td className="p-0.5 border-r border-black text-[9px]">{formattedDate}</td>
                                                    <td className="p-0.5 border-r border-black font-bold">{tx.referenceNumber}</td>
                                                    <td className="p-0.5 border-r border-black font-bold">
                                                        {tx.type === 'BILL' ? (isNaqad ? 'نقد' : 'جمع') : 'ادائیگی'}
                                                    </td>
                                                    <td className="p-0.5 border-r border-black text-right font-bold pr-1.5">
                                                        {tx.netAmount > 0 ? `Rs. ${tx.netAmount.toLocaleString()}` : '-'}
                                                    </td>
                                                    <td className="p-0.5 border-r border-black">
                                                        {tx.paidAmount > 0 ? `Rs. ${tx.paidAmount.toLocaleString()}` : '-'}
                                                    </td>
                                                    <td className="p-0.5 text-right font-bold pl-1.5">Rs. {tx.balance.toLocaleString()}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                    <tfoot>
                                        <tr className="border-t-2 border-black bg-gray-100 font-bold">
                                            <td colSpan={3} className="p-1 text-right pr-2">کل میزان:</td>
                                            <td className="p-1 border-l border-black text-right">Rs. {totalPeriodNet.toLocaleString()}</td>
                                            <td className="p-1 border-l border-black text-right">Rs. {totalPeriodPaid.toLocaleString()}</td>
                                            <td className="p-1 text-right pl-1.5">Rs. {runningBalance.toLocaleString()}</td>
                                        </tr>
                                    </tfoot>
                                </table>

                                <div className="pt-12 flex justify-between text-[10px] font-bold px-2">
                                    <div>دستخط اکاؤنٹنٹ: ________________</div>
                                    <div>دستخط مالک: ________________</div>
                                </div>

                            </div>

                        </div>
                    </div>

                </div>
            )}

        </main>
    );
}