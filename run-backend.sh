#!/bin/bash
cd /home/z/my-project
source backend/.venv/bin/activate
exec python3 -m uvicorn backend.main:app --host 0.0.0.0 --port 3001
