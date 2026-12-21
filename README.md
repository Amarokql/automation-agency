# РемонтПро — AI-ассистент бригады по ремонту коммерческих помещений

![n8n](https://img.shields.io/badge/n8n-3.4.4-EA4B71?logo=n8n)
![Telegram](https://img.shields.io/badge/Telegram-подключён-26A5E4?logo=telegram)
![MAX](https://img.shields.io/badge/MAX-подключён-6366F1)
![DeepSeek](https://img.shields.io/badge/LLM-DeepSeek_V4.1_Flash-4D6BFE)
![Whisper](https://img.shields.io/badge/STT-Whisper_large--v3--turbo-10A37F?logo=openai&logoColor=white)
![Google Sheets](https://img.shields.io/badge/Google_Sheets-Apps_Script-34A853?logo=googlesheets&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

Демо-стенд на n8n: бригада «РемонтПро» (ремонт офисов, магазинов, кафе, салонов) получает AI-ассистента, который консультирует по прайсу и записывает клиентов на бесплатный выезд замерщика. Ассистент один на все каналы — Telegram, MAX, Авито, WhatsApp, — а заявки падают в локальную базу n8n и дублируются в Google Таблицу для показа.

> Все имена, телефоны, услуги и заявки в демо-данных вымышлены. Это витрина для презентации: в реальной работе персональные данные клиентов остаются в локальной БД на сервере.

![lead-bot-ai](docs/screenshots/lead-bot-ai-overview.png)
*Telegram-канал `lead-bot-ai`: вход → маршрутизация → «AI dialog» и «Admin status callbacks». Группы узлов в n8n свёрнуты, чтобы был виден общий каркас.*

## С чего всё началось (ТЗ)

Бриф был короткий, и он же лежит в репозитории — [`docs/architecture-request.md`](docs/architecture-request.md):

- бригаде нужен бот, который отвечает на вопросы по услугам и ценам и записывает клиента на бесплатный замер;
- хочется, чтобы это работало не только в Telegram: в идеале Авито, MAX и WhatsApp тоже;
- всё поднимается на одном VPS, без своего домена и без внешних БД;
- секреты — только в n8n credentials, никаких токенов в Git;
- общение с клиентом — на русском.

Из этого выросла архитектура «один AI-модуль + тонкие коннекторы каналов»: вся логика диалога живёт в одном workflow `assistant-core`, а канал делает три вещи — принимает сообщение, нормализует его и отправляет ответ обратно. Чтобы добавить новый канал, не нужно трогать AI-промпт и базу.

## Что получилось

- Ассистент отвечает по прайсу из 14 услуг (цены, описания, «от … ₽/м²»), не выдумывает стоимость и предлагает бесплатный выезд замерщика.
- Собирает заявку прямо в диалоге: услугу из прайса, желаемые дату и время, имя, телефон, комментарий (объект, площадь, задача) и явное согласие на обработку персональных данных.
- Сохраняет заявки в n8n Data Tables (`leads`, `services`, `config`, `sessions`), присваивает номер вида `L-20261216-3QE4`, отправляет администратору карточку с кнопками «В работу» / «Закрыть» и отвечает клиенту.
- Дублирует новые заявки в Google Таблицу (листы «Прайс» и «Записи») через веб-приложение Apps Script — для показа и сверки.
- Понимает голосовые сообщения: OGG из Telegram и аудио из MAX уходят в `transcribe-audio` (Whisper large-v3-turbo через OpenRouter) и возвращаются текстом.
- Работает в Telegram и MAX уже сейчас; шаблоны Авито и WhatsApp лежат рядом и включаются после добавления токенов.
- Есть страховка: планировщик досылает карточки, если уведомление администратору не ушло, чистит протухшие сессии, а отдельный workflow ловит ошибки и пишет алерты в Telegram без персональных данных.

## Как устроено

```mermaid
flowchart TB
    subgraph CH["Каналы"]
        direction LR
        TG["Telegram<br/>lead-bot-ai"]
        MX["MAX<br/>channel-max"]
        WA["WhatsApp<br/>channel-whatsapp — шаблон"]
        AV["Авито<br/>channel-avito — шаблон"]
    end

    CH --> CORE["assistant-core<br/>AI Agent · DeepSeek · память"]
    CORE -->|"инструмент save_lead"| SAVE["lead-save"]
    CORE -->|"голос"| STT["transcribe-audio"]
    SAVE --> DB[("Data Tables<br/>leads · services · config · sessions")]
    SAVE --> SH["Google Sheets<br/>Прайс · Записи"]
    SAVE --> ADM["Карточка админу в Telegram"]
    ADM -.->|"кнопки статусов"| TG
    SW["lead-bot-sweeper<br/>каждые 5 мин"] --> DB
    ERR["lead-bot-error<br/>алерты"] -.-> ADM
```

### Workflow

| Workflow | Что делает | Статус |
|---|---|---|
| [`lead-bot-ai`](workflows/lead-bot-ai.json) | Telegram-канал: приём сообщений и голосовых, кнопки статусов у админа | **active** |
| [`assistant-core`](workflows/assistant-core.json) | Общий AI-модуль: AI Agent (DeepSeek), память по `channel:chat_id`, инструмент `save_lead` | **active** |
| [`lead-save`](workflows/lead-save.json) | Инструмент агента: валидация, дневной лимит, номер заявки, запись в `leads`, карточка админу, синк в Google Sheets | **active** |
| [`transcribe-audio`](workflows/transcribe-audio.json) | Распознавание голоса через OpenRouter Whisper | **active** |
| [`channel-max`](workflows/channel-max.json) | MAX: webhook, текст и аудио, ответ через Bot API | **active** |
| [`lead-bot-sweeper`](workflows/lead-bot-sweeper.json) | Досылка карточек и очистка сессий по расписанию | **active** |
| [`lead-bot-error`](workflows/lead-bot-error.json) | Error Trigger → алерт в Telegram | **active** |
| [`channel-whatsapp`](workflows/channel-whatsapp.json) | Шаблон под WhatsApp Business Cloud API | шаблон, inactive |
| [`channel-avito`](workflows/channel-avito.json) | Шаблон под Messenger API Авито | шаблон, inactive |
| [`lead-bot`](workflows/lead-bot.json) | Старый FSM-бот на 51 узел, оставлен как legacy | inactive |

### AI-модуль и заявка

![assistant-core](docs/screenshots/assistant-core.png)

`assistant-core` — это `Execute Workflow Trigger` → `AI Agent` → `Return reply`. У агента три привязанных «хвоста»: модель OpenRouter (`deepseek/deepseek-v4.1-flash-1214`), окно памяти на 16 сообщений (ключ `channel:chat_id`) и инструмент `save_lead`, который на самом деле вызывает workflow `lead-save`.

![lead-save](docs/screenshots/lead-save.png)

`lead-save` получился толще остальных, потому что в нём живёт вся защита: валидация входа, чтение `config`, подсчёт заявок за сегодня и дневной лимит, вставка строки в `leads`, синк в Google Sheets и карточка админу. Если что-то не так — агент получает аккуратный `{ok:false, error}`, а не падение.

### Каналы

![channel-max](docs/screenshots/channel-max.png)

MAX подключён через обычный webhook `/webhook/max-webhook` и HTTP-вызовы `botapi.max.ru` (у `platform-api2.max.ru` на VPS не проходит TLS-проверка без сертификата Минцифры). Если пришёл текст — сразу в `assistant-core`; если аудио — сначала скачиваем и распознаём.

![channel-whatsapp](docs/screenshots/channel-whatsapp.png)

![channel-avito](docs/screenshots/channel-avito.png)

Шаблоны WhatsApp и Авито — по четыре узла: триггер, нормализация, вызов `assistant-core`, отправка ответа. Порядок подключения описан в [`docs/integrations-channels.md`](docs/integrations-channels.md).

![transcribe-audio](docs/screenshots/transcribe-audio.png)

Telegram-канал целиком — с раскрытыми группами узлов:

![lead-bot-ai, все узлы](docs/screenshots/lead-bot-ai.png)

### Служебные

![lead-bot-sweeper](docs/screenshots/lead-bot-sweeper.png)

![lead-bot-error](docs/screenshots/lead-bot-error.png)

## Хранилище

| Где | Что лежит |
|---|---|
| Data Table `services` | Прайс: 14 услуг с ценой и описанием (копия — `data/services.json`) |
| Data Table `leads` | Заявки: номер, канал, имя, телефон, услуга, желаемое время, комментарий, согласие, статус, `admin_notified` |
| Data Table `config` | Настройки: имя компании, тексты приветствия, `admin_user_id`, `daily_limit`, URL веб-приложения, секрет вебхука MAX |
| Data Table `sessions` | Состояния старого FSM-бота (`lead-bot`), чистит sweeper |
| Google Sheets «Прайс» / «Записи» | Витрина для показа: 14 услуг и 6 демо-заявок `D-20261216-001…006` |

Статусы заявки: `new` → `in_progress` → `closed`. Кнопки статусов работают только у администратора: user_id сверяется с `config.admin_user_id`, остальным приходит вежливый отказ.

## Демо-сценарий (5 минут)

1. Написать боту: «Здравствуйте! Сколько стоит покрасить стены в кафе 120 м²?» — ассистент называет цену по прайсу и предлагает бесплатный выезд замерщика.
2. Написать: «Запишите на замер завтра в 11:00. Меня зовут Андрей, телефон +7 999 123-45-67. Согласен на обработку персональных данных.» — ассистент сохраняет заявку и называет её номер.
3. В чате появляется карточка администратора с кнопками «В работу» / «Закрыть».
4. Показать Data Table `leads` и лист «Записи» в Google Sheets — строка добавилась сама.
5. Нажать «В работу» или «Закрыть» — статус и карточка обновляются.
6. Показать лист «Прайс», Data Table `services` и рассказать про мультиканальность и приватность.

Подробнее — [`docs/demo-scenario.md`](docs/demo-scenario.md), краткое резюме кейса — [`docs/case-summary.md`](docs/case-summary.md).

## Структура репозитория

```
workflows/            экспорты n8n (JSON) — источник истины, сюда же смотрим при отладке
data/                 прайс и демо-заявки
scripts/              apps_script.gs (Google Apps Script), seed_demo.py (пересев демо-данных)
docs/                 описание архитектуры, реализация, каналы, сценарий показа
docs/screenshots/     скриншоты workflow из n8n
.github/              шаблоны issue/PR и CI-проверка JSON
```

## Если разворачивать с нуля

1. Импортировать workflow из `workflows/` в n8n (3.4.4). Legacy `lead-bot.json` можно не импортировать.
2. Создать credentials: Telegram-бот, OpenRouter (чат-модель), OpenRouter STT, MAX-токен — и назначить их узлам.
3. Создать Data Tables `services`, `leads`, `config`, `sessions` и заполнить `services` из `data/services.json`, демо-заявки — `scripts/seed_demo.py` (нужны `N8N_BASE_URL` и `N8N_API_KEY` в окружении).
4. Развернуть веб-приложение Apps Script по [`docs/google-sheets-apps-script.md`](docs/google-sheets-apps-script.md), запустить `setup()` и прописать URL в `config.sheets_webapp_url` и в узле «Sync to Google Sheets».
5. Прописать в `config` администратора (`admin_user_id`) и при необходимости `daily_limit`.
6. Активировать workflow в порядке: `transcribe-audio` → `assistant-core` → `lead-save` → `lead-bot-ai` → `channel-max` → служебные.

Полное описание реализации с идентификаторами и историей отладки — [`docs/n8n-implementation.md`](docs/n8n-implementation.md).

## Что важно знать (грабли, на которые уже наступили)

- Внешний доступ к n8n поднимается через Cloudflare Quick Tunnel, а его URL меняется при перезапуске. После смены URL нужно обновить `WEBHOOK_URL` у n8n, переактивировать `lead-bot-ai` (Telegram переставит webhook) и переподписать webhook MAX/Авито/WhatsApp.
- Память диалога в `assistant-core` — буфер в процессе n8n. Перезапустили контейнер — контекст разговора пропал, заявки при этом целы.
- `lead-bot` (старый FSM) снят с публикации и оставлен как резерв. Не включайте его одновременно с `lead-bot-ai`.
- У одного Telegram-бота может быть только один webhook: credentials чужих ботов из этого n8n не переиспользуем.
- Google Sheets — это витрина для показа. Реальные персональные данные клиентов в демо-режиме никуда, кроме локальной БД, не уходят.

## Безопасность

- Токены и ключи — только в n8n credentials, в репозитории их нет (в `.gitignore` уходят `.env`, `secrets/`).
- Админские действия защищены проверкой `user_id` из `config`; не-админ получает отказ.
- Алерты об ошибках в `lead-bot-error` не содержат персональных данных.
- Если нашли проблему — см. [`SECURITY.md`](SECURITY.md).

## Документация

- [`docs/architecture.md`](docs/architecture.md) — архитектура решения и принятые компромиссы
- [`docs/n8n-implementation.md`](docs/n8n-implementation.md) — что и как собрано в n8n (идентификаторы, проверки, история правок)
- [`docs/integrations-channels.md`](docs/integrations-channels.md) — как подключить Авито, MAX, WhatsApp
- [`docs/google-sheets-apps-script.md`](docs/google-sheets-apps-script.md) — Google Таблица через Apps Script
- [`docs/demo-scenario.md`](docs/demo-scenario.md) — сценарий показа
- [`docs/case-summary.md`](docs/case-summary.md) — кейс в двух абзацах
- [`AGENTS.md`](AGENTS.md) — рабочая инструкция для AI-агента, который сопровождает проект

## Лицензия

[MIT](LICENSE)
