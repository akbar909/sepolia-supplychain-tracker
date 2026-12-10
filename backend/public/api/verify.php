<?php
declare(strict_types=1);
require_once __DIR__ . '/../../services/EthereumService.php';
EthereumService::handle(static function (): array {
    $service = new EthereumService(require __DIR__ . '/../../config/blockchain.php');
    return $service->verify(EthereumService::query('txHash'));
});
