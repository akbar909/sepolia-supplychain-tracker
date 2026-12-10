import { useMemo, useState } from 'react';
import { Search, Package, Plus } from 'lucide-react';
import ProductCard from '../components/ProductCard.jsx';
import { STATUS, sameAddress } from '../services/blockchain.js';

export default function Products({ products, wallet, onTrack, onAction, busy, loading, navigate }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [scope, setScope] = useState('all');
  const filtered = useMemo(() => (products || []).filter((product) => {
    const matchesText = [product.name, product.batchNumber, product.id, product.origin].some((value) => value.toLowerCase().includes(query.toLowerCase()));
    const mine = ['manufacturer', 'distributor', 'retailer'].some((role) => sameAddress(wallet.address, product[role]));
    return matchesText && (status === 'all' || product.status === Number(status)) && (scope === 'all' || mine);
  }), [products, query, status, scope, wallet.address]);
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4"><div className="flex rounded-lg border border-slate-200 bg-white p-1">{[['all', 'All products'], ['mine', 'Assigned to me']].map(([value, label]) => <button key={value} onClick={() => setScope(value)} aria-pressed={scope === value} className={`rounded-md px-4 py-2 text-xs font-medium ${scope === value ? 'bg-slate-100 text-slate-900' : 'text-slate-400 hover:text-slate-700'}`}>{label}</button>)}</div><button onClick={() => navigate('register')} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"><Plus size={15} />Register product</button></div>
      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4"><label className="flex min-w-48 flex-1 items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-slate-400"><Search size={16} /><span className="sr-only">Search products</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, batch, origin or ID…" className="w-full bg-transparent text-xs text-slate-700 outline-none placeholder:text-slate-400" /></label><label><span className="sr-only">Filter by status</span><select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-600 outline-blue-500"><option value="all">All statuses</option>{Object.entries(STATUS).map(([id, info]) => <option value={id} key={id}>{info.label}</option>)}</select></label><span className="text-xs text-slate-400">{products === null ? 'Not loaded' : `${filtered.length} product${filtered.length === 1 ? '' : 's'}`}</span></div>
      {filtered.length ? <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{filtered.map((product) => <ProductCard key={product.id} product={product} wallet={wallet} onTrack={onTrack} onAction={onAction} busy={busy} />)}</div> : <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-20 text-center"><Package size={32} strokeWidth={1.4} className="mx-auto text-slate-300" /><h2 className="mt-4 text-sm font-semibold">{loading ? 'Reading products from Sepolia…' : products === null ? 'Connect to load products' : 'No products found'}</h2><p className="mt-2 text-xs text-slate-400">{products === null ? 'Complete the contract setup and connect MetaMask on Sepolia.' : 'Try another filter, or register a new product as the manufacturer.'}</p></div>}
    </div>
  );
}
