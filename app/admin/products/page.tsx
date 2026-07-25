'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';

interface Product {
    id: string;
    name_urdu: string;
}

export default function ProductsPage() {
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);

    // Form State
    const [nameEnglish, setNameEnglish] = useState('');
    const [nameUrdu, setNameUrdu] = useState('');
    const [isTranslating, setIsTranslating] = useState(false);

    useEffect(() => {
        fetchProducts();
    }, []);

    // Auto-Translation Debounce Effect
    useEffect(() => {
        const delayDebounceFn = setTimeout(() => {
            if (nameEnglish.trim()) {
                translateToUrdu(nameEnglish);
            } else {
                setNameUrdu('');
            }
        }, 500); // Waits 500ms after you stop typing to fetch translation

        return () => clearTimeout(delayDebounceFn);
    }, [nameEnglish]);

    async function fetchProducts() {
        setLoading(true);
        const { data, error } = await supabase
            .from('products')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            alert('Error fetching products: ' + error.message);
        } else {
            setProducts(data || []);
        }
        setLoading(false);
    }

    async function translateToUrdu(text: string) {
        setIsTranslating(true);
        try {
            // Using Google Input Tools API for Roman to Urdu Transliteration
            const response = await fetch(
                `https://inputtools.google.com/request?text=${encodeURIComponent(text)}&itc=ur-t-i0-und&num=1`
            );
            const data = await response.json();

            if (data[0] === 'SUCCESS') {
                const translatedText = data[1][0][1][0];
                setNameUrdu(translatedText);
            }
        } catch (error) {
            console.error('Translation failed', error);
        } finally {
            setIsTranslating(false);
        }
    }

    async function handleAddProduct(e: React.FormEvent) {
        e.preventDefault();
        if (!nameUrdu.trim()) {
            alert('Please wait for the Urdu translation or enter it manually.');
            return;
        }

        const { error } = await supabase.from('products').insert([{ name_urdu: nameUrdu }]);

        if (error) {
            alert('Error adding product: ' + error.message);
        } else {
            // Reset form on success
            setNameEnglish('');
            setNameUrdu('');
            fetchProducts();
        }
    }

    async function handleDeleteProduct(id: string) {
        if (!confirm('Are you sure you want to delete this product?')) return;
        const { error } = await supabase.from('products').delete().eq('id', id);
        if (error) {
            alert('Error deleting product: ' + error.message);
        } else {
            fetchProducts();
        }
    }

    return (
        <main className="p-8 max-w-5xl mx-auto space-y-8 font-sans">
            <div className="border-b pb-4">
                <h1 className="text-3xl font-bold">Product Directory (جنس ماسٹر)</h1>
                <p className="text-gray-600">Manage your list of products with smart Roman-Urdu transliteration.</p>
            </div>

            {/* Add Product Form */}
            <form onSubmit={handleAddProduct} className="bg-slate-50 p-6 rounded-lg border space-y-4 shadow-sm">
                <h2 className="text-xl font-semibold">Add New Product (نیا جنس شامل کریں)</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">

                    {/* English Input */}
                    <div>
                        <label className="block text-sm font-medium mb-1 text-gray-700">Type in Roman English</label>
                        <input
                            type="text"
                            placeholder="e.g. tamatar, piyaz, bhindi..."
                            value={nameEnglish}
                            onChange={(e) => setNameEnglish(e.target.value)}
                            className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        />
                        <p className="text-xs text-gray-500 mt-1">Pauses typing for 0.5s to auto-translate.</p>
                    </div>

                    {/* Urdu Input (Auto-filled but editable) */}
                    <div className="relative">
                        <label className="block text-sm font-medium mb-1 text-gray-700 text-right">Auto-Generated Urdu</label>
                        <input
                            type="text"
                            placeholder="e.g. ٹماٹر"
                            value={nameUrdu}
                            onChange={(e) => setNameUrdu(e.target.value)}
                            className="w-full p-3 border border-gray-300 rounded-md text-right text-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                            dir="rtl"
                            required
                        />
                        {isTranslating && (
                            <span className="absolute left-3 top-10 text-xs text-emerald-600 font-bold animate-pulse">
                                Translating...
                            </span>
                        )}
                    </div>

                </div>

                <div className="flex justify-end pt-2">
                    <button
                        type="submit"
                        className="bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-2.5 rounded-md font-medium transition shadow-sm"
                    >
                        Add Product
                    </button>
                </div>
            </form>

            {/* Products List */}
            <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
                <h2 className="text-xl font-semibold p-4 bg-gray-50 border-b">Configured Products</h2>
                {loading ? (
                    <p className="p-4 text-gray-500">Loading products...</p>
                ) : products.length === 0 ? (
                    <p className="p-4 text-gray-500">No products configured yet.</p>
                ) : (
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-100 text-xs font-semibold text-gray-600 uppercase border-b">
                                <th className="p-4 text-right">جنس (Urdu Name)</th>
                                <th className="p-4 text-center w-32">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {products.map((p) => (
                                <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                                    <td className="p-4 text-right font-bold text-xl text-gray-800" dir="rtl">{p.name_urdu}</td>
                                    <td className="p-4 text-center">
                                        <button
                                            onClick={() => handleDeleteProduct(p.id)}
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