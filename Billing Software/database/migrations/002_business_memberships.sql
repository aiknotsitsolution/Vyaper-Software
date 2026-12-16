CREATE TABLE IF NOT EXISTS `business_memberships` (
    `id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `business_id` CHAR(36) NOT NULL,
    `role_code` VARCHAR(32) NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_business_memberships_user_business` (`user_id`, `business_id`),
    KEY `ix_business_memberships_business` (`business_id`)
) ENGINE=InnoDB;
