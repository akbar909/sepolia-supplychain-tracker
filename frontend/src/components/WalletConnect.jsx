import { Wallet, Copy, ExternalLink, ArrowRightLeft, LoaderCircle, Check, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { EXPLORER, SEPOLIA_CHAIN_ID } from '../config/contract.js';
import { sameAddress } from '../services/blockchain.js';

export default function WalletConnect({ wallet, connect, disconnect, switchNetwork, walletBusy, manufacturer, products }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  const isSepolia = wallet.chainId === SEPOLIA_CHAIN_ID;
  const roles = [];
  if (sameAddress(wallet.address, manufacturer)) roles.push('Manufacturer');
  if (products?.some((product) => sameAddress(wallet.address, product.distributor))) roles.push('Distributor');
  if (products?.some((product) => sameAddress(wallet.address, product.retailer))) roles.push('Retailer');

  async function copy() {
    try { await navigator.clipboard.writeText(wallet.address); setCopied(true); setCopyError(''); }
    catch { setCopyError('Copy unavailable. Select and copy the address below.'); }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-2">
        <div className="mb-8 flex items-center gap-4"><span className="flex size-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Wallet size={24} /></span><div><h2 className="text-lg font-semibold">Your wallet</h2><p className="mt-1 text-sm text-slate-500">Your identity across the supply chain.</p></div></div>
        {!wallet.address ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-5 py-12 text-center">
            <h3 className="font-semibold">Connect to get started</h3><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">Use MetaMask to view live products and approve updates with your assigned wallet.</p>
            <button disabled={walletBusy} onClick={connect} className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{walletBusy ? <LoaderCircle size={17} className="animate-spin" /> : <Wallet size={17} />}Connect MetaMask</button>
            <a href="https://metamask.io/download/" target="_blank" rel="noreferrer" className="mt-4 block text-xs text-blue-600 hover:underline">Get MetaMask <ExternalLink size={12} className="inline" /></a>
          </div>
        ) : (
          <>
            <div className="mb-6 flex flex-wrap gap-2"><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">Wallet connected</span>{roles.map((role) => <span key={role} className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">{role}</span>)}</div>
            <dl className="space-y-6">
              <div><dt className="text-xs font-medium text-slate-500">Wallet address</dt><dd className="mt-2 flex items-start gap-3"><span className="min-w-0 break-all font-mono text-sm">{wallet.address}</span><button onClick={copy} aria-label="Copy wallet address" className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-blue-600">{copied ? <Check size={16} /> : <Copy size={16} />}</button></dd></div>
              <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-6"><div><dt className="text-xs font-medium text-slate-500">Network</dt><dd className="mt-2 text-sm font-semibold">{isSepolia ? 'Ethereum Sepolia' : `Chain ${wallet.chainId}`}</dd></div><div><dt className="text-xs font-medium text-slate-500">Sepolia test balance</dt><dd className="mt-2 text-xl font-semibold">{isSepolia && wallet.balance !== '' ? `${Number(wallet.balance).toFixed(5)} ETH` : '—'}</dd></div></div>
            </dl>
            {copyError && <p role="status" className="mt-3 text-xs text-amber-700">{copyError}</p>}
            <div className="mt-8 flex flex-wrap items-center gap-4">
              {!isSepolia && <button onClick={switchNetwork} disabled={walletBusy} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"><ArrowRightLeft size={16} />Switch to Sepolia</button>}
              <a href={`${EXPLORER}/address/${wallet.address}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-medium text-blue-600 hover:underline">View on Etherscan <ExternalLink size={14} /></a>
              <button onClick={disconnect} disabled={walletBusy} className="ml-auto text-sm text-slate-500 hover:text-slate-900 disabled:opacity-50">Disconnect</button>
            </div>
          </>
        )}
      </section>
      <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-6">
        <ShieldCheck size={24} className="text-blue-600" /><h3 className="mt-4 font-semibold">You approve every update</h3>
        <p className="mt-3 text-sm leading-6 text-slate-500">MetaMask signs your transactions. The contract checks your wallet’s role before accepting a change.</p>
        <div className="mt-6 border-t border-slate-100 pt-5 text-xs leading-6 text-slate-500">Use three accounts for your demo: manufacturer, distributor, and retailer. Each account that sends transactions needs Sepolia test ETH.</div>
      </aside>
    </div>
  );
}
