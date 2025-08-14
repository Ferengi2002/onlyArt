-- Create databases for each service
CREATE DATABASE auth_db;
CREATE DATABASE identity_vault_db;
CREATE DATABASE profile_db;
CREATE DATABASE artwork_db;
CREATE DATABASE transaction_db;
CREATE DATABASE payment_db;
CREATE DATABASE notification_db;
CREATE DATABASE analytics_db;
CREATE DATABASE audit_db;

-- Grant permissions
GRANT ALL PRIVILEGES ON DATABASE auth_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE identity_vault_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE profile_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE artwork_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE transaction_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE payment_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE notification_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE analytics_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE audit_db TO postgres;
