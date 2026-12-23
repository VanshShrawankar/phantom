-- Lab-only: let DVWA's setup drop/recreate its own database.
-- This is an intentionally-permissive practice database, isolated to loopback.
GRANT ALL PRIVILEGES ON *.* TO 'dvwa'@'%' WITH GRANT OPTION;
FLUSH PRIVILEGES;
