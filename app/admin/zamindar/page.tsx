'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';

interface Zamindar {
    id: string;
    zamindar_code: number;
    name_urdu: string;
    region: string;
    balance: number;
}

export default function ZamindarsPage() {
    const [zamindars, setZamindars] = useState<Zamindar[]>([]);
    const [loading, setLoading] = useState(true);

    // Form State
    const [zamindarCode, setZamindarCode] = useState('');
    const [nameEnglish, setNameEnglish] = useState('');
    const [nameUrdu, setNameUrdu] = useState('');
    const [regionEnglish, setRegionEnglish] = useState('');
    const [regionUrdu, setRegionUrdu] = useState('');
    const [balance, setBalance] = useState('0');

    const [isTranslatingName, setIsTranslatingName] = useState(false);
    const [isTranslatingRegion, setIsTranslatingRegion] = useState(false);

    useEffect(() => {
        fetchZamindars();
    }, []);

    // Reusable Translation Fetcher
    async function fetchUrduTranslation(text: string) {
        try {
            const response = await fetch(
                `https://inputtools.google.com/request?text=${encodeURIComponent(text)}&itc=ur-t-i0-und&num=1`
            );
            const data = await response.json();
            if (data[0] === 'SUCCESS') {
                return data[1][0][1][0];
            }
        } catch (error) {
            console.error('Translation failed', error);
        }
        return '';
    }

    // Debounce for Name
    useEffect(() => {
        const delayDebounceFn = setTimeout(async () => {
            if (nameEnglish.trim()) {
                setIsTranslatingName(true);
                const translation = await fetchUrduTranslation(nameEnglish);
                if (translation) setNameUrdu(translation);
                setIsTranslatingName(false);
            } else {
                setNameUrdu('');
            }
        }, 500);
        return () => clearTimeout(delayDebounceFn);
    }, [nameEnglish]);

    // Debounce for Region
    useEffect(() => {
        const delayDebounceFn = setTimeout(async () => {
            if (regionEnglish.trim()) {
                setIsTranslatingRegion(true);
                const translation = await fetchUrduTranslation(regionEnglish);
                if (translation) setRegionUrdu(translation);
                setIsTranslatingRegion(false);
            } else {
                setRegionUrdu('');
            }
        }, 500);
        return () => clearTimeout(delayDebounceFn);
    }, [regionEnglish]);

    async function fetchZamindars() {
        setLoading(true);
        const { data, error } = await supabase
            .from('zamindars')
            .select('*')
            .order('zamindar_code', { ascending: true });

        if (error) {
            alert('Error fetching Zamindars: ' + error.message);
        } else {
            setZamindars(data || []);
        }
        setLoading(false);
    }

    async function handleAddZamindar(e: React.FormEvent) {
        e.preventDefault();
        if (!zamindarCode || !nameUrdu.trim()) {
            alert('Please enter Zamindar Code and wait for Name translation.');
            return;
        }

        const { error } = await supabase.from('zamindars').insert([
            {
                zamindar_code: parseInt(zamindarCode),
                name_urdu: nameUrdu,
                region: regionUrdu || null,
                balance: parseFloat(balance) || 0,
            },
        ]);

        if (error) {
            if (error.code === '23505') {
                alert('Error: This Zamindar Code already exists!');
            } else {
                alert('Error adding Zamindar: ' + error.message);
            }
        } else {
            // Reset Form & Refresh List
            setZamindarCode('');
            setNameEnglish('');
            setNameUrdu('');
            setRegionEnglish('');
            setRegionUrdu('');
            setBalance('0');
            fetchZamindars();
        }
    }

    async function handleDeleteZamindar(id: string) {
        if (!confirm('Are you sure you want to delete this Zamindar?')) return;
        const { error } = await supabase.from('zamindars').delete().eq('id', id);
        if (error) {
            alert('Error deleting Zamindar: ' + error.message);
        } else {
            fetchZamindars();
        }
    }

    return (
        <main className="p-8 max-w-6xl mx-auto space-y-8 font-sans">
            <div className="border-b pb-4">
                <h1 className="text-3xl font-bold">Zamindar Directory (زمیندار ماسٹر)</h1>
                <p className="text-gray-600">Register and manage suppliers, their codes, and opening balances.</p>
            </div>

            <form onSubmit={handleAddZamindar} className="bg-slate-50 p-6 rounded-lg border space-y-6 shadow-sm">
                <h2 className="text-xl font-semibold">Register New Zamindar (نیا زمیندار شامل کریں)</h2>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    {/* Zamindar Code */}
                    <div>
                        <label className="block text-sm font-medium mb-1 text-gray-700">Code (کوڈ)</label>
                        <input
                            type="number"
                            placeholder="e.g. 101"
                            value={zamindarCode}
                            onChange={(e) => setZamindarCode(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 outline-none"
                            required
                        />
                    </div>

                    {/* Opening Balance */}
                    <div>
                        <label className="block text-sm font-medium mb-1 text-gray-700">Opening Balance (Rs.)</label>
                        <input
                            type="number"
                            value={balance}
                            onChange={(e) => setBalance(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                    </div>

                    <div className="md:col-span-2 hidden md:block"></div> {/* Spacer */}

                    {/* Roman English Name */}
                    <div className="md:col-span-2">
                        <label className="block text-sm font-medium mb-1 text-gray-700">Name (Roman English)</label>
                        <input
                            type="text"
                            placeholder="e.g. Haji Muhammad"
                            value={nameEnglish}
                            onChange={(e) => setNameEnglish(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                    </div>

                    {/* Urdu Name */}
                    <div className="md:col-span-2 relative">
                        <label className="block text-sm font-medium mb-1 text-gray-700 text-right">Auto-Generated Name (نام)</label>
                        <input
                            type="text"
                            placeholder="e.g. حاجی محمد"
                            value={nameUrdu}
                            onChange={(e) => setNameUrdu(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded text-right text-lg focus:ring-2 focus:ring-blue-500 outline-none"
                            dir="rtl"
                            required
                        />
                        {isTranslatingName && (
                            <span className="absolute left-3 top-9 text-xs text-blue-600 font-bold animate-pulse">Translating...</span>
                        )}
                    </div>

                    {/* Roman English Region */}
                    <div className="md:col-span-2">
                        <label className="block text-sm font-medium mb-1 text-gray-700">City / Region (Roman English)</label>
                        <input
                            type="text"
                            placeholder="e.g. Mirpur Khas"
                            value={regionEnglish}
                            onChange={(e) => setRegionEnglish(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                    </div>

                    {/* Urdu Region */}
                    <div className="md:col-span-2 relative">
                        <label className="block text-sm font-medium mb-1 text-gray-700 text-right">Auto-Generated City (علاقہ)</label>
                        <input
                            type="text"
                            placeholder="e.g. میرپور خاص"
                            value={regionUrdu}
                            onChange={(e) => setRegionUrdu(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded text-right text-lg focus:ring-2 focus:ring-blue-500 outline-none"
                            dir="rtl"
                        />
                        {isTranslatingRegion && (
                            <span className="absolute left-3 top-9 text-xs text-blue-600 font-bold animate-pulse">Translating...</span>
                        )}
                    </div>
                </div>

                <div className="flex justify-end pt-4">
                    <button
                        type="submit"
                        className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-2.5 rounded-md font-medium transition shadow-sm"
                    >
                        Register Zamindar
                    </button>
                </div>
            </form>

            {/* Zamindars List Table */}
            <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
                <h2 className="text-xl font-semibold p-4 bg-gray-50 border-b">Registered Zamindars</h2>
                {loading ? (
                    <p className="p-4 text-gray-500">Loading directory...</p>
                ) : zamindars.length === 0 ? (
                    <p className="p-4 text-gray-500">No Zamindars registered yet.</p>
                ) : (
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-100 text-xs font-semibold text-gray-600 uppercase border-b">
                                <th className="p-4">Code</th>
                                <th className="p-4 text-right">Name (نام)</th>
                                <th className="p-4 text-right">Region (علاقہ)</th>
                                <th className="p-4">Current Balance</th>
                                <th className="p-4 text-center w-32">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {zamindars.map((z) => (
                                <tr key={z.id} className="hover:bg-slate-50 transition-colors">
                                    <td className="p-4 font-bold text-gray-700">{z.zamindar_code}</td>
                                    <td className="p-4 text-right font-bold text-lg text-gray-800" dir="rtl">{z.name_urdu}</td>
                                    <td className="p-4 text-right text-gray-600 text-lg" dir="rtl">{z.region || '-'}</td>
                                    <td className="p-4 text-blue-600 font-medium">
                                        Rs. {z.balance.toLocaleString()}
                                    </td>
                                    <td className="p-4 text-center">
                                        {/* View Ledger Button */}
                                        <Link
                                            href={`/admin/zamindar/${z.id}/ledger`}
                                            className="bg-blue-50 hover:bg-blue-100 text-blue-700 px-3 py-1.5 rounded text-xs font-bold transition border border-blue-200 inline-block"
                                        >
                                            📊 View Ledger (کھاتہ)
                                        </Link>
                                        <button
                                            onClick={() => handleDeleteZamindar(z.id)}
                                            className="text-red-600 hover:text-red-800 text-sm font-semibold px-3 py-1 rounded border border-transparent hover:border-red-200 hover:bg-red-50 transition"
                                        >
                                            Delete
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </main>
    );
}