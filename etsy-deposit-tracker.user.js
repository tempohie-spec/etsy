// ==UserScript==
// @name         Etsy Deposit Tracker
// @namespace    etsy-deposit-tracker
// @version      2.2
// @description  Quét các khoản "Deposit" (sent to your bank account / sent to your Payoneer Wallet) trong sao kê Etsy theo khoảng ngày do bạn chọn, lấy thẳng dữ liệu từ API nội bộ của trang sao kê (nhanh, đối chiếu được tổng số dòng), hỗ trợ mọi định dạng ngày theo locale, in kết quả ra Console, xuất CSV. Tự cập nhật từ GitHub.
// @match        https://www.etsy.com/your/account/payments/monthly-statement*
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_deleteValue
// @grant        GM_addStyle
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/tempohie-spec/etsy/main/etsy-deposit-tracker.user.js
// @downloadURL  https://raw.githubusercontent.com/tempohie-spec/etsy/main/etsy-deposit-tracker.user.js
// ==/UserScript==

(function () {
  'use strict';

  const STATE_KEY = 'etsyDepositTrackerState_v1';
  const COLLAPSED_KEY = 'etsyDepositTrackerCollapsed';
  const POS_KEY = 'etsyDepositTrackerPos';
  const UPDATE_URL = 'https://raw.githubusercontent.com/tempohie-spec/etsy/main/etsy-deposit-tracker.user.js';
  // Đọc thẳng từ @version (GM_info luôn có sẵn, không cần @grant) để không phải sửa 2 chỗ
  // mỗi lần tăng phiên bản. '2.2' chỉ là giá trị dự phòng.
  const SCRIPT_VERSION =
    (typeof GM_info !== 'undefined' && GM_info.script && GM_info.script.version) || '2.2';
  const LOG = '[Etsy Deposit]';

  // ---------- Tiện ích chung ----------
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const loadState = () => GM_getValue(STATE_KEY, null);
  const saveState = (s) => GM_setValue(STATE_KEY, s);
  const clearState = () => GM_deleteValue(STATE_KEY);

  // Dừng: kiểm tra trạng thái đã lưu (nút Dừng ghi active=false vào storage).
  function isStopped() {
    const s = loadState();
    return !s || !s.active;
  }

  const MONTHS = {
    jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
    jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
  };

  function monthIndex(name) {
    const idx = MONTHS[name.slice(0, 3).toLowerCase()];
    return idx === undefined ? null : idx;
  }

  function parseListDate(str) {
    if (!str) return null;
    let m = str.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s*(\d{4})$/);
    let mon;
    let day;
    let year;
    if (m) {
      mon = monthIndex(m[1]);
      day = +m[2];
      year = +m[3];
    } else {
      m = str.match(/^(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s*(\d{4})$/);
      if (!m) return null;
      day = +m[1];
      mon = monthIndex(m[2]);
      year = +m[3];
    }
    if (mon === null || day < 1 || day > 31) return null;
    return new Date(year, mon, day);
  }

  const toISO = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  // Tách số tiền, hỗ trợ cả "1,234.56" (US) và "1.234,56" (EU).
  function parseAmount(text) {
    const m = text.match(/\d[\d.,]*/);
    if (!m) return { number: null, raw: '' };
    let s = m[0].replace(/[.,]$/, '');
    const lastDot = s.lastIndexOf('.');
    const lastComma = s.lastIndexOf(',');
    if (lastComma > lastDot && s.length - lastComma - 1 !== 3) {
      // dấu phẩy là dấu thập phân (vd "1.234,56" hoặc "12,5")
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
    const n = parseFloat(s);
    return { number: Number.isFinite(n) ? n : null, raw: m[0] };
  }

  // ---------- Giao diện điều khiển ----------
  GM_addStyle(`
    #edt-panel {
      position: fixed; top: 80px; right: 20px; width: 320px;
      background: #fff; border: 1px solid #ccc; border-radius: 8px;
      box-shadow: 0 4px 16px rgba(0,0,0,0.15); z-index: 999999;
      font-family: Arial, sans-serif; font-size: 13px; color: #222;
      max-height: 80vh; overflow-y: auto;
    }
    #edt-panel h3 { margin: 0; padding: 10px 12px; background: #f5f2ea; border-bottom: 1px solid #ddd; font-size: 14px; }
    #edt-panel h3 a { font-weight: normal; font-size: 11px; margin-left: 6px; color: #f56400; }
    #edt-panel h3 { cursor: move; user-select: none; touch-action: none; }
    #edt-panel.edt-collapsed { width: auto; }
    #edt-panel.edt-collapsed h3 { border-bottom: none; }
    #edt-panel.edt-collapsed #edt-body { display: none; }
    #edt-body { padding: 10px 12px; }
    #edt-panel label { display: block; margin: 6px 0 2px; font-weight: bold; }
    #edt-panel input[type=date] { width: 100%; box-sizing: border-box; padding: 4px; margin-bottom: 6px; }
    #edt-panel button { padding: 6px 10px; margin-right: 6px; margin-top: 4px; cursor: pointer; border-radius: 4px; border: 1px solid #999; background: #f0f0f0; }
    #edt-panel button.primary { background: #f56400; color: #fff; border-color: #f56400; }
    #edt-panel button:disabled { opacity: .5; cursor: default; }
    #edt-status { margin-top: 8px; font-style: italic; color: #555; white-space: pre-wrap; }
    #edt-results table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
    #edt-results th, #edt-results td { border: 1px solid #ddd; padding: 3px 5px; text-align: left; }
    #edt-total { margin-top: 6px; font-weight: bold; }
  `);

  const $ = (id) => document.getElementById(id);

  function ensurePanel() {
    if ($('edt-panel')) return;

    const panel = document.createElement('div');
    panel.id = 'edt-panel';
    panel.innerHTML = `
      <h3 id="edt-title" title="Bấm để Ẩn/Hiện, giữ chuột và kéo để di chuyển"><span id="edt-caret">▾</span> Etsy Deposit Tracker <span style="font-weight:normal;color:#888;">v${SCRIPT_VERSION}</span>
        <a href="${UPDATE_URL}" target="_blank" rel="noopener" title="Mở link cài đặt để cập nhật ngay bản mới nhất">Cập nhật</a>
      </h3>
      <div id="edt-body">
        <label for="edt-start">Từ ngày</label>
        <input type="date" id="edt-start" />
        <label for="edt-end">Đến ngày</label>
        <input type="date" id="edt-end" />
        <div>
          <button id="edt-start-btn" class="primary">Bắt đầu</button>
          <button id="edt-stop-btn">Dừng</button>
          <button id="edt-clear-btn">Xoá kết quả</button>
        </div>
        <div id="edt-status"></div>
        <div id="edt-results"></div>
        <div id="edt-total"></div>
        <div><button id="edt-csv-btn" style="display:none;">Tải CSV</button></div>
      </div>
    `;
    document.body.appendChild(panel);

    $('edt-start-btn').addEventListener('click', onStartClick);
    $('edt-stop-btn').addEventListener('click', onStopClick);
    $('edt-clear-btn').addEventListener('click', onClearClick);
    $('edt-csv-btn').addEventListener('click', downloadCsv);

    // Thanh tiêu đề: bấm (không di chuột) để Ẩn/Hiện, giữ chuột và kéo để di chuyển panel.
    // Phân biệt bấm/kéo bằng ngưỡng 5px để kéo xong không bị ẩn/hiện nhầm.
    const title = $('edt-title');
    let drag = null;
    title.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('a')) return; // link "Cập nhật" giữ nguyên
      const rect = panel.getBoundingClientRect();
      drag = { x: e.clientX, y: e.clientY, dx: e.clientX - rect.left, dy: e.clientY - rect.top, moved: false };
      title.setPointerCapture(e.pointerId);
    });
    title.addEventListener('pointermove', (e) => {
      if (!drag) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
      drag.moved = true;
      movePanel(e.clientX - drag.dx, e.clientY - drag.dy);
    });
    title.addEventListener('pointerup', (e) => {
      if (!drag) return;
      const { moved } = drag;
      drag = null;
      title.releasePointerCapture(e.pointerId);
      if (moved) {
        const rect = panel.getBoundingClientRect();
        GM_setValue(POS_KEY, { left: rect.left, top: rect.top });
      } else {
        setCollapsed(!GM_getValue(COLLAPSED_KEY, false));
      }
    });
    title.addEventListener('pointercancel', () => { drag = null; });

    setCollapsed(GM_getValue(COLLAPSED_KEY, false));
    const pos = GM_getValue(POS_KEY, null);
    if (pos) movePanel(pos.left, pos.top);
    // Thu nhỏ cửa sổ thì kéo panel về lại trong màn hình.
    window.addEventListener('resize', () => {
      const rect = panel.getBoundingClientRect();
      if (GM_getValue(POS_KEY, null)) movePanel(rect.left, rect.top);
    });
  }

  // Đặt panel tại toạ độ (left, top), luôn giữ thanh tiêu đề nằm trong màn hình.
  function movePanel(left, top) {
    const panel = $('edt-panel');
    const w = panel.offsetWidth;
    const h = $('edt-title').offsetHeight;
    panel.style.left = Math.min(Math.max(0, left), Math.max(0, window.innerWidth - w)) + 'px';
    panel.style.top = Math.min(Math.max(0, top), Math.max(0, window.innerHeight - h)) + 'px';
    panel.style.right = 'auto';
  }

  function setCollapsed(collapsed) {
    GM_setValue(COLLAPSED_KEY, collapsed);
    $('edt-panel').classList.toggle('edt-collapsed', collapsed);
    $('edt-caret').textContent = collapsed ? '▸' : '▾';
  }

  function updateStatus(text) {
    ensurePanel();
    $('edt-status').textContent = text;
  }

  function setRunningUi(running) {
    ensurePanel();
    $('edt-start-btn').disabled = running;
    $('edt-clear-btn').disabled = running;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  function renderResultsPreview(results) {
    ensurePanel();
    const sorted = [...results].sort((a, b) => b.dateISO.localeCompare(a.dateISO));
    const rowsHtml = sorted
      .map((r) =>
        '<tr>' +
        [r.date, r.amountNumber ?? '', r.destination || '', r.page ?? '']
          .map((v) => `<td>${escapeHtml(v)}</td>`)
          .join('') +
        '</tr>'
      )
      .join('');
    $('edt-results').innerHTML =
      '<table><thead><tr><th>Ngày</th><th>Số tiền</th><th>Nơi nhận</th><th>Trang</th></tr></thead>' +
      `<tbody>${rowsHtml}</tbody></table>`;

    const totals = {};
    for (const r of results) {
      if (r.amountNumber == null) continue;
      const cur = r.currencyLabel || '';
      totals[cur] = (totals[cur] || 0) + r.amountNumber;
    }
    $('edt-total').textContent = Object.entries(totals)
      .map(([cur, sum]) => `Tổng ${cur || '(không rõ đơn vị)'}: ${(Math.round(sum * 100) / 100).toLocaleString()}`)
      .join(' | ');
  }

  const csvCell = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  function downloadCsv() {
    const s = loadState();
    const results = (s && s.results) || [];
    if (!results.length) {
      alert('Chưa có dữ liệu để xuất.');
      return;
    }
    const sorted = [...results].sort((a, b) => a.dateISO.localeCompare(b.dateISO));
    const lines = ['Date,Date ISO,Amount Number,Destination,Page'];
    for (const r of sorted) {
      // "Aug 3, 2026" có dấu phẩy nên phải bọc ngoặc kép, nếu không CSV bị lệch cột.
      lines.push([r.date, r.dateISO, r.amountNumber, r.destination, r.page].map(csvCell).join(','));
    }
    // BOM để Excel đọc đúng UTF-8.
    const blob = new Blob(['﻿' + lines.join('\n') + '\n'], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `etsy-deposits-${s.startDate}_to_${s.endDate}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  let running = false; // chặn bấm "Bắt đầu" 2 lần tạo 2 vòng lặp chạy song song

  async function onStartClick() {
    if (running) return;
    const startVal = $('edt-start').value;
    const endVal = $('edt-end').value;
    if (!startVal || !endVal) {
      alert('Vui lòng chọn cả ngày bắt đầu và ngày kết thúc.');
      return;
    }
    if (startVal > endVal) {
      alert('Ngày bắt đầu phải trước ngày kết thúc.');
      return;
    }

    const state = {
      active: true,
      startDate: startVal,
      endDate: endVal,
      results: [],
      currentMonth: null,
      currentYear: null,
    };
    saveState(state);
    $('edt-csv-btn').style.display = 'none';
    console.log(`${LOG} Bắt đầu quét từ ${startVal} đến ${endVal}`);
    runAutomation(state);
  }

  function onStopClick() {
    const s = loadState();
    if (s) {
      s.active = false;
      saveState(s);
    }
    updateStatus('Đã dừng theo yêu cầu.');
  }

  function onClearClick() {
    if (running) return;
    clearState();
    $('edt-results').innerHTML = '';
    $('edt-total').textContent = '';
    $('edt-csv-btn').style.display = 'none';
    updateStatus('');
  }

  // ---------- Quét qua API nội bộ của Etsy (v2.1) ----------
  // Trang sao kê tự gọi 2 API này; script gọi lại y hệt (cùng domain, tự mang cookie đăng nhập):
  //   /api/v3/ajax/bespoke/shop/{id}/payments/monthly-statement-data?month&year&summary=true&statements=false
  //     -> trang đầu (recent_activities_paged) + tổng số dòng (number_of_ledger_entries)
  //   /api/v3/ajax/shop/{id}/payments/ledger-entries?limit&max_sequence&offset&month_range=true&month&year
  //     -> các trang tiếp theo
  // Ưu điểm: nhận diện deposit bằng parent_category/type_raw thay vì dò chữ, không phải bấm
  // phân trang, và đối chiếu được số dòng đã lấy với tổng số dòng Etsy báo.

  function findShopId() {
    const re = /\/api\/v3\/ajax\/(?:bespoke\/)?shop\/(\d+)\/payments\//;
    for (const e of performance.getEntriesByType('resource')) {
      const m = e.name.match(re);
      if (m) return m[1];
    }
    const html = document.documentElement.innerHTML;
    const m = html.match(/shop\/(\d+)\/payments\//) || html.match(/"shop_id"\s*:\s*"?(\d+)/);
    return m ? m[1] : null;
  }

  async function apiGet(path) {
    const headers = { accept: 'application/json', 'x-requested-with': 'XMLHttpRequest' };
    const csrf = document.querySelector('meta[name="csrf_token"]');
    if (csrf && csrf.content) headers['x-csrf-token'] = csrf.content;
    const res = await fetch(path, { credentials: 'same-origin', headers });
    if (!res.ok) throw new Error(`HTTP ${res.status} khi gọi ${path}`);
    return res.json();
  }

  // ledger-entries có thể trả mảng trực tiếp hoặc object bọc mảng; lấy mảng dòng đầu tiên tìm thấy.
  function extractEntries(data) {
    if (Array.isArray(data)) return data;
    if (data && typeof data === 'object') {
      if (Array.isArray(data.recent_activities_paged)) return data.recent_activities_paged;
      for (const v of Object.values(data)) {
        if (Array.isArray(v) && v.length && v[0] && 'sequence' in v[0]) return v;
      }
    }
    return [];
  }

  const stripHtml = (s) => {
    const d = document.createElement('div');
    d.innerHTML = s || '';
    return d.textContent.trim();
  };

  // Lấy toàn bộ dòng sao kê của 1 tháng. Trả về { entries, total }.
  async function fetchMonthEntries(shopId, month, year, startDate) {
    const first = await apiGet(
      `/api/v3/ajax/bespoke/shop/${shopId}/payments/monthly-statement-data?month=${month}&year=${year}&summary=true&statements=false`
    );
    const total = typeof first.number_of_ledger_entries === 'number' ? first.number_of_ledger_entries : null;
    const byId = new Map();
    const add = (list) => {
      let added = 0;
      for (const e of list) {
        if (e && e.id != null && !byId.has(e.id)) {
          byId.set(e.id, e);
          added++;
        }
      }
      return added;
    };
    const firstList = extractEntries(first);
    add(firstList);
    if (!firstList.length) return { entries: [], total };

    const maxSeq = Math.max(...firstList.map((e) => e.sequence));
    let limit = 100;
    let offset = byId.size;
    let cursorMode = false; // dự phòng: phân trang bằng max_sequence thay vì offset
    let minSeq = Math.min(...firstList.map((e) => e.sequence));

    for (let guard = 0; guard < 500; guard++) {
      if (total !== null && byId.size >= total) break;
      if (isStopped()) return null;
      // Đã đi qua ngày bắt đầu thì không cần tải thêm (dòng xếp mới -> cũ).
      const oldest = [...byId.values()].reduce((a, b) => (a.sequence < b.sequence ? a : b));
      const oldestDate = parseListDate(oldest.date);
      if (oldestDate && oldestDate < startDate) break;

      const q = cursorMode
        ? `limit=${limit}&max_sequence=${minSeq - 1}&offset=0`
        : `limit=${limit}&max_sequence=${maxSeq}&offset=${offset}`;
      let list;
      try {
        list = extractEntries(
          await apiGet(`/api/v3/ajax/shop/${shopId}/payments/ledger-entries?${q}&month_range=true&month=${month}&year=${year}`)
        );
      } catch (err) {
        if (limit !== 30) {
          limit = 30; // có thể Etsy không nhận limit lớn, thử lại với 30 như trang web
          continue;
        }
        throw err;
      }
      const added = add(list);
      updateStatus(`[API] Tháng ${month}/${year}: đã tải ${byId.size}${total !== null ? '/' + total : ''} dòng...`);
      if (!list.length) break;
      if (!added) {
        if (cursorMode) break;
        cursorMode = true; // offset không đưa ra dòng mới -> thử kiểu max_sequence
        continue;
      }
      offset += list.length;
      minSeq = Math.min(minSeq, ...list.map((e) => e.sequence));
      await sleep(150); // nhẹ tay với server
    }

    const entries = [...byId.values()].sort((a, b) => b.sequence - a.sequence);
    return { entries, total };
  }

  // Trả về { results, warnings } hoặc 'stopped' nếu bị Dừng; lỗi thì throw (hiện trên panel).
  async function scanViaApi(state, startDate, endDate, startYM, endYM) {
    const shopId = findShopId();
    if (!shopId) {
      throw new Error('Không tìm thấy shop id. Hãy tải lại trang sao kê rồi bấm Bắt đầu lại.');
    }
    console.log(`${LOG} [API] Shop ${shopId}, quét từ ${state.startDate} đến ${state.endDate}`);
    const results = [];
    const warnings = [];
    {
      for (let ym = endYM; ym >= startYM; ym--) {
        if (isStopped()) return 'stopped';
        const month = (ym % 12) + 1;
        const year = Math.floor(ym / 12);
        state.currentMonth = month;
        state.currentYear = year;
        updateStatus(`[API] Đang tải tháng ${month}/${year}...`);
        const r = await fetchMonthEntries(shopId, month, year, startDate);
        if (!r) return 'stopped';
        const { entries, total } = r;

        // Kiểm tra đủ dữ liệu: số dòng tải được so với tổng Etsy báo.
        const reachedStart = entries.length && (parseListDate(entries[entries.length - 1].date) || endDate) < startDate;
        if (total !== null && entries.length < total && !reachedStart) {
          const w = `Tháng ${month}/${year}: chỉ tải được ${entries.length}/${total} dòng.`;
          console.warn(`${LOG} [API] ${w}`);
          warnings.push(w);
        } else {
          console.log(`${LOG} [API] Tháng ${month}/${year}: ${entries.length}${total !== null ? '/' + total : ''} dòng`);
        }

        entries.forEach((e, idx) => {
          const isDeposit = e.parent_category === 'deposit' || /^DISBURSE/i.test(e.type_raw || '');
          if (!isDeposit) return;
          const text = stripHtml(e.description && e.description.primary);
          const sentMatch = text.match(/sent to your (bank account|payoneer wallet)/i);
          if (!sentMatch) {
            console.warn(`${LOG} [API] Bỏ qua dòng deposit không phải chuyển tiền: ${e.date} | ${text}`);
            return;
          }
          const rowDate = parseListDate((e.date || '').trim());
          if (!rowDate || rowDate < startDate || rowDate > endDate) return;
          const chunk = (text.match(/^(.+?)\s+sent to your/i) || [, text])[1];
          const { number } = parseAmount(chunk);
          const currency = (e.balanceMoney && e.balanceMoney.currencyCode) || '';
          const entry = {
            key: 'api|' + e.id,
            date: e.date,
            dateISO: toISO(rowDate),
            amountText: text,
            amountNumber: number,
            currencyLabel: currency,
            destination: /payoneer/i.test(sentMatch[1]) ? 'Payoneer Wallet' : 'Bank Account',
            page: Math.floor(idx / 30) + 1, // trang tương ứng trên web (30 dòng/trang)
          };
          results.push(entry);
          console.log(`${LOG} [API] Trang ${entry.page} | ${entry.date} -> ${entry.amountNumber} ${currency} (${entry.destination})`);
        });
        state.results = results;
        saveState(state);
        renderResultsPreview(results);
      }
    }
    return { results, warnings };
  }

  // ---------- Vòng lặp tự động chính ----------
  async function runAutomation(state) {
    if (running) return;
    running = true;
    setRunningUi(true);
    try {
      await runAutomationInner(state);
    } catch (err) {
      console.error(`${LOG} Lỗi:`, err);
      state.active = false;
      saveState(state);
      updateStatus(`Lỗi: ${err && err.message ? err.message : err}`);
    } finally {
      running = false;
      setRunningUi(false);
    }
  }

  async function runAutomationInner(state) {
    const startDate = new Date(state.startDate + 'T00:00:00');
    const endDate = new Date(state.endDate + 'T23:59:59');
    const startYM = startDate.getFullYear() * 12 + startDate.getMonth();
    const endYM = endDate.getFullYear() * 12 + endDate.getMonth();

    const r = await scanViaApi(state, startDate, endDate, startYM, endYM);
    if (r === 'stopped') {
      updateStatus('Đã dừng.');
      return;
    }
    state.results = r.results;
    finish(r.results, state);
    if (r.warnings.length) {
      updateStatus(
        `CẢNH BÁO: kết quả có thể thiếu.\n${r.warnings.join('\n')}\n` +
          `Đã tìm thấy ${r.results.length} khoản. Hãy bấm Bắt đầu để quét lại.`
      );
    }
  }


  function finish(results, state) {
    state.active = false;
    saveState(state);
    updateStatus(`Hoàn tất! Tìm thấy ${results.length} khoản deposit từ ${state.startDate} đến ${state.endDate}.`);
    console.log(`${LOG} Hoàn tất. Tổng cộng ${results.length} khoản deposit.`);
    console.table(results.map((r) => ({ Page: r.page, Date: r.date, Amount: r.amountNumber, Destination: r.destination })));
    renderResultsPreview(results);
    $('edt-csv-btn').style.display = 'inline-block';
  }

  // ---------- Khởi động khi trang load ----------
  async function init() {
    ensurePanel();
    const state = loadState();
    if (!state) return;
    $('edt-start').value = state.startDate || '';
    $('edt-end').value = state.endDate || '';
    if (state.results && state.results.length) {
      renderResultsPreview(state.results);
      if (!state.active) $('edt-csv-btn').style.display = 'inline-block';
    }
    if (state.active) {
      updateStatus('Tiếp tục quét...');
      await runAutomation(state);
    }
  }

  // @run-at document-idle: DOM đã sẵn sàng, chỉ chờ thêm chút cho Etsy render xong.
  setTimeout(init, 500);
})();
