#!/bin/bash
cd "$(dirname "$0")"

# open project in Cursor
open -a Cursor .

# wait a moment
sleep 2

# start dev server
cd vertical-feed-demo
npm run dev
