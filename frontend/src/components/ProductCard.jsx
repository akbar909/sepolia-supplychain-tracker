import { useState } from 'react';
import { Package, ArrowUpRight, MapPin, ChevronDown, LoaderCircle } from 'lucide-react';
import { STATUS, sameAddress, shortAddress, dateTime } from '../services/blockchain.js';
import { EXPLORER } from '../config/contract.js';

export function StatusBadge({ status }) {
  const info = STATUS[status];
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset ${info.classes}`}><span className="size-1 rounded-full bg-current" />{info.label}</span>;
}

export default function ProductCard({ product, wallet, onTrack, onAction, busy, showDetails = false }) {
  const [expanded, setExpanded] = useState(showDetails);
  let action;
  if (sameAddress(wallet.address, product.distributor)) {
    if (product.status === 1) action = ['receiveProduct', 'Confirm receipt'];
    if (product.status === 2) action = ['shipProduct', 'Ship to retailer'];
  }
  if (sameAddress(wallet.address, product.retailer) && product.status === 3) action = ['confirmDelivery', 'Confirm delivery'];
  return (
    <article className="overflow-hidden rounded-xl border border-slate-200 bg-white transition-shadow hover:shadow-sm">
      <div className="p-5">
        <div className="flex items-start justify-between gap-3"><span className="flex size-10 items-center justify-center rounded-lg bg-slate-50 text-slate-500"><Package size={21} strokeWidth={1.7} /></span><StatusBadge status={product.status} /></div>
        <p className="mt-5 text-[10px] font-semibold tracking-[0.12em] text-slate-400 uppercase">Product #{product.id}</p>
        <h3 className="mt-1 truncate text-base font-semibold" title={product.name}>{product.name}</h3>
        <p className="mt-1 truncate text-xs text-slate-500">Batch {product.batchNumber}</p>
        <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500"><MapPin size={13} className="shrink-0" /><span className="truncate">{product.origin}</span></p>
        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4"><span className="text-[11px] text-slate-400">{dateTime(product.createdAt)}</span><button onClick={() => setExpanded(!expanded)} aria-expanded={expanded} className="flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-blue-600">Details <ChevronDown size={13} className={expanded ? 'rotate-180' : ''} /></button></div>
        {expanded && <dl className="mt-4 space-y-3 rounded-lg bg-slate-50 p-3">{['manufacturer', 'distributor', 'retailer'].map((role) => <div key={role}><dt className="text-[10px] font-medium text-slate-400 capitalize">{role}</dt><dd className="mt-1 break-all font-mono text-[11px]"><a href={`${EXPLORER}/address/${product[role]}`} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">{product[role]}</a></dd></div>)}</dl>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
        <button onClick={() => onTrack(product.id)} className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800">Track journey <ArrowUpRight size={14} /></button>
        {action && <button disabled={busy} onClick={() => onAction(action[0], [product.id])} className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{busy && <LoaderCircle size={12} className="animate-spin" />}{action[1]}</button>}
        {!action && product.status < 4 && <span title={product.status < 3 ? product.distributor : product.retailer} className="text-[10px] text-slate-400">Next: {shortAddress(product.status < 3 ? product.distributor : product.retailer)}</span>}
      </div>
    </article>
  );
}
