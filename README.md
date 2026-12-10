# SupplyChain Tracker

SupplyChain Tracker records a product's journey from manufacturer to retailer on Ethereum Sepolia. The manufacturer registers a product and assigns a distributor and retailer. Those wallets record receipt, shipment, and delivery. The dashboard shows current status, and the tracking page reconstructs the timeline from contract events.

- **React, Vite, Tailwind CSS, and Ethers v6** power the dashboard, product registration, searchable product list, tracking timeline, and wallet controls.
- **MetaMask** provides the browser's Ethereum connection and signs transactions after the user approves them.
- **Solidity** stores product details and enforces the wallet permissions and order of each status change. The deployer becomes the manufacturer for the contract.
- **PHP** reads event logs, block timestamps, and transaction receipts from a Sepolia JSON-RPC endpoint. Product data is stored on-chain and the app runs without a database.

## Run locally

You need Node.js 22.12 or later with npm, PHP 8 or later with cURL enabled, and MetaMask configured for Ethereum Sepolia (chain ID `11155111`). Wallets that submit transactions need Sepolia test ETH. The checkout includes defaults for the deployment listed below.

From the repository root, start PHP in one terminal.

```sh
cd backend
php -S localhost:8000 -t public
```

Run `php -m` to check that `curl` is enabled. If you use a Windows PHP ZIP installation without a configured `php.ini`, you can enable cURL for the server command. Replace the example paths with your PHP installation paths and run the command from `backend`.

```powershell
& 'C:\php\php.exe' -d extension_dir='C:\php\ext' -d extension=curl -S localhost:8000 -t public
```

From the repository root, start Vite in a second terminal.

```sh
cd frontend
npm ci
npm run dev
```

Open the dashboard at `http://localhost:5173`, connect MetaMask, and switch to Sepolia. Vite forwards `/api` requests to PHP on port 8000. Open `http://localhost:8000/api/health.php` to check the PHP connection to Sepolia.

## Track a product

Enter an existing numeric product ID on **Track product** to see its details, status history, and transaction links. To run the full workflow, use the wallet that deployed the configured contract or deploy your own copy. Use three wallets to demonstrate the permissions.

| Step | Wallet | Action | Resulting status |
| --- | --- | --- | --- |
| 1 | Manufacturer | Register a name, batch number, origin, distributor address, and retailer address | Registered |
| 2 | Assigned distributor | Confirm receipt | With distributor |
| 3 | Assigned distributor | Ship to retailer | In transit |
| 4 | Assigned retailer | Confirm delivery | Delivered |

Approve each transaction in MetaMask and wait for confirmation before moving to the next step. Use the ID shown after registration to find the product again. Each timeline entry shows the actor, block timestamp, and transaction hash, with an option to verify the receipt.

Product details, role assignments, and event history are publicly visible on Sepolia.

## Contract configuration

| Setting | Repository default |
| --- | --- |
| Contract address | [`0xB4731486A80936cc2D6A68e540C760fdC7adA97c`](https://sepolia.etherscan.io/address/0xB4731486A80936cc2D6A68e540C760fdC7adA97c) |
| Deployment block | `12215271` |
| PHP RPC endpoint | `https://ethereum-sepolia-rpc.publicnode.com` |
| Blocks scanned per history request | `100` |

To use your own deployment, compile [SupplyChain.sol](blockchain/contracts/SupplyChain.sol) with Solidity 0.8.20 in Remix. Deploy it to Ethereum Sepolia through MetaMask using the account that should register products. The contract takes no constructor arguments. Record the deployed address and the deployment receipt's decimal block number, and export the compiled ABI as a JSON array.

Update `CONTRACT_ADDRESS` in [frontend/src/config/contract.js](frontend/src/config/contract.js) and replace [frontend/src/config/abi.json](frontend/src/config/abi.json) with the exported ABI. Configure PHP for the same contract using these environment variables in the terminal that starts the server.

| Environment variable | Purpose |
| --- | --- |
| `CONTRACT_ADDRESS` | Address of the deployed contract |
| `CONTRACT_DEPLOYMENT_BLOCK` | Decimal deployment block where history scans begin |
| `SEPOLIA_RPC_URL` | Sepolia JSON-RPC endpoint with support for `eth_getLogs` |
| `LOG_BLOCK_RANGE` | Blocks scanned per history request, from 1 to 10,000. Use a value within the provider's limit. |

PHP reads its defaults from [backend/config/blockchain.php](backend/config/blockchain.php). An optional, ignored `backend/config/blockchain.local.php` can return an array with `contract_address`, `deployment_block`, `rpc_url`, and `log_block_range` to override those settings and environment variables.

## Read-only API

| GET endpoint | Purpose |
| --- | --- |
| `/api/health.php` | Checks the Sepolia connection and that the configured address has deployed bytecode. |
| `/api/history.php?productId=1` | Returns a page of logs for the product. Optional decimal `fromBlock` and `toBlock` bounds narrow the scan. Follow `nextFromBlock` until it is `null`. |
| `/api/verify.php?txHash=...` | Checks that a mined transaction succeeded and either targeted the configured contract or emitted a log from it. Pending or unknown hashes return HTTP 404. |

## Build

Run `npm run build` from `frontend` to generate `frontend/dist`. For deployment, serve the built files and the PHP API on the same origin. The frontend makes requests to `/api` using relative URLs.
