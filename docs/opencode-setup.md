# Настройка окружения OpenCode (15.12.2026)

## Модели
Цены OpenRouter за 1M токенов (вход/выход), оценка качества — Artificial Analysis (II — интеллект, EI — инженерия) и Design Arena (agents).

| Роль | Модель | Цена | Качество | Почему |
|---|---|---|---|---|
| Основная (build, explore, general, summary, compaction) | `openrouter/deepseek/deepseek-v4.1-flash-1214` | $0.04 / $0.38, кэш $0.01, 1M ctx | Свежий релиз 14.12.2026 для coding agents, параллельные вызовы инструментов, reasoning high | В 10–50 раз дешевле флагманов, качество достаточно для сборки и правок |
| Планирование (plan) | `openrouter/google/gemini-4-neon` | $3 / $15, кэш $0.15, 1M ctx | II=62, EI=67, agents arena=1306 | Сильнейший разумный компромисс для архитектуры и планов; вызывается только на планирование |
| Фолбэк 1 | `openrouter/google/gemini-4-hydrogen` | $1.50 / $7.50 | II=54, EI=60 | Дешёвый и мощный запасной вариант |
| Фолбэк 2 | `openrouter/openai/gpt-6.1-terra` | $1 / $5 | II=51, EI=55 | Второй запасной, другая экосистема |
| Разовая архитектура | `anthropic/claude-fable-5.2` | $8 / $40 | II=65, EI=73, agents arena=1372 — топ каталога | Использована один раз для docs/architecture.md |

Отклонены как постоянные: `claude-fable-5.2` и `gpt-6.3-astra` ($8/$40 — слишком дорого для итераций), `claude-sonnet-5.5` и `gpt-6.2-sol` ($2/$10 — в 5–10 раз дороже DeepSeek без пропорционального выигрыша), `claude-haiku-5.5` / `gpt-6-luna` (слабы для основной работы), `claude-opus-5.5` ($4/$20, II=59) — хороший резерв для сложных задач, но не повседневная модель при текущем балансе.

## Подключённые плагины (все совместимы с OpenCode v2.5.1)

| Плагин | Версия | Назначение |
|---|---|---|
| `opencode-runtime-fallback` | 0.3.1 | Авто-переключение на резервную модель при 429/5xx/таймауте. Конфиг: `~/.config/opencode/opencode-fallback.json` (цепочка выше, timeout 90 с, cooldown 120 с) |
| `@ramtinj95/opencode-tokenscope` | 2.1.0 | Отчёт по токенам/кэшу/стоимости, команда `/tokenscope` внутри сессии |
| `opencode-trim` | 0.14.9 (пин) | Сжатие вывода инструментов и прунинг контекста, кэп 250k токенов, авто-компакция; заявлена проверка на v2.4.4–v2.5.1 |

Отклонены: `opencode-guardian` (13 жёстких правил стиля/кода, конфликтует с текущим стилем работы), `envsitter-guard` (дублирует встроенный `ask` на `.env`), `opencode-plugin-flow` (preview, лишняя процессная надстройка), `opencode-skill-creator` (пока не нужен), плагины памяти (внешние сервисы или непроверенная совместимость с v2).

## Навыки (skills)
- 15 официальных n8n Skills из `github.com/n8n-io/skills` → `~/.local/share/opencode/n8n-skills/skills`, прописаны в `opencode.json` в `skills`.
- Перед любой задачей n8n загружать `using-n8n-skills-official`, затем профильные (`n8n-workflow-lifecycle-official`, `n8n-expressions-official`, `n8n-error-handling-official`, `n8n-credentials-and-security-official` и др.).
- Штатный плагин `n8n-skills` несовместим с OpenCode v2.5.1 (PluginModule.LoadError: требуется default export с id) — удалён.

## Файлы конфигурации
- `~/.config/opencode/opencode.json`: модель по умолчанию, `default_agent: build`, `plan` → Gemini 4 Neon, `share: disabled`, `update: notify`, MCP `n8n-mcp`, плагины, путь к skills.
- `~/.config/opencode/opencode-fallback.json`: цепочка фолбэка.
- MCP URL привязан к текущему Quick Tunnel (`{{cloudflare_tunnel_url}}`); после перезапуска cloudflared обновить URL и в n8n (`WEBHOOK_URL`), и в конфиге OpenCode.

## Проверка и стоимость
- Тест `opencode run` на модели по умолчанию: ответ «OK» за 3.6 с.
- Генерация `docs/architecture.md` обошлась в $1.52 (три вызова Fable 5.2: $0.49 + $0.73 + $0.30).
- Урок: Fable 5.2 с `max_tokens=12000` потратила все токены на reasoning и вернула пустой ответ (`finish_reason: length`). Для премиальных reasoning-моделей задавать запас токенов, а длинный документ генерировать частями с `reasoning.effort: low`.
- Нерасчётное потребление (~$2.4): попытка `opencode run` с Fable 5.2 упёрлась в timeout и запустила фолбэк-модели. Премиальные модели для одноразовых задач лучше вызывать напрямую через API, не через runtime-fallback.
- Баланс OpenRouter на момент завершения настройки: ~$2.9 из $10. Перед этапом сборки workflow рекомендуется пополнить.
