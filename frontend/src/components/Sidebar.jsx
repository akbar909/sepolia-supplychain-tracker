import { Boxes, LayoutDashboard, PackagePlus, Package, ScanLine, Wallet, ArrowUpRight, ShieldCheck } from 'lucide-react';

const links = [
  ['dashboard', 'Overview', LayoutDashboard],
  ['register', 'Register product', PackagePlus],
  ['products', 'Products', Package],
  ['track', 'Track product', ScanLine],
  ['wallet', 'Wallet', Wallet],
];

export default function Sidebar({ page, navigate }) {
  return (
    <aside className="z-30 border-b border-slate-200 bg-white md:fixed md:inset-y-0 md:left-0 md:flex md:w-64 md:flex-col md:border-r md:border-b-0">
      <a href="#dashboard" onClick={() => navigate('dashboard')} className="flex items-center gap-3 px-6 py-7 focus-visible:outline-2 focus-visible:outline-blue-600">
        <span className="flex size-10 items-center justify-center rounded-xl bg-blue-600 text-white"><Boxes size={23} /></span>
        <span className="text-lg font-bold tracking-tight">SupplyChain<span className="block text-[11px] font-medium tracking-[0.2em] text-slate-400 uppercase">Tracker</span></span>
      </a>
      <p className="hidden px-6 pt-5 pb-3 text-[10px] font-semibold tracking-[0.18em] text-slate-400 uppercase md:block">Workspace</p>
      <nav aria-label="Main navigation" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col">
        {links.map(([id, label, Icon]) => (
          <a key={id} href={`#${id}`} onClick={() => navigate(id)} aria-current={page === id ? 'page' : undefined}
            className={`flex shrink-0 items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${page === id ? 'bg-blue-50 text-blue-700' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`}>
            <Icon size={19} strokeWidth={1.8} />{label}
          </a>
        ))}
      </nav>
      <div className="mx-5 mt-auto mb-5 hidden rounded-xl border border-slate-200 bg-slate-50 p-4 md:block">
        <ShieldCheck size={20} className="mb-3 text-blue-600" />
        <p className="text-sm font-semibold">A verifiable journey.</p>
        <p className="mt-2 text-xs leading-5 text-slate-500">Every product update is recorded on Ethereum Sepolia.</p>
        <a href="https://sepolia.etherscan.io" target="_blank" rel="noreferrer" className="mt-4 flex items-center gap-1 text-xs font-semibold text-blue-600">Explore the network <ArrowUpRight size={14} /></a>
      </div>
      <p className="hidden border-t border-slate-100 px-6 py-4 text-[11px] text-slate-400 md:block">Academic project · Sepolia testnet</p>
    </aside>
  );
}
