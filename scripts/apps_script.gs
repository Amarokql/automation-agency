/**
 * Зубная фея — демо-стенд: приём заявок из n8n в Google Таблицу.
 *
 * Установка:
 *  1) Откройте Google Таблицу -> Расширения -> Apps Script.
 *  2) Вставьте этот код, сохраните.
 *  3) Запустите функцию setup() один раз (создаст листы «Прайс» и «Записи» с демо-данными).
 *  4) Развернуть -> Новое развёртывание -> тип «Веб-приложение»:
 *     Запуск от имени: Я; У кого есть доступ: Все.
 *  5) Скопируйте URL вида https://script.google.com/macros/s/.../exec — его нужно указать в n8n.
 */

const SERVICES = [
  ['Профессиональная гигиена полости рта', 4500, 'Комплексная чистка зубов от налёта и зубного камня ультразвуком и Air Flow с полировкой эмали.'],
  ['Лечение кариеса', 5500, 'Удаление поражённых тканей и установка современной светоотверждаемой пломбы под местной анестезией.'],
  ['Первичная консультация и осмотр', 1000, 'Осмотр полости рта врачом-стоматологом, диагностика состояния зубов и составление плана лечения.'],
  ['Удаление зуба (простое)', 3500, 'Безболезненное удаление зуба с применением эффективной местной анестезии и рекомендациями по уходу.'],
  ['Отбеливание зубов', 15000, 'Бережное клиническое отбеливание эмали на несколько тонов за один визит.'],
  ['Лечение пульпита', 12000, 'Эндодонтическое лечение корневых каналов с последующим восстановлением коронковой части зуба.'],
  ['Установка металлокерамической коронки', 18000, 'Изготовление и фиксация прочной эстетичной коронки для восстановления разрушенного зуба.'],
];

const DEMO_LEADS = [
  ['07.12.2026 10:00', 'Иванова Анна Сергеевна', '+7 (916) 234-56-78', 'Профессиональная гигиена полости рта — 07.12.2026 в 10:00'],
  ['07.12.2026 14:30', 'Петров Дмитрий Алексеевич', '+7 (903) 456-78-90', 'Лечение кариеса — 07.12.2026 в 14:30'],
  ['08.12.2026 11:00', 'Смирнова Елена Викторовна', '+7 (925) 678-90-12', 'Первичная консультация и осмотр — 08.12.2026 в 11:00'],
  ['08.12.2026 16:00', 'Козлов Максим Игоревич', '+7 (985) 321-45-67', 'Отбеливание зубов — 08.12.2026 в 16:00'],
  ['09.12.2026 09:30', 'Морозова Ольга Николаевна', '+7 (910) 789-01-23', 'Удаление зуба (простое) — 09.12.2026 в 09:30'],
  ['07.12.2026 15:30', 'Тимофей', '+7 (951) 876-34-35', 'Лечение пульпита — 07.12.2026 в 15:30'],
];

/** Создаёт/перезаполняет листы «Прайс» и «Записи» демо-данными. */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const price = ss.getSheetByName('Прайс') || ss.insertSheet('Прайс');
  const records = ss.getSheetByName('Записи') || ss.insertSheet('Записи');
  price.clear();
  records.clear();

  price.getRange(1, 1, 1, 3).setValues([['услуга', 'цена', 'описание']]).setFontWeight('bold');
  price.getRange(2, 1, SERVICES.length, 3).setValues(SERVICES);
  price.getRange(SERVICES.length + 4, 1).setValue('Примечание: данные вымышленные (демо). Актуальные услуги, цены и описания фиксирует заказчик.');
  price.setFrozenRows(1);
  price.setColumnWidth(1, 320);
  price.setColumnWidth(3, 520);
  price.getRange('B2:B' + (SERVICES.length + 1)).setNumberFormat('# ##0 ₽');

  records.getRange(1, 1, 1, 4).setValues([['Дата/Время создания', 'Имя клиента', 'Телефон', 'Услуга и желаемое время']]).setFontWeight('bold');
  records.getRange(2, 1, DEMO_LEADS.length, 4).setValues(DEMO_LEADS);
  records.setFrozenRows(1);
  records.setColumnWidth(1, 180);
  records.setColumnWidth(2, 230);
  records.setColumnWidth(3, 170);
  records.setColumnWidth(4, 430);
}

function doGet() {
  return json_({ ok: true, service: 'zubnaya-feya-demo-webhook' });
}

/** n8n POST: {created_at, name, phone, service, desired_time, lead_id}. */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (data.action === 'ping') return json_({ ok: true, pong: true });
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName('Записи');
    if (!sheet) { setup(); sheet = ss.getSheetByName('Записи'); }
    const created = formatCreated_(data.created_at);
    const serviceTime = [data.service || '', data.desired_time || ''].filter(String).join(' — ');
    sheet.appendRow([created, data.name || '', data.phone || '', serviceTime]);
    return json_({ ok: true, row: sheet.getLastRow(), lead_id: data.lead_id || null });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

function formatCreated_(value) {
  if (!value) return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm');
  const d = new Date(value);
  if (isNaN(d.getTime())) return String(value);
  return Utilities.formatDate(d, Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm');
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
