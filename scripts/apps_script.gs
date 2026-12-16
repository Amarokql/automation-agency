/**
 * РемонтПро — демо-стенд: приём заявок из n8n в Google Таблицу.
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
  ['Выезд и смета', 0, 'Бесплатный выезд замерщика на объект и расчёт сметы.'],
  ['Демонтажные работы', 'от 400 ₽/м²', 'Демонтаж старых покрытий, перегородок и отделки с вывозом мусора.'],
  ['Штукатурка и шпаклёвка стен', 'от 550 ₽/м²', 'Выравнивание стен под финишную отделку.'],
  ['Покраска стен и потолков', 'от 350 ₽/м²', 'Покраска в два слоя с подготовкой поверхности.'],
  ['Укладка плитки', 'от 1 200 ₽/м²', 'Укладка керамической плитки и керамогранита.'],
  ['Укладка ламината и кварцвинила', 'от 600 ₽/м²', 'Подготовка основания и укладка покрытия.'],
  ['Стяжка пола', 'от 800 ₽/м²', 'Полусухая или мокрая стяжка пола.'],
  ['Монтаж гипсокартонных перегородок', 'от 1 100 ₽/м²', 'Каркас, обшивка и шумоизоляция перегородок.'],
  ['Потолки под ключ', 'от 900 ₽/м²', 'Монтаж подвесных и гипсокартонных потолков.'],
  ['Электромонтаж', 'от 450 ₽/точка', 'Розетки, выключатели, освещение, штробление.'],
  ['Сантехнические работы', 'от 2 500 ₽/точка', 'Разводка водоснабжения и канализации, установка сантехники.'],
  ['Установка дверей', 'от 4 500 ₽/шт', 'Установка межкомнатных и офисных дверей.'],
  ['Вентиляция и кондиционирование', 'от 5 000 ₽/точка', 'Монтаж вентиляционных решёток и кондиционеров.'],
  ['Клининг после ремонта', 'от 120 ₽/м²', 'Уборка помещения после ремонтных работ.'],
];

const DEMO_LEADS = [
  ['16.12.2026 10:00', 'Алексей Морозов', '+7 (916) 234-56-78', 'Демонтажные работы — 17.12.2026 в 10:00'],
  ['16.12.2026 14:30', 'Марина Соколова', '+7 (903) 456-78-90', 'Покраска стен и потолков — 17.12.2026 в 14:30'],
  ['16.12.2026 11:00', 'Дмитрий Волков', '+7 (925) 678-90-12', 'Укладка плитки — 18.12.2026 в 11:00'],
  ['16.12.2026 16:00', 'Максим Козлов', '+7 (985) 321-45-67', 'Электромонтаж — 18.12.2026 в 16:00'],
  ['16.12.2026 09:30', 'Ольга Морозова', '+7 (910) 789-01-23', 'Клининг после ремонта — 19.12.2026 в 09:30'],
  ['16.12.2026 15:30', 'Сергей Петров', '+7 (951) 876-34-35', 'Монтаж гипсокартонных перегородок — 18.12.2026 в 15:30'],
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
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const count = (name) => { const sh = ss.getSheetByName(name); return sh ? Math.max(sh.getLastRow() - 1, 0) : 0; };
  return json_({ ok: true, service: 'remontpro-demo-webhook', sheets: { 'Прайс': count('Прайс'), 'Записи': count('Записи') } });
}

function importSheet_(name, rows, clearFirst) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (clearFirst) sh.clear();
  if (!Array.isArray(rows) || !rows.length) return 0;
  const start = clearFirst ? 1 : sh.getLastRow() + 1;
  const width = Math.max.apply(null, rows.map(r => r.length));
  const normalized = rows.map(r => r.concat(Array(width - r.length).fill('')));
  sh.getRange(start, 1, normalized.length, width).setValues(normalized);
  if (clearFirst && start === 1) {
    sh.getRange(1, 1, 1, width).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return normalized.length;
}

/** n8n POST: {created_at, name, phone, service, desired_time, lead_id}. */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (data.action === 'ping') return json_({ ok: true, pong: true });
    if (data.action === 'setup') {
      setup();
      const ss0 = SpreadsheetApp.getActiveSpreadsheet();
      const c = (name) => { const sh = ss0.getSheetByName(name); return sh ? Math.max(sh.getLastRow() - 1, 0) : 0; };
      return json_({ ok: true, setup: true, price: c('Прайс'), records: c('Записи') });
    }
    if (data.action === 'import') {
      if (!data.sheet || !Array.isArray(data.rows)) return json_({ ok: false, error: 'sheet и rows обязательны' });
      const importedCount = importSheet_(String(data.sheet), data.rows, data.clear !== false);
      return json_({ ok: true, sheet: data.sheet, rows: importedCount });
    }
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
