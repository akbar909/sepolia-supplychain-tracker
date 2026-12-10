<?php
declare(strict_types=1);

// Public Sepolia deployment defaults. Environment variables can override them.
// Never put a wallet private key here.
// An optional ignored blockchain.local.php can return the same configuration keys.
$config = [
    'rpc_url' => getenv('SEPOLIA_RPC_URL') ?: 'https://ethereum-sepolia-rpc.publicnode.com',
    'contract_address' => getenv('CONTRACT_ADDRESS') ?: '0xb4731486a80936cc2d6a68e540c760fdc7ada97c',
    'deployment_block' => getenv('CONTRACT_DEPLOYMENT_BLOCK') ?: '12215271',
    'chain_id' => 11155111,
    // Reduce this to the eth_getLogs range allowed by your RPC provider (e.g. 10).
    'log_block_range' => getenv('LOG_BLOCK_RANGE') ?: '100',
];
$localFile = __DIR__ . '/blockchain.local.php';
if (is_file($localFile)) {
    $localConfig = require $localFile;
    if (is_array($localConfig)) {
        $config = array_replace($config, $localConfig);
    }
}
return $config;
