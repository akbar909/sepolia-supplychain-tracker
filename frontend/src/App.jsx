import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, ExternalLink, LoaderCircle, RefreshCw, Settings2, X } from 'lucide-react';
import Sidebar from './components/Sidebar.jsx';
import Navbar from './components/Navbar.jsx';
import WalletConnect from './components/WalletConnect.jsx';
import Dashboard from './pages/Dashboard.jsx';
import RegisterProduct from './pages/RegisterProduct.jsx';
import Products from './pages/Products.jsx';
import TrackProduct from './pages/TrackProduct.jsx';
import { walletSnapshot, switchToSepolia, fetchProducts, sendTransaction, errorMessage } from './services/blockchain.js';
import { checkHealth, verifyTransaction } from './services/api.js';
import { configurationError, SEPOLIA_CHAIN_ID, EXPLORER } from './config/contract.js';

const pages = {
  dashboard: ['Overview', 'A clear view of your supply chain, from origin to delivery.'],
  register: ['Register product', 'Bring a new product onto the blockchain.'],
  products: ['Products', 'Manage products and move your supply chain forward.'],
  track: ['Track product', 'Trace every handoff with a shared, verifiable record.'],
  wallet: ['Wallet', 'Manage your connection to Ethereum Sepolia.'],
};
const emptyWallet = { address: '', chainId: null, balance: '' };
function readRoute() {
  const [page, id = ''] = window.location.hash.slice(1).split('/');
  return { page: pages[page] ? page : 'dashboard', id: /^\d{1,78}$/.test(id) ? id : '' };
}

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [wallet, setWallet] = useState(emptyWallet);
  const [walletBusy, setWalletBusy] = useState(false);
  const [walletError, setWalletError] = useState('');
  const [products, setProducts] = useState(null);
  const [manufacturer, setManufacturer] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [transaction, setTransaction] = useState(null);
  const [revision, setRevision] = useState(0);
  const [apiStatus, setApiStatus] = useState({ state: 'unchecked', message: '' });
  const walletGeneration = useRef(0);
  const dataGeneration = useRef(0);
  const manuallyDisconnected = useRef(false);
  const transactionLock = useRef(false);
  const setupError = configurationError();
  const canRead = !setupError && Boolean(wallet.address) && wallet.chainId === SEPOLIA_CHAIN_ID;
  const busy = transaction?.phase === 'wallet' || transaction?.phase === 'mining' || transaction?.phase === 'verifying';

  const navigate = useCallback((page, id = '') => {
    window.location.hash = `${page}${id ? `/${id}` : ''}`;
    setRoute({ page, id });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);
  const onTrack = useCallback((id) => navigate('track', id), [navigate]);

  const syncWallet = useCallback(async (requestAccess = false) => {
    const generation = ++walletGeneration.current;
    if (!window.ethereum || (manuallyDisconnected.current && !requestAccess)) return;
    try {
      const snapshot = await walletSnapshot(requestAccess);
      if (generation === walletGeneration.current) { setWallet(snapshot); setWalletError(''); }
    } catch (error) {
      if (generation === walletGeneration.current) {
        setWalletError(errorMessage(error));
        // Never leave an old account or network active after an unsuccessful sync.
        setWallet(emptyWallet);
      }
    }
  }, []);

  useEffect(() => {
    const handleRoute = () => setRoute(readRoute());
    window.addEventListener('hashchange', handleRoute);
    const ethereum = window.ethereum;
    if (!ethereum) return () => window.removeEventListener('hashchange', handleRoute);
    const changed = () => {
      ++dataGeneration.current;
      setWallet(emptyWallet); setProducts(null); setManufacturer('');
      syncWallet();
    };
    const disconnected = () => {
      ++walletGeneration.current; ++dataGeneration.current;
      setWallet(emptyWallet); setProducts(null); setManufacturer('');
    };
    ethereum.on('accountsChanged', changed);
    ethereum.on('chainChanged', changed);
    ethereum.on('disconnect', disconnected);
    syncWallet();
    const interval = window.setInterval(() => syncWallet(), 30000);
    return () => {
      ++walletGeneration.current;
      window.removeEventListener('hashchange', handleRoute);
      ethereum.removeListener('accountsChanged', changed);
      ethereum.removeListener('chainChanged', changed);
      ethereum.removeListener('disconnect', disconnected);
      window.clearInterval(interval);
    };
  }, [syncWallet]);

  const refreshProducts = useCallback(async () => {
    const generation = ++dataGeneration.current;
    if (!canRead) { setProducts(null); setManufacturer(''); setLoading(false); setLoadError(''); return; }
    setLoading(true); setLoadError('');
    try {
      const result = await fetchProducts();
      if (generation === dataGeneration.current) { setProducts(result.products); setManufacturer(result.manufacturer); }
    } catch (error) {
      if (generation === dataGeneration.current) { setLoadError(errorMessage(error)); setProducts(null); setManufacturer(''); }
    } finally { if (generation === dataGeneration.current) setLoading(false); }
  }, [canRead, wallet.address, wallet.chainId]);

  useEffect(() => {
    setProducts(null); setManufacturer('');
    refreshProducts();
    return () => { ++dataGeneration.current; };
  }, [refreshProducts, revision]);

  useEffect(() => {
    if (setupError) return;
    const controller = new AbortController();
    setApiStatus({ state: 'checking', message: '' });
    checkHealth(controller.signal).then(() => setApiStatus({ state: 'online', message: '' })).catch((error) => {
      if (!controller.signal.aborted) setApiStatus({ state: 'error', message: errorMessage(error) });
    });
    return () => controller.abort();
  }, [setupError, revision]);

  async function connect() {
    manuallyDisconnected.current = false;
    if (!window.ethereum) { setWalletError('MetaMask was not found. Install it from metamask.io/download, then reload this page.'); navigate('wallet'); return; }
    setWalletBusy(true);
    try { await syncWallet(true); } finally { setWalletBusy(false); }
  }

  async function switchNetwork() {
    setWalletBusy(true); setWalletError('');
    try { await switchToSepolia(); await syncWallet(); }
    catch (error) { setWalletError(errorMessage(error)); }
    finally { setWalletBusy(false); }
  }

  async function disconnect() {
    manuallyDisconnected.current = true;
    ++walletGeneration.current; ++dataGeneration.current;
    setWallet(emptyWallet); setProducts(null); setManufacturer(''); setWalletBusy(true);
    try { await window.ethereum?.request({ method: 'wallet_revokePermissions', params: [{ eth_accounts: {} }] }); }
    catch { /* Some injected wallets lack permission revocation; the app is still disconnected. */ }
    finally { setWalletBusy(false); }
  }

  async function onAction(method, args) {
    if (transactionLock.current) return null;
    if (!canRead) { setWalletError('Configure the contract and connect a wallet on Sepolia before sending a transaction.'); return null; }
    transactionLock.current = true;
    setTransaction({ phase: 'wallet', message: 'Review and approve the transaction in MetaMask.' });
    try {
      const result = await sendTransaction(method, args, wallet.address, (hash) => {
        setTransaction({ phase: 'mining', hash, message: 'Transaction submitted. Waiting for a Sepolia confirmation…' });
      });
      const hash = result.receipt.hash;
      setTransaction({ phase: 'verifying', hash, productId: result.productId, message: 'Confirmed on Sepolia. Checking the receipt through PHP…' });
      let warning = '';
      try {
        const verified = await verifyTransaction(hash);
        if (!verified.verified) warning = 'PHP could not verify this receipt for its configured contract. Check that both contract addresses match.';
      } catch (error) { warning = `PHP receipt verification unavailable: ${errorMessage(error)}`; }
      setTransaction({ phase: warning ? 'warning' : 'success', hash, productId: result.productId, message: `Product #${result.productId} update confirmed on Sepolia.${warning ? ` ${warning}` : ' Receipt verified by PHP.'}` });
      setRevision((value) => value + 1);
      await syncWallet();
      return result;
    } catch (error) {
      setTransaction((current) => ({ phase: 'error', hash: current?.hash, message: errorMessage(error) }));
      return null;
    } finally { transactionLock.current = false; }
  }

  const shared = { products, wallet, manufacturer, navigate, onTrack, onAction, busy: busy || !canRead, loading };
  const [title, description] = pages[route.page];
  return (
    <div className="min-h-screen font-sans">
      <Sidebar page={route.page} navigate={navigate} />
      <div className="md:pl-64">
        <Navbar title={title} wallet={wallet} connect={connect} walletBusy={walletBusy} navigate={navigate} />
        <main className="mx-auto max-w-7xl px-5 pt-7 pb-10 sm:px-8">
          <div className="mb-7 flex flex-wrap items-start justify-between gap-4"><div><p className="mb-2 text-[10px] font-semibold tracking-[0.17em] text-slate-400 uppercase">SupplyChain Tracker</p><h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1><p className="mt-2 text-xs leading-5 text-slate-500 sm:text-sm">{description}</p></div>{['dashboard', 'products'].includes(route.page) && <button onClick={() => { refreshProducts(); syncWallet(); }} disabled={loading || !canRead} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"><RefreshCw size={14} className={loading ? 'animate-spin' : ''} />Refresh</button>}</div>
          <div className="space-y-3 empty:hidden">
            {setupError && <div role="status" className="mb-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-6 text-amber-900"><Settings2 size={18} className="mt-0.5 shrink-0" /><div><p className="font-semibold">Contract setup required</p><p>{setupError} Add the exported ABI to src/config/abi.json and configure the PHP RPC endpoint. Follow README.md to get started.</p></div></div>}
            {walletError && <div role="alert" className="mb-5 flex items-start gap-3 rounded-xl border border-red-100 bg-red-50 p-4 text-xs leading-6 text-red-800"><AlertCircle size={18} className="mt-0.5 shrink-0" /><p className="flex-1">{walletError}</p><button onClick={() => setWalletError('')} aria-label="Dismiss wallet error"><X size={15} /></button></div>}
            {wallet.address && wallet.chainId !== SEPOLIA_CHAIN_ID && <div role="status" className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900"><AlertCircle size={18} /><span className="flex-1">Your wallet is on chain {wallet.chainId}. Switch to Sepolia to read or update products.</span><button onClick={switchNetwork} disabled={walletBusy} className="font-semibold underline disabled:opacity-50">Switch to Sepolia</button></div>}
            {loadError && <p role="alert" className="mb-5 rounded-xl border border-red-100 bg-red-50 p-4 text-xs leading-6 text-red-800">Products could not be loaded: {loadError}</p>}
            {apiStatus.state === 'error' && <div role="status" className="mb-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-6 text-amber-900"><AlertCircle size={18} className="mt-0.5 shrink-0" /><div><p className="font-semibold">History API unavailable</p><p>{apiStatus.message}</p><button onClick={() => setRevision((value) => value + 1)} className="font-semibold underline">Retry connection</button></div></div>}
            {transaction && <div role={transaction.phase === 'error' ? 'alert' : 'status'} aria-live="polite" className={`mb-5 flex items-start gap-3 rounded-xl border p-4 text-xs leading-6 ${transaction.phase === 'error' ? 'border-red-100 bg-red-50 text-red-800' : transaction.phase === 'warning' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-blue-100 bg-blue-50 text-blue-900'}`}>{busy ? <LoaderCircle size={18} className="mt-1 shrink-0 animate-spin" /> : transaction.phase === 'success' ? <CheckCircle2 size={18} className="mt-1 shrink-0" /> : <AlertCircle size={18} className="mt-1 shrink-0" />}<div className="min-w-0 flex-1"><p>{transaction.message}</p>{transaction.hash && <a href={`${EXPLORER}/tx/${transaction.hash}`} target="_blank" rel="noreferrer" className="break-all font-mono text-[11px] underline">{transaction.hash} <ExternalLink size={12} className="inline" /></a>}{transaction.productId && !busy && <button onClick={() => onTrack(transaction.productId)} className="ml-3 font-semibold underline">Track product</button>}</div>{!busy && <button onClick={() => setTransaction(null)} aria-label="Dismiss transaction notification"><X size={15} /></button>}</div>}
          </div>
          {route.page === 'dashboard' && <Dashboard {...shared} setupError={setupError} />}
          {route.page === 'register' && <RegisterProduct {...shared} canWrite={canRead} />}
          {route.page === 'products' && <Products {...shared} />}
          {route.page === 'track' && <TrackProduct {...shared} requestedId={route.id} canRead={canRead} revision={revision} />}
          {route.page === 'wallet' && <WalletConnect {...shared} connect={connect} disconnect={disconnect} switchNetwork={switchNetwork} walletBusy={walletBusy} />}
          <footer className="mt-10 flex flex-wrap justify-between gap-2 border-t border-slate-200 pt-5 text-[10px] text-slate-400"><p>SupplyChain Tracker · Built for transparency</p><span>Ethereum Sepolia · Test network</span></footer>
        </main>
      </div>
    </div>
  );
}
