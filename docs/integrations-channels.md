# Быстрая интеграция каналов: Авито, MAX, WhatsApp

## Как устроено
Все каналы используют один AI-модуль **assistant-core** (`kTODCAXoscIcmp2H`, active). Коннектор канала делает три вещи:
1. принимает входящее сообщение (триггер канала);
2. нормализует в объект `{channel, chat_id, user_id, username, text}` и вызывает `assistant-core` (Execute Workflow);
3. отправляет обратно поле `reply`.

Память диалога ключуется по `channel:chat_id`; заявки сохраняются в `leads` с колонкой `channel`; карточка админа и Google Sheets работают одинаково для всех каналов. Чтобы добавить новый канал — скопируйте любой шаблон и замените триггер/отправку.

## Telegram (уже работает)
`lead-bot-ai` (`JTHRCxwetcq7suZe`, active) — webhook Telegram, админ-ветка статусов, вызов `assistant-core`.

## Шаблоны (сейчас inactive — включить после добавления токенов)

### WhatsApp — `channel-whatsapp` (`IaZaSQSJR7jmiDgz`)
Узлы: WhatsApp Trigger → Normalize WhatsApp → Call assistant-core (channel=whatsapp) → WhatsApp Send Message.
1. Создайте приложение в Meta for Developers с WhatsApp Business Cloud API, получите номер и токен.
2. В n8n добавьте credential **WhatsApp Business Cloud API** и назначьте его узлам `WhatsApp Trigger` и `WhatsApp Send Message`.
3. Опубликуйте/активируйте workflow. n8n зарегистрирует webhook у Meta (callback URL виден в Trigger; Verify Token — из настроек credential).
4. Напишите тестовое сообщение на номер — оно попадёт в `assistant-core`, ответ уйдёт в WhatsApp.

### MAX — `channel-max` (`BtHTx3AAyLIJNYaE`) — ПОДКЛЮЧЕНО ✅
Узлы: Webhook Trigger POST `/webhook/max-webhook` → Normalize MAX → Call assistant-core (channel=max) → HTTP Request «Send MAX reply» (`https://botapi.max.ru/messages`, Header Auth credential «MAX bot token» {{credential_id}}, заголовок `Authorization: <token>`, query `user_id`).
Статус: бот `{{max_bot}}` («РемонтПро»); webhook подписан через `POST /subscriptions` (update_types `message_created`, `bot_started`, secret в `config.max_webhook_secret`); тестовое событие прошло: Normalize → assistant-core ответил по прайсу. Для реального ответа пользователь должен написать боту в MAX. Примечание: `platform-api2.max.ru` с VPS не проходит TLS-проверку (нужен сертификат Минцифры), поэтому используется `botapi.max.ru` (работает с обычным TLS, методы совпадают).
1. Получите токен бота MAX (dev.max.ru) и подставьте его в узле `Send MAX reply` вместо `Bearer REPLACE_WITH_MAX_BOT_TOKEN` (лучше через Header Auth credential).
2. Подпишите webhook бота MAX на URL `https://<ваш-домен-туннеля>/webhook/max-webhook` через API MAX (раздел подписок Bot API).
3. Активируйте workflow и проверьте диалог. Имена полей и путь API сверяйте с актуальной документацией MAX Bot API — шаблон использует типовые поля `message.sender/recipient/body.text`.

### Авито — `channel-avito` (`mjWruaSFpFEJVAyg`)
Узлы: Webhook Trigger POST `/webhook/avito-webhook` → Normalize Avito → Call assistant-core (channel=avito) → HTTP Request «Send Avito reply» (`https://api.avito.ru/messenger/v1/accounts/REPLACE_ACCOUNT_ID/chats/{{chat_id}}/messages`).
1. В Avito получите `client_id`/`client_secret` API и access token: `POST https://api.avito.ru/token` (`grant_type=client_credentials`).
2. В узле `Send Avito reply` замените `REPLACE_ACCOUNT_ID` (ID аккаунта Avito) и `REPLACE_WITH_AVITO_TOKEN` (или вынесите токен в Header Auth credential).
3. Подпишитесь на webhook Messenger API Avito (`POST https://api.avito.ru/messenger/v1/webhooks`) с URL `https://<ваш-домен-туннеля>/webhook/avito-webhook`.
4. Активируйте workflow и проверьте чат. Шаблон обрабатывает события `type=text` с полями `value.chat_id`, `value.author_id`, `value.content.text`.

## Важно
- Активируйте шаблон только после подстановки токенов и проверки URL вебхука.
- При смене URL Cloudflare-туннеля обновите адреса вебхуков в MAX/Авито/WhatsApp (Telegram перерегистрирует webhook при переактивации `lead-bot-ai`).
- Не публикуйте реальные токены в Git.
