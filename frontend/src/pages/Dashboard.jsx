import { Package, Truck, CircleCheck, ArrowUpRight, Plus, Wallet, ArrowRight, Blocks, ScanLine } from 'lucide-react';
import ProductCard from '../components/ProductCard.jsx';
import { STATUS, shortAddress, sameAddress } from '../services/blockchain.js';

export default function Dashboard({ products, wallet, manufacturer, navigate, onTrack, onAction, busy, loading, setupError }) {
  const loaded = products !== null;
  const counts = [1, 2, 3, 4].map((status) => products?.filter((product) => product.status === status).length ?? null);
  const stats = [
    { label: 'Total products', value: products?.length, icon: Package, color: 'bg-blue-50 text-blue-600', caption: 'Registered on the blockchain' },
    { label: 'In transit', value: loaded ? counts[1] + counts[2] : null, icon: Truck, color: 'bg-violet-50 text-violet-600', caption: 'With distributor or en route' },
    { label: 'Delivered', value: counts[3], icon: CircleCheck, color: 'bg-emerald-50 text-emerald-600', caption: 'Confirmed by the retailer' },
  ];
  return (
    <div className="space-y-7">
      <section className="relative overflow-hidden rounded-2xl bg-slate-900 px-6 py-8 text-white sm:px-8">
        <div className="relative z-10 max-w-lg"><p className="mb-3 flex items-center gap-2 text-[10px] font-medium tracking-[0.16em] text-blue-300 uppercase"><span className="size-1.5 rounded-full bg-blue-400" />Transparency at every step</p><h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Every product has a story.<br /><span className="text-slate-400">Follow it on the blockchain.</span></h2><p className="mt-4 max-w-md text-sm leading-6 text-slate-400">From origin to final delivery, one shared record for your entire supply chain.</p><button onClick={() => navigate(sameAddress(wallet.address, manufacturer) ? 'register' : 'track')} className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold hover:bg-blue-500">{sameAddress(wallet.address, manufacturer) ? <><Plus size={15} />Register a product</> : <><ScanLine size={15} />Track a product</>}<ArrowUpRight size={14} /></button></div>
        <Blocks size={170} strokeWidth={0.7} className="absolute -right-8 bottom-0 text-slate-700 sm:right-8" aria-hidden="true" />
      </section>
      <section aria-label="Product statistics" className="grid gap-4 sm:grid-cols-3">
        {stats.map(({ label, value, icon: Icon, color, caption }) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><p className="text-xs font-medium text-slate-500">{label}</p><span className={`flex size-9 items-center justify-center rounded-lg ${color}`}><Icon size={18} /></span></div><p className="mt-3 text-3xl font-semibold tracking-tight">{value == null ? '—' : value.toLocaleString()}</p><p className="mt-2 text-[11px] text-slate-400">{caption}</p></div>)}
      </section>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_280px]">
        <section><div className="mb-4 flex items-center justify-between"><div><h2 className="text-base font-semibold">Recent products</h2><p className="mt-1 text-xs text-slate-400">The latest additions to your supply chain</p></div><button onClick={() => navigate('products')} className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800">View all <ArrowRight size={14} /></button></div>
          {products?.length ? <div className="grid gap-4 sm:grid-cols-2">{products.slice(0, 4).map((product) => <ProductCard key={product.id} product={product} wallet={wallet} onTrack={onTrack} onAction={onAction} busy={busy} />)}</div> : <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center"><Package size={30} strokeWidth={1.3} className="mb-4 text-slate-300" /><h3 className="text-sm font-semibold">{loading ? 'Reading the blockchain…' : loaded ? 'Your supply chain starts here' : 'Ready for your first connection'}</h3><p className="mt-2 max-w-xs text-xs leading-5 text-slate-400">{loaded ? 'Register your first product with the manufacturer wallet to begin its journey.' : setupError ? 'Complete the contract setup, then connect MetaMask to load your products.' : 'Connect your wallet on Sepolia to view your registered products.'}</p><button onClick={() => navigate(loaded ? 'register' : 'wallet')} className="mt-5 text-xs font-semibold text-blue-600 hover:underline">{loaded ? 'Register product' : 'Wallet setup'} <ArrowRight size={13} className="inline" /></button></div>}
        </section>
        <aside className="space-y-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5"><div className="flex items-center gap-2"><Wallet size={17} className="text-slate-400" /><h2 className="text-sm font-semibold">Connected wallet</h2></div><p className="mt-5 font-mono text-sm">{shortAddress(wallet.address)}</p><p className="mt-2 text-[11px] text-slate-400">{wallet.balance !== '' ? `${Number(wallet.balance).toFixed(5)} Sepolia ETH` : 'Connect on Sepolia to view balance'}</p><button onClick={() => navigate('wallet')} className="mt-5 flex items-center gap-1 text-xs font-semibold text-blue-600">Manage wallet <ArrowUpRight size={13} /></button></section>
          <section className="rounded-xl border border-slate-200 bg-white p-5"><h2 className="text-sm font-semibold">Supply chain stages</h2><div className="mt-5 space-y-5">{[1, 2, 3, 4].map((status) => <div key={status} className="flex items-center gap-3"><span className="flex size-6 items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-500">0{status}</span><span className="flex-1 text-xs text-slate-500">{STATUS[status].label}</span><span className="text-sm font-semibold">{counts[status - 1] ?? '—'}</span></div>)}</div></section>
        </aside>
      </div>
    </div>
  );
}
