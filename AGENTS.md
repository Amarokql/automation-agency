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

## Модели и плагины
- Основная модель: `openrouter/deepseek/deepseek-v4.1-flash-1214`; планирование: `openrouter/google/gemini-4-neon`; фолбэк: Gemini 4 Hydrogen → GPT-6.1 Terra.
- Плагины: `opencode-runtime-fallback`, `@ramtinj95/opencode-tokenscope`, `opencode-trim`; подробности — `docs/opencode-setup.md`.
- Премиальные модели (Claude Fable 5.2 и др.) — только для одноразовых сложных задач и по согласованию; следить за балансом OpenRouter.
- Архитектура продукта: `docs/architecture.md` (запрос — `docs/architecture-request.md`).
- Бот — AI-ассистент: активен `lead-bot-ai` (JTHRCxwetcq7suZe) + инструмент `lead-save` (NT8f0b6tsjNYf565); LLM — DeepSeek V4.1 Flash через credential «OpenRouter account 3» ({{credential_id}}); старый FSM `lead-bot` (qYr...) — legacy, неактивен. Подробности в `docs/n8n-implementation.md`.

## Ограничения от 15.12.2026 (обязательно)
- Модели Anthropic/Claude запрещены полностью — и в OpenCode, и в прямых API-вызовах.
- Экономный режим: рутина только на DeepSeek V4.1 Flash; премиальные модели не вызывать без острой необходимости; следить за балансом OpenRouter.
- Telegram-бот: {{telegram_bot}} ({{telegram_bot_id}}), credential n8n «Telegram account 3» ({{credential_id}}, telegramApi); admin chat_id/user_id {{admin_user_id}}. Токены не выводить в Git/логи/сообщения.
- НЕ трогать и НЕ переиспользовать credentials «Telegram account 2» ({{credential_id}}, бот {{bot_id}} — занят активным «AI-Генератор КП...») и «Telegram account» ({{credential_id}}). У одного бота один webhook.
- Хранение: n8n Data Tables — основная БД (config, sessions, leads); Google Sheets — показательный слой (подключается после авторизации Google в n8n).
- Не трогать существующие workflows «AI-Генератор КП из голоса (Ремонт)», «My workflow» и прочие credentials.
- Автономный режим: решения принимать самостоятельно; тексты, услуги, лимиты — настраиваемые через таблицу config.

## Демо-стенд «Зубная фея» (15.12.2026)
- Кейс: стоматология «Зубная фея»; прайс — Data Table services (ioenkEmPV2DLwuAz) и data/services.json; в leads добавлена desired_time; 6 демо-записей (is_test=true).
- AI-промпт настроен на стоматологию и запись на приём; Google Sheets ожидает подключения Google-credential. Презентация: README.md, docs/demo-scenario.md, docs/case-summary.md.

## Google Sheets (Apps Script) — подключено 15.12.2026
- URL веб-приложения хранится в config.sheets_webapp_url и в узле Sync to Google Sheets workflow lead-save. Код: scripts/apps_script.gs, инструкция docs/google-sheets-apps-script.md.

## РемонтПро + мультиканальность (16.12.2026)
- Демо-стенд: бригада по ремонту коммерческих помещений «РемонтПро»; общий AI-модуль assistant-core (kTODCAXoscIcmp2H) + каналы: lead-bot-ai (Telegram, active), шаблоны channel-whatsapp (IaZaSQSJR7jmiDgz), channel-max (BtHTx3AAyLIJNYaE), channel-avito (mjWruaSFpFEJVAyg) — inactive, см. docs/integrations-channels.md.
- В leads колонка channel; services — 14 услуг; Apps Script нужно обновить (новые SERVICES/DEMO_LEADS) и запустить setup().
