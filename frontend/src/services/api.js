import { CONTRACT_ADDRESS, SEPOLIA_CHAIN_ID } from '../config/contract.js';
import { sameAddress } from './blockchain.js';

async function request(path, signal) {
  const timeout = AbortSignal.timeout(30000);
  const response = await fetch(`/api/${path}`, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout, headers: { Accept: 'application/json' } });
  let body;
  try { body = await response.json(); } catch { throw new Error('PHP API did not return JSON. Start the backend on localhost:8000 and enable PHP cURL.'); }
  if (!response.ok || !body.ok) throw new Error(body.error?.message || `Backend request failed (${response.status}).`);
  if (body.chainId !== SEPOLIA_CHAIN_ID || !sameAddress(body.contractAddress, CONTRACT_ADDRESS)) {
    throw new Error('PHP and React must use the same Sepolia contract address. Check both configurations.');
  }
  return body;
}

export const checkHealth = (signal) => request('health.php', signal);
export const verifyTransaction = (hash, signal) => request(`verify.php?txHash=${encodeURIComponent(hash)}`, signal);

export async function fetchHistory(productId, blockNumber, signal, onProgress) {
  let fromBlock;
  const logs = new Map();
  do {
    const params = new URLSearchParams({ productId, toBlock: String(blockNumber) });
    if (fromBlock !== undefined) params.set('fromBlock', String(fromBlock));
    const page = await request(`history.php?${params}`, signal);
    for (const log of page.logs) logs.set(`${log.transactionHash}:${log.logIndex}`, log);
    onProgress?.({ scanned: page.scannedToBlock, total: page.toBlock });
    if (page.nextFromBlock === null) break;
    if (!Number.isSafeInteger(page.nextFromBlock) || page.nextFromBlock <= page.fromBlock) throw new Error('Backend returned an invalid history cursor.');
    fromBlock = page.nextFromBlock;
  } while (!signal?.aborted);
  if (signal?.aborted) throw new DOMException('History request cancelled.', 'AbortError');
  return [...logs.values()];
}
