import { useEffect, useRef, useState } from 'react';
import { Search, ScanLine, LoaderCircle, AlertCircle, Blocks, RefreshCw } from 'lucide-react';
import { fetchProduct, parseHistory, errorMessage, validateProductId } from '../services/blockchain.js';
import { fetchHistory } from '../services/api.js';
import ProductCard from '../components/ProductCard.jsx';
import StatusTimeline from '../components/StatusTimeline.jsx';

export default function TrackProduct({ requestedId, wallet, onAction, busy, canRead, revision }) {
  const [query, setQuery] = useState(requestedId || '');
  const [result, setResult] = useState(null);
  const [events, setEvents] = useState(null);
  const [error, setError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(null);
  const controller = useRef(null);
  const selectedId = useRef(requestedId || '');
  const previousRequestedId = useRef(requestedId);

  async function search(id) {
    selectedId.current = id;
    controller.current?.abort();
    const abort = new AbortController(); controller.current = abort;
    setError(''); setHistoryError(''); setResult(null); setEvents(null); setProgress(null);
    try { validateProductId(id); } catch (error) { setError(error.message); setLoading(false); return; }
    setLoading(true);
    try {
      const snapshot = await fetchProduct(id);
      if (abort.signal.aborted) return;
      setResult(snapshot.product);
      try {
        const logs = await fetchHistory(id, snapshot.blockNumber, abort.signal, setProgress);
        if (!abort.signal.aborted) setEvents(parseHistory(logs, snapshot.product));
      } catch (error) { if (!abort.signal.aborted) setHistoryError(errorMessage(error)); }
    } catch (error) { if (!abort.signal.aborted) setError(errorMessage(error)); }
    finally { if (!abort.signal.aborted) setLoading(false); }
  }

  useEffect(() => {
    if (requestedId !== previousRequestedId.current) {
      selectedId.current = requestedId;
      setQuery(requestedId);
      previousRequestedId.current = requestedId;
    }
    setResult(null); setEvents(null); setLoading(false); setError(''); setHistoryError('');
    if (selectedId.current && canRead) search(selectedId.current);
    // The prop identifies a new search; edits to the input alone do not send RPC requests.
    return () => controller.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedId, canRead, revision, wallet.address, wallet.chainId]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"><div className="flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><ScanLine size={23} /></span><div><h2 className="text-base font-semibold">Follow the product journey</h2><p className="mt-1 text-xs text-slate-400">Enter a Product ID to see its verified blockchain record.</p></div></div><form onSubmit={(e) => { e.preventDefault(); search(query.trim()); }} className="mt-6 flex flex-wrap gap-3"><label className="flex min-w-40 flex-1 items-center gap-3 rounded-lg border border-slate-200 px-4 py-3 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100"><Search size={18} className="text-slate-400" /><span className="sr-only">Product ID</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Enter Product ID, e.g. 1" inputMode="numeric" className="w-full bg-transparent text-sm outline-none placeholder:text-slate-300" required /></label><button disabled={loading || !canRead} type="submit" className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{loading ? <LoaderCircle size={16} className="animate-spin" /> : <Search size={16} />}{loading ? 'Loading…' : 'Track product'}</button></form></section>
      {error && <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-100 bg-red-50 p-4 text-sm text-red-700"><AlertCircle size={18} className="shrink-0" />{error}</p>}
      {result ? <div className="grid items-start gap-6 lg:grid-cols-[minmax(260px,1fr)_minmax(0,1.5fr)]"><section><h2 className="mb-4 text-sm font-semibold">Product details</h2><ProductCard key={result.id} product={result} wallet={wallet} onTrack={search} onAction={onAction} busy={busy} showDetails /></section><section className="rounded-2xl border border-slate-200 bg-white p-6"><div className="mb-7 flex items-center justify-between"><div><h2 className="text-base font-semibold">Blockchain timeline</h2><p className="mt-1 text-xs text-slate-400">Contract events · Ethereum Sepolia</p></div><button onClick={() => search(result.id)} disabled={loading} aria-label="Refresh product history" className="rounded-lg p-2 text-slate-400 hover:bg-slate-50 hover:text-blue-600 disabled:opacity-50"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /></button></div>{loading && <div role="status" className="flex items-center gap-2 py-8 text-xs text-slate-500"><LoaderCircle size={16} className="animate-spin" />{progress ? `Scanning blocks ${progress.scanned.toLocaleString()} / ${progress.total.toLocaleString()}…` : 'Retrieving event logs through PHP…'}</div>}{historyError && <div role="alert" className="rounded-lg bg-amber-50 p-4 text-xs leading-6 text-amber-800"><p>History could not be loaded: {historyError}</p><button onClick={() => search(result.id)} className="mt-2 font-semibold underline">Retry history</button></div>}{events && <StatusTimeline events={events} />}</section></div> : !loading && !error && <section className="py-14 text-center"><Blocks size={46} strokeWidth={1} className="mx-auto text-slate-300" /><h3 className="mt-5 text-sm font-semibold text-slate-600">One ID. The complete journey.</h3><p className="mx-auto mt-2 max-w-sm text-xs leading-6 text-slate-400">See where a product came from, who handled it, and when each update was confirmed.</p></section>}
    </div>
  );
}
