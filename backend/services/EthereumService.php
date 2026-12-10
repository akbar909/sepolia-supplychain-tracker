<?php
declare(strict_types=1);

final class ApiException extends RuntimeException
{
    public int $httpStatus;
    public string $errorCode;

    public function __construct(string $message, int $status = 502, string $code = 'RPC_ERROR')
    {
        parent::__construct($message);
        $this->httpStatus = $status;
        $this->errorCode = $code;
    }
}

/** Read-only JSON-RPC client. No keys, transaction submission, files, or database. */
final class EthereumService
{
    private array $config;
    private int $requestId = 0;

    public function __construct(array $config)
    {
        $this->config = $config;
    }

    public static function respond(array $data, int $status = 200): void
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
        echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    }

    public static function handle(callable $handler): void
    {
        try {
            if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
                header('Allow: GET');
                throw new ApiException('Only GET requests are supported.', 405, 'METHOD_NOT_ALLOWED');
            }
            self::respond(['ok' => true] + $handler());
        } catch (ApiException $error) {
            self::respond(['ok' => false, 'error' => ['code' => $error->errorCode, 'message' => $error->getMessage()]], $error->httpStatus);
        } catch (Throwable $error) {
            // Do not leak the RPC URL, its credentials, stack traces, or raw provider errors.
            self::respond(['ok' => false, 'error' => ['code' => 'INTERNAL_ERROR', 'message' => 'The blockchain API could not complete this request. Check PHP configuration.']], 500);
        }
    }

    public static function query(string $key): string
    {
        $value = $_GET[$key] ?? '';
        if (!is_string($value)) {
            throw new ApiException('Invalid ' . $key . ' parameter.', 400, 'INVALID_INPUT');
        }
        return $value;
    }

    public static function blockNumber(string $value): int
    {
        if (!preg_match('/^(0|[1-9][0-9]{0,14})$/D', $value)) {
            throw new ApiException('Block numbers must be non-negative decimal integers.', 400, 'INVALID_INPUT');
        }
        return (int) $value;
    }

    public static function productId(string $value): string
    {
        // All uint256 IDs are supported, without requiring GMP or BCMath.
        $max = '115792089237316195423570985008687907853269984665640564039457584007913129639935';
        if (!preg_match('/^[1-9][0-9]{0,77}$/D', $value) || strlen($value) > strlen($max) || (strlen($value) === strlen($max) && strcmp($value, $max) > 0)) {
            throw new ApiException('Product ID must be a positive uint256 decimal integer.', 400, 'INVALID_INPUT');
        }
        return $value;
    }

    private static function productTopic(string $decimal): string
    {
        $hex = '';
        while ($decimal !== '0') {
            $quotient = '';
            $remainder = 0;
            foreach (str_split($decimal) as $digit) {
                $number = $remainder * 10 + (int) $digit;
                $quotient .= (string) intdiv($number, 16);
                $remainder = $number % 16;
            }
            $hex = dechex($remainder) . $hex;
            $decimal = ltrim($quotient, '0') ?: '0';
        }
        return '0x' . str_pad($hex, 64, '0', STR_PAD_LEFT);
    }

    public function address(): string
    {
        $address = (string) $this->config['contract_address'];
        if (!preg_match('/^0x[0-9a-fA-F]{40}$/D', $address) || strtolower($address) === '0x' . str_repeat('0', 40)) {
            throw new ApiException('Set CONTRACT_ADDRESS to your deployed SupplyChain contract.', 503, 'NOT_CONFIGURED');
        }
        return strtolower($address);
    }

    public function deploymentBlock(): int
    {
        $value = (string) $this->config['deployment_block'];
        if (!preg_match('/^[1-9][0-9]{0,14}$/D', $value)) {
            throw new ApiException('Set CONTRACT_DEPLOYMENT_BLOCK to the deployment receipt block number.', 503, 'NOT_CONFIGURED');
        }
        return (int) $value;
    }

    public function rpc(string $method, array $params = [])
    {
        // Explicit allowlist guarantees this layer cannot submit transactions.
        $allowed = ['eth_chainId', 'eth_blockNumber', 'eth_getCode', 'eth_getLogs', 'eth_getTransactionReceipt', 'eth_getBlockByNumber', 'eth_call'];
        if (!in_array($method, $allowed, true)) {
            throw new ApiException('RPC method is not read-only.', 500, 'METHOD_FORBIDDEN');
        }
        $url = (string) $this->config['rpc_url'];
        if (!filter_var($url, FILTER_VALIDATE_URL) || !in_array(strtolower((string) parse_url($url, PHP_URL_SCHEME)), ['https', 'http'], true)) {
            throw new ApiException('Set SEPOLIA_RPC_URL to your provider HTTPS endpoint.', 503, 'NOT_CONFIGURED');
        }
        if (!extension_loaded('curl')) {
            throw new ApiException('Enable the PHP cURL extension.', 503, 'CURL_UNAVAILABLE');
        }
        $id = ++$this->requestId;
        $curl = curl_init($url);
        curl_setopt_array($curl, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Accept: application/json'],
            CURLOPT_POSTFIELDS => json_encode(['jsonrpc' => '2.0', 'id' => $id, 'method' => $method, 'params' => $params], JSON_THROW_ON_ERROR),
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT => 15,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
        ]);
        // Portable Windows PHP may lack a CA bundle. Use Windows' trusted roots
        // when supported, while preserving an explicitly configured CA bundle.
        if (PHP_OS_FAMILY === 'Windows' && defined('CURLSSLOPT_NATIVE_CA') && !ini_get('curl.cainfo')) {
            curl_setopt($curl, CURLOPT_SSL_OPTIONS, CURLSSLOPT_NATIVE_CA);
        }
        $body = curl_exec($curl);
        $status = curl_getinfo($curl, CURLINFO_HTTP_CODE);
        // PHP 8 frees CurlHandle objects automatically; curl_close is deprecated in 8.5.
        unset($curl);
        if ($body === false) {
            throw new ApiException('RPC endpoint could not be reached. Check its URL and connectivity.', 502, 'RPC_UNAVAILABLE');
        }
        if ($status === 429) {
            throw new ApiException('RPC rate limit reached. Wait, or use a dedicated endpoint.', 503, 'RPC_RATE_LIMIT');
        }
        if ($status < 200 || $status >= 300) {
            throw new ApiException('RPC provider returned an HTTP error. Check endpoint access and plan limits.', 502, 'RPC_HTTP_ERROR');
        }
        try {
            $response = json_decode($body, true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException $error) {
            throw new ApiException('RPC provider returned invalid JSON.', 502, 'RPC_INVALID_RESPONSE');
        }
        if (!is_array($response) || ($response['id'] ?? null) !== $id || ($response['jsonrpc'] ?? '') !== '2.0') {
            throw new ApiException('Unexpected JSON-RPC response.', 502, 'RPC_INVALID_RESPONSE');
        }
        if (isset($response['error'])) {
            // Provider text can contain API credentials. Return a safe, useful description.
            $hint = $method === 'eth_getLogs' ? ' Check LOG_BLOCK_RANGE, provider log limits, and deployment block.' : '';
            throw new ApiException('RPC rejected ' . $method . '.' . $hint, 502, 'RPC_ERROR');
        }
        if (!array_key_exists('result', $response)) {
            throw new ApiException('RPC response is missing its result.', 502, 'RPC_INVALID_RESPONSE');
        }
        return $response['result'];
    }

    public function assertSepolia(): void
    {
        if (strtolower((string) $this->rpc('eth_chainId')) !== '0xaa36a7') {
            throw new ApiException('The configured RPC endpoint is not Ethereum Sepolia (11155111).', 503, 'WRONG_CHAIN');
        }
    }

    public function assertContract(): void
    {
        $code = $this->rpc('eth_getCode', [$this->address(), 'latest']);
        if ($code === '0x' || $code === '0x0' || !$code) {
            throw new ApiException('No contract exists at the configured Sepolia address.', 503, 'CONTRACT_NOT_FOUND');
        }
    }

    public function health(): array
    {
        $this->assertSepolia();
        $latest = (int) hexdec((string) $this->rpc('eth_blockNumber'));
        $this->assertContract();
        $deploymentBlock = $this->deploymentBlock();
        if ($deploymentBlock > $latest) {
            throw new ApiException('Deployment block is ahead of the Sepolia chain.', 503, 'INVALID_CONFIGURATION');
        }
        return ['backend' => 'online', 'rpc' => 'connected', 'chainId' => 11155111, 'contractAddress' => $this->address(), 'deploymentBlock' => $deploymentBlock, 'latestBlock' => $latest];
    }

    public function history(string $productId, string $from, string $to): array
    {
        $this->assertSepolia();
        $address = $this->address();
        $deployment = $this->deploymentBlock();
        $latest = (int) hexdec((string) $this->rpc('eth_blockNumber'));
        $start = $from === '' ? $deployment : self::blockNumber($from);
        $end = $to === '' ? $latest : self::blockNumber($to);
        if ($start < $deployment || $start > $end || $end > $latest) {
            throw new ApiException('Block range must lie between deployment and the current block.', 400, 'INVALID_RANGE');
        }
        $rangeValue = (string) $this->config['log_block_range'];
        if (!preg_match('/^[1-9][0-9]{0,4}$/D', $rangeValue) || (int) $rangeValue > 10000) {
            throw new ApiException('LOG_BLOCK_RANGE must be between 1 and 10000.', 503, 'INVALID_CONFIGURATION');
        }
        // One bounded window per HTTP request. The client follows nextFromBlock.
        $pageEnd = min($end, $start + (int) $rangeValue - 1);
        $logs = $this->rpc('eth_getLogs', [[
            'address' => $address,
            'fromBlock' => '0x' . dechex($start),
            'toBlock' => '0x' . dechex($pageEnd),
            'topics' => [null, self::productTopic($productId)],
        ]]);
        if (!is_array($logs)) {
            throw new ApiException('RPC returned invalid event logs.', 502, 'RPC_INVALID_RESPONSE');
        }
        $timestamps = [];
        $result = [];
        foreach ($logs as $log) {
            if (!is_array($log) || strtolower($log['address'] ?? '') !== $address || ($log['removed'] ?? false)) {
                continue;
            }
            $blockHex = $log['blockNumber'];
            if (!isset($timestamps[$blockHex])) {
                $block = $this->rpc('eth_getBlockByNumber', [$blockHex, false]);
                if (!is_array($block) || !isset($block['timestamp']) || strtolower($block['hash'] ?? '') !== strtolower($log['blockHash'] ?? '')) {
                    throw new ApiException('Block changed while reading history. Refresh to retry.', 409, 'CHAIN_CHANGED');
                }
                $timestamps[$blockHex] = (int) hexdec($block['timestamp']);
            }
            $result[] = [
                'address' => $log['address'],
                'topics' => $log['topics'],
                'data' => $log['data'],
                'transactionHash' => $log['transactionHash'],
                'blockHash' => $log['blockHash'],
                'blockNumber' => (int) hexdec($blockHex),
                'logIndex' => (int) hexdec($log['logIndex']),
                'timestamp' => $timestamps[$blockHex],
            ];
        }
        usort($result, static function (array $a, array $b): int {
            return ($a['blockNumber'] <=> $b['blockNumber']) ?: ($a['logIndex'] <=> $b['logIndex']);
        });
        return [
            'chainId' => 11155111, 'contractAddress' => $address, 'productId' => $productId,
            'fromBlock' => $start, 'scannedToBlock' => $pageEnd, 'toBlock' => $end,
            'nextFromBlock' => $pageEnd < $end ? $pageEnd + 1 : null, 'logs' => $result,
        ];
    }

    public function verify(string $hash): array
    {
        if (!preg_match('/^0x[0-9a-fA-F]{64}$/D', $hash)) {
            throw new ApiException('Transaction hash must be 0x followed by 64 hexadecimal characters.', 400, 'INVALID_INPUT');
        }
        $this->assertSepolia();
        $address = $this->address();
        $receipt = $this->rpc('eth_getTransactionReceipt', [$hash]);
        if ($receipt === null) {
            throw new ApiException('Transaction is pending or was not found on Sepolia.', 404, 'RECEIPT_NOT_FOUND');
        }
        if (!is_array($receipt) || strtolower($receipt['transactionHash'] ?? '') !== strtolower($hash) || !isset($receipt['status'], $receipt['blockNumber'])) {
            throw new ApiException('RPC returned an invalid transaction receipt.', 502, 'RPC_INVALID_RESPONSE');
        }
        $success = $receipt['status'] === '0x1';
        $belongs = strtolower($receipt['to'] ?? '') === $address;
        if (!$belongs && is_array($receipt['logs'] ?? null)) {
            foreach ($receipt['logs'] as $log) {
                if (is_array($log) && strtolower($log['address'] ?? '') === $address && !($log['removed'] ?? false)) {
                    $belongs = true;
                    break;
                }
            }
        }
        $block = $this->rpc('eth_getBlockByNumber', [$receipt['blockNumber'], false]);
        if (!is_array($block) || strtolower($block['hash'] ?? '') !== strtolower($receipt['blockHash'] ?? '')) {
            throw new ApiException('Transaction block changed. Refresh to retry.', 409, 'CHAIN_CHANGED');
        }
        $latest = (int) hexdec((string) $this->rpc('eth_blockNumber'));
        $blockNumber = (int) hexdec($receipt['blockNumber']);
        return [
            'chainId' => 11155111, 'contractAddress' => $address,
            'verified' => $success && $belongs,
            'successful' => $success, 'belongsToContract' => $belongs,
            'transactionHash' => $receipt['transactionHash'], 'from' => $receipt['from'], 'to' => $receipt['to'],
            'blockNumber' => $blockNumber, 'blockHash' => $receipt['blockHash'],
            'timestamp' => isset($block['timestamp']) ? (int) hexdec($block['timestamp']) : null,
            'confirmations' => max(0, $latest - $blockNumber + 1),
            'gasUsed' => $receipt['gasUsed'],
        ];
    }
}
