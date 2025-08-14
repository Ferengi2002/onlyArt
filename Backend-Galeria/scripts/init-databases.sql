-- scripts/init-databases.sql
-- Script to initialize all databases for Anonymous Art Gallery

-- Create databases for each microservice
CREATE DATABASE auth_db;
CREATE DATABASE identity_vault_db;
CREATE DATABASE profile_db;
CREATE DATABASE artwork_db;
CREATE DATABASE transaction_db;
CREATE DATABASE payment_db;

-- Create a monitoring user (optional)
CREATE USER gallery_monitor WITH PASSWORD 'monitor_password_2024';

-- Grant permissions to the monitoring user on all databases
GRANT CONNECT ON DATABASE auth_db TO gallery_monitor;
GRANT CONNECT ON DATABASE identity_vault_db TO gallery_monitor;
GRANT CONNECT ON DATABASE profile_db TO gallery_monitor;
GRANT CONNECT ON DATABASE artwork_db TO gallery_monitor;
GRANT CONNECT ON DATABASE transaction_db TO gallery_monitor;
GRANT CONNECT ON DATABASE payment_db TO gallery_monitor;

-- Connect to each database and grant schema permissions
\c auth_db;
GRANT USAGE ON SCHEMA public TO gallery_monitor;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO gallery_monitor;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO gallery_monitor;

\c identity_vault_db;
GRANT USAGE ON SCHEMA public TO gallery_monitor;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO gallery_monitor;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO gallery_monitor;

\c profile_db;
GRANT USAGE ON SCHEMA public TO gallery_monitor;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO gallery_monitor;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO gallery_monitor;

\c artwork_db;
GRANT USAGE ON SCHEMA public TO gallery_monitor;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO gallery_monitor;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO gallery_monitor;

\c transaction_db;
GRANT USAGE ON SCHEMA public TO gallery_monitor;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO gallery_monitor;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO gallery_monitor;

\c payment_db;
GRANT USAGE ON SCHEMA public TO gallery_monitor;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO gallery_monitor;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO gallery_monitor;

-- Back to main database
\c postgres;

-- Create extensions that might be useful
\c auth_db;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

\c identity_vault_db;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

\c profile_db;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

\c artwork_db;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

\c transaction_db;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

\c payment_db;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";