#!/bin/bash
set -e
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" <<-EOSQL
    CREATE DATABASE widya;
    CREATE DATABASE rekha;
    GRANT ALL PRIVILEGES ON DATABASE widya TO postgres;
    GRANT ALL PRIVILEGES ON DATABASE rekha TO postgres;
EOSQL
