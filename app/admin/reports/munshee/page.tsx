'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';

interface Munshee {
    id: string;
    name_urdu: string;
}

interface MunsheeReportItem {
    id: string;
    date: string;
    billNumber: number;
    zamindarName: string;
    zamindarCode: number;
    totalNags: number;
    totalWazn: number;
    grossSales: number;
    paymentStatus: string;
}

export default function MunsheeReportPage() {
    const [munshees, setMunshees] = useState<Munshee[]>([]);
    const [selectedMunsheeId, setSelectedMunsheeId] = useState('');
    const [munshee, setMunshee] = useState<Munshee | null>(null);

    const [reportItems, setReportItems] = useState<MunsheeReportItem[]>([]);
    const [loading, setLoading] = useState(false);

    // Timeframe filter state
    const [filterType, setFilterType] = useState<'ALL' | 'WEEK' | 'MONTH' | 'CUSTOM'>('ALL');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    useEffect(() => {
        fetchMunshees();
    }, []);

    useEffect(() => {
        if (selectedMunsheeId) {
            fetchMunsheeReport(selectedMunsheeId);
        } else {
            setReportItems([]);
            setMunshee(null);
        }
    }, [selectedMunsheeId]);

    async function fetchMunshees() {
        const { data } = await supabase.from('munshees').select('*').order('name_urdu', { ascending: true });
        if (data) setMunshees(data);
    }

    async function fetchMunsheeReport(id: string) {
        setLoading(true);
        try {
            const { data: munData } = await supabase.from('munshees').select('*').eq('id', id).single();
            setMunshee(munData);

            // Fetch bills associated with this munshee, includingzamindar details and bill items
            const { data: billsData, error } = await supabase
                .from('bills')
                .select(`
          id,
          bill_number,
          created_at,
          payment_status,
          zamindars ( zamindar_code, name_urdu ),
          bill_items ( nag, wazn, kham_bikri )
        `)
                .eq('munshee_id', id)
                .order('created_at', { ascending: false });

            if (error) throw error;

            const items: MunsheeReportItem[] = [];
            billsData?.forEach((b: any) => {
                const totalNags = b.bill_items?.reduce((sum: number, item: any) => sum + (item.nag || 0), 0) || 0;
                const totalWazn = b.bill_items?.reduce((sum: number, item: any) => sum + (item.wazn || 0), 0) || 0;
                const grossSales = b.bill_items?.reduce((sum: number, item: any) => sum + (item.kham_bikri || 0), 0) || 0;

                items.push({
                    id: b.id,
                    date: b.created_at,
                    billNumber: b.bill_number,
                    zamindarName: b.zamindars?.name_urdu || 'Unknown',
                    zamindarCode: b.zamindars?.zamindar_code || 0,
                    totalNags,
                    totalWazn,
                    grossSales,
                    paymentStatus: b.payment_status || 'JAMA',
                });
            });

            setReportItems(items);
        } catch (err: any) {
            console.error('Error loading munshee report:', err.message);
        } finally {
            setLoading(false);
        }
    }

    // Filter items based on timeframe
    const filteredItems = reportItems.filter((item) => {
        if (filterType === 'ALL') return true;
        const itemDate = new Date(item.date);
        const now = new Date();

        if (filterType === 'WEEK') {
            const oneWeekAgo = new Date();
            oneWeekAgo.setDate(now.getDate() - 7);
            return itemDate >= oneWeekAgo && itemDate <= now;
        }
        if (filterType === 'MONTH') {
            return itemDate.getMonth() === now.getMonth() && itemDate.getFullYear() === now.getFullYear();
        }
        if (filterType === 'CUSTOM') {
            if (!startDate && !endDate) return true;
            const start = startDate ? new Date(startDate) : new Date('2000-01-01');
            const end = endDate ? new Date(endDate) : new Date('2100-01-01');
            end.setHours(23, 59, 59);
            return itemDate >= start && itemDate <= end;
        }
        return true;
    });

    const totalPeriodNags = filteredItems.reduce((sum, i) => sum + i.totalNags, 0);
    const totalPeriodWazn = filteredItems.reduce((sum, i) => sum + i.totalWazn, 0);
    const totalPeriodGross = filteredItems.reduce((sum, i) => sum + i.grossSales, 0);

    return (
        <main className="p-8 max-w-7xl mx-auto space-y-6 font-sans">

            {/* HEADER & SELECTOR */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end border-b pb-4 gap-4 print:hidden">
                <div>
                    <h1 className="text-3xl font-bold">Munshee Supply Report (منشی سپلائی رپورٹ)</h1>
                    <p className="text-gray-600">Track total tonnage, deliveries, and associated sales volumes brought in by each Munshee.</p>
                </div>

                <div className="flex items-center gap-3">
                    <label className="text-sm font-bold text-gray-700">Select Munshee:</label>
                    <select
                        value={selectedMunsheeId}
                        onChange={e => setSelectedMunsheeId(e.target.value)}
                        className="p-2 border rounded-md shadow-sm bg-white font-bold text-right"
                        dir="rtl"
                    >
                        <option value="">-- منشی منتخب کریں --</option>
                        {munshees.map(m => (
                            <option key={m.id} value={m.id}>{m.name_urdu}</option>
                        ))}
                    </select>

                    {munshee && (
                        <button
                            onClick={() => window.print()}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-lg font-bold shadow transition"
                        >
                            🖨️ Print Report
                        </button>
                    )}
                </div>
            </div>

            {!selectedMunsheeId ? (
                <div className="bg-white p-12 rounded-lg border text-center text-gray-500">
                    Please select a Munshee above to generate their supply performance report.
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
                        {munshee && (
                            <div className="p-4 bg-slate-800 text-white flex justify-between items-center">
                                <div>
                                    <span className="text-xs text-slate-300">Performance Report for:</span>
                                    <h3 className="text-lg font-bold" dir="rtl">{munshee.name_urdu}</h3>
                                </div>
                                <div className="text-right">
                                    <span className="text-xs text-slate-300">Total Deliveries / Gross Sales:</span>
                                    <p className="text-lg font-black text-amber-400">{filteredItems.length} Bills | Rs. {totalPeriodGross.toLocaleString()}</p>
                                </div>
                            </div>
                        )}

                        {loading ? (
                            <p className="p-6 text-gray-500">Loading munshee performance data...</p>
                        ) : filteredItems.length === 0 ? (
                            <p className="p-6 text-gray-500">No supply records found for the selected span.</p>
                        ) : (
                            <table className="w-full text-left border-collapse text-sm">
                                <thead>
                                    <tr className="bg-slate-100 text-slate-700 text-xs uppercase font-semibold border-b">
                                        <th className="p-3">Bill Date & Time</th>
                                        <th className="p-3">Bill #</th>
                                        <th className="p-3 text-right">Zamindar (زمیندار)</th>
                                        <th className="p-3 text-center">Total Nags</th>
                                        <th className="p-3 text-center">Total Weight (Kg)</th>
                                        <th className="p-3 text-right">Gross Sales (خام بکری)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {filteredItems.map((item) => {
                                        const formattedDate = new Date(item.date).toLocaleDateString('en-GB');
                                        const formattedTime = new Date(item.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

                                        return (
                                            <tr key={item.id} className="hover:bg-slate-50 transition">
                                                <td className="p-3 text-gray-600">{formattedDate} <span className="text-xs text-gray-400">({formattedTime})</span></td>
                                                <td className="p-3 font-bold text-slate-800">#{item.billNumber}</td>
                                                <td className="p-3 text-right font-medium text-slate-800" dir="rtl">
                                                    {item.zamindarCode} - {item.zamindarName}
                                                </td>
                                                <td className="p-3 text-center font-semibold text-slate-700">{item.totalNags || '-'}</td>
                                                <td className="p-3 text-center font-semibold text-slate-700">{item.totalWazn || '-'}</td>
                                                <td className="p-3 text-right font-bold text-emerald-700">
                                                    Rs. {item.grossSales.toLocaleString()}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                                <tfoot>
                                    <tr className="bg-slate-100 font-bold border-t-2 border-slate-300">
                                        <td colSpan={3} className="p-3 text-right">Period Totals:</td>
                                        <td className="p-3 text-center text-slate-900">{totalPeriodNags} Nags</td>
                                        <td className="p-3 text-center text-slate-900">{totalPeriodWazn} Kg</td>
                                        <td className="p-3 text-right text-emerald-700 text-base">Rs. {totalPeriodGross.toLocaleString()}</td>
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

                            <div className="relative z-10 pt-56 space-y-4 text-xs">

                                <div className="border border-black p-2 bg-gray-50/50 flex justify-between items-center" dir="rtl">
                                    <div>
                                        <span className="font-bold">منشی: </span>
                                        <span className="font-black">{munshee?.name_urdu}</span>
                                    </div>
                                    <div>
                                        <h2 className="text-sm font-black">منشی سپلائی کارکردگی رپورٹ</h2>
                                    </div>
                                    <div>
                                        <span className="font-bold">کل بل: </span>
                                        <span>{filteredItems.length}</span>
                                    </div>
                                </div>

                                <table className="w-full text-center border-collapse text-[10px] border border-black">
                                    <thead>
                                        <tr className="border-b border-black bg-gray-100 font-bold">
                                            <th className="p-1 border-r border-black">تاریخ</th>
                                            <th className="p-1 border-r border-black">بل نمبر</th>
                                            <th className="p-1 border-r border-black text-right pr-1.5">زمیندار</th>
                                            <th className="p-1 border-r border-black">نگ / وزن</th>
                                            <th className="p-1 text-right pl-1.5">خام بکری</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-black">
                                        {filteredItems.map((item) => {
                                            const formattedDate = new Date(item.date).toLocaleDateString('en-GB');

                                            return (
                                                <tr key={item.id} className="h-6">
                                                    <td className="p-0.5 border-r border-black text-[9px]">{formattedDate}</td>
                                                    <td className="p-0.5 border-r border-black font-bold">#{item.billNumber}</td>
                                                    <td className="p-0.5 border-r border-black text-right font-bold pr-1.5" dir="rtl">
                                                        {item.zamindarCode} - {item.zamindarName}
                                                    </td>
                                                    <td className="p-0.5 border-r border-black">{item.totalNags} نګ ({item.totalWazn} کلو)</td>
                                                    <td className="p-0.5 text-right font-bold pl-1.5">Rs. {item.grossSales.toLocaleString()}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                    <tfoot>
                                        <tr className="border-t-2 border-black bg-gray-100 font-bold">
                                            <td colSpan={3} className="p-1 text-right pr-2">کل میزان:</td>
                                            <td className="p-1 border-l border-black text-center">{totalPeriodNags} نګ | {totalPeriodWazn} کلو</td>
                                            <td className="p-1 text-right pl-1.5">Rs. {totalPeriodGross.toLocaleString()}</td>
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