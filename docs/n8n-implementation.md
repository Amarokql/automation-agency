# Реализация Telegram-бота приёма заявок (15.12.2026)

## Идентификаторы
- Проект n8n: `Ilv7rI4QUyBM0pQx`
- Data Tables: `config` — `CV596Y6eNpW0aNNE`, `sessions` — `YHd8oZIIf4g2FLhG`, `leads` — `7SgPD6nFCYttK12j`
- Workflows (все active): `lead-bot` — `qYr10hqjC5jZGVPT` (51 узел), `lead-bot-sweeper` — `fmmwHHOjwo7JZZTC` (9 узлов), `lead-bot-error` — `sv0M3r0qGlvNjmxo` (3 узла)
- Telegram-бот: `{{telegram_bot}}` (id {{telegram_bot_id}}), credential **«Telegram account 3»** (`{{credential_id}}`, тип telegramApi), создан через публичный REST API n8n
- Админ/тех-чат и user_id: `{{admin_user_id}}` (в таблице `config`)

## Критично: чужие credentials
- **«Telegram account 2»** (`{{credential_id}}`, бот {{bot_id}}) — используется активным workflow «AI-Генератор КП из голоса (Ремонт)». НЕ изменять и НЕ переиспользовать: у одного бота может быть только один webhook.
- **«Telegram account»** (`{{credential_id}}`, бот {{bot_id}}) — credential «My workflow». Не трогать.
- Инцидент 15.12.2026: при первой публикации `lead-bot` по ошибке использован credential «Telegram account 2», webhook существующего бота был перехвачен. Исправлено: наши workflow сняты с публикации, webhook существующего бота восстановлен вручную на `.../webhook/1f15cccb-bfbf-4555-8d5f-613b875b4ed0/webhook` с secret_token `{{workflow_id}}_{{node_id}}`; создан «Telegram account 3»; все три workflow переключены на него и перепубликованы. Оба webhook проверены через getWebhookInfo.

## Webhook и туннель
- Webhook нашего бота: `https://{{cloudflare_tunnel_url}}/webhook/{{webhook_id}}/webhook`, secret_token = `qYr10hqjC5jZGVPT_<id узла Telegram Trigger>` (передаётся Telegram как X-Telegram-Bot-Api-Secret-Token).
- При перезапуске `cloudflared-quick.service` URL туннеля меняется. Порядок восстановления (под root для n8n-контейнера + наши действия):
  1. узнать новый URL: `journalctl -u cloudflared-quick.service`;
  2. обновить `WEBHOOK_URL` у контейнера n8n (пересоздать с тем же образом/томом/портами/env, см. инструкцию в истории);
  3. переактивировать наш `lead-bot` (deactivate/activate или publish через MCP) — n8n выставит setWebhook на новый URL;
  4. существующий «AI-Генератор КП из голоса (Ремонт)» тоже привязан к WEBHOOK_URL: при смене туннеля его webhook нужно вернуть (переактивация workflow или вручную setWebhook с его путём и secret_token);
  5. обновить URL MCP-сервера в `~/.config/opencode/opencode.json`.

## Доступ к API n8n
- В БД n8n есть публичный API-ключ с label `agency` (scopes включают workflow/credential/dataTable/execution, audience public-api). Использовать без вывода в Git/логи. Базовый URL: `http://127.0.0.1:5678/api/v1`, заголовок `X-N8N-API-KEY`.

## Проверка
- Dry-run через MCP `test_workflow` с pin data: 12/12 сценариев ok (полный путь заявки, идемпотентность, статусы админа, отказ не-админу); тестовые строки удалены.
- Реальный Telegram: пользователь нажал /start — update доставлен на webhook, `lead-bot` отработал (execution 63/65/66 success): приветствие, согласие, выбор услуги «Консультация», состояние `comment` сохранено в `sessions`. Полное завершение заявки и статус-кнопки в реальном Telegram — ожидается при продолжении диалога пользователем.

## Осталось
- Google Sheets: добавить синхронизацию заявок (нужен OAuth/service-account credential Google в n8n от пользователя; таблицу создаём при подключении).
- Скрипт `tunnel-up.sh` для автоматизации восстановления после смены URL туннеля (требует root для journalctl/пересоздания n8n).
- После реального e2e — проверить карточку админа и кнопки «В работу»/«Закрыть».

## AI-ассистент (15.12.2026)
Бот переделан под запрос пользователя в умного AI-ассистента.

- **Активный workflow:** `lead-bot-ai` — `JTHRCxwetcq7suZe` (24 узла, active): Telegram Trigger → Normalize Update → ветка callback_query (админ-кнопки статусов без LLM) / ветка message → AI Agent.
- **AI Agent:** модель `deepseek/deepseek-v4.1-flash-1214` через credential **«OpenRouter account 3»** (`{{credential_id}}`), Chat Memory (Window Buffer, 16 сообщений, ключ — chat_id), инструмент `save_lead` (Call n8n Workflow Tool → `lead-save`).
- **Инструмент сохранения:** `lead-save` — `NT8f0b6tsjNYf565` (15 узлов, active): валидация/нормализация, дневной лимит, lead_id, запись в `leads`, карточка админу с кнопками статусов, возврат `{ok, lead_id}` агенту.
- **Старый FSM** `lead-bot` (`qYr10hqjC5jZGVPT`) снят с публикации (`active=false`), остаётся как legacy-резерв.
- Webhook нашего бота теперь: `.../webhook/{{webhook_id}}/webhook`, secret_token = `{{workflow_id}}_{{node_id}}`.
- Ограничение: Chat Memory живёт в памяти процесса n8n и сбрасывается при перезапуске контейнера.
- Проверено в реальном Telegram: exec 75 — вопрос об услугах → ответ AI (message_id 18); exec 76 — сообщение с данными и согласием → вызов `save_lead` → заявка `L-20261215-7F50` → карточка админу (message_id 19) → ответ AI (message_id 20). Тестовая заявка удалена через REST API. Реальная заявка `L-20261215-OH5A` остаётся в `in_progress`.

## Демо-стенд «Зубная фея» (15.12.2026)
- Кейс переориентирован на стоматологию «Зубная фея»: прайс из 7 услуг — Data Table `services` (`ioenkEmPV2DLwuAz`) и `data/services.json`; в `leads` добавлена колонка `desired_time`; config обновлён (company_name, services, welcome/help/consent/thank_you).
- В `leads` засеяны 6 вымышленных демо-записей `D-20261207-001..006` (`is_test=true`), тестовые заявки удалены.
- AI Agent (`lead-bot-ai`) переведён на промпт стоматологии: прайс с ценами/описаниями, сбор желаемых даты/времени (`desired_time`), запрет диагнозов, без выдуманных цен. Инструмент `save_lead` принимает `desired_time`; карточки админа в `lead-save` и `lead-bot-sweeper` показывают «Услуга и желаемое время: service — desired_time».
- Проверено: вопрос про отбеливание → ответ 15000 ₽; сообщение с записью на лечение кариеса «завтра в 11:00» → `save_lead` → заявка `L-20261215-69Y1` (удалена после теста).
- Google Sheets: ожидает подключения Google-credential в n8n; после этого создать лист «Зубная фея — демо» (вкладки «Прайс» и «Записи»), заполнить демо-данными и добавить синхронизацию в `lead-save` (колонки: Дата/Время создания, Имя клиента, Телефон, Услуга и желаемое время).
- Презентационные файлы: `README.md` (кейс), `docs/demo-scenario.md`, `docs/case-summary.md`, `data/services.json`, `data/demo_leads.json`, `scripts/seed_demo.py`.

## Google Sheets через Apps Script — подключено (15.12.2026)
- Веб-приложение Apps Script развёрнуто; URL сохранён в Data Table config (ключ `sheets_webapp_url`) и используется в HTTP-узле. Код скрипта — `scripts/apps_script.gs` (setup создаёт листы «Прайс» и «Записи» с демо-данными; doPost дописывает заявки; GET возвращает JSON).
- В workflow `lead-save` добавлен узел **Sync to Google Sheets** (HTTP Request POST, JSON `{created_at,name,phone,service,desired_time,lead_id}`, follow redirects, onError continueRegularOutput, retry 2 попытки) между `Insert lead` и `Send admin card`.
- Проверено e2e: сообщение боту → AI → `save_lead` → заявка `L-20261215-44GP` → Apps Script ответил `{ok:true,row:8,lead_id:'L-20261215-44GP'}`; тестовая заявка удалена из Data Table `leads`. В Google Sheet осталась тестовая строка «Мария Соколова» (row 8) — для чистого демо-набора перезапустить `setup()` в Apps Script.
- При смене URL веб-приложения обновить значение `sheets_webapp_url` в config и URL в узле Sync to Google Sheets.

## РемонтПро + мультиканальность (16.12.2026)
- Демо-стенд переориентирован на бригаду по ремонту коммерческих помещений «РемонтПро»: Data Table `services` — 14 услуг (от выезда/сметы и демонтажа до электрики, сантехники, вентиляции и клининга); в `leads` добавлена колонка `channel`; засеяны 6 демо-заявок `D-20261216-001..006`; config обновлён (company_name, services, welcome/help/consent/thank_you).
- Введён общий AI-модуль **assistant-core** (`kTODCAXoscIcmp2H`, active): Execute Workflow Trigger (channel, chat_id, user_id, username, text) → AI Agent (DeepSeek V4.1 Flash, credential «OpenRouter account 3», память по `channel:chat_id`, tool `save_lead`) → Set `{ok, reply}`.
- `lead-bot-ai` (`JTHRCxwetcq7suZe`, active) переведён на вызов `assistant-core` (Telegram-ветка сообщений), админ-ветка статусов сохранена.
- `lead-save` (`NT8f0b6tsjNYf565`, active) принимает `channel`, пишет его в `leads` и показывает в карточке админа; `lead-bot-sweeper` тоже показывает канал.
- Шаблоны каналов (inactive): `channel-whatsapp` (`IaZaSQSJR7jmiDgz`, native WhatsApp Trigger/Send), `channel-max` (`BtHTx3AAyLIJNYaE`, Webhook `/webhook/max-webhook` + HTTP `botapi.max.ru`), `channel-avito` (`mjWruaSFpFEJVAyg`, Webhook `/webhook/avito-webhook` + HTTP Avito Messenger API). Все вызывают `assistant-core`. Руководство — `docs/integrations-channels.md`.
- Проверено e2e через Telegram: сообщение о покраске кафе 100 м² + замер «завтра в 12:00» + согласие → `assistant-core` → `save_lead` → заявка `L-20261216-3QE4` (service, desired_time, channel=telegram, comment) → Google Sheets `{ok:true,row:9}`; тестовая заявка удалена.
- Apps Script: обновлены массивы SERVICES и DEMO_LEADS под ремонт (`scripts/apps_script.gs`); пользователю нужно вставить новые массивы в скрипт, задеплоить новую версию (URL тот же) и запустить `setup()`.
- В n8n присутствуют чужие active workflow `outbound-import`, `outbound-overpass-seed`, `outbound-digest` — не трогать.

## MAX — подключён (16.12.2026)
- Credential «MAX bot token» (`{{credential_id}}`, httpHeaderAuth: Authorization=<token>) создан; токен не хранится в workflow/Git.
- `channel-max` (`BtHTx3AAyLIJNYaE`) активирован: Webhook POST `/webhook/max-webhook` → Normalize MAX (message_created, bot_started, фильтр ботов) → assistant-core → HTTP `https://botapi.max.ru/messages?user_id=...` с credential.
- Webhook MAX подписан: URL `https://{{cloudflare_tunnel_url}}/webhook/max-webhook`, update_types message_created/bot_started, secret хранится в config `max_webhook_secret`.
- Синтетический тест: webhook 200 → Normalize MAX → assistant-core вернул ответ по прайсу → Send MAX reply (на тестовый несуществующий user_id получил 404, ожидаемо). Реальный диалог проверить сообщением боту MAX `{{max_bot}}`.

## Обновление Google Apps Script URL (16.12.2026)
- Веб-приложение переразвёрнуто с обновлённым кодом «РемонтПро»: новый URL сохранён в `config.sheets_webapp_url` и в узле «Sync to Google Sheets» workflow `lead-save` (published, active).
- Проверено e2e: заявка `L-20261216-J9Y3` (Электромонтаж, четверг в 10:30, channel=telegram) → Apps Script ответил `{ok:true,row:2}`; тестовая заявка удалена из leads.

## Импорт данных в Google Sheets (16.12.2026)
- Пользователь развернул новую версию Apps Script (actions setup/import + doGet со статусом листов).
- Через веб-приложение выполнены: ping → setup → GET. Результат: листы «Прайс» и «Записи» пересозданы из демо-массивов «РемонтПро»; GET возвращает `{ok:true, service:'remontpro-demo-webhook', sheets:{'Прайс':17,'Записи':6}}` (14 услуг + шапка/примечание, 6 демо-записей).
- В будущем импорт произвольных строк: POST `{"action":"import","sheet":"Прайс"|"Записи","clear":true,"rows":[[...]]}`.

## Голосовые сообщения — Telegram и MAX (16.12.2026)
- Создан workflow **transcribe-audio** (`bMGOdZSoFoOvuDuK`, active): Execute Workflow Trigger (`audio_base64`, `format`) → HTTP POST `https://openrouter.ai/api/v1/audio/transcriptions` (model `openai/whisper-large-v3-turbo`, credential «OpenRouter STT token» `{{credential_id}}` типа httpHeaderAuth) → Code `Extract transcription` (`{ok, text}`; при ошибке/пустом тексте — fallback-заметка для AI).
- Проверка STT с VPS: русская фраза 6.3 с → точный текст, стоимость ~$0.000021. С Mac IP OpenRouter STT вернул 403 «Access denied by security policy» — работает с VPS.
- **Telegram** (`lead-bot-ai`, `JTHRCxwetcq7suZe`, 25 узлов): Normalize Update сохраняет `voice_file_id/voice_mime/voice_duration`; ветка: Has text? false → Has voice? → Telegram «Download voice» (resource file, operation get, download=true) → Code `Prepare voice audio` (base64 + format ogg) → Call transcribe-audio → Call assistant-core → Send reply.
- **MAX** (`channel-max`, `BtHTx3AAyLIJNYaE`): Normalize MAX извлекает audio-вложение (`audio_url`, `audio_format`); Has text? false → Has audio? → HTTP «Download MAX audio» (response file) → Code `Prepare MAX audio` → Call transcribe-audio → Call assistant-core → Send MAX reply.
- Fallback: если голосовое не распознано, transcribe-audio возвращает служебную заметку «голосовое не удалось распознать…», AI вежливо просит написать текстом или записать ещё раз.
- Реальный тест голосовых ожидается от пользователя (отправить голосовое {{telegram_bot}} и {{max_bot}}).
