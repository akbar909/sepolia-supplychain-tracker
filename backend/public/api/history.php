<?php
declare(strict_types=1);
require_once __DIR__ . '/../../services/EthereumService.php';
EthereumService::handle(static function (): array {
    $productId = EthereumService::productId(EthereumService::query('productId'));
    $from = EthereumService::query('fromBlock');
    $to = EthereumService::query('toBlock');
    // Validate user input before any RPC calls.
    if ($from !== '') { EthereumService::blockNumber($from); }
    if ($to !== '') { EthereumService::blockNumber($to); }
    $service = new EthereumService(require __DIR__ . '/../../config/blockchain.php');
    return $service->history($productId, $from, $to);
});
