'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';

interface Zamindar {
  id: string;
  zamindar_code: number;
  name_urdu: string;
  region: string;
  balance: number;
}

interface LedgerTransaction {
  id: string;
  date: string;
  type: 'BILL' | 'PAYMENT';
  referenceNumber: string;
  paymentStatus?: 'JAMA' | 'NAQAD';
  netAmount: number;
  paidAmount: number;
  debit: number;  
  credit: number; 
  description: string;
}

export default function ZamindarLedgerPage() {
  const params = useParams();
  const zamindarId = params.id as string;

  const [zamindar, setZamindar] = useState<Zamindar | null>(null);
  const [transactions, setTransactions] = useState<LedgerTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  // Payment Modal State
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (zamindarId) {
      fetchLedgerData();
    }
  }, [zamindarId]);

  async function fetchLedgerData() {
    setLoading(true);
    try {
      // 1. Fetch Zamindar Profile
      const { data: zamData, error: zamErr } = await supabase
        .from('zamindars')
        .select('*')
        .eq('id', zamindarId)
        .single();

      if (zamErr) throw zamErr;
      setZamindar(zamData);

      // 2. Fetch Bills for this Zamindar
      const { data: billsData, error: billsErr } = await supabase
        .from('bills')
        .select('id, bill_number, created_at, net_payable, true_net_payable, naqad, payment_status')
        .eq('zamindar_id', zamindarId)
        .order('created_at', { ascending: true });

      if (billsErr) {
        console.error('Bills fetch error:', billsErr.message);
      }

      // 3. Fetch Payouts made to this Zamindar
      const { data: payData, error: payErr } = await supabase
        .from('zamindar_payments')
        .select('*')
        .eq('zamindar_id', zamindarId)
        .order('created_at', { ascending: true });

      if (payErr) {
        console.error('Payments fetch error:', payErr.message);
      }

      const combined: LedgerTransaction[] = [];

      billsData?.forEach((b) => {
        const trueNet = b.true_net_payable ?? b.net_payable ?? 0;
        const isNaqad = b.payment_status === 'NAQAD';
        
        const paidAmt = isNaqad ? trueNet : (b.naqad || 0);
        
        // If Naqad, full amount is paid so it doesn't add to khata debit. If Jama, remaining amount adds to debit.
        const debitVal = isNaqad ? 0 : (trueNet - paidAmt);
        const creditVal = 0;

        combined.push({
          id: b.id,
          date: b.created_at,
          type: 'BILL',
          referenceNumber: `Bill #${b.bill_number}`,
          paymentStatus: b.payment_status || 'JAMA',
          netAmount: trueNet,
          paidAmount: paidAmt,
          debit: debitVal,
          credit: creditVal,
          description: isNaqad ? 'Naqad Bill (Paid)' : 'Jama Bill (Credit Kept)',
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
          description: p.notes ? `Payment (${p.payment_method}) - ${p.notes}` : `Payment (${p.payment_method})`,
        });
      });

      combined.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      setTransactions(combined);
    } catch (error: any) {
      console.error('Error loading ledger:', error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    const amountNum = parseFloat(paymentAmount);
    if (!amountNum || amountNum <= 0) return alert('Please enter a valid payment amount.');

    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('zamindar_payments').insert([
        {
          zamindar_id: zamindarId,
          amount: amountNum,
          payment_method: paymentMethod,
          notes: paymentNotes || null,
        }
      ]);

      if (error) throw error;

      alert('Payment recorded successfully!');
      setShowPaymentModal(false);
      setPaymentAmount('');
      setPaymentNotes('');
      fetchLedgerData();
    } catch (error: any) {
      alert('Error recording payment: ' + error.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  let runningBalance = 0;
  const ledgerWithBalance = transactions.map((tx) => {
    runningBalance = runningBalance + tx.debit - tx.credit;
    return { ...tx, balance: runningBalance };
  });

  const totalDebit = transactions.reduce((sum, tx) => sum + tx.debit, 0);
  const totalCredit = transactions.reduce((sum, tx) => sum + tx.credit, 0);

  return (
    <main className="p-8 max-w-7xl mx-auto space-y-6 font-sans">
      
      <div className="flex justify-between items-end border-b pb-4">
        <div>
          <h1 className="text-3xl font-bold">Zamindar Ledger (زمیندار کھاتہ)</h1>
          <p className="text-gray-600">Financial statement, transaction history, and account balance report.</p>
        </div>
        <div className="space-x-3">
          <button 
            onClick={() => setShowPaymentModal(true)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-lg font-bold shadow transition"
          >
            + Record Payout (رقم ادا کریں)
          </button>
          <button 
            onClick={() => window.print()}
            className="bg-slate-800 hover:bg-slate-900 text-white px-5 py-2.5 rounded-lg font-bold shadow transition print:hidden"
          >
            🖨️ Print Statement
          </button>
        </div>
      </div>

      {zamindar && (
        <div className="bg-white p-6 rounded-lg border shadow-sm grid grid-cols-1 md:grid-cols-4 gap-6">
          <div>
            <span className="text-xs text-gray-500 uppercase font-bold">Zamindar Name</span>
            <h2 className="text-xl font-bold text-slate-800" dir="rtl">{zamindar.name_urdu}</h2>
          </div>
          <div>
            <span className="text-xs text-gray-500 uppercase font-bold">Zamindar Code</span>
            <p className="text-xl font-bold text-slate-800">#{zamindar.zamindar_code}</p>
          </div>
          <div>
            <span className="text-xs text-gray-500 uppercase font-bold">Region (علاقہ)</span>
            <p className="text-xl font-bold text-slate-800">{zamindar.region || '-'}</p>
          </div>
          <div className="bg-blue-50 p-4 rounded-lg border border-blue-200 flex flex-col justify-center">
            <span className="text-xs text-blue-800 uppercase font-bold">Current Balance Due (واجب الادا)</span>
            <p className="text-2xl font-black text-blue-900">
              Rs. {runningBalance.toLocaleString()}
            </p>
          </div>
        </div>
      )}

      <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
        {loading ? (
          <p className="p-6 text-gray-500">Loading account ledger...</p>
        ) : ledgerWithBalance.length === 0 ? (
          <p className="p-6 text-gray-500">No transactions recorded for this Zamindar yet.</p>
        ) : (
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-800 text-white text-xs uppercase font-semibold">
                <th className="p-4">Date & Time</th>
                <th className="p-4">Bill / Ref</th>
                <th className="p-4 text-center">Status (قسم)</th>
                <th className="p-4 text-right">Net Amount (Saafi)</th>
                <th className="p-4 text-right">Amount Paid (Paid)</th>
                <th className="p-4 text-right">Balance Due</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {ledgerWithBalance.map((tx) => {
                const formattedDate = new Date(tx.date).toLocaleDateString('en-GB');
                const formattedTime = new Date(tx.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                const isNaqad = tx.paymentStatus === 'NAQAD';

                return (
                  <tr key={tx.id} className="hover:bg-slate-50 transition">
                    <td className="p-4 text-gray-600">{formattedDate} <span className="text-xs text-gray-400">({formattedTime})</span></td>
                    <td className="p-4 font-bold text-slate-800">{tx.referenceNumber}</td>
                    <td className="p-4 text-center">
                      {tx.type === 'BILL' ? (
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${isNaqad ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>
                          {isNaqad ? '💵 Naqad' : '📁 Jama'}
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
                          Payout
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-right font-bold text-emerald-700">
                      {tx.netAmount > 0 ? `Rs. ${tx.netAmount.toLocaleString()}` : '-'}
                    </td>
                    <td className="p-4 text-right font-bold text-red-600">
                      {tx.paidAmount > 0 ? `Rs. ${tx.paidAmount.toLocaleString()}` : '-'}
                    </td>
                    <td className="p-4 text-right font-black text-slate-900 bg-slate-50/50">
                      Rs. {tx.balance.toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 font-bold border-t-2 border-slate-300">
                <td colSpan={3} className="p-4 text-right">Total Summary:</td>
                <td className="p-4 text-right text-emerald-700">Rs. {totalDebit.toLocaleString()}</td>
                <td className="p-4 text-right text-red-600">Rs. {totalCredit.toLocaleString()}</td>
                <td className="p-4 text-right text-blue-900 text-base">Rs. {runningBalance.toLocaleString()}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>

      {showPaymentModal && (
        <div className="fixed inset-0 bg-black/60 flex justify-center items-center p-4 z-50">
          <div className="bg-white w-full max-w-md p-6 rounded-xl shadow-2xl space-y-4">
            <h3 className="text-xl font-bold border-b pb-2">Record Payout to Zamindar (رقم کی ادائیگی)</h3>
            
            <form onSubmit={handleRecordPayment} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1 text-gray-700">Amount (رقم)</label>
                <input 
                  type="text" 
                  inputMode="numeric"
                  placeholder="e.g. 50000"
                  value={paymentAmount}
                  onChange={e => setPaymentAmount(e.target.value)}
                  className="w-full p-2.5 border rounded-lg focus:ring-2 focus:ring-blue-500 font-bold text-lg"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1 text-gray-700">Payment Method (طریقہ ادائیگی)</label>
                <select 
                  value={paymentMethod}
                  onChange={e => setPaymentMethod(e.target.value)}
                  className="w-full p-2.5 border rounded-lg bg-white"
                >
                  <option value="Cash">Cash (نقد)</option>
                  <option value="Bank Transfer">Bank Transfer (بینک ٹرانسفر)</option>
                  <option value="Cheque">Cheque (چیک)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1 text-gray-700">Notes / Remarks (تفصیل)</label>
                <input 
                  type="text" 
                  placeholder="e.g. Paid via online banking or cash in office"
                  value={paymentNotes}
                  onChange={e => setPaymentNotes(e.target.value)}
                  className="w-full p-2.5 border rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button 
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="bg-gray-300 hover:bg-gray-400 text-slate-800 px-4 py-2 rounded-lg font-bold"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-bold shadow"
                >
                  {isSubmitting ? 'Saving...' : 'Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </main>
  );
}