CREATE TABLE IF NOT EXISTS `otp_challenges` (
    `identity` VARCHAR(320) NOT NULL,
    `otp_hash` VARBINARY(32) NOT NULL,
    `otp_salt` VARBINARY(16) NOT NULL,
    `expires_at` DATETIME(6) NOT NULL,
    `last_sent_at` DATETIME(6) NOT NULL,
    `attempts` INT NOT NULL,
    PRIMARY KEY (`identity`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `auth_sessions` (
    `token_hash` VARBINARY(32) NOT NULL,
    `identity` VARCHAR(320) NOT NULL,
    `expires_at` DATETIME(6) NOT NULL,
    PRIMARY KEY (`token_hash`),
    KEY `ix_auth_sessions_expires_at` (`expires_at`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `users` (
    `id` CHAR(36) NOT NULL,
    `email` VARCHAR(320) NULL,
    `phone` VARCHAR(32) NULL,
    `display_name` VARCHAR(160) NOT NULL,
    `password_hash` VARCHAR(512) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_users_email` (`email`),
    UNIQUE KEY `uq_users_phone` (`phone`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `roles` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NULL,
    `name` VARCHAR(100) NOT NULL,
    `is_system` BOOLEAN NOT NULL DEFAULT FALSE,
    `created_at` DATETIME(6) NOT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_roles_business_name` (`business_id`, `name`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `permissions` (
    `id` CHAR(36) NOT NULL,
    `code` VARCHAR(120) NOT NULL,
    `description` VARCHAR(255) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_permissions_code` (`code`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `user_roles` (
    `id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `role_id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NULL,
    `created_at` DATETIME(6) NOT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_user_roles_membership` (`user_id`, `role_id`, `business_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `refresh_tokens` (
    `id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `token_hash` VARBINARY(64) NOT NULL,
    `expires_at` DATETIME(6) NOT NULL,
    `revoked_at` DATETIME(6) NULL,
    `created_at` DATETIME(6) NOT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_refresh_tokens_hash` (`token_hash`),
    KEY `ix_refresh_tokens_user_id` (`user_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `login_history` (
    `id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NULL,
    `identity` VARCHAR(320) NOT NULL,
    `succeeded` BOOLEAN NOT NULL,
    `ip_address` VARCHAR(45) NULL,
    `created_at` DATETIME(6) NOT NULL,
    PRIMARY KEY (`id`),
    KEY `ix_login_history_user_created` (`user_id`, `created_at`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `businesses` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `legal_name` VARCHAR(200) NULL,
    `gstin` VARCHAR(20) NULL,
    `currency_code` CHAR(3) NOT NULL DEFAULT 'INR',
    `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_businesses_gstin` (`gstin`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `business_settings` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `settings_json` JSON NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_business_settings_business` (`business_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `branches` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `code` VARCHAR(40) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_branches_business_code` (`business_id`, `code`),
    KEY `ix_branches_business_id` (`business_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `financial_years` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `starts_on` DATE NOT NULL,
    `ends_on` DATE NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT FALSE,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_financial_years_business_name` (`business_id`, `name`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `subscriptions` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `plan_code` VARCHAR(80) NOT NULL,
    `status` VARCHAR(32) NOT NULL,
    `starts_at` DATETIME(6) NOT NULL,
    `ends_at` DATETIME(6) NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    KEY `ix_subscriptions_business_status` (`business_id`, `status`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `categories` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `parent_id` CHAR(36) NULL,
    `name` VARCHAR(120) NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_categories_business_name` (`business_id`, `name`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `units` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `symbol` VARCHAR(16) NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_units_business_symbol` (`business_id`, `symbol`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `tax_rates` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `rate_percent` DECIMAL(7,4) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_tax_rates_business_name` (`business_id`, `name`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `products` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `branch_id` CHAR(36) NULL,
    `category_id` CHAR(36) NULL,
    `unit_id` CHAR(36) NULL,
    `tax_rate_id` CHAR(36) NULL,
    `name` VARCHAR(180) NOT NULL,
    `sku` VARCHAR(80) NULL,
    `hsn_sac` VARCHAR(20) NULL,
    `sale_price` DECIMAL(18,2) NOT NULL DEFAULT 0,
    `purchase_price` DECIMAL(18,2) NOT NULL DEFAULT 0,
    `track_stock` BOOLEAN NOT NULL DEFAULT TRUE,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_products_business_sku` (`business_id`, `sku`),
    KEY `ix_products_business_name` (`business_id`, `name`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `product_variants` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `product_id` CHAR(36) NOT NULL,
    `variant_code` VARCHAR(80) NOT NULL,
    `attributes_json` JSON NULL,
    `sale_price` DECIMAL(18,2) NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_product_variants_business_code` (`business_id`, `variant_code`),
    KEY `ix_product_variants_product` (`business_id`, `product_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `barcodes` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `product_id` CHAR(36) NOT NULL,
    `barcode` VARCHAR(100) NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_barcodes_business_code` (`business_id`, `barcode`),
    KEY `ix_barcodes_product` (`business_id`, `product_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `warehouses` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `branch_id` CHAR(36) NULL,
    `name` VARCHAR(120) NOT NULL,
    `location` VARCHAR(240) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_warehouses_business_name` (`business_id`, `name`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `stock_transactions` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `branch_id` CHAR(36) NULL,
    `product_id` CHAR(36) NOT NULL,
    `warehouse_id` CHAR(36) NULL,
    `transaction_type` VARCHAR(40) NOT NULL,
    `reference_id` CHAR(36) NULL,
    `quantity` DECIMAL(18,3) NOT NULL,
    `unit_cost` DECIMAL(18,2) NULL,
    `occurred_at` DATETIME(6) NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `created_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    KEY `ix_stock_transactions_business_product_date` (`business_id`, `product_id`, `occurred_at`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `stock_balances` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `branch_id` CHAR(36) NULL,
    `product_id` CHAR(36) NOT NULL,
    `warehouse_id` CHAR(36) NULL,
    `quantity` DECIMAL(18,3) NOT NULL DEFAULT 0,
    `updated_at` DATETIME(6) NOT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_stock_balances_scope` (`business_id`, `branch_id`, `product_id`, `warehouse_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `stock_adjustments` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `branch_id` CHAR(36) NULL,
    `warehouse_id` CHAR(36) NOT NULL,
    `status` VARCHAR(32) NOT NULL,
    `reason` VARCHAR(500) NULL,
    `adjusted_at` DATETIME(6) NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    KEY `ix_stock_adjustments_business_status` (`business_id`, `status`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `stock_transfers` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `from_warehouse_id` CHAR(36) NOT NULL,
    `to_warehouse_id` CHAR(36) NOT NULL,
    `status` VARCHAR(32) NOT NULL,
    `transferred_at` DATETIME(6) NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    KEY `ix_stock_transfers_business_status` (`business_id`, `status`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `stock_batches` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `product_id` CHAR(36) NOT NULL,
    `warehouse_id` CHAR(36) NULL,
    `batch_number` VARCHAR(100) NOT NULL,
    `expires_on` DATE NULL,
    `quantity` DECIMAL(18,3) NOT NULL DEFAULT 0,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_stock_batches_business_number` (`business_id`, `batch_number`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `customers` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `name` VARCHAR(180) NOT NULL,
    `gstin` VARCHAR(20) NULL,
    `phone` VARCHAR(32) NULL,
    `email` VARCHAR(320) NULL,
    `credit_limit` DECIMAL(18,2) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    KEY `ix_customers_business_name` (`business_id`, `name`),
    KEY `ix_customers_business_phone` (`business_id`, `phone`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `suppliers` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `name` VARCHAR(180) NOT NULL,
    `gstin` VARCHAR(20) NULL,
    `phone` VARCHAR(32) NULL,
    `email` VARCHAR(320) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    KEY `ix_suppliers_business_name` (`business_id`, `name`),
    KEY `ix_suppliers_business_phone` (`business_id`, `phone`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `party_addresses` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `party_type` VARCHAR(24) NOT NULL,
    `party_id` CHAR(36) NOT NULL,
    `address_type` VARCHAR(24) NOT NULL,
    `line1` VARCHAR(200) NOT NULL,
    `line2` VARCHAR(200) NULL,
    `city` VARCHAR(100) NOT NULL,
    `state_code` VARCHAR(8) NULL,
    `postal_code` VARCHAR(16) NULL,
    `country_code` CHAR(2) NOT NULL DEFAULT 'IN',
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    KEY `ix_party_addresses_party` (`business_id`, `party_type`, `party_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `party_contacts` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `party_type` VARCHAR(24) NOT NULL,
    `party_id` CHAR(36) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `phone` VARCHAR(32) NULL,
    `email` VARCHAR(320) NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    KEY `ix_party_contacts_party` (`business_id`, `party_type`, `party_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `opening_balances` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `party_type` VARCHAR(24) NOT NULL,
    `party_id` CHAR(36) NOT NULL,
    `balance_amount` DECIMAL(18,2) NOT NULL,
    `as_of_date` DATE NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_opening_balances_party` (`business_id`, `party_type`, `party_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `sales_invoices` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `branch_id` CHAR(36) NULL,
    `financial_year_id` CHAR(36) NOT NULL,
    `customer_id` CHAR(36) NOT NULL,
    `invoice_number` VARCHAR(80) NOT NULL,
    `status` VARCHAR(32) NOT NULL,
    `invoice_date` DATE NOT NULL,
    `subtotal` DECIMAL(18,2) NOT NULL,
    `discount_total` DECIMAL(18,2) NOT NULL DEFAULT 0,
    `tax_total` DECIMAL(18,2) NOT NULL DEFAULT 0,
    `grand_total` DECIMAL(18,2) NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_sales_invoices_business_year_number` (`business_id`, `financial_year_id`, `invoice_number`),
    KEY `ix_sales_invoices_business_date` (`business_id`, `invoice_date`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `sales_invoice_items` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `invoice_id` CHAR(36) NOT NULL,
    `product_id` CHAR(36) NOT NULL,
    `description` VARCHAR(240) NOT NULL,
    `quantity` DECIMAL(18,3) NOT NULL,
    `unit_price` DECIMAL(18,2) NOT NULL,
    `discount_amount` DECIMAL(18,2) NOT NULL DEFAULT 0,
    `tax_rate` DECIMAL(7,4) NOT NULL DEFAULT 0,
    `tax_amount` DECIMAL(18,2) NOT NULL DEFAULT 0,
    `line_total` DECIMAL(18,2) NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    PRIMARY KEY (`id`),
    KEY `ix_sales_invoice_items_invoice` (`business_id`, `invoice_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `sales_returns` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `invoice_id` CHAR(36) NULL,
    `customer_id` CHAR(36) NOT NULL,
    `return_number` VARCHAR(80) NOT NULL,
    `status` VARCHAR(32) NOT NULL,
    `return_date` DATE NOT NULL,
    `total_amount` DECIMAL(18,2) NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_sales_returns_business_number` (`business_id`, `return_number`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `quotations` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `branch_id` CHAR(36) NULL,
    `customer_id` CHAR(36) NOT NULL,
    `quotation_number` VARCHAR(80) NOT NULL,
    `status` VARCHAR(32) NOT NULL,
    `valid_until` DATE NULL,
    `total_amount` DECIMAL(18,2) NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_quotations_business_number` (`business_id`, `quotation_number`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `delivery_challans` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `branch_id` CHAR(36) NULL,
    `customer_id` CHAR(36) NOT NULL,
    `challan_number` VARCHAR(80) NOT NULL,
    `status` VARCHAR(32) NOT NULL,
    `challan_date` DATE NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_delivery_challans_business_number` (`business_id`, `challan_number`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `purchase_invoices` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `branch_id` CHAR(36) NULL,
    `financial_year_id` CHAR(36) NOT NULL,
    `supplier_id` CHAR(36) NOT NULL,
    `invoice_number` VARCHAR(80) NOT NULL,
    `supplier_invoice_number` VARCHAR(80) NULL,
    `status` VARCHAR(32) NOT NULL,
    `invoice_date` DATE NOT NULL,
    `subtotal` DECIMAL(18,2) NOT NULL,
    `tax_total` DECIMAL(18,2) NOT NULL DEFAULT 0,
    `grand_total` DECIMAL(18,2) NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_purchase_invoices_business_year_number` (`business_id`, `financial_year_id`, `invoice_number`),
    KEY `ix_purchase_invoices_business_date` (`business_id`, `invoice_date`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `purchase_invoice_items` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `invoice_id` CHAR(36) NOT NULL,
    `product_id` CHAR(36) NOT NULL,
    `description` VARCHAR(240) NOT NULL,
    `quantity` DECIMAL(18,3) NOT NULL,
    `unit_cost` DECIMAL(18,2) NOT NULL,
    `tax_rate` DECIMAL(7,4) NOT NULL DEFAULT 0,
    `tax_amount` DECIMAL(18,2) NOT NULL DEFAULT 0,
    `line_total` DECIMAL(18,2) NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    PRIMARY KEY (`id`),
    KEY `ix_purchase_invoice_items_invoice` (`business_id`, `invoice_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `purchase_returns` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `purchase_invoice_id` CHAR(36) NULL,
    `supplier_id` CHAR(36) NOT NULL,
    `return_number` VARCHAR(80) NOT NULL,
    `status` VARCHAR(32) NOT NULL,
    `return_date` DATE NOT NULL,
    `total_amount` DECIMAL(18,2) NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_purchase_returns_business_number` (`business_id`, `return_number`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `accounts` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `parent_id` CHAR(36) NULL,
    `code` VARCHAR(40) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `account_type` VARCHAR(32) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_accounts_business_code` (`business_id`, `code`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `ledgers` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `account_id` CHAR(36) NOT NULL,
    `reference_type` VARCHAR(40) NOT NULL,
    `reference_id` CHAR(36) NOT NULL,
    `debit` DECIMAL(18,2) NOT NULL DEFAULT 0,
    `credit` DECIMAL(18,2) NOT NULL DEFAULT 0,
    `posted_at` DATETIME(6) NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    PRIMARY KEY (`id`),
    KEY `ix_ledgers_business_account_date` (`business_id`, `account_id`, `posted_at`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `journal_entries` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `branch_id` CHAR(36) NULL,
    `entry_number` VARCHAR(80) NOT NULL,
    `status` VARCHAR(32) NOT NULL,
    `entry_date` DATE NOT NULL,
    `description` VARCHAR(500) NULL,
    `posted_at` DATETIME(6) NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_journal_entries_business_number` (`business_id`, `entry_number`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `journal_entry_lines` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `journal_entry_id` CHAR(36) NOT NULL,
    `account_id` CHAR(36) NOT NULL,
    `description` VARCHAR(240) NULL,
    `debit` DECIMAL(18,2) NOT NULL DEFAULT 0,
    `credit` DECIMAL(18,2) NOT NULL DEFAULT 0,
    `created_at` DATETIME(6) NOT NULL,
    PRIMARY KEY (`id`),
    KEY `ix_journal_entry_lines_entry` (`business_id`, `journal_entry_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `cash_transactions` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `branch_id` CHAR(36) NULL,
    `account_id` CHAR(36) NOT NULL,
    `transaction_type` VARCHAR(32) NOT NULL,
    `reference_id` CHAR(36) NULL,
    `amount` DECIMAL(18,2) NOT NULL,
    `transacted_at` DATETIME(6) NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `created_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    KEY `ix_cash_transactions_business_date` (`business_id`, `transacted_at`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `bank_transactions` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `branch_id` CHAR(36) NULL,
    `account_id` CHAR(36) NOT NULL,
    `bank_reference` VARCHAR(120) NULL,
    `transaction_type` VARCHAR(32) NOT NULL,
    `amount` DECIMAL(18,2) NOT NULL,
    `transacted_at` DATETIME(6) NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `created_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    KEY `ix_bank_transactions_business_date` (`business_id`, `transacted_at`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `payment_methods` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `method_type` VARCHAR(32) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_payment_methods_business_name` (`business_id`, `name`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `payments` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `branch_id` CHAR(36) NULL,
    `party_type` VARCHAR(24) NOT NULL,
    `party_id` CHAR(36) NOT NULL,
    `payment_method_id` CHAR(36) NULL,
    `payment_number` VARCHAR(80) NOT NULL,
    `direction` VARCHAR(16) NOT NULL,
    `status` VARCHAR(32) NOT NULL,
    `amount` DECIMAL(18,2) NOT NULL,
    `paid_at` DATETIME(6) NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_payments_business_number` (`business_id`, `payment_number`),
    KEY `ix_payments_business_paid_at` (`business_id`, `paid_at`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `payment_allocations` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `payment_id` CHAR(36) NOT NULL,
    `document_type` VARCHAR(40) NOT NULL,
    `document_id` CHAR(36) NOT NULL,
    `allocated_amount` DECIMAL(18,2) NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    PRIMARY KEY (`id`),
    KEY `ix_payment_allocations_payment` (`business_id`, `payment_id`),
    KEY `ix_payment_allocations_document` (`business_id`, `document_type`, `document_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `payment_gateway_transactions` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `payment_id` CHAR(36) NULL,
    `provider` VARCHAR(80) NOT NULL,
    `provider_reference` VARCHAR(160) NULL,
    `status` VARCHAR(32) NOT NULL,
    `amount` DECIMAL(18,2) NOT NULL,
    `response_json` JSON NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    PRIMARY KEY (`id`),
    KEY `ix_payment_gateway_transactions_business_status` (`business_id`, `status`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `expense_categories` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_expense_categories_business_name` (`business_id`, `name`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `expenses` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `branch_id` CHAR(36) NULL,
    `category_id` CHAR(36) NULL,
    `expense_number` VARCHAR(80) NOT NULL,
    `description` VARCHAR(500) NOT NULL,
    `amount` DECIMAL(18,2) NOT NULL,
    `tax_amount` DECIMAL(18,2) NOT NULL DEFAULT 0,
    `spent_on` DATE NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_expenses_business_number` (`business_id`, `expense_number`),
    KEY `ix_expenses_business_date` (`business_id`, `spent_on`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `notifications` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NULL,
    `user_id` CHAR(36) NULL,
    `channel` VARCHAR(24) NOT NULL,
    `recipient` VARCHAR(320) NOT NULL,
    `template_code` VARCHAR(80) NOT NULL,
    `status` VARCHAR(32) NOT NULL,
    `payload_json` JSON NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NULL,
    PRIMARY KEY (`id`),
    KEY `ix_notifications_status_created` (`status`, `created_at`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `report_snapshots` (
    `id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `report_code` VARCHAR(80) NOT NULL,
    `filters_json` JSON NULL,
    `result_json` JSON NOT NULL,
    `generated_at` DATETIME(6) NOT NULL,
    `expires_at` DATETIME(6) NULL,
    PRIMARY KEY (`id`),
    KEY `ix_report_snapshots_business_code_date` (`business_id`, `report_code`, `generated_at`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `notification_attempts` (
    `id` CHAR(36) NOT NULL,
    `notification_id` CHAR(36) NOT NULL,
    `attempt_number` INT NOT NULL,
    `status` VARCHAR(32) NOT NULL,
    `error_code` VARCHAR(80) NULL,
    `attempted_at` DATETIME(6) NOT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_notification_attempts_number` (`notification_id`, `attempt_number`)
) ENGINE=InnoDB;
