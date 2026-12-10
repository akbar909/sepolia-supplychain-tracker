import { useState } from 'react';
import { PackagePlus, ArrowRight, LoaderCircle, Info, CheckCircle2 } from 'lucide-react';
import { sameAddress, validWallet } from '../services/blockchain.js';

const emptyForm = { name: '', batchNumber: '', origin: '', distributor: '', retailer: '' };
const inputClasses = 'mt-2 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none placeholder:text-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50';

export default function RegisterProduct({ wallet, manufacturer, onAction, busy, canWrite, onTrack }) {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [createdId, setCreatedId] = useState('');
  const isManufacturer = sameAddress(wallet.address, manufacturer);

  async function submit(event) {
    event.preventDefault();
    setError(''); setCreatedId('');
    const data = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()]));
    for (const [key, max, label] of [['name', 120, 'Product name'], ['batchNumber', 80, 'Batch number'], ['origin', 160, 'Origin']]) {
      if (!data[key] || new TextEncoder().encode(data[key]).length > max) {
        setError(`${label} is required and must be at most ${max} UTF-8 bytes.`); return;
      }
    }
    if (!validWallet(data.distributor) || !validWallet(data.retailer)) { setError('Enter valid, non-zero Ethereum wallet addresses for the distributor and retailer.'); return; }
    const result = await onAction('createProduct', [data.name, data.batchNumber, data.origin, data.distributor, data.retailer]);
    if (result) { setCreatedId(result.productId); setForm(emptyForm); }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-3">
      <section className="rounded-2xl border border-slate-200 bg-white lg:col-span-2">
        <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-5"><span className="flex size-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600"><PackagePlus size={20} /></span><div><h2 className="text-base font-semibold">Product information</h2><p className="mt-1 text-xs text-slate-400">Create a permanent record on Sepolia.</p></div></div>
        <form onSubmit={submit} className="p-6">
          {!isManufacturer && <p className="mb-6 rounded-lg bg-amber-50 p-4 text-xs leading-5 text-amber-800">Connect the contract deployer’s wallet on Sepolia. Only the manufacturer can register products.</p>}
          <fieldset disabled={busy || !isManufacturer || !canWrite} className="space-y-5">
            <label className="block text-xs font-medium text-slate-600" htmlFor="product-name">Product name<input id="product-name" required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Organic Arabica Coffee" className={inputClasses} /></label>
            <div className="grid gap-5 sm:grid-cols-2"><label htmlFor="batch-number" className="block text-xs font-medium text-slate-600">Batch number<input id="batch-number" required maxLength={80} value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })} placeholder="e.g. BATCH-001" className={inputClasses} /></label><label htmlFor="origin" className="block text-xs font-medium text-slate-600">Origin<input id="origin" required maxLength={160} value={form.origin} onChange={(e) => setForm({ ...form, origin: e.target.value })} placeholder="e.g. Lahore, Pakistan" className={inputClasses} /></label></div>
            <div className="border-t border-slate-100 pt-5"><h3 className="text-sm font-semibold">Assign your supply chain</h3><p className="mt-1 mb-5 text-xs text-slate-400">These wallets will approve the next steps.</p><label htmlFor="distributor-wallet" className="block text-xs font-medium text-slate-600">Distributor wallet<input id="distributor-wallet" required spellCheck={false} autoComplete="off" value={form.distributor} onChange={(e) => setForm({ ...form, distributor: e.target.value })} placeholder="0x…" className={`${inputClasses} font-mono`} /></label><label htmlFor="retailer-wallet" className="mt-5 block text-xs font-medium text-slate-600">Retailer wallet<input id="retailer-wallet" required spellCheck={false} autoComplete="off" value={form.retailer} onChange={(e) => setForm({ ...form, retailer: e.target.value })} placeholder="0x…" className={`${inputClasses} font-mono`} /></label></div>
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-6"><span className="text-[11px] text-slate-400">A Sepolia gas fee applies.</span><button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{busy ? <LoaderCircle size={15} className="animate-spin" /> : <PackagePlus size={15} />}{busy ? 'Transaction in progress…' : 'Register product'}<ArrowRight size={14} /></button></div>
          </fieldset>
          {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</p>}
          {createdId && <div role="status" className="mt-5 flex flex-wrap items-center gap-2 rounded-lg bg-emerald-50 p-4 text-xs text-emerald-800"><CheckCircle2 size={16} />Product #{createdId} confirmed on Sepolia.<button type="button" onClick={() => onTrack(createdId)} className="font-semibold underline">Track product</button></div>}
        </form>
      </section>
      <aside className="rounded-2xl border border-blue-100 bg-blue-50/60 p-6"><Info size={21} className="text-blue-600" /><h3 className="mt-4 text-sm font-semibold">Before you register</h3><p className="mt-3 text-xs leading-6 text-slate-500">Check the product details and both wallet addresses carefully. Product records and role assignments cannot be edited after registration.</p><ol className="mt-5 space-y-4 text-xs text-slate-600">{['Enter the product details.', 'Assign distributor and retailer wallets.', 'Approve the transaction in MetaMask.', 'Wait for a confirmed receipt.'].map((text, index) => <li key={text} className="flex gap-3"><span className="font-semibold text-blue-500">0{index + 1}</span>{text}</li>)}</ol></aside>
    </div>
  );
}
