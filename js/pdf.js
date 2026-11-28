(function (globalScope) {
  'use strict';

  const PAGE_W = 1240;
  const PAGE_H = 1754;
  const MARGIN = 64;
  const CONTENT_W = PAGE_W - MARGIN * 2;
  const FOOTER_Y = PAGE_H - 42;
  const FONT_FAMILY = "'Kantumruy Pro', 'Plus Jakarta Sans', 'Noto Sans Khmer', 'Khmer OS Siemreap', 'Leelawadee UI', system-ui, sans-serif";

  function encodeAscii(str) {
    const out = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) {
      out[i] = str.charCodeAt(i) & 0xff;
    }
    return out;
  }

  function dataUrlToBytes(dataUrl) {
    const base64 = dataUrl.split(',')[1] || '';
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  }

  function buildPdfFromJpegPages(pages) {
    const chunks = [];
    let bytePos = 0;
    const offsets = {};

    function pushBytes(u8) {
      chunks.push(u8);
      bytePos += u8.length;
    }

    function pushText(str) {
      pushBytes(encodeAscii(str));
    }

    // PDF 1.4 Header + binary marker
    pushText('%PDF-1.4\n');
    pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

    const pageIds = pages.map((_, idx) => 3 + idx * 3);
    const maxObj = 2 + pages.length * 3;

    // 1: Catalog
    offsets[1] = bytePos;
    pushText('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    // 2: Pages
    offsets[2] = bytePos;
    pushText(`2 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>\nendobj\n`);

    // Each page: Page obj, Content stream obj, Image XObject obj
    pages.forEach((p, idx) => {
      const pageId = 3 + idx * 3;
      const contentId = pageId + 1;
      const imgId = pageId + 2;

      offsets[pageId] = bytePos;
      pushText(
        `${pageId} 0 obj\n` +
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] ` +
        `/Resources << /XObject << /Im${idx} ${imgId} 0 R >> >> ` +
        `/Contents ${contentId} 0 R >>\nendobj\n`
      );

      const streamCmd = `q\n595.28 0 0 841.89 0 0 cm\n/Im${idx} Do\nQ\n`;
      offsets[contentId] = bytePos;
      pushText(`${contentId} 0 obj\n<< /Length ${streamCmd.length} >>\nstream\n${streamCmd}endstream\nendobj\n`);

      offsets[imgId] = bytePos;
      pushText(
        `${imgId} 0 obj\n` +
        `<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpegBytes.length} >>\nstream\n`
      );
      pushBytes(p.jpegBytes);
      pushText('\nendstream\nendobj\n');
    });

    const xrefOffset = bytePos;
    pushText(`xref\n0 ${maxObj + 1}\n0000000000 65535 f \n`);
    for (let id = 1; id <= maxObj; id++) {
      const offStr = String(offsets[id]).padStart(10, '0');
      pushText(`${offStr} 00000 n \n`);
    }

    pushText(`trailer\n<< /Size ${maxObj + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

    const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
    const out = new Uint8Array(totalLen);
    let cursor = 0;
    for (const c of chunks) {
      out.set(c, cursor);
      cursor += c.length;
    }
    return out;
  }

  function loadLogoImage(src) {
    return new Promise((resolve) => {
      if (typeof Image === 'undefined') {
        resolve(null);
        return;
      }
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function fillRoundRect(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function fitText(ctx, text, maxWidth) {
    const str = String(text || '');
    if (ctx.measureText(str).width <= maxWidth) return str;
    let lo = 0;
    let hi = str.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (ctx.measureText(`${str.slice(0, mid)}…`).width <= maxWidth) lo = mid;
      else hi = mid - 1;
    }
    return `${str.slice(0, lo)}…`;
  }

  function createDocContext(reportTitle, appName) {
    const pages = [];
    let canvas = null;
    let ctx = null;
    let y = MARGIN;

    function addPage(isFirst) {
      canvas = document.createElement('canvas');
      canvas.width = PAGE_W;
      canvas.height = PAGE_H;
      ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, PAGE_W, PAGE_H);
      pages.push(canvas);
      y = MARGIN;

      if (!isFirst) {
        ctx.font = `600 18px ${FONT_FAMILY}`;
        ctx.fillStyle = '#64748b';
        ctx.textAlign = 'left';
        ctx.fillText(appName, MARGIN, y + 18);
        ctx.textAlign = 'right';
        ctx.fillText(reportTitle, PAGE_W - MARGIN, y + 18);
        ctx.textAlign = 'left';
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(MARGIN, y + 32);
        ctx.lineTo(PAGE_W - MARGIN, y + 32);
        ctx.stroke();
        y += 54;
      }
    }

    function ensureSpace(neededH) {
      if (y + neededH > FOOTER_Y - 24) {
        addPage(false);
        return true;
      }
      return false;
    }

    addPage(true);

    return {
      get ctx() { return ctx; },
      get y() { return y; },
      set y(val) { y = val; },
      pages,
      ensureSpace
    };
  }

  function finalizeFooters(pages, appName) {
    const total = pages.length;
    pages.forEach((canvas, idx) => {
      const ctx = canvas.getContext('2d');
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(MARGIN, FOOTER_Y - 18);
      ctx.lineTo(PAGE_W - MARGIN, FOOTER_Y - 18);
      ctx.stroke();

      ctx.font = `500 16px ${FONT_FAMILY}`;
      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'left';
      ctx.fillText(appName, MARGIN, FOOTER_Y + 6);
      ctx.textAlign = 'right';
      ctx.fillText(`${idx + 1} / ${total}`, PAGE_W - MARGIN, FOOTER_Y + 6);
      ctx.textAlign = 'left';
    });
  }

  function drawHeaderBanner(doc, opts) {
    const ctx = doc.ctx;
    const bannerH = 148;
    fillRoundRect(ctx, MARGIN, doc.y, CONTENT_W, bannerH, 20, opts.bannerColor || '#0f766e', null);

    // Logo
    const logoX = MARGIN + 24;
    const logoY = doc.y + 28;
    const logoSize = 92;
    if (opts.logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(logoX + 18, logoY);
      ctx.lineTo(logoX + logoSize - 18, logoY);
      ctx.quadraticCurveTo(logoX + logoSize, logoY, logoX + logoSize, logoY + 18);
      ctx.lineTo(logoX + logoSize, logoY + logoSize - 18);
      ctx.quadraticCurveTo(logoX + logoSize, logoY + logoSize, logoX + logoSize - 18, logoY + logoSize);
      ctx.lineTo(logoX + 18, logoY + logoSize);
      ctx.quadraticCurveTo(logoX, logoY + logoSize, logoX, logoY + logoSize - 18);
      ctx.lineTo(logoX, logoY + 18);
      ctx.quadraticCurveTo(logoX, logoY, logoX + 18, logoY);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(opts.logoImg, logoX, logoY, logoSize, logoSize);
      ctx.restore();
    } else {
      fillRoundRect(ctx, logoX, logoY, logoSize, logoSize, 18, 'rgba(255,255,255,0.2)', null);
    }

    const textX = logoX + logoSize + 22;
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 26px ${FONT_FAMILY}`;
    ctx.textAlign = 'left';
    ctx.fillText(opts.appName, textX, doc.y + 52);

    ctx.font = `800 30px ${FONT_FAMILY}`;
    ctx.fillText(opts.reportTitle, textX, doc.y + 92);

    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = `500 18px ${FONT_FAMILY}`;
    ctx.fillText(opts.generatedLine, textX, doc.y + 124);

    doc.y += bannerH + 22;

    // Separate wallet net balances strip
    const stripH = 74;
    fillRoundRect(ctx, MARGIN, doc.y, CONTENT_W, stripH, 14, '#f0f7ff', '#9ec8f2');
    ctx.fillStyle = '#2a5382';
    ctx.font = `600 17px ${FONT_FAMILY}`;
    ctx.fillText(opts.balanceLabel, MARGIN + 20, doc.y + 28);

    ctx.font = `800 22px ${FONT_FAMILY}`;
    ctx.fillStyle = '#0d2b4e';
    ctx.fillText(`${opts.sepBalKHR}   |   ${opts.sepBalUSD}`, MARGIN + 20, doc.y + 56);

    doc.y += stripH + 24;
  }

  function drawKpiRow(doc, cards) {
    doc.ensureSpace(148);
    const ctx = doc.ctx;
    const gap = 16;
    const cardW = (CONTENT_W - gap * 2) / 3;
    const cardH = 128;

    cards.forEach((c, idx) => {
      const x = MARGIN + idx * (cardW + gap);
      fillRoundRect(ctx, x, doc.y, cardW, cardH, 16, '#f0f7ff', '#9ec8f2');
      ctx.fillStyle = '#4f77a3';
      ctx.font = `600 18px ${FONT_FAMILY}`;
      ctx.fillText(c.label, x + 18, doc.y + 34);

      ctx.fillStyle = c.primaryColor;
      ctx.font = `800 24px ${FONT_FAMILY}`;
      ctx.fillText(c.primaryVal, x + 18, doc.y + 72);

      ctx.fillStyle = c.secondaryColor;
      ctx.font = `700 21px ${FONT_FAMILY}`;
      ctx.fillText(c.secondaryVal, x + 18, doc.y + 105);
    });

    doc.y += cardH + 26;
  }

  function drawSectionTitle(doc, title) {
    doc.ensureSpace(56);
    const ctx = doc.ctx;
    ctx.fillStyle = '#0f172a';
    ctx.font = `800 23px ${FONT_FAMILY}`;
    ctx.fillText(title, MARGIN, doc.y + 24);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(MARGIN, doc.y + 36);
    ctx.lineTo(PAGE_W - MARGIN, doc.y + 36);
    ctx.stroke();
    doc.y += 50;
  }

  function drawCategoryBlock(doc, title, catMap, total, currency, categories, lang, I18n, Engine) {
    const items = Object.keys(catMap || {})
      .map((catId) => {
        const cat = (categories || []).find((c) => c.id === catId) || { id: catId, color: '#64748b', nameKm: catId, nameEn: catId };
        return {
          name: I18n.getCategoryLabel(cat, lang),
          color: cat.color || '#64748b',
          amount: catMap[catId]
        };
      })
      .filter((x) => x.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    doc.ensureSpace(90);
    const ctx = doc.ctx;
    ctx.fillStyle = '#334155';
    ctx.font = `700 19px ${FONT_FAMILY}`;
    ctx.fillText(`${title} — ${Engine.formatMoney(total, currency)}`, MARGIN, doc.y + 20);
    doc.y += 32;

    if (items.length === 0) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = `500 17px ${FONT_FAMILY}`;
      ctx.fillText('—', MARGIN + 8, doc.y + 18);
      doc.y += 34;
      return;
    }

    const rowH = 38;
    for (const item of items) {
      doc.ensureSpace(rowH + 8);
      const c = doc.ctx;
      const pct = total > 0 ? (item.amount / total) * 100 : 0;

      // Color dot
      c.fillStyle = item.color;
      c.beginPath();
      c.arc(MARGIN + 10, doc.y + 18, 7, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = '#0f172a';
      c.font = `600 18px ${FONT_FAMILY}`;
      c.textAlign = 'left';
      c.fillText(fitText(c, item.name, 420), MARGIN + 28, doc.y + 24);

      // Bar
      const barX = MARGIN + 470;
      const barW = 300;
      fillRoundRect(c, barX, doc.y + 12, barW, 12, 6, '#e2e8f0', null);
      if (pct > 0) {
        fillRoundRect(c, barX, doc.y + 12, Math.max(8, (barW * Math.min(100, pct)) / 100), 12, 6, item.color, null);
      }

      c.textAlign = 'right';
      c.font = `700 18px ${FONT_FAMILY}`;
      c.fillStyle = '#0f172a';
      c.fillText(`${Engine.formatMoney(item.amount, currency)} (${pct.toFixed(1)}%)`, PAGE_W - MARGIN, doc.y + 24);
      c.textAlign = 'left';
      doc.y += rowH;
    }
    doc.y += 14;
  }

  function drawTable(doc, columns, rows, rowHeight) {
    const headerH = 44;
    const drawHeader = () => {
      const ctx = doc.ctx;
      fillRoundRect(ctx, MARGIN, doc.y, CONTENT_W, headerH, 10, '#f1f5f9', '#cbd5e1');
      ctx.fillStyle = '#334155';
      ctx.font = `700 17px ${FONT_FAMILY}`;
      columns.forEach((col) => {
        ctx.textAlign = col.align || 'left';
        const tx = col.align === 'right' ? col.x + col.w - 10 : col.x + 10;
        ctx.fillText(col.label, tx, doc.y + 28);
      });
      ctx.textAlign = 'left';
      doc.y += headerH + 4;
    };

    doc.ensureSpace(headerH + rowHeight + 10);
    drawHeader();

    rows.forEach((row, idx) => {
      if (doc.ensureSpace(rowHeight + 6)) {
        drawHeader();
      }
      const ctx = doc.ctx;
      const bg = row.isTotal ? '#e6f2ff' : (idx % 2 === 1 ? '#f5faff' : '#ffffff');
      fillRoundRect(ctx, MARGIN, doc.y, CONTENT_W, rowHeight, 6, bg, row.isTotal ? '#59aaf5' : '#cce2f8');

      columns.forEach((col) => {
        const cell = row.cells[col.key];
        if (!cell) return;
        ctx.textAlign = col.align || 'left';
        const tx = col.align === 'right' ? col.x + col.w - 10 : col.x + 10;

        if (Array.isArray(cell)) {
          // Two-line cell (USD top, KHR bottom)
          ctx.font = `${row.isTotal ? '800' : '700'} 16px ${FONT_FAMILY}`;
          ctx.fillStyle = cell[0].color || '#0f172a';
          ctx.fillText(fitText(ctx, cell[0].text, col.w - 18), tx, doc.y + 22);
          ctx.font = `${row.isTotal ? '700' : '600'} 15px ${FONT_FAMILY}`;
          ctx.fillStyle = cell[1].color || '#334155';
          ctx.fillText(fitText(ctx, cell[1].text, col.w - 18), tx, doc.y + 44);
        } else {
          ctx.font = `${row.isTotal || cell.bold ? '700' : '500'} 17px ${FONT_FAMILY}`;
          ctx.fillStyle = cell.color || '#0f172a';
          ctx.fillText(fitText(ctx, cell.text, col.w - 18), tx, doc.y + Math.round(rowHeight / 2) + 6);
        }
      });
      ctx.textAlign = 'left';
      doc.y += rowHeight + 3;
    });
    doc.y += 16;
  }

  async function generateReportPdfBlob(state, options) {
    const Engine = globalScope.WalletEngine;
    const I18n = globalScope.WalletI18n;
    const opts = options || {};
    const mode = opts.mode === 'yearly' ? 'yearly' : 'monthly';
    const focus = opts.focus === 'income' ? 'income' : (opts.focus === 'expense' ? 'expense' : 'all');
    const year = opts.year;
    const month = opts.month;
    const lang = state.settings.language === 'en' ? 'en' : 'km';
    const t = (k) => I18n.t(lang, k);

    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
      try { await document.fonts.ready; } catch (_) { /* ignore */ }
    }
    const logoImg = await loadLogoImage(opts.avatarDataUrl || './icons/khmer-crest.png?v=20');

    const periodText = mode === 'yearly' ? String(year) : I18n.getMonthLabel(lang, month, year);
    let titleKey = mode === 'yearly' ? 'reportsYearly' : 'reportsMonthly';
    if (focus === 'income') titleKey = mode === 'yearly' ? 'yearlyIncomeReport' : 'monthlyIncomeReport';
    else if (focus === 'expense') titleKey = mode === 'yearly' ? 'yearlyExpenseReport' : 'monthlyExpenseReport';

    const reportTitle = `${t(titleKey)} — ${periodText}`;
    const bannerColor = focus === 'income' ? '#059669' : (focus === 'expense' ? '#e11d48' : '#2575d6');
    const nowStr = new Date().toISOString().slice(0, 10);
    const sepBal = Engine.getSeparateNetBalances(state);
    const ownerTag = opts.accountName ? `${opts.accountName} • ` : '';

    const doc = createDocContext(reportTitle, t('appName'));

    drawHeaderBanner(doc, {
      appName: `${ownerTag}${t('appName')}`,
      reportTitle,
      bannerColor,
      generatedLine: `${t('date')}: ${nowStr}`,
      balanceLabel: `${t('totalBalance')} (${t('khrBalance')} / ${t('usdBalance')})`,
      sepBalKHR: Engine.formatMoney(sepBal.KHR, 'KHR'),
      sepBalUSD: Engine.formatMoney(sepBal.USD, 'USD'),
      logoImg
    });

    if (mode === 'monthly') {
      const mSum = Engine.getMonthlySummary(state, year, month, 'USD');
      const usd = mSum.byCurrency.USD;
      const khr = mSum.byCurrency.KHR;
      const txs = Engine.filterTransactions(state, {
        year,
        month,
        type: focus === 'all' ? 'all' : focus
      });

      if (focus === 'all') {
        drawKpiRow(doc, [
          {
            label: t('monthlyIncome'),
            primaryVal: Engine.formatMoney(khr.income, 'KHR'),
            secondaryVal: Engine.formatMoney(usd.income, 'USD'),
            primaryColor: '#059669',
            secondaryColor: '#059669'
          },
          {
            label: t('monthlyExpense'),
            primaryVal: Engine.formatMoney(khr.expense, 'KHR'),
            secondaryVal: Engine.formatMoney(usd.expense, 'USD'),
            primaryColor: '#dc2626',
            secondaryColor: '#dc2626'
          },
          {
            label: t('netBalance'),
            primaryVal: Engine.formatMoney(khr.net, 'KHR'),
            secondaryVal: Engine.formatMoney(usd.net, 'USD'),
            primaryColor: khr.net >= 0 ? '#059669' : '#dc2626',
            secondaryColor: usd.net >= 0 ? '#059669' : '#dc2626'
          }
        ]);

        drawSectionTitle(doc, `${t('categoryBreakdown')} — ${t('expense')}`);
        drawCategoryBlock(doc, t('khrSection'), khr.categoryTotals.expense, khr.expense, 'KHR', state.categories, lang, I18n, Engine);
        drawCategoryBlock(doc, t('usdSection'), usd.categoryTotals.expense, usd.expense, 'USD', state.categories, lang, I18n, Engine);

        drawSectionTitle(doc, `${t('categoryBreakdown')} — ${t('income')}`);
        drawCategoryBlock(doc, t('khrSection'), khr.categoryTotals.income, khr.income, 'KHR', state.categories, lang, I18n, Engine);
        drawCategoryBlock(doc, t('usdSection'), usd.categoryTotals.income, usd.income, 'USD', state.categories, lang, I18n, Engine);
      } else {
        const isInc = focus === 'income';
        const valUSD = isInc ? usd.income : usd.expense;
        const valKHR = isInc ? khr.income : khr.expense;
        const clr = isInc ? '#059669' : '#dc2626';
        drawKpiRow(doc, [
          {
            label: `${t(isInc ? 'monthlyIncome' : 'monthlyExpense')} (៛)`,
            primaryVal: Engine.formatMoney(valKHR, 'KHR'),
            secondaryVal: t('khrBalance'),
            primaryColor: clr,
            secondaryColor: '#64748b'
          },
          {
            label: `${t(isInc ? 'monthlyIncome' : 'monthlyExpense')} ($)`,
            primaryVal: Engine.formatMoney(valUSD, 'USD'),
            secondaryVal: t('usdBalance'),
            primaryColor: clr,
            secondaryColor: '#64748b'
          },
          {
            label: t(isInc ? 'incomeTransactions' : 'expenseTransactions'),
            primaryVal: String(txs.length),
            secondaryVal: periodText,
            primaryColor: '#0f172a',
            secondaryColor: '#64748b'
          }
        ]);

        drawSectionTitle(doc, `${t('categoryBreakdown')} — ${t(isInc ? 'income' : 'expense')}`);
        drawCategoryBlock(doc, t('khrSection'), khr.categoryTotals[focus], valKHR, 'KHR', state.categories, lang, I18n, Engine);
        drawCategoryBlock(doc, t('usdSection'), usd.categoryTotals[focus], valUSD, 'USD', state.categories, lang, I18n, Engine);
      }

      const listTitle = focus === 'income' ? t('incomeTransactions') : (focus === 'expense' ? t('expenseTransactions') : t('recentTransactions'));
      drawSectionTitle(doc, `${listTitle} (${txs.length})`);
      if (txs.length > 0) {
        const cols = [
          { key: 'date', label: t('date'), x: MARGIN, w: 145 },
          { key: 'type', label: t('category'), x: MARGIN + 145, w: 280 },
          { key: 'wallet', label: t('wallet'), x: MARGIN + 425, w: 205 },
          { key: 'note', label: t('note'), x: MARGIN + 630, w: 270 },
          { key: 'amount', label: t('amount'), x: MARGIN + 900, w: 212, align: 'right' }
        ];
        const rows = txs.map((tx) => {
          const cat = state.categories.find((c) => c.id === tx.categoryId);
          const wal = state.wallets.find((w) => w.id === tx.walletId);
          const typeColor = tx.type === 'income' ? '#059669' : (tx.type === 'transfer' ? '#2563eb' : '#dc2626');
          const prefix = tx.type === 'income' ? '+' : (tx.type === 'expense' ? '-' : '');
          const catText = tx.type === 'transfer' ? t('transfer') : (cat ? I18n.getCategoryLabel(cat, lang) : t(tx.type));
          return {
            cells: {
              date: { text: tx.date },
              type: { text: catText, bold: true },
              wallet: { text: wal ? I18n.getWalletLabel(wal, lang) : '' },
              note: { text: tx.note || '—', color: '#475569' },
              amount: { text: `${prefix}${Engine.formatMoney(tx.amount, tx.currency)}`, color: typeColor, bold: true }
            }
          };
        });
        drawTable(doc, cols, rows, 42);
      }
    } else {
      const ySum = Engine.getYearlySummary(state, year, 'USD');
      const yUsd = ySum.byCurrency.USD;
      const yKhr = ySum.byCurrency.KHR;

      if (focus === 'all') {
        drawKpiRow(doc, [
          {
            label: t('yearlyIncome'),
            primaryVal: Engine.formatMoney(yKhr.income, 'KHR'),
            secondaryVal: Engine.formatMoney(yUsd.income, 'USD'),
            primaryColor: '#059669',
            secondaryColor: '#059669'
          },
          {
            label: t('yearlyExpense'),
            primaryVal: Engine.formatMoney(yKhr.expense, 'KHR'),
            secondaryVal: Engine.formatMoney(yUsd.expense, 'USD'),
            primaryColor: '#dc2626',
            secondaryColor: '#dc2626'
          },
          {
            label: t('netBalance'),
            primaryVal: Engine.formatMoney(yKhr.net, 'KHR'),
            secondaryVal: Engine.formatMoney(yUsd.net, 'USD'),
            primaryColor: yKhr.net >= 0 ? '#059669' : '#dc2626',
            secondaryColor: yUsd.net >= 0 ? '#059669' : '#dc2626'
          }
        ]);

        drawSectionTitle(doc, `${t('monthlyTable')} (${year})`);
        const cols = [
          { key: 'month', label: t('monthCol'), x: MARGIN, w: 222 },
          { key: 'income', label: t('income'), x: MARGIN + 222, w: 295, align: 'right' },
          { key: 'expense', label: t('expense'), x: MARGIN + 517, w: 295, align: 'right' },
          { key: 'net', label: t('netBalance'), x: MARGIN + 812, w: 300, align: 'right' }
        ];
        const rows = ySum.months.map((m) => {
          const mu = m.byCurrency.USD;
          const mk = m.byCurrency.KHR;
          return {
            cells: {
              month: { text: I18n.getMonthLabel(lang, m.month), bold: true },
              income: [
                { text: Engine.formatMoney(mk.income, 'KHR'), color: '#059669' },
                { text: Engine.formatMoney(mu.income, 'USD'), color: '#059669' }
              ],
              expense: [
                { text: Engine.formatMoney(mk.expense, 'KHR'), color: '#dc2626' },
                { text: Engine.formatMoney(mu.expense, 'USD'), color: '#dc2626' }
              ],
              net: [
                { text: Engine.formatMoney(mk.net, 'KHR'), color: mk.net >= 0 ? '#059669' : '#dc2626' },
                { text: Engine.formatMoney(mu.net, 'USD'), color: mu.net >= 0 ? '#059669' : '#dc2626' }
              ]
            }
          };
        });
        rows.push({
          isTotal: true,
          cells: {
            month: { text: `${year}`, bold: true },
            income: [
              { text: Engine.formatMoney(yKhr.income, 'KHR'), color: '#059669' },
              { text: Engine.formatMoney(yUsd.income, 'USD'), color: '#059669' }
            ],
            expense: [
              { text: Engine.formatMoney(yKhr.expense, 'KHR'), color: '#dc2626' },
              { text: Engine.formatMoney(yUsd.expense, 'USD'), color: '#dc2626' }
            ],
            net: [
              { text: Engine.formatMoney(yKhr.net, 'KHR'), color: yKhr.net >= 0 ? '#059669' : '#dc2626' },
              { text: Engine.formatMoney(yUsd.net, 'USD'), color: yUsd.net >= 0 ? '#059669' : '#dc2626' }
            ]
          }
        });
        drawTable(doc, cols, rows, 56);

        drawSectionTitle(doc, `${t('categoryBreakdown')} — ${t('expense')}`);
        drawCategoryBlock(doc, t('khrSection'), yKhr.categoryTotals.expense, yKhr.expense, 'KHR', state.categories, lang, I18n, Engine);
        drawCategoryBlock(doc, t('usdSection'), yUsd.categoryTotals.expense, yUsd.expense, 'USD', state.categories, lang, I18n, Engine);

        drawSectionTitle(doc, `${t('categoryBreakdown')} — ${t('income')}`);
        drawCategoryBlock(doc, t('khrSection'), yKhr.categoryTotals.income, yKhr.income, 'KHR', state.categories, lang, I18n, Engine);
        drawCategoryBlock(doc, t('usdSection'), yUsd.categoryTotals.income, yUsd.income, 'USD', state.categories, lang, I18n, Engine);
      } else {
        const isInc = focus === 'income';
        const valUSD = isInc ? yUsd.income : yUsd.expense;
        const valKHR = isInc ? yKhr.income : yKhr.expense;
        const avgUSD = isInc ? yUsd.avgMonthlyIncome : yUsd.avgMonthlyExpense;
        const avgKHR = isInc ? yKhr.avgMonthlyIncome : yKhr.avgMonthlyExpense;
        const clr = isInc ? '#059669' : '#dc2626';

        drawKpiRow(doc, [
          {
            label: `${t(isInc ? 'yearlyIncome' : 'yearlyExpense')} (៛)`,
            primaryVal: Engine.formatMoney(valKHR, 'KHR'),
            secondaryVal: t('khrBalance'),
            primaryColor: clr,
            secondaryColor: '#64748b'
          },
          {
            label: `${t(isInc ? 'yearlyIncome' : 'yearlyExpense')} ($)`,
            primaryVal: Engine.formatMoney(valUSD, 'USD'),
            secondaryVal: t('usdBalance'),
            primaryColor: clr,
            secondaryColor: '#64748b'
          },
          {
            label: t(isInc ? 'avgMonthlyIncome' : 'avgMonthlyExpense'),
            primaryVal: Engine.formatMoney(avgKHR, 'KHR'),
            secondaryVal: Engine.formatMoney(avgUSD, 'USD'),
            primaryColor: clr,
            secondaryColor: clr
          }
        ]);

        drawSectionTitle(doc, `${t('monthlyTable')} — ${t(isInc ? 'income' : 'expense')} (${year})`);
        const cols = [
          { key: 'month', label: t('monthCol'), x: MARGIN, w: 340 },
          { key: 'khr', label: t('khrBalance'), x: MARGIN + 340, w: 386, align: 'right' },
          { key: 'usd', label: t('usdBalance'), x: MARGIN + 726, w: 386, align: 'right' }
        ];
        const rows = ySum.months.map((m) => {
          const mu = m.byCurrency.USD[focus];
          const mk = m.byCurrency.KHR[focus];
          return {
            cells: {
              month: { text: I18n.getMonthLabel(lang, m.month), bold: true },
              khr: { text: Engine.formatMoney(mk, 'KHR'), color: clr, bold: true },
              usd: { text: Engine.formatMoney(mu, 'USD'), color: clr, bold: true }
            }
          };
        });
        rows.push({
          isTotal: true,
          cells: {
            month: { text: `${year}`, bold: true },
            khr: { text: Engine.formatMoney(valKHR, 'KHR'), color: clr, bold: true },
            usd: { text: Engine.formatMoney(valUSD, 'USD'), color: clr, bold: true }
          }
        });
        drawTable(doc, cols, rows, 42);

        drawSectionTitle(doc, `${t('categoryBreakdown')} — ${t(isInc ? 'income' : 'expense')}`);
        drawCategoryBlock(doc, t('khrSection'), yKhr.categoryTotals[focus], valKHR, 'KHR', state.categories, lang, I18n, Engine);
        drawCategoryBlock(doc, t('usdSection'), yUsd.categoryTotals[focus], valUSD, 'USD', state.categories, lang, I18n, Engine);
      }
    }

    finalizeFooters(doc.pages, t('appName'));

    const jpegPages = doc.pages.map((c) => ({
      width: c.width,
      height: c.height,
      jpegBytes: dataUrlToBytes(c.toDataURL('image/jpeg', 0.92))
    }));
    const pdfBytes = buildPdfFromJpegPages(jpegPages);
    return new Blob([pdfBytes], { type: 'application/pdf' });
  }

  const WalletPdf = {
    buildPdfFromJpegPages,
    generateReportPdfBlob
  };

  globalScope.WalletPdf = WalletPdf;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = WalletPdf;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
