import { Interface, isAddress, ZeroAddress } from 'ethers';
import abi from './abi.json';

// Sepolia deployment. Update this address and abi.json together if you redeploy.
export const CONTRACT_ADDRESS = '0xB4731486A80936cc2D6A68e540C760fdC7adA97c';
export const CONTRACT_ABI = abi;
export const SEPOLIA_CHAIN_ID = 11155111;
export const SEPOLIA_HEX = '0xaa36a7';
export const EXPLORER = 'https://sepolia.etherscan.io';

export function configurationError() {
  if (!isAddress(CONTRACT_ADDRESS) || CONTRACT_ADDRESS.toLowerCase() === ZeroAddress) {
    return 'Deploy SupplyChain.sol in Remix, then set CONTRACT_ADDRESS in src/config/contract.js.';
  }
  try {
    const contractInterface = new Interface(CONTRACT_ABI);
    for (const name of ['manufacturer', 'createProduct', 'receiveProduct', 'shipProduct', 'confirmDelivery', 'getProduct', 'productCount']) {
      if (!contractInterface.getFunction(name)) throw new Error('Missing method');
    }
    if (!contractInterface.getEvent('ProductCreated') || !contractInterface.getEvent('StatusUpdated')) throw new Error('Missing events');
  } catch {
    return 'Copy the compiled SupplyChain contract ABI from Remix into src/config/abi.json.';
  }
  return '';
}
