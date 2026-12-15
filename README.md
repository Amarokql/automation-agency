# AI Automation Agency

Агентство автоматизации на базе n8n (русскоязычный рынок).

## Продукты
1. **Telegram-бот приёма заявок** — в разработке.

## Инструменты
- n8n 3.4.4 (Docker, внутренний порт 5678)
- OpenCode CLI + MCP-сервер n8n-mcp
- Официальные n8n Skills

## Структура
- `workflows/` — экспорты n8n workflows (JSON)
- `docs/` — документация: `architecture.md`, `architecture-request.md`, `opencode-setup.md`, `n8n-implementation.md`
- `workflows/` — экспорты workflow: `lead-bot-ai.json`, `lead-save.json`, `lead-bot.json` (legacy FSM, неактивен), `lead-bot-sweeper.json`, `lead-bot-error.json`
- `scripts/` — вспомогательные скрипты
