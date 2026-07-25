'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';

interface Munshee {
    id: string;
    name_urdu: string;
    phone: string;
}

export default function MunsheesPage() {
    const [munshees, setMunshees] = useState<Munshee[]>([]);
    const [loading, setLoading] = useState(true);

    // Form State
    const [nameEnglish, setNameEnglish] = useState('');
    const [nameUrdu, setNameUrdu] = useState('');
    const [phone, setPhone] = useState('');
    const [isTranslating, setIsTranslating] = useState(false);

    useEffect(() => {
        fetchMunshees();
    }, []);

    // Auto-Translation Debounce
    useEffect(() => {
        const delayDebounceFn = setTimeout(async () => {
            if (nameEnglish.trim()) {
                setIsTranslating(true);
                try {
                    const response = await fetch(
                        `https://inputtools.google.com/request?text=${encodeURIComponent(nameEnglish)}&itc=ur-t-i0-und&num=1`
                    );
                    const data = await response.json();
                    if (data[0] === 'SUCCESS') {
                        setNameUrdu(data[1][0][1][0]);
                    }
                } catch (error) {
                    console.error('Translation failed', error);
                } finally {
                    setIsTranslating(false);
                }
            } else {
                setNameUrdu('');
            }
        }, 500);
        return () => clearTimeout(delayDebounceFn);
    }, [nameEnglish]);

    async function fetchMunshees() {
        setLoading(true);
        const { data, error } = await supabase
            .from('munshees')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            alert('Error fetching Munshees: ' + error.message);
        } else {
            setMunshees(data || []);
        }
        setLoading(false);
    }

    async function handleAddMunshee(e: React.FormEvent) {
        e.preventDefault();
        if (!nameUrdu.trim()) {
            alert('Please enter a Munshee name.');
            return;
        }

        const { error } = await supabase.from('munshees').insert([
            { name_urdu: nameUrdu, phone: phone || null }
        ]);

        if (error) {
            alert('Error adding Munshee: ' + error.message);
        } else {
            setNameEnglish('');
            setNameUrdu('');
            setPhone('');
            fetchMunshees();
        }
    }

    async function handleDeleteMunshee(id: string) {
        if (!confirm('Are you sure you want to delete this Munshee?')) return;
        const { error } = await supabase.from('munshees').delete().eq('id', id);
        if (error) {
            alert('Error deleting Munshee: ' + error.message);
        } else {
            fetchMunshees();
        }
    }

    return (
        <main className="p-8 max-w-5xl mx-auto space-y-8 font-sans">
            <div className="border-b pb-4">
                <h1 className="text-3xl font-bold">Munshee Directory (منشی ماسٹر)</h1>
                <p className="text-gray-600">Manage supply agents and tracking personnel.</p>
            </div>

            <form onSubmit={handleAddMunshee} className="bg-slate-50 p-6 rounded-lg border space-y-4 shadow-sm">
                <h2 className="text-xl font-semibold">Register New Munshee (نیا منشی شامل کریں)</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                        <label className="block text-sm font-medium mb-1 text-gray-700">Name (Roman English)</label>
                        <input
                            type="text"
                            placeholder="e.g. Akbar Ali"
                            value={nameEnglish}
                            onChange={(e) => setNameEnglish(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                    </div>

                    <div className="relative">
                        <label className="block text-sm font-medium mb-1 text-gray-700 text-right">Auto-Generated Urdu Name</label>
                        <input
                            type="text"
                            placeholder="e.g. اکبر علی"
                            value={nameUrdu}
                            onChange={(e) => setNameUrdu(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded text-right text-lg focus:ring-2 focus:ring-blue-500 outline-none"
                            dir="rtl"
                            required
                        />
                        {isTranslating && (
                            <span className="absolute left-3 top-9 text-xs text-blue-600 font-bold animate-pulse">Translating...</span>
                        )}
                    </div>

                    <div>
                        <label className="block text-sm font-medium mb-1 text-gray-700">Phone Number (فون نمبر)</label>
                        <input
                            type="text"
                            placeholder="e.g. 0300-1234567"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                    </div>
                </div>

                <div className="flex justify-end pt-2">
                    <button
                        type="submit"
                        className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-2.5 rounded-md font-medium transition shadow-sm"
                    >
                        Register Munshee
                    </button>
                </div>
            </form>

            <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
                <h2 className="text-xl font-semibold p-4 bg-gray-50 border-b">Registered Munshees</h2>
                {loading ? (
                    <p className="p-4 text-gray-500">Loading directory...</p>
                ) : munshees.length === 0 ? (
                    <p className="p-4 text-gray-500">No Munshees registered yet.</p>
                ) : (
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-100 text-xs font-semibold text-gray-600 uppercase border-b">
                                <th className="p-4 text-right">Name (نام)</th>
                                <th className="p-4">Phone</th>
                                <th className="p-4 text-center w-32">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {munshees.map((m) => (
                                <tr key={m.id} className="hover:bg-slate-50 transition-colors">
                                    <td className="p-4 text-right font-bold text-lg text-gray-800" dir="rtl">{m.name_urdu}</td>
                                    <td className="p-4 text-gray-600">{m.phone || '-'}</td>
                                    <td className="p-4 text-center">
                                        <button
                                            onClick={() => handleDeleteMunshee(m.id)}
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