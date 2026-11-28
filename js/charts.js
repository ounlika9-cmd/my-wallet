(function (globalScope) {
  'use strict';

  function escapeXml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatCompactAxis(val, currency) {
    const abs = Math.abs(val);
    const prefix = currency === 'USD' ? '$' : '';
    const suffix = currency === 'KHR' ? '៛' : '';
    if (abs >= 1000000) return `${prefix}${(val / 1000000).toFixed(1)}M${suffix}`;
    if (abs >= 1000) return `${prefix}${(val / 1000).toFixed(abs >= 10000 ? 0 : 1)}K${suffix}`;
    return `${prefix}${Math.round(val)}${suffix}`;
  }

  function renderMonthlyBarChart(months, currency, lang, options) {
    const opts = options || {};
    const selectedMonth = opts.selectedMonth || 0;
    const seriesMode = opts.seriesMode || 'both';
    const I18n = globalScope.WalletI18n;
    const width = 640;
    const height = 240;
    const padLeft = 56;
    const padRight = 16;
    const padTop = 20;
    const padBottom = 34;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    let maxVal = 0;
    for (const m of months) {
      if (seriesMode !== 'expense' && m.income > maxVal) maxVal = m.income;
      if (seriesMode !== 'income' && m.expense > maxVal) maxVal = m.expense;
    }
    if (maxVal <= 0) maxVal = currency === 'KHR' ? 1000000 : 1000;
    const niceMax = maxVal * 1.15;

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
      const y = padTop + plotH - ratio * plotH;
      const val = ratio * niceMax;
      return `
        <line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${width - padRight}" y2="${y.toFixed(1)}" stroke="var(--border-subtle)" stroke-dasharray="3,3" stroke-width="1"/>
        <text x="${padLeft - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="var(--text-muted)" font-size="10">${escapeXml(formatCompactAxis(val, currency))}</text>
      `;
    }).join('');

    const slotW = plotW / 12;
    const barW = seriesMode === 'both' ? Math.min(14, slotW * 0.3) : Math.min(22, slotW * 0.52);
    const gap = 3;

    const bars = months.map((m, idx) => {
      const cx = padLeft + idx * slotW + slotW / 2;
      const incH = (m.income / niceMax) * plotH;
      const expH = (m.expense / niceMax) * plotH;
      const incY = padTop + plotH - incH;
      const expY = padTop + plotH - expH;
      const label = I18n ? I18n.getShortMonthLabel(lang, m.month) : String(m.month);
      const isSelected = m.month === selectedMonth;
      const highlightBg = isSelected
        ? `<rect x="${(padLeft + idx * slotW + 2).toFixed(1)}" y="${padTop}" width="${(slotW - 4).toFixed(1)}" height="${plotH}" rx="6" fill="var(--primary-soft)"/>`
        : '';

      let rects = '';
      if (seriesMode === 'both') {
        rects = `
          <rect x="${(cx - barW - gap / 2).toFixed(1)}" y="${incY.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(incH, m.income > 0 ? 2 : 0).toFixed(1)}" rx="3" fill="var(--income-color)">
            <title>${escapeXml(label)} - ${I18n ? I18n.t(lang, 'income') : 'Income'}: ${escapeXml(globalScope.WalletEngine.formatMoney(m.income, currency))}</title>
          </rect>
          <rect x="${(cx + gap / 2).toFixed(1)}" y="${expY.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(expH, m.expense > 0 ? 2 : 0).toFixed(1)}" rx="3" fill="var(--expense-color)">
            <title>${escapeXml(label)} - ${I18n ? I18n.t(lang, 'expense') : 'Expense'}: ${escapeXml(globalScope.WalletEngine.formatMoney(m.expense, currency))}</title>
          </rect>
        `;
      } else {
        const isInc = seriesMode === 'income';
        const val = isInc ? m.income : m.expense;
        const h = isInc ? incH : expH;
        const yPos = isInc ? incY : expY;
        const fill = isInc ? 'var(--income-color)' : 'var(--expense-color)';
        const lbl = I18n ? I18n.t(lang, isInc ? 'income' : 'expense') : seriesMode;
        rects = `
          <rect x="${(cx - barW / 2).toFixed(1)}" y="${yPos.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(h, val > 0 ? 2 : 0).toFixed(1)}" rx="4" fill="${fill}">
            <title>${escapeXml(label)} - ${escapeXml(lbl)}: ${escapeXml(globalScope.WalletEngine.formatMoney(val, currency))}</title>
          </rect>
        `;
      }

      return `
        <g class="chart-month-group" data-month="${m.month}" style="cursor:pointer">
          ${highlightBg}
          ${rects}
          <text x="${cx.toFixed(1)}" y="${height - 10}" text-anchor="middle" fill="${isSelected ? 'var(--primary)' : 'var(--text-muted)'}" font-weight="${isSelected ? '700' : '500'}" font-size="10.5">${escapeXml(label)}</text>
        </g>
      `;
    }).join('');

    return `
      <svg viewBox="0 0 ${width} ${height}" class="svg-chart" role="img" aria-label="Monthly Income vs Expense">
        ${gridLines}
        ${bars}
      </svg>
    `;
  }

  function renderDailyBarChart(dailyTotals, currency, lang, options) {
    const opts = options || {};
    const field = opts.field === 'income' ? 'income' : 'expense';
    const activeColor = field === 'income' ? 'var(--income-color)' : 'var(--expense-color)';
    const width = 640;
    const height = 160;
    const padLeft = 48;
    const padRight = 12;
    const padTop = 14;
    const padBottom = 26;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    let maxVal = 0;
    for (const d of dailyTotals) {
      if (d[field] > maxVal) maxVal = d[field];
    }
    if (maxVal <= 0) maxVal = currency === 'KHR' ? 100000 : 50;
    const niceMax = maxVal * 1.15;

    const count = dailyTotals.length || 30;
    const slotW = plotW / count;
    const barW = Math.max(4, slotW * 0.62);

    const grid = [0, 0.5, 1].map((r) => {
      const y = padTop + plotH - r * plotH;
      return `
        <line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${width - padRight}" y2="${y.toFixed(1)}" stroke="var(--border-subtle)" stroke-dasharray="3,3" stroke-width="1"/>
        <text x="${padLeft - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="var(--text-muted)" font-size="9.5">${escapeXml(formatCompactAxis(r * niceMax, currency))}</text>
      `;
    }).join('');

    const bars = dailyTotals.map((d, idx) => {
      const val = d[field];
      const x = padLeft + idx * slotW + (slotW - barW) / 2;
      const h = (val / niceMax) * plotH;
      const y = padTop + plotH - h;
      const showTick = d.day === 1 || d.day % 5 === 0 || d.day === count;
      return `
        <g>
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(h, val > 0 ? 2 : 0).toFixed(1)}" rx="2.5" fill="${val > 0 ? activeColor : 'var(--border-subtle)'}" opacity="${val > 0 ? '0.9' : '0.35'}">
            <title>${d.day}: ${escapeXml(globalScope.WalletEngine.formatMoney(val, currency))}</title>
          </rect>
          ${showTick ? `<text x="${(x + barW / 2).toFixed(1)}" y="${height - 8}" text-anchor="middle" fill="var(--text-muted)" font-size="9.5">${d.day}</text>` : ''}
        </g>
      `;
    }).join('');

    return `
      <svg viewBox="0 0 ${width} ${height}" class="svg-chart" role="img" aria-label="${escapeXml(lang === 'km' ? (field === 'income' ? 'ចំណូលប្រចាំថ្ងៃ' : 'ចំណាយប្រចាំថ្ងៃ') : `Daily ${field}`)}">
        ${grid}
        ${bars}
      </svg>
    `;
  }

  function renderCategoryDonut(items, totalAmount, currency, centerLabel) {
    const size = 180;
    const cx = 90;
    const cy = 90;
    const r = 64;
    const strokeW = 24;
    const circumference = 2 * Math.PI * r;

    if (!items || items.length === 0 || totalAmount <= 0) {
      return `
        <svg viewBox="0 0 ${size} ${size}" class="donut-svg">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--border-subtle)" stroke-width="${strokeW}" />
          <text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="var(--text-muted)" font-size="12">0</text>
        </svg>
      `;
    }

    let offset = 0;
    const slices = items.map((item) => {
      const fraction = item.amount / totalAmount;
      const dash = fraction * circumference;
      const gap = Math.max(0, circumference - dash);
      const circle = `
        <circle
          cx="${cx}" cy="${cy}" r="${r}"
          fill="none"
          stroke="${escapeXml(item.color)}"
          stroke-width="${strokeW}"
          stroke-dasharray="${dash.toFixed(2)} ${gap.toFixed(2)}"
          stroke-dashoffset="${(-offset).toFixed(2)}"
          transform="rotate(-90 ${cx} ${cy})"
        >
          <title>${escapeXml(item.label)}: ${escapeXml(globalScope.WalletEngine.formatMoney(item.amount, currency))} (${(fraction * 100).toFixed(1)}%)</title>
        </circle>
      `;
      offset += dash;
      return circle;
    }).join('');

    const formattedTotal = formatCompactAxis(totalAmount, currency);
    return `
      <svg viewBox="0 0 ${size} ${size}" class="donut-svg">
        ${slices}
        <text x="${cx}" y="${cy - 4}" text-anchor="middle" fill="var(--text-muted)" font-size="10.5">${escapeXml(centerLabel || '')}</text>
        <text x="${cx}" y="${cy + 14}" text-anchor="middle" fill="var(--text-primary)" font-size="14" font-weight="700">${escapeXml(formattedTotal)}</text>
      </svg>
    `;
  }

  const WalletCharts = {
    renderMonthlyBarChart,
    renderDailyBarChart,
    renderCategoryDonut
  };

  globalScope.WalletCharts = WalletCharts;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = WalletCharts;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
