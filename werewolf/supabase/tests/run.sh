#!/bin/sh
# Local test run: needs a Postgres superuser. Usage: sh run.sh
D=$(dirname "$0")
psql -q -c 'drop database if exists wt' -c 'create database wt' && \
psql -q -v ON_ERROR_STOP=1 -d wt -f $D/mock_auth.sql -f $D/../migrations/0001_init.sql -f $D/../migrations/0002_ui_support.sql && \
psql -v ON_ERROR_STOP=1 -d wt -f $D/game_test.sql
