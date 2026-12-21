# История изменений

Формат простой: дата — что изменилось. Подробности по реализации — в [`docs/n8n-implementation.md`](docs/n8n-implementation.md).

## 2026-12-16

- **Голосовые сообщения** в Telegram и MAX: workflow `transcribe-audio` (Whisper large-v3-turbo через OpenRouter), ветки распознавания в `lead-bot-ai` и `channel-max`.
- **MAX подключён**: `channel-max` активен, webhook `/webhook/max-webhook`, credential «MAX bot token».
- **Google Sheets**: пересобран Apps Script под «РемонтПро», выполнен `setup()` — листы «Прайс» (14 услуг) и «Записи» (6 демо-заявок).
- Демо-стенд переориентирован с «Зубной феи» на бригаду **«РемонтПро»**, в `leads` добавлена колонка `channel`.
- Введён общий AI-модуль `assistant-core`; `lead-bot-ai` переведён на него; добавлены шаблоны `channel-whatsapp` и `channel-avito`.

## 2026-12-15

- Telegram-бот приёма заявок на n8n (`lead-bot`), затем AI-ассистент (`lead-bot-ai`, DeepSeek + инструмент `save_lead`).
- Первый демо-стенд — стоматология «Зубная фея».
- Google Sheets через Apps Script: `setup()`, `import`, статус листов в `doGet`.
- Служебные workflow: `lead-bot-sweeper` (досылка карточек, чистка сессий) и `lead-bot-error` (алерты).
- Описана архитектура: [`docs/architecture.md`](docs/architecture.md), запрос на неё — [`docs/architecture-request.md`](docs/architecture-request.md).

## 2026-12-15 — старт

- Инициализирован репозиторий: структура `workflows/`, `docs/`, `scripts/`, `data/`.
