'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';

interface Zamindar {
    id: string;
    zamindar_code: number;
    name_urdu: string;
    region: string;
    balance: number;
}
interface Munshee {
    id: string;
    name_urdu: string;
}
interface Product { id: string; name_urdu: string; }
interface BillItem {
    id: string;
    product_id: string;
    nag: string;
    wazn: string;
    rate: string;
    kiraya_rate: string;
    mazdoori_rate: string;
    chundai_rate: string;
}

interface SavedBillData {
    billNumber: number;
    date: string;
    zamindarCode: number;
    zamindarName: string;
    zamindarRegion: string;
    bizgar: string;
    munsheeName: string;
    paymentStatus: 'JAMA' | 'NAQAD';
    items: { productName: string; nag: number; wazn: number; rate: number; gross: number; }[];
    totalNags: number;
    totalWazn: number;
    totalGross: number;
    totalKiraya: number;
    totalMazdoori: number;
    totalChundai: number;
    totalExpenses: number;
    isChothoonApplied: boolean;
    commissionAmount: number;
    isQuarterShareApplied: boolean;
    quarterShareAmount: number;
    naqad: number;
    marketFee: number;
    bardana: number;
    netPayable: number;
    remainingJama: number;
}

export default function BillingPage() {
    const [zamindars, setZamindars] = useState<Zamindar[]>([]);
    const [munshees, setMunshees] = useState<Munshee[]>([]);
    const [products, setProducts] = useState<Product[]>([]);

    const [selectedZamindarId, setSelectedZamindarId] = useState('');
    const [selectedMunsheeId, setSelectedMunsheeId] = useState('');
    const [bizgar, setBizgar] = useState('خود');
    const [paymentStatus, setPaymentStatus] = useState<'JAMA' | 'NAQAD'>('JAMA');

    const [isChothoonApplied, setIsChothoonApplied] = useState(true);
    const [commissionPercentage, setCommissionPercentage] = useState(10);
    const [isQuarterShareApplied, setIsQuarterShareApplied] = useState(false);
    const [naqad, setNaqad] = useState('');
    const [marketFee, setMarketFee] = useState('');
    const [bardana, setBardana] = useState('');

    const [items, setItems] = useState<BillItem[]>([getEmptyItem()]);
    const [isSaving, setIsSaving] = useState(false);

    const [lastSavedBill, setLastSavedBill] = useState<SavedBillData | null>(null);
    const [printData, setPrintData] = useState<SavedBillData | null>(null);

    useEffect(() => {
        fetchMasterData();
    }, []);

    async function fetchMasterData() {
        const [zamRes, munRes, prodRes] = await Promise.all([
            supabase.from('zamindars').select('*').order('zamindar_code', { ascending: true }),
            supabase.from('munshees').select('*').order('name_urdu', { ascending: true }),
            supabase.from('products').select('*').order('name_urdu', { ascending: true })
        ]);
        if (zamRes.data) setZamindars(zamRes.data);
        if (munRes.data) setMunshees(munRes.data);
        if (prodRes.data) setProducts(prodRes.data);
    }

    function getEmptyItem(): BillItem {
        return {
            id: Math.random().toString(),
            product_id: '',
            nag: '', wazn: '', rate: '', kiraya_rate: '', mazdoori_rate: '', chundai_rate: ''
        };
    }

    const addItemRow = () => setItems([...items, getEmptyItem()]);
    const removeItemRow = (id: string) => setItems(items.filter(item => item.id !== id));

    const updateItem = (id: string, field: keyof BillItem, value: string) => {
        setItems(items.map(item => item.id === id ? { ...item, [field]: value } : item));
    };

    const roundTo5 = (val: number) => Math.round(val / 5) * 5;

    const calculateRowGross = (item: BillItem) => {
        const wazn = parseFloat(item.wazn) || 0;
        const rate = parseFloat(item.rate) || 0;
        const nag = parseFloat(item.nag) || 0;
        const raw = wazn > 0 ? (wazn / 40) * rate : nag * rate;
        return roundTo5(raw);
    };

    const calculateRowChundai = (item: BillItem) => {
        const rate = parseFloat(item.rate) || 0;
        if (rate <= 0) return 0;
        const nag = parseFloat(item.nag) || 0;
        const chRate = parseFloat(item.chundai_rate) || 0;
        return nag * chRate;
    };

    const totalNags = items.reduce((sum, item) => sum + (parseFloat(item.nag) || 0), 0);
    const totalWazn = items.reduce((sum, item) => sum + (parseFloat(item.wazn) || 0), 0);
    const totalGross = items.reduce((sum, item) => sum + calculateRowGross(item), 0);

    const totalKiraya = items.reduce((sum, item) => sum + ((parseFloat(item.nag) || 0) * (parseFloat(item.kiraya_rate) || 0)), 0);
    const totalMazdoori = items.reduce((sum, item) => sum + ((parseFloat(item.nag) || 0) * (parseFloat(item.mazdoori_rate) || 0)), 0);
    const totalChundai = items.reduce((sum, item) => sum + calculateRowChundai(item), 0);

    const commissionAmount = isChothoonApplied ? roundTo5(totalGross * (commissionPercentage / 100)) : 0;

    const mFee = parseFloat(marketFee) || 0;
    const bar = parseFloat(bardana) || 0;
    const totalExpenseBreakdown = commissionAmount + totalKiraya + totalMazdoori + totalChundai + bar + mFee;

    const quarterShareAmount = isQuarterShareApplied ? roundTo5((totalGross - totalExpenseBreakdown) * 0.25) : 0;
    const netPayable = roundTo5(totalGross - totalExpenseBreakdown - quarterShareAmount);

    // If payment status is Naqad, immediate cash paid equals netPayable. If Jama, user can specify partial cash or 0.
    const nq = paymentStatus === 'NAQAD' ? netPayable : (parseFloat(naqad) || 0);
    const remainingJama = roundTo5(netPayable - nq);

    async function handleSaveBill() {
        if (!selectedZamindarId) return alert('Please select a Zamindar first!');
        if (items.some(i => !i.product_id)) return alert('Please select a product for all rows.');

        setIsSaving(true);

        try {
            // For ledger calculation: If Naqad, net_payable added to supplier ledger is 0 (since they were paid in full). If Jama, remainingJama is added.
            const ledgerDebitAmount = paymentStatus === 'NAQAD' ? 0 : remainingJama;

            const { data: billData, error: billError } = await supabase.from('bills').insert([{
                zamindar_id: selectedZamindarId,
                munshee_id: selectedMunsheeId || null,
                total_expenses: totalExpenseBreakdown,
                net_payable: ledgerDebitAmount,         // What goes to the supplier's running khata ledger
                true_net_payable: netPayable,           // The absolute total Saafi Bikri of the bill
                is_chothoon_applied: isChothoonApplied,
                naqad: nq,
                bizgar: bizgar,
                market_fee: mFee,
                payment_status: paymentStatus,
            }]).select().single();

            if (billError) throw billError;

            const billItemsToSave = items.map(item => ({
                bill_id: billData.id,
                product_id: item.product_id,
                nag: parseFloat(item.nag) || 0,
                wazn: parseFloat(item.wazn) || 0,
                rate: parseFloat(item.rate) || 0,
                kham_bikri: calculateRowGross(item),
                snapshot_kiraya_rate: parseFloat(item.kiraya_rate) || 0,
                snapshot_mazdoori_rate: parseFloat(item.mazdoori_rate) || 0,
                row_kiraya: (parseFloat(item.nag) || 0) * (parseFloat(item.kiraya_rate) || 0),
                row_mazdoori: (parseFloat(item.nag) || 0) * (parseFloat(item.mazdoori_rate) || 0),
            }));

            const { error: itemsError } = await supabase.from('bill_items').insert(billItemsToSave);
            if (itemsError) throw itemsError;

            const currentZamindar = zamindars.find(z => z.id === selectedZamindarId);
            const currentMunshee = munshees.find(m => m.id === selectedMunsheeId);

            const formattedPrintItems = items.map(item => {
                const prod = products.find(p => p.id === item.product_id);
                return {
                    productName: prod ? prod.name_urdu : '',
                    nag: parseFloat(item.nag) || 0,
                    wazn: parseFloat(item.wazn) || 0,
                    rate: parseFloat(item.rate) || 0,
                    gross: calculateRowGross(item),
                };
            });

            const newSavedBill: SavedBillData = {
                billNumber: billData.bill_number || 1,
                date: new Date().toLocaleDateString('en-GB'),
                zamindarCode: currentZamindar ? currentZamindar.zamindar_code : 0,
                zamindarName: currentZamindar ? currentZamindar.name_urdu : '',
                zamindarRegion: currentZamindar ? currentZamindar.region || '-' : '-',
                bizgar: bizgar,
                munsheeName: currentMunshee ? currentMunshee.name_urdu : '-',
                paymentStatus,
                items: formattedPrintItems,
                totalNags,
                totalWazn,
                totalGross,
                totalKiraya,
                totalMazdoori,
                totalChundai,
                totalExpenses: totalExpenseBreakdown,
                isChothoonApplied,
                commissionAmount,
                isQuarterShareApplied,
                quarterShareAmount,
                naqad: nq,
                marketFee: mFee,
                bardana: bar,
                netPayable,
                remainingJama,
            };

            setLastSavedBill(newSavedBill);
            alert(`Bill Saved Successfully as ${paymentStatus}!`);

            setSelectedZamindarId('');
            setSelectedMunsheeId('');
            setNaqad('');
            setMarketFee('');
            setBardana('');
            setItems([getEmptyItem()]);

        } catch (error: any) {
            alert('Error saving bill: ' + error.message);
        } finally {
            setIsSaving(false);
        }
    }

    return (
        <main className="p-6 max-w-[1500px] mx-auto space-y-6 font-sans">

            <div className="flex justify-between items-end border-b pb-4 print:hidden">
                <div>
                    <h1 className="text-3xl font-bold">Daily Billing (کچا پرچہ)</h1>
                    <p className="text-gray-600">Generate sale receipts and calculate supplier payouts.</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 print:hidden">
                <div className="lg:col-span-3 space-y-6">
                    <div className="bg-white p-5 rounded-lg border shadow-sm grid grid-cols-3 gap-4">
                        <div>
                            <label className="block text-sm font-medium mb-1 text-gray-700">Select Zamindar (زمیندار)</label>
                            <select
                                value={selectedZamindarId}
                                onChange={(e) => setSelectedZamindarId(e.target.value)}
                                className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 text-right text-lg" dir="rtl"
                            >
                                <option value="">-- منتخب کریں --</option>
                                {zamindars.map(z => (
                                    <option key={z.id} value={z.id}>{z.zamindar_code} - {z.name_urdu}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1 text-gray-700">Select Munshee (منشی)</label>
                            <select
                                value={selectedMunsheeId}
                                onChange={(e) => setSelectedMunsheeId(e.target.value)}
                                className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 text-right text-lg" dir="rtl"
                            >
                                <option value="">-- منشی منتخب کریں --</option>
                                {munshees.map(m => (
                                    <option key={m.id} value={m.id}>{m.name_urdu}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1 text-gray-700">Bizgar (برکر)</label>
                            <input
                                type="text"
                                value={bizgar}
                                onChange={(e) => setBizgar(e.target.value)}
                                className="w-full p-2 border border-gray-300 rounded text-right" dir="rtl"
                            />
                        </div>
                    </div>

                    <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse min-w-[950px]">
                                <thead>
                                    <tr className="bg-slate-800 text-white text-xs uppercase">
                                        <th className="p-3 w-40 text-right">Product (جنس)</th>
                                        <th className="p-3 w-16">Nags</th>
                                        <th className="p-3 w-20">Wt (kg)</th>
                                        <th className="p-3 w-20">Rate</th>
                                        <th className="p-3 w-20 text-red-300">Kiraya/Nag</th>
                                        <th className="p-3 w-20 text-red-300">Mazdoori/Nag</th>
                                        <th className="p-3 w-20 text-orange-300">Chundai/Nag</th>
                                        <th className="p-3 text-right">Gross (خام)</th>
                                        <th className="p-3 text-center w-12">🗑️</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {items.map((item) => (
                                        <tr key={item.id} className="hover:bg-slate-50">
                                            <td className="p-2">
                                                <select
                                                    value={item.product_id}
                                                    onChange={(e) => updateItem(item.id, 'product_id', e.target.value)}
                                                    className="w-full p-1.5 border rounded text-right text-sm" dir="rtl"
                                                >
                                                    <option value="">- جنس -</option>
                                                    {products.map(p => <option key={p.id} value={p.id}>{p.name_urdu}</option>)}
                                                </select>
                                            </td>
                                            <td className="p-2"><input type="text" inputMode="numeric" value={item.nag} onChange={e => updateItem(item.id, 'nag', e.target.value)} className="w-full p-1.5 border rounded text-center text-sm" /></td>
                                            <td className="p-2"><input type="text" inputMode="numeric" value={item.wazn} onChange={e => updateItem(item.id, 'wazn', e.target.value)} className="w-full p-1.5 border rounded text-center text-sm" /></td>
                                            <td className="p-2"><input type="text" inputMode="numeric" value={item.rate} onChange={e => updateItem(item.id, 'rate', e.target.value)} className="w-full p-1.5 border rounded text-center text-sm" /></td>
                                            <td className="p-2"><input type="text" inputMode="numeric" value={item.kiraya_rate} onChange={e => updateItem(item.id, 'kiraya_rate', e.target.value)} className="w-full p-1.5 border rounded text-center text-red-600 text-sm" /></td>
                                            <td className="p-2"><input type="text" inputMode="numeric" value={item.mazdoori_rate} onChange={e => updateItem(item.id, 'mazdoori_rate', e.target.value)} className="w-full p-1.5 border rounded text-center text-red-600 text-sm" /></td>
                                            <td className="p-2"><input type="text" inputMode="numeric" value={item.chundai_rate} onChange={e => updateItem(item.id, 'chundai_rate', e.target.value)} className="w-full p-1.5 border rounded text-center text-orange-600 text-sm" /></td>
                                            <td className="p-2 text-right font-bold text-emerald-700 text-sm">Rs. {calculateRowGross(item).toLocaleString()}</td>
                                            <td className="p-2 text-center">
                                                <button onClick={() => removeItemRow(item.id)} className="text-red-500 hover:text-red-700 font-bold">✕</button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="p-3 bg-gray-50 border-t">
                            <button onClick={addItemRow} className="text-sm bg-slate-200 hover:bg-slate-300 text-slate-800 px-4 py-2 rounded font-medium transition">
                                + Add Another Product
                            </button>
                        </div>
                    </div>
                </div>

                <div className="space-y-6">
                    <div className="bg-slate-50 p-6 rounded-lg border shadow-sm space-y-4">
                        <h3 className="text-lg font-bold border-b pb-2">Bill Summary (حساب)</h3>

                        {/* PAYMENT STATUS TOGGLE: JAMA vs NAQAD */}
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Payment Status (بل کی قسم)</label>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => setPaymentStatus('JAMA')}
                                    className={`py-2 rounded-lg font-bold text-sm border transition ${paymentStatus === 'JAMA'
                                        ? 'bg-amber-500 text-white border-amber-600 shadow'
                                        : 'bg-white text-gray-700 hover:bg-gray-100'
                                        }`}
                                >
                                    📁 Jama (جمع)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPaymentStatus('NAQAD')}
                                    className={`py-2 rounded-lg font-bold text-sm border transition ${paymentStatus === 'NAQAD'
                                        ? 'bg-emerald-600 text-white border-emerald-700 shadow'
                                        : 'bg-white text-gray-700 hover:bg-gray-100'
                                        }`}
                                >
                                    💵 Naqad (نقد)
                                </button>
                            </div>
                        </div>

                        <div className="space-y-3">
                            <div>
                                <label className="block text-xs font-semibold text-gray-600 mb-1">Market Fee (مارکیٹ فیس)</label>
                                <input type="text" inputMode="numeric" value={marketFee} onChange={e => setMarketFee(e.target.value)} className="w-full p-2 border rounded bg-white" />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-600 mb-1">Bardana (باردانہ)</label>
                                <input type="text" inputMode="numeric" value={bardana} onChange={e => setBardana(e.target.value)} className="w-full p-2 border rounded bg-white" />
                            </div>
                        </div>

                        <div className="py-2 border-y flex items-center justify-between">
                            <label className="flex items-center space-x-2 cursor-pointer">
                                <input type="checkbox" checked={isChothoonApplied} onChange={(e) => setIsChothoonApplied(e.target.checked)} className="w-4 h-4 text-blue-600" />
                                <span className="text-sm font-medium">Apply Aarhat ({commissionPercentage}%)</span>
                            </label>
                        </div>
                        <div className="py-2 border-b flex items-center justify-between">
                            <label className="flex items-center space-x-2 cursor-pointer">
                                <input type="checkbox" checked={isQuarterShareApplied} onChange={(e) => setIsQuarterShareApplied(e.target.checked)} className="w-4 h-4 text-orange-600" />
                                <span className="text-sm font-medium">Apply 1/4 Hisso (25%)</span>
                            </label>
                        </div>

                        <div className="pt-2 flex justify-between items-center text-sm">
                            <span className="font-bold text-gray-700">Net Payable (صافی بکری):</span>
                            <span className="font-black text-blue-700 text-base">Rs. {netPayable.toLocaleString()}</span>
                        </div>

                        {paymentStatus === 'JAMA' && (
                            <div className="bg-amber-50 p-3 rounded-lg border border-amber-200 space-y-1">
                                <label className="block text-xs font-bold text-amber-900">Immediate Partial Cash Paid (اگر کچھ رقم نقد دی):</label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    value={naqad}
                                    onChange={e => setNaqad(e.target.value)}
                                    placeholder="0"
                                    className="w-full p-2 border rounded font-bold bg-white text-emerald-700 text-lg"
                                />
                            </div>
                        )}

                        <div className="pt-2 border-t border-slate-300 flex justify-between items-center">
                            <span className="text-base font-bold text-gray-800">
                                {paymentStatus === 'NAQAD' ? 'Paid in Full (نقد ادا شدہ):' : 'Remaining Jama (جمع بقایا):'}
                            </span>
                            <span className="text-xl font-black text-emerald-700">
                                Rs. {paymentStatus === 'NAQAD' ? netPayable.toLocaleString() : remainingJama.toLocaleString()}
                            </span>
                        </div>

                        <button
                            onClick={handleSaveBill}
                            disabled={isSaving}
                            className="w-full mt-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white py-3 rounded-lg font-bold text-base transition shadow-md"
                        >
                            {isSaving ? 'Saving...' : `Save as ${paymentStatus} (محفوظ کریں)`}
                        </button>

                        {lastSavedBill && (
                            <button
                                onClick={() => setPrintData(lastSavedBill)}
                                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-lg font-bold text-base transition shadow-md flex items-center justify-center gap-2"
                            >
                                <span>🖨️ Open Print Preview</span>
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* --- TRADITIONAL KACHA PARCHA PRINT PREVIEW MODAL --- */}
            {printData && (
                <div className="fixed inset-0 bg-black/70 flex justify-center items-start overflow-y-auto p-4 z-50">
                    <div className="bg-white w-[190mm] min-h-[280mm] p-5 shadow-2xl relative text-black font-sans my-4 print:m-0 print:shadow-none print:w-full print:bg-none">

                        <div className="flex justify-between items-center bg-slate-100 p-4 rounded-lg mb-6 border print:hidden z-20 relative">
                            <div>
                                <span className="font-bold text-lg text-slate-800">Traditional Kacha Parcha Preview ({printData.paymentStatus})</span>
                                <p className="text-xs text-gray-500">Structured exactly like traditional Mandi bills.</p>
                            </div>
                            <div className="space-x-3">
                                <button
                                    onClick={() => window.print()}
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2 rounded font-bold shadow"
                                >
                                    Print Bill 🖨️
                                </button>
                                <button
                                    onClick={() => setPrintData(null)}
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
                                    <div><span>Date: </span><span className="font-bold">{printData.date}</span></div>
                                    <div><span>برکر: </span><span className="font-bold">{printData.bizgar}</span></div>
                                    <div dir="rtl"><span>زمیندار: </span><span className="font-bold">{printData.zamindarName}</span></div>
                                </div>
                                <div className="flex py-1 px-2 justify-between bg-gray-50/50">
                                    <div dir="rtl">
                                        <span>قسم: </span>
                                        <span className={`font-bold px-1.5 py-0.5 rounded ${printData.paymentStatus === 'NAQAD' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>
                                            {printData.paymentStatus === 'NAQAD' ? 'نقد (Naqad)' : 'جمع (Jama)'}
                                        </span>
                                    </div>
                                    <div><span>زمیندار کوڈ: </span><span className="font-bold">{printData.zamindarCode}</span></div>
                                    <div dir="rtl"><span>منشی: </span><span className="font-bold">{printData.munsheeName}</span></div>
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
                                    {printData.items.map((item, idx) => (
                                        <tr key={idx} className="h-8">
                                            <td className="p-1.5 border-r border-black">{item.nag || '-'}</td>
                                            <td className="p-1.5 border-r border-black text-right font-bold pr-3" dir="rtl">{item.productName}</td>
                                            <td className="p-1.5 border-r border-black">{item.wazn || '-'}</td>
                                            <td className="p-1.5 border-r border-black">{item.rate || '-'}</td>
                                            <td className="p-1.5 text-right font-bold pl-3">Rs. {printData.totalGross.toLocaleString()}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            <div className="grid grid-cols-2 gap-4 mt-4 items-start">

                                <div className="space-y-3 pt-2">
                                    <div className="border-2 border-black rounded p-2 flex justify-between items-center bg-gray-50/30">
                                        <span className="font-bold text-sm">Total وزن {printData.totalWazn} | نگ {printData.totalNags}</span>
                                        <span className="font-bold text-sm">Total 1</span>
                                    </div>

                                    <div className="border-2 border-black rounded p-2 flex justify-between items-center bg-white shadow-sm">
                                        <span className="font-black text-emerald-700 text-base">Rs. {printData.totalGross.toLocaleString()}</span>
                                        <span className="font-bold text-sm">خام بکری</span>
                                    </div>

                                    <div className="border-2 border-black rounded p-2 flex justify-between items-center bg-white shadow-sm">
                                        <span className="font-black text-red-600 text-base">- Rs. {printData.totalExpenses.toLocaleString()}</span>
                                        <span className="font-bold text-sm">میزان خرچہ</span>
                                    </div>

                                    {printData.isQuarterShareApplied && (
                                        <div className="border-2 border-black rounded p-2 flex justify-between items-center bg-white shadow-sm">
                                            <span className="font-black text-orange-600 text-base">- Rs. {printData.quarterShareAmount.toLocaleString()}</span>
                                            <span className="font-bold text-sm">1/4 حصہ (25%)</span>
                                        </div>
                                    )}

                                    <div className="border-2 border-black rounded p-2 flex justify-between items-center bg-blue-50/50 shadow-sm">
                                        <span className="font-black text-blue-900 text-base">Rs. {printData.netPayable.toLocaleString()}</span>
                                        <span className="font-bold text-sm">صافی بکری</span>
                                    </div>

                                    {printData.paymentStatus === 'NAQAD' ? (
                                        <div className="border-2 border-black rounded p-2 flex justify-between items-center bg-emerald-50 shadow-sm">
                                            <span className="font-black text-emerald-700 text-base">Rs. {printData.netPayable.toLocaleString()}</span>
                                            <span className="font-bold text-sm">مکمل نقد ادا شدہ (Naqad)</span>
                                        </div>
                                    ) : (
                                        <>
                                            {printData.naqad > 0 && (
                                                <div className="border-2 border-black rounded p-2 flex justify-between items-center bg-emerald-50 shadow-sm">
                                                    <span className="font-black text-emerald-700 text-base">- Rs. {printData.naqad.toLocaleString()}</span>
                                                    <span className="font-bold text-sm">نقد ادا شدہ (Naqad)</span>
                                                </div>
                                            )}
                                            <div className="border-2 border-black rounded p-2 flex justify-between items-center bg-amber-50 shadow-sm">
                                                <span className="font-black text-amber-900 text-lg">Rs. {printData.remainingJama.toLocaleString()}</span>
                                                <span className="font-bold text-base">بقایا جمع (Jama)</span>
                                            </div>
                                        </>
                                    )}
                                </div>

                                <div className="border border-black bg-white/70 backdrop-blur-sm text-xs">
                                    <table className="w-full border-collapse">
                                        <tbody>
                                            <tr className="border-b border-black">
                                                <td className="p-1.5 border-r border-black font-bold text-right pr-2">Rs. {printData.commissionAmount.toLocaleString()}</td>
                                                <td className="p-1.5 text-left pl-2 font-medium">کمشن</td>
                                            </tr>
                                            <tr className="border-b border-black">
                                                <td className="p-1.5 border-r border-black font-bold text-right pr-2">Rs. {printData.totalKiraya.toLocaleString()}</td>
                                                <td className="p-1.5 text-left pl-2 font-medium">کرایہ</td>
                                            </tr>
                                            <tr className="border-b border-black">
                                                <td className="p-1.5 border-r border-black font-bold text-right pr-2">Rs. {printData.totalMazdoori.toLocaleString()}</td>
                                                <td className="p-1.5 text-left pl-2 font-medium">مزدوری</td>
                                            </tr>
                                            <tr className="border-b border-black">
                                                <td className="p-1.5 border-r border-black font-bold text-right pr-2">Rs. {printData.totalChundai.toLocaleString()}</td>
                                                <td className="p-1.5 text-left pl-2 font-medium">چنڈائی</td>
                                            </tr>
                                            <tr className="border-b border-black">
                                                <td className="p-1.5 border-r border-black font-bold text-right pr-2">Rs. {printData.bardana.toLocaleString()}</td>
                                                <td className="p-1.5 border-r border-black font-medium">باردانہ</td>
                                            </tr>
                                            <tr className="border-b border-black">
                                                <td className="p-1.5 border-r border-black font-bold text-right pr-2">Rs. {printData.marketFee.toLocaleString()}</td>
                                                <td className="p-1.5 text-left pl-2 font-medium">مارکیٹ فیس</td>
                                            </tr>
                                            <tr className="bg-gray-100/50">
                                                <td className="p-1.5 border-r border-black font-black text-right pr-2">Rs. {printData.totalExpenses.toLocaleString()}</td>
                                                <td className="p-1.5 text-left pl-2 font-bold">میزان</td>
                                            </tr>
                                        </tbody>
                                    </table>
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