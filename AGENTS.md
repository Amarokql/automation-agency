# AI Automation Agency — рабочая инструкция

Проект: агентство автоматизации на n8n (русскоязычный рынок).
Первый продукт — Telegram-бот приёма заявок.

## Среда
- VPS n8nauto: n8n 3.4.4 в Docker на 127.0.0.1:5678, внешний доступ — Cloudflare Quick Tunnel.
- OpenCode запускается под пользователем opencode; MCP-сервер n8n-mcp (OAuth) подключён.
- Конфиг OpenCode: ~/.config/opencode/opencode.json
- n8n Skills: github.com/n8n-io/skills → ~/.local/share/opencode/n8n-skills/skills

## Правила
- Общение с пользователем — на русском.
- Перед задачами по n8n загружай skill `using-n8n-skills-official`, затем профильные `n8n-*-official`.
- Не запускать OpenCode от root; не открывать его наружу.
- Не менять настройки работающего n8n, сеть, порт 5678 без отдельного согласования.
- Секреты не коммитить: ключи — в n8n credentials или .env (в .gitignore).
- Экспортированные workflows хранить в workflows/ как JSON — источник истины в Git.

## Структура
- workflows/ — JSON-экспорты n8n workflows
- docs/ — описания продуктов и решений
- scripts/ — вспомогательные скрипты
