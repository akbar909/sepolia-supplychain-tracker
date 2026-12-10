import { useState } from 'react';
import { Check, ExternalLink, LoaderCircle, ShieldCheck, Circle } from 'lucide-react';
import { STATUS, dateTime } from '../services/blockchain.js';
import { EXPLORER } from '../config/contract.js';
import { verifyTransaction } from '../services/api.js';

function TimelineEvent({ event, status, last }) {
  const [verification, setVerification] = useState(null);
  const [checking, setChecking] = useState(false);
  async function verify() {
    setChecking(true);
    try {
      const result = await verifyTransaction(event.transactionHash);
      setVerification({ ok: result.verified, message: result.verified ? `Verified · ${result.confirmations} confirmation${result.confirmations === 1 ? '' : 's'}` : 'Verification failed: unsuccessful transaction or different contract.' });
    } catch (error) { setVerification({ ok: false, message: error.message }); }
    finally { setChecking(false); }
  }
  return (
    <li className="relative flex gap-4 pb-8 last:pb-0">
      {!last && <span aria-hidden="true" className={`absolute top-8 bottom-0 left-4 w-px ${event ? 'bg-blue-200' : 'bg-slate-200'}`} />}
      <span className={`z-10 flex size-8 shrink-0 items-center justify-center rounded-full ${event ? 'bg-blue-600 text-white ring-4 ring-blue-50' : 'border border-slate-200 bg-white text-slate-300'}`}>{event ? <Check size={16} /> : <Circle size={12} />}</span>
      <div className="min-w-0 flex-1 pt-1">
        <div className="flex flex-wrap items-baseline justify-between gap-1"><h3 className={`text-sm font-semibold ${event ? 'text-slate-900' : 'text-slate-400'}`}>{STATUS[status].label}</h3>{event && <time dateTime={new Date(event.timestamp * 1000).toISOString()} className="text-[11px] text-slate-400">{dateTime(event.timestamp)}</time>}</div>
        <p className="mt-1 text-[10px] text-slate-400">{STATUS[status].name}</p>
        {!event ? <p className="mt-2 text-xs text-slate-400">Awaiting blockchain update</p> : (
          <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <p className="text-[10px] text-slate-400">Updated by</p><a href={`${EXPLORER}/address/${event.actor}`} target="_blank" rel="noreferrer" className="mt-1 block break-all font-mono text-xs text-slate-600 hover:text-blue-600">{event.actor}</a>
            <p className="mt-3 text-[10px] text-slate-400">Transaction hash</p><a href={`${EXPLORER}/tx/${event.transactionHash}`} target="_blank" rel="noreferrer" className="mt-1 block break-all font-mono text-xs leading-5 text-blue-600 hover:underline">{event.transactionHash} <ExternalLink size={12} className="inline" /></a>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><a href={`${EXPLORER}/block/${event.blockNumber}`} target="_blank" rel="noreferrer" className="text-[11px] text-slate-500 hover:text-blue-600">Block #{event.blockNumber.toLocaleString()}</a><button disabled={checking} onClick={verify} className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 disabled:opacity-50">{checking ? <LoaderCircle size={12} className="animate-spin" /> : <ShieldCheck size={12} />}{checking ? 'Verifying…' : 'Verify receipt'}</button></div>
            {verification && <p role="status" className={`mt-3 text-xs ${verification.ok ? 'text-emerald-700' : 'text-amber-700'}`}>{verification.message}</p>}
            <details className="mt-3 text-[10px] text-slate-400"><summary className="cursor-pointer hover:text-slate-600">Raw blockchain log</summary><pre className="mt-2 max-h-52 overflow-auto whitespace-pre-wrap break-all font-mono">{JSON.stringify({ event: event.eventName, topics: event.topics, data: event.data, logIndex: event.logIndex, blockHash: event.blockHash }, null, 2)}</pre></details>
          </div>
        )}
      </div>
    </li>
  );
}

export default function StatusTimeline({ events }) {
  return <ol aria-label="Blockchain tracking history">{[1, 2, 3, 4].map((status) => <TimelineEvent key={`${status}:${events.find((event) => event.status === status)?.transactionHash || 'pending'}`} status={status} event={events.find((event) => event.status === status)} last={status === 4} />)}</ol>;
}
