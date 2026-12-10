#!/bin/sh
# Local test run: needs a Postgres superuser. Usage: sh run.sh
D=$(dirname "$0")
psql -q -c 'drop database if exists wt' -c 'create database wt' && \
psql -q -v ON_ERROR_STOP=1 -d wt -f $D/mock_auth.sql -f $D/../migrations/0001_init.sql -f $D/../migrations/0002_ui_support.sql -f $D/../migrations/0003_fix_has_acted.sql -f $D/../migrations/0004_timer.sql -f $D/../migrations/0005_witch_hunter.sql -f $D/../migrations/0006_recovery.sql -f $D/../migrations/0007_bots.sql -f $D/../migrations/0008_tv.sql && \
psql -v ON_ERROR_STOP=1 -d wt -f $D/game_test.sql
