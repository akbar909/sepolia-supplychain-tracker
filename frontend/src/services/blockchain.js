import { BrowserProvider, Contract, Interface, formatEther, getAddress, isAddress, ZeroAddress } from 'ethers';
import { CONTRACT_ADDRESS, CONTRACT_ABI, SEPOLIA_CHAIN_ID, SEPOLIA_HEX, configurationError } from '../config/contract.js';

export const STATUS = {
  1: { name: 'Created', label: 'Registered', classes: 'bg-blue-50 text-blue-700 ring-blue-600/15' },
  2: { name: 'ReceivedByDistributor', label: 'With distributor', classes: 'bg-amber-50 text-amber-700 ring-amber-600/15' },
  3: { name: 'ShippedToRetailer', label: 'In transit', classes: 'bg-violet-50 text-violet-700 ring-violet-600/15' },
  4: { name: 'Delivered', label: 'Delivered', classes: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15' },
};
export const shortAddress = (address) => address ? `${address.slice(0, 6)}…${address.slice(-4)}` : 'Not connected';
export const dateTime = (seconds) => seconds ? new Date(Number(seconds) * 1000).toLocaleString() : 'Unavailable';
export const sameAddress = (a, b) => Boolean(a && b && a.toLowerCase() === b.toLowerCase());

export function errorMessage(error) {
  if (error?.code === 4001 || error?.code === 'ACTION_REJECTED') return 'You declined the MetaMask request. No change was confirmed.';
  if (error?.code === -32002) return 'A MetaMask request is already open. Check your wallet.';
  if (error?.code === 'INSUFFICIENT_FUNDS') return 'This wallet needs Sepolia test ETH to pay transaction gas.';
  return error?.reason || error?.shortMessage || error?.message || 'The blockchain request failed. Please try again.';
}

function ethereum() {
  if (!window.ethereum) throw new Error('Install MetaMask to connect to Ethereum Sepolia.');
  return window.ethereum;
}

export async function walletSnapshot(requestAccess = false) {
  const wallet = ethereum();
  const accounts = await wallet.request({ method: requestAccess ? 'eth_requestAccounts' : 'eth_accounts' });
  const chainId = Number(BigInt(await wallet.request({ method: 'eth_chainId' })));
  const address = accounts[0] ? getAddress(accounts[0]) : '';
  let balance = '';
  if (address && chainId === SEPOLIA_CHAIN_ID) {
    balance = formatEther(await new BrowserProvider(wallet).getBalance(address));
  }
  return { address, chainId, balance };
}

export async function switchToSepolia() {
  const wallet = ethereum();
  try {
    await wallet.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: SEPOLIA_HEX }] });
  } catch (error) {
    if (error.code !== 4902 && error?.data?.originalError?.code !== 4902) throw error;
    await wallet.request({ method: 'wallet_addEthereumChain', params: [{
      chainId: SEPOLIA_HEX,
      chainName: 'Sepolia',
      nativeCurrency: { name: 'Sepolia Ether', symbol: 'ETH', decimals: 18 },
      rpcUrls: ['https://ethereum-sepolia-rpc.publicnode.com'],
      blockExplorerUrls: ['https://sepolia.etherscan.io'],
    }] });
    await wallet.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: SEPOLIA_HEX }] });
  }
}

export function validWallet(value) {
  return isAddress(value) && !sameAddress(value, ZeroAddress);
}

export function validateProductId(value) {
  if (!/^[1-9]\d{0,77}$/.test(value) || BigInt(value) >= 2n ** 256n) {
    throw new Error('Enter a positive numeric Product ID (for example, 1).');
  }
  return value;
}

async function readContract() {
  const setup = configurationError();
  if (setup) throw new Error(setup);
  const provider = new BrowserProvider(ethereum());
  const network = await provider.getNetwork();
  if (Number(network.chainId) !== SEPOLIA_CHAIN_ID) throw new Error('Switch MetaMask to Ethereum Sepolia to continue.');
  if (await provider.getCode(CONTRACT_ADDRESS) === '0x') throw new Error('No smart contract exists at this Sepolia address. Check your deployment configuration.');
  return { provider, contract: new Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider) };
}

function normalizeProduct(product) {
  const status = Number(product.status);
  if (!STATUS[status]) throw new Error('The contract returned an unsupported product status. Check its address and ABI.');
  return {
    id: product.id.toString(), name: product.name, batchNumber: product.batchNumber, origin: product.origin,
    manufacturer: product.manufacturer, distributor: product.distributor, retailer: product.retailer,
    status, createdAt: Number(product.createdAt),
  };
}

export async function fetchProducts() {
  const { provider, contract } = await readContract();
  // Read one block snapshot so summary counts and rows agree.
  const blockTag = await provider.getBlockNumber();
  const [count, manufacturer] = await Promise.all([contract.productCount({ blockTag }), contract.manufacturer({ blockTag })]);
  if (count > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Product count exceeds the dashboard’s supported range.');
  const products = [];
  // Small concurrent groups keep this academic demo easy on RPC rate limits.
  for (let end = count; end > 0n; end -= 6n) {
    const ids = Array.from({ length: Number(end < 6n ? end : 6n) }, (_, index) => end - BigInt(index));
    products.push(...await Promise.all(ids.map(async (id) => normalizeProduct(await contract.getProduct(id, { blockTag })))));
  }
  return { products, manufacturer, blockNumber: blockTag };
}

export async function fetchProduct(id) {
  validateProductId(id);
  const { provider, contract } = await readContract();
  const blockNumber = await provider.getBlockNumber();
  if (BigInt(id) > await contract.productCount({ blockTag: blockNumber })) throw new Error(`Product #${id} does not exist in this contract.`);
  return { product: normalizeProduct(await contract.getProduct(id, { blockTag: blockNumber })), blockNumber };
}

export async function sendTransaction(method, args, expectedAddress, onSubmitted) {
  const allowed = ['createProduct', 'receiveProduct', 'shipProduct', 'confirmDelivery'];
  if (!allowed.includes(method)) throw new Error('Unsupported contract operation.');
  const { provider } = await readContract();
  const signer = await provider.getSigner();
  if (!sameAddress(await signer.getAddress(), expectedAddress)) throw new Error('Your MetaMask account changed. Review the active wallet and try again.');
  const contract = new Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
  const tx = await contract[method](...args);
  onSubmitted(tx.hash);
  let receipt;
  try {
    receipt = await tx.wait(1);
  } catch (error) {
    // MetaMask may replace a pending transaction when the user speeds it up.
    if (error.code !== 'TRANSACTION_REPLACED' || error.cancelled || !error.receipt) throw error;
    receipt = error.receipt;
    onSubmitted(receipt.hash);
  }
  if (!receipt || receipt.status !== 1) throw new Error('The transaction reverted. No product change was confirmed.');
  const contractInterface = new Interface(CONTRACT_ABI);
  const expectedEvent = method === 'createProduct' ? 'ProductCreated' : 'StatusUpdated';
  const event = receipt.logs.filter((log) => sameAddress(log.address, CONTRACT_ADDRESS)).map((log) => {
    try { return contractInterface.parseLog(log); } catch { return null; }
  }).find((log) => log?.name === expectedEvent);
  if (!event) throw new Error('Receipt is missing the expected SupplyChain event. Check the contract configuration.');
  return { receipt, productId: event.args.productId.toString() };
}

export function parseHistory(logs, product) {
  const contractInterface = new Interface(CONTRACT_ABI);
  const events = logs.filter((log) => sameAddress(log.address, CONTRACT_ADDRESS)).map((log) => {
    const parsed = contractInterface.parseLog(log);
    if (!parsed || !['ProductCreated', 'StatusUpdated'].includes(parsed.name) || parsed.args.productId.toString() !== product.id) {
      throw new Error('History contains an unexpected contract event. Check the ABI.');
    }
    const status = parsed.name === 'ProductCreated' ? 1 : Number(parsed.args.status);
    const actor = parsed.name === 'ProductCreated' ? parsed.args.manufacturer : parsed.args.actor;
    const timestamp = Number(parsed.args.timestamp);
    if (timestamp !== log.timestamp) throw new Error('Event and block timestamps do not match. Refresh the history.');
    return { ...log, status, actor, timestamp, eventName: parsed.name };
  }).sort((a, b) => a.blockNumber - b.blockNumber || a.logIndex - b.logIndex);
  if (events.length !== product.status || events.some((event, index) => event.status !== index + 1)) {
    throw new Error('History is incomplete or changed while loading. Check the deployment block and RPC log support, then refresh.');
  }
  return events;
}
