#!/usr/bin/env python3
"""Пересев демо-данных «Зубная фея» в n8n Data Tables.

Требуются переменные окружения:
  N8N_BASE_URL (например http://127.0.0.1:5678)
  N8N_API_KEY  (публичный API-ключ n8n, НЕ хранить в Git)
Таблицы: leads 7SgPD6nFCYttK12j, services ioenkEmPV2DLwuAz, sessions YHd8oZIIf4g2FLhG.
"""
import json, os, sys, urllib.request, urllib.parse, urllib.error

BASE = os.environ.get('N8N_BASE_URL', 'http://127.0.0.1:5678').rstrip('/') + '/api/v1'
KEY = os.environ.get('N8N_API_KEY')
if not KEY:
    sys.exit('Не задан N8N_API_KEY')
LEADS = '7SgPD6nFCYttK12j'
SERVICES = 'ioenkEmPV2DLwuAz'
SESSIONS = 'YHd8oZIIf4g2FLhG'

def api(method, path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method,
        headers={'X-N8N-API-KEY': KEY, 'Content-Type': 'application/json', 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=20) as r:
        raw = r.read()
        return r.status, (json.loads(raw.decode()) if raw else None)

def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    services = json.load(open(os.path.join(root, 'data/services.json'), encoding='utf-8'))
    leads = json.load(open(os.path.join(root, 'data/demo_leads.json'), encoding='utf-8'))
    print('clear leads:', api('DELETE', f'/data-tables/{LEADS}/rows/clear')[0])
    print('clear sessions:', api('DELETE', f'/data-tables/{SESSIONS}/rows/clear')[0])
    print('clear services:', api('DELETE', f'/data-tables/{SERVICES}/rows/clear')[0])
    print('insert services:', api('POST', f'/data-tables/{SERVICES}/rows', {'data': services})[0])
    print('insert leads:', api('POST', f'/data-tables/{LEADS}/rows', {'data': leads})[0])
    print('done')

if __name__ == '__main__':
    main()
