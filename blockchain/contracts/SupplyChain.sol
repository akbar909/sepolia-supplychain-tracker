// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title SupplyChain Tracker
/// @notice Records product ownership assignments and an ordered delivery journey.
contract SupplyChain {
    // Index zero is intentionally unused: the four public statuses are 1–4.
    enum Status { None, Created, ReceivedByDistributor, ShippedToRetailer, Delivered }

    struct Product {
        uint256 id;
        string name;
        string batchNumber;
        string origin;
        address manufacturer;
        address distributor;
        address retailer;
        Status status;
        uint256 createdAt;
    }

    address public immutable manufacturer;
    uint256 public productCount;
    mapping(uint256 => Product) private products;

    event ProductCreated(
        uint256 indexed productId,
        address indexed manufacturer,
        address indexed distributor,
        address retailer,
        uint256 timestamp
    );
    event StatusUpdated(
        uint256 indexed productId,
        Status status,
        address actor,
        uint256 timestamp
    );

    constructor() {
        manufacturer = msg.sender;
    }

    modifier validProduct(uint256 productId) {
        require(productId > 0 && productId <= productCount, "Invalid product ID");
        _;
    }

    function createProduct(
        string calldata name,
        string calldata batchNumber,
        string calldata origin,
        address distributor,
        address retailer
    ) external returns (uint256 productId) {
        require(msg.sender == manufacturer, "Only manufacturer can register");
        require(bytes(name).length > 0 && bytes(name).length <= 120, "Name must be 1-120 bytes");
        require(bytes(batchNumber).length > 0 && bytes(batchNumber).length <= 80, "Batch must be 1-80 bytes");
        require(bytes(origin).length > 0 && bytes(origin).length <= 160, "Origin must be 1-160 bytes");
        require(distributor != address(0) && retailer != address(0), "Zero wallet address");

        productId = ++productCount;
        products[productId] = Product({
            id: productId,
            name: name,
            batchNumber: batchNumber,
            origin: origin,
            manufacturer: manufacturer,
            distributor: distributor,
            retailer: retailer,
            status: Status.Created,
            createdAt: block.timestamp
        });
        emit ProductCreated(productId, manufacturer, distributor, retailer, block.timestamp);
    }

    function receiveProduct(uint256 productId) external validProduct(productId) {
        Product storage product = products[productId];
        require(msg.sender == product.distributor, "Only assigned distributor");
        require(product.status == Status.Created, "Product must be Created");
        product.status = Status.ReceivedByDistributor;
        emit StatusUpdated(productId, product.status, msg.sender, block.timestamp);
    }

    function shipProduct(uint256 productId) external validProduct(productId) {
        Product storage product = products[productId];
        require(msg.sender == product.distributor, "Only assigned distributor");
        require(product.status == Status.ReceivedByDistributor, "Distributor must receive first");
        product.status = Status.ShippedToRetailer;
        emit StatusUpdated(productId, product.status, msg.sender, block.timestamp);
    }

    function confirmDelivery(uint256 productId) external validProduct(productId) {
        Product storage product = products[productId];
        require(msg.sender == product.retailer, "Only assigned retailer");
        require(product.status == Status.ShippedToRetailer, "Product must be shipped first");
        product.status = Status.Delivered;
        emit StatusUpdated(productId, product.status, msg.sender, block.timestamp);
    }

    function getProduct(uint256 productId) external view validProduct(productId) returns (Product memory) {
        return products[productId];
    }
}
