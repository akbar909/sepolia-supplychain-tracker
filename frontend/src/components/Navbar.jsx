import { ChevronRight, Wallet, LoaderCircle } from 'lucide-react';
import { shortAddress } from '../services/blockchain.js';
import { SEPOLIA_CHAIN_ID } from '../config/contract.js';

export default function Navbar({ title, wallet, connect, walletBusy, navigate }) {
  const onSepolia = wallet.chainId === SEPOLIA_CHAIN_ID;
  return (
    <header className="flex min-h-20 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4 sm:px-8">
      <div className="flex items-center gap-2 text-sm"><span className="hidden text-slate-400 sm:inline">Workspace</span><ChevronRight size={14} className="hidden text-slate-300 sm:block" /><span className="font-medium text-slate-700">{title}</span></div>
      <div className="flex items-center gap-3">
        <span className="hidden items-center gap-2 rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-500 sm:flex"><span className={`size-1.5 rounded-full ${onSepolia ? 'bg-emerald-500' : 'bg-amber-400'}`} />{onSepolia ? 'Sepolia testnet' : wallet.chainId ? `Chain ${wallet.chainId}` : 'No network'}</span>
        <button onClick={wallet.address ? () => navigate('wallet') : connect} disabled={walletBusy} className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50">
          {walletBusy ? <LoaderCircle size={16} className="animate-spin" /> : <Wallet size={16} />}{wallet.address ? shortAddress(wallet.address) : 'Connect wallet'}
        </button>
      </div>
    </header>
  );
}
