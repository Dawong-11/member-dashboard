const F = {
  total: "有效会员总数", net: "有效净增会员数", added: "有效新增会员数", unbound: "有效解绑会员数", dormant: "沉寂会员数",
  memberBuyers: "会员成交客户数", memberOrders: "会员成交单量", memberGmv: "会员成交金额", memberVisitors: "会员进店访客数", memberCarts: "加购会员数",
  memberConversion: "会员成交转化率", repeat30: "会员30天复购率", repeat90: "会员90天复购率",
  storeGmv: "店铺成交金额", storeBuyers: "店铺成交客户数", storeVisitors: "店铺商品访客数", storeConversion: "店铺成交转化率",
  newGmv: "结构开卡会员新客成交金额（元）", oldGmv: "结构开卡会员老客成交金额（元）",
  newBuyers: "结构开卡会员新客数", oldBuyers: "结构开卡会员老客数", newCards: "有效新增会员数",
  oldRepeat: "结构开卡会员老客复购率", unconverted: "结构未成交开卡会员数", historicalUnconverted: "结构历史未成交开卡会员数", churned: "结构成交流失开卡会员数",
};
const C = { blue: "#2962ff", teal: "#089981", amber: "#f0a020", coral: "#eb6f92", violet: "#2962ff" };
const money = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 0 });
const count = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 0 });
const percent = (value) => `${((value || 0) * 100).toFixed(1)}%`;
const percent0 = (value) => `${((value || 0) * 100).toFixed(0)}%`;
const compact = (value) => Math.abs(value || 0) >= 10000 ? `${((value || 0) / 10000).toFixed(Math.abs(value) >= 100000 ? 0 : 1)}万` : count.format(value || 0);
const sum = (rows, field) => rows.reduce((total, row) => total + (+row[field] || 0), 0);
const last = (rows, field) => +rows.at(-1)?.[field] || 0;
const BUILD = "2026-12-15T16:35";
const data = await fetch("data.json").then((response) => response.json());
setInterval(async () => {
  try {
    const latest = await fetch(`data.json?check=${Date.now()}`, { cache: "no-store" }).then((response) => response.json());
    if (latest.generatedAt && latest.generatedAt !== data.generatedAt) window.location.reload();
  } catch {
    // Retain the current dashboard while a source workbook is being updated.
  }
}, 30000);
async function reloadIfBuildChanged() {
  try {
    const source = await fetch(`app.js?check=${Date.now()}`, { cache: "no-store" }).then((response) => response.text());
    if (source.includes(`const BUILD = "${BUILD}"`)) { sessionStorage.removeItem("dashboardBuildReload"); return; }
    if (sessionStorage.getItem("dashboardBuildReload")) return;
    sessionStorage.setItem("dashboardBuildReload", "1");
    window.location.reload();
  } catch {
    // Network hiccup: keep showing the current build.
  }
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) void reloadIfBuildChanged(); });
window.addEventListener("focus", () => { void reloadIfBuildChanged(); });
const byMonth = new Map();
for (const row of data.rows) {
  const month = row.日期.slice(0, 7);
  if (!byMonth.has(month)) byMonth.set(month, []);
  byMonth.get(month).push(row);
}
const monthKeys = [...byMonth.keys()];
const currentMonth = monthKeys.at(-1);
const monthLabel = (key) => key;
const monthAxisLabel = (key) => {
  const [year, month] = String(key).split("-");
  return `${year}年${Number(month)}月`;
};

function smoothPath(points) {
  if (!points.length) return "";
  if (points.length === 1) return `M${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  const tension = .18;
  return points.reduce((path, point, index, all) => {
    if (!index) return `M${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
    const previous = all[index - 1], beforePrevious = all[index - 2] || previous, next = all[index + 1] || point;
    const control1 = { x: previous.x + (point.x - beforePrevious.x) * tension, y: previous.y + (point.y - beforePrevious.y) * tension };
    const control2 = { x: point.x - (next.x - previous.x) * tension, y: point.y - (next.y - previous.y) * tension };
    return `${path} C${control1.x.toFixed(1)} ${control1.y.toFixed(1)} ${control2.x.toFixed(1)} ${control2.y.toFixed(1)} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
  }, "");
}

function valueY(values, top, bottom) {
  const minimum = Math.min(...values), maximum = Math.max(...values), range = Math.max(.01, maximum - minimum);
  return (value) => bottom - (value - minimum) * (bottom - top) / range;
}

function summarize(rows, key, isMtd = false) {
  const storeGmv = sum(rows, F.storeGmv), memberGmv = sum(rows, F.memberGmv);
  const storeBuyers = sum(rows, F.storeBuyers), memberBuyers = sum(rows, F.memberBuyers);
  const memberVisitors = sum(rows, F.memberVisitors), memberCarts = sum(rows, F.memberCarts);
  const newGmv = sum(rows, F.newGmv), oldGmv = sum(rows, F.oldGmv);
  const newCards = sum(rows, F.newCards), newBuyers = sum(rows, F.newBuyers), oldBuyers = sum(rows, F.oldBuyers);
  return {
    key, label: key === "all" ? "全周期" : monthLabel(key), days: rows.length, isMtd,
    startDate: rows[0]?.日期 || null, endDate: rows.at(-1)?.日期 || null,
    storeGmv, memberGmv, memberGmvShare: memberGmv / (storeGmv || 1),
    storeBuyers, memberBuyers, memberVisitors, memberCarts, memberBuyerShare: memberBuyers / (storeBuyers || 1),
    storeConversion: storeBuyers / (sum(rows, F.storeVisitors) || 1), memberConversion: memberBuyers / (sum(rows, F.memberVisitors) || 1),
    storeAov: storeGmv / (storeBuyers || 1), memberAov: memberGmv / (memberBuyers || 1),
    activeTotal: last(rows, F.total), net: sum(rows, F.net), added: sum(rows, F.added), unbound: sum(rows, F.unbound), dormant: last(rows, F.dormant),
    repeat30: last(rows, F.repeat30), repeat90: last(rows, F.repeat90),
    newGmv, oldGmv, newGmvShare: newGmv / (memberGmv || 1), oldGmvShare: oldGmv / (memberGmv || 1),
    newBuyers, oldBuyers, newAov: newGmv / (newBuyers || 1), oldAov: oldGmv / (oldBuyers || 1), newCards, newActiveRate: newBuyers / (newCards || 1), oldRepeat: last(rows, F.oldRepeat),
    unconverted: last(rows, F.unconverted), historicalUnconverted: last(rows, F.historicalUnconverted), churned: last(rows, F.churned),
  };
}
const monthly = monthKeys.map((key) => summarize(byMonth.get(key), key, key === currentMonth));
const state = { month: currentMonth, dailyAnalysisStart: null, dailyAnalysisEnd: null };


function comparison(current) {
  if (current.key === "all" || !current.startDate || !current.days) return null;
  const priorEnd = new Date(current.startDate + "T00:00:00");
  priorEnd.setDate(priorEnd.getDate() - 1);
  const priorStart = new Date(priorEnd);
  priorStart.setDate(priorStart.getDate() - (current.days - 1));
  const iso = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };
  const rows = data.rows.filter((row) => row.日期 >= iso(priorStart) && row.日期 <= iso(priorEnd));
  return rows.length === current.days ? summarize(rows, "comparison") : null;
}
function comparisonRange(current) {
  if (!current?.startDate || !current.days) return null;
  const priorEnd = new Date(current.startDate + "T00:00:00");
  priorEnd.setDate(priorEnd.getDate() - 1);
  const priorStart = new Date(priorEnd);
  priorStart.setDate(priorStart.getDate() - (current.days - 1));
  const label = (date) => `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
  return {
    current: `${current.startDate.slice(0, 4)}年${Number(current.startDate.slice(5, 7))}月${Number(current.startDate.slice(8, 10))}日-${Number(current.endDate.slice(8, 10))}日`,
    prior: `${label(priorStart)}-${label(priorEnd)}`,
  };
}
function change(current, prior, kind = "relative") {
  if (prior === null || prior === undefined || !Number.isFinite(prior)) return { text: "首个可比月", className: "neutral" };
  if (kind === "pct") {
    const delta = (current - prior) * 100;
    return { text: `${delta >= 0 ? "+" : ""}${delta.toFixed(1)}pct`, className: delta > 0 ? "positive" : delta < 0 ? "negative" : "neutral" };
  }
  if (prior === 0) return { text: "暂无可比", className: "neutral" };
  const rate = current / prior - 1;
  return { text: `${rate >= 0 ? "+" : ""}${percent(rate)}`, className: rate > 0 ? "positive" : rate < 0 ? "negative" : "neutral" };
}
function cards(target, items) {
  const node = document.querySelector(target);
  if (!node) return;
  node.innerHTML = items.map(([label, value, detail, accent]) => `<article class="kpi" style="--accent:${accent}"><div class="kpi-label">${label}</div><div class="kpi-value">${value}</div><div class="kpi-detail ${detail.className}">${detail.text}</div></article>`).join("");
}
function compositeCards(target, items) {
  document.querySelector(target).innerHTML = items.map((item) => `<article class="kpi composite-kpi" style="--accent:${item.accent}"><div class="kpi-main"><div class="kpi-label">${item.label}</div><div class="kpi-value">${item.value}</div><div class="kpi-detail ${item.detail.className}">${item.detail.text}</div></div><div class="kpi-divider"></div><div class="kpi-context">${item.context.map((line) => `<div><small>${line.label}</small><strong class="${line.className || ""}${line.comparison ? " comparison" : ""}">${line.value}</strong><em class="${line.detail?.className || "placeholder"}">${line.detail?.text || "&nbsp;"}</em></div>`).join("")}</div></article>`).join("");
}
function renderCharts(target, items, series, { bars = false, grid = true, format = compact, tooltip = false, tooltipRows = null, area = true, points = false, minWidth = 260, minHeight = 180, tickDivisions = 3, fixedTickStep = null, dataLabels = false, showAxis = true, padding = null, metricLabel = "", alignMonths = false, slotCount = null, alignLeft = false, fixedBarWidth = null, lineLabelTopMargin = null, lineLabelBottomMargin = null } = {}) {
  const node = document.querySelector(target);
  if (!items.length) { node.replaceChildren(document.querySelector("#empty-state").content.cloneNode(true)); return; }
  const width = (node.clientWidth || minWidth), height = (node.clientHeight || minHeight), pad = padding || { left: 42, right: 12, top: 16, bottom: 30 };
  const allValues = series.flatMap((line) => items.map((item) => +line.value(item) || 0));
  const rawMin = bars ? Math.min(0, ...allValues) : Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const rawRange = Math.max(rawMax - rawMin, 1);
  const niceStep = (value) => {
    const power = 10 ** Math.floor(Math.log10(value));
    return [1, 2, 5, 10].map((factor) => factor * power).reduce((best, candidate) => Math.abs(candidate - value) < Math.abs(best - value) ? candidate : best);
  };
  const tickStep = fixedTickStep || niceStep(rawRange / tickDivisions);
  const low = bars ? Math.min(0, Math.floor(rawMin / tickStep) * tickStep) : Math.max(0, Math.floor(rawMin / tickStep) * tickStep);
  const high = Math.max(low + tickStep, Math.ceil(rawMax / tickStep) * tickStep);
  const tickValues = Array.from({ length: Math.round((high - low) / tickStep) + 1 }, (_, index) => high - index * tickStep); const slots = Math.max(items.length, slotCount || 0), plotWidth = width - pad.left - pad.right, slotWidth = alignLeft ? Math.min(80, plotWidth / Math.max(1, items.length)) : plotWidth / slots; const x = (index) => alignLeft ? pad.left + (index + .5) * slotWidth : slotCount ? pad.left + (index + .5) * plotWidth / slots : pad.left + index * plotWidth / Math.max(1, items.length - 1); const barCenter = (index) => alignLeft ? pad.left + (index + .5) * slotWidth : pad.left + (index + .5) * plotWidth / slots;
  const pointX = (index) => alignMonths ? barCenter(index) : x(index); const y = (value) => pad.top + (high - value) * (height - pad.top - pad.bottom) / (high - low || 1);
  const grids = tickValues.map((value) => { const yy = y(value); return `${grid ? `<line class="grid-line" x1="${pad.left}" y1="${yy}" x2="${width - pad.right}" y2="${yy}"/>` : ""}${showAxis ? `<text class="axis-label" x="0" y="${yy + 3}">${format(value)}</text>` : ""}`; }).join("");
  const step = 1;
  const labels = items.map((item, index) => { if (index % step !== 0 && index !== items.length - 1) return ""; const anchor = bars || alignMonths ? "middle" : index === 0 ? "start" : index === items.length - 1 ? "end" : "middle"; const labelX = bars || alignMonths ? barCenter(index) : x(index); return `<text class="axis-label" text-anchor="${anchor}" x="${labelX}" y="${height - 8}">${monthAxisLabel(item.key)}</text>`; }).join("");
  let marks = "";
  if (bars) {
    const group = (width - pad.left - pad.right) / slots, barWidth = fixedBarWidth || (group >= 36 ? 10 : Math.max(6, Math.min(10, group / (series.length + 1)))), gap = fixedBarWidth ? 4 : Math.max(2, barWidth * .2), clusterWidth = series.length * barWidth + (series.length - 1) * gap, zero = y(0);
    marks = items.flatMap((item, index) => series.map((line, offset) => { const value = +line.value(item) || 0, yy = y(value); const barX = barCenter(index) - clusterWidth / 2 + offset * (barWidth + gap); const barLabelAnchor = series.length === 2 ? (offset === 0 ? "end" : "start") : "middle"; const barLabelX = barX + barWidth / 2 + (series.length === 2 ? (offset === 0 ? -1 : 1) : 0); const labelOffset = series.length === 2 ? (offset === 0 ? 7 : 15) : 7 + offset * 9; const valueLabel = dataLabels ? `<text class="bar-value-label" fill="${line.color}" text-anchor="${barLabelAnchor}" x="${barLabelX}" y="${Math.min(yy, zero) - labelOffset}">${format(value)}</text>` : ""; return `<rect class="bar" fill="${line.color}" x="${barX}" y="${Math.min(yy, zero)}" width="${barWidth}" height="${Math.max(1, Math.abs(zero - yy))}"><title>${item.label} · ${line.label}: ${format(value)}</title></rect>${valueLabel}`; })).join("");
  } else {
    const baseline = y(low);
    marks = series.map((line, seriesIndex) => {
      const values = items.map((item) => +line.value(item) || 0);
      const path = smoothPath(values.map((value, index) => ({ x: pointX(index), y: y(value) })));
      const fillPath = `${path} L ${pointX(items.length - 1)} ${baseline} L ${pointX(0)} ${baseline} Z`;
      const dots = points ? values.map((value, index) => `<circle class="chart-point" cx="${pointX(index)}" cy="${y(value)}" r="3.2" fill="#fff" stroke="${line.color}" stroke-width="2"/>`).join("") : "";
      const valueLabels = dataLabels ? values.map((value, index) => {
        const peerValue = series.length === 2 ? (+series[1 - seriesIndex].value(items[index]) || 0) : null;
        const isUpperLine = peerValue === null ? line.labelPosition !== "bottom" : value >= peerValue;
        const topBound = lineLabelTopMargin ?? (pad.top + 15); const bottomBound = lineLabelBottomMargin === "free" ? height - 20 : (lineLabelBottomMargin ?? (height - pad.bottom - 8)); const labelY = isUpperLine ? Math.max(topBound, y(value) - 16) : Math.min(bottomBound, y(value) + 20);
        return `<text class="bar-value-label" fill="${line.color}" text-anchor="middle" x="${pointX(index)}" y="${labelY}">${format(value)}</text>`;
      }).join("") : ""; return `${area ? `<path class="area" fill="${line.color}" d="${fillPath}"/>` : ""}<path class="line" stroke="${line.color}" d="${path}"/>${dots}${valueLabels}`;
    }).join("");
  }
  const metric = metricLabel ? `<text class="metric-label" text-anchor="end" x="${pad.left - 12}" y="${(pad.top + height - pad.bottom) / 2 + 3}">${metricLabel}</text>` : ""; node.innerHTML = `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img">${metric}${grids}${marks}${labels}</svg>`;
  if (tooltip) attachChartTooltip(node, items, series, tooltipRows, format, x);
}
function attachChartTooltip(node, items, series, tooltipRows, format, x) {
  const svg = node.querySelector("svg");
  const tip = document.createElement("div");
  tip.className = "chart-tooltip";
  node.appendChild(tip);
  const show = (event) => {
    const rect = svg.getBoundingClientRect();
    const progress = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const index = Math.round(progress * (items.length - 1));
    const row = items[index];
    const values = tooltipRows ? tooltipRows(row) : series.map((line) => ({ label: line.label, value: (line.format || format)(line.value(row)), color: line.color }));
    tip.innerHTML = `<strong>${row.label}</strong>${values.map((value) => `<span><i style="background:${value.color || "#2962ff"}"></i>${value.label}<b>${value.value}</b></span>`).join("")}`;
    tip.style.left = `${Math.min(rect.width - 205, Math.max(8, event.clientX - rect.left + 12))}px`;
    tip.style.top = `${Math.max(8, event.clientY - rect.top - 10)}px`;
    tip.classList.add("show");
  };
  svg.addEventListener("mousemove", show);
  svg.addEventListener("mouseleave", () => tip.classList.remove("show"));
}
function renderSalesChart(target, items) {
  const node = document.querySelector(target);
  if (!items.length) { node.replaceChildren(document.querySelector("#empty-state").content.cloneNode(true)); return; }
  const width = (node.clientWidth || 260), height = (node.clientHeight || 180);
  const pad = { left: 48, right: 24, top: 18, bottom: 30 };
  const plotHeight = height - pad.top - pad.bottom;
  const high = Math.max(...items.flatMap((row) => [row.storeGmv, row.memberGmv])) * 1.08 || 1;
  const step = (width - pad.left - pad.right) / items.length;
  const center = (index) => pad.left + step * (index + .5);
  const barBottom = pad.top + plotHeight, barTop = pad.top + plotHeight * .31;
  const yAmount = (value) => barBottom - value * (barBottom - barTop) / high;
  const shares = items.map((row) => row.memberGmvShare);
  const shareMin = Math.min(...shares), shareMax = Math.max(...shares), shareSpread = Math.max(.01, shareMax - shareMin);
  const shareTop = pad.top + 3, shareBottom = barTop - 13;
  const yShare = (value) => shareBottom - (value - shareMin) * (shareBottom - shareTop) / shareSpread;  const groupWidth = Math.min(28, step * .42), barWidth = 10;
  const bars = items.map((row, index) => {
    const left = center(index) - groupWidth / 2;
    const storeY = yAmount(row.storeGmv), memberY = yAmount(row.memberGmv);
    return `<rect class="bar" fill="#787b86" x="${left}" y="${storeY}" width="${barWidth}" height="${Math.max(1, barBottom - storeY)}"/><rect class="bar" fill="#2962ff" x="${left + barWidth + 4}" y="${memberY}" width="${barWidth}" height="${Math.max(1, barBottom - memberY)}"/>`;
  }).join("");
  const amountLabels = items.map((row, index) => {
    const left = center(index) - groupWidth / 2;
    return `<text class="bar-value-label store-value" text-anchor="middle" x="${left + barWidth / 2}" y="${yAmount(row.storeGmv) - 7}">¥${(row.storeGmv / 10000).toFixed(0)}万</text><text class="bar-value-label member-value" text-anchor="middle" x="${left + barWidth + 4 + barWidth / 2}" y="${yAmount(row.memberGmv) - 7}">¥${(row.memberGmv / 10000).toFixed(0)}万</text>`;
  }).join("");  const sharePath = smoothPath(items.map((row, index) => ({ x: center(index), y: yShare(row.memberGmvShare) })));
  const shareDots = items.map((row, index) => `<circle class="chart-point" cx="${center(index)}" cy="${yShare(row.memberGmvShare)}" r="3.4" fill="#fff" stroke="#f0a020" stroke-width="2"/>`).join("");
  const shareLabels = items.map((row, index) => `<text class="share-value-label" text-anchor="middle" x="${center(index)}" y="${yShare(row.memberGmvShare) - 9}">${percent0(row.memberGmvShare)}</text>`).join("");  const every = 1;
  const labels = items.map((row, index) => { if (index % every !== 0 && index !== items.length - 1) return ""; return `<text class="axis-label" text-anchor="middle" x="${center(index)}" y="${height - 8}">${monthAxisLabel(row.key)}</text>`; }).join("");
  node.innerHTML = `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img">${bars}${amountLabels}<path class="line" stroke="#f0a020" d="${sharePath}"/>${shareDots}${shareLabels}${labels}</svg>`;
  attachChartTooltip(node, items, [], (row) => [
    { label: "店铺成交金额", value: `¥${money.format(row.storeGmv)}`, color: "#787b86" },
    { label: "会员成交金额", value: `¥${money.format(row.memberGmv)}`, color: "#2962ff" },
    { label: "会员成交金额占比", value: percent(row.memberGmvShare), color: "#f0a020" },
  ], compact, center);
}
function renderOverviewNewMemberChart(target, items) {
  const node = document.querySelector(target);
  if (!node || !items.length) return;
  const width = (node.clientWidth || 320), height = (node.clientHeight || 220);
  const pad = { left: 48, right: 24, top: 34, bottom: 32 };
  const plotHeight = height - pad.top - pad.bottom;
  const step = (width - pad.left - pad.right) / items.length;
  const center = (index) => pad.left + step * (index + .5);
  const barBottom = pad.top + plotHeight;
  const barTop = pad.top + plotHeight * .43;
  const maximum = Math.max(...items.flatMap((row) => [row.added, row.newBuyers])) * 1.18 || 1;
  const yBar = (value) => barBottom - value * (barBottom - barTop) / maximum;
  const rates = items.map((row) => row.newActiveRate);
  const rateMin = Math.min(...rates), rateMax = Math.max(...rates), rateSpread = Math.max(.01, rateMax - rateMin);
  const rateTop = pad.top + 8, rateBottom = barTop - 26;
  const yRate = (value) => rateBottom - (value - rateMin) * (rateBottom - rateTop) / rateSpread;
  const barWidth = 10, barGap = 4;
  const bars = items.map((row, index) => {
    const cx = center(index), addedY = yBar(row.added), buyerY = yBar(row.newBuyers);
    return `<rect class="bar" fill="#eb6f92" x="${cx - barGap / 2 - barWidth}" y="${addedY}" width="${barWidth}" height="${Math.max(1, barBottom - addedY)}"/><rect class="bar" fill="#2962ff" x="${cx + barGap / 2}" y="${buyerY}" width="${barWidth}" height="${Math.max(1, barBottom - buyerY)}"/>`;
  }).join("");
  const barLabels = items.map((row, index) => {
    const cx = center(index), addedY = yBar(row.added), buyerY = yBar(row.newBuyers);
    return `<text class="bar-value-label" fill="#eb6f92" text-anchor="middle" x="${cx - barGap / 2 - barWidth / 2}" y="${addedY - 7}">${compact(row.added)}</text><text class="bar-value-label" fill="#2962ff" text-anchor="middle" x="${cx + barGap / 2 + barWidth / 2}" y="${buyerY - 7}">${count.format(row.newBuyers)}</text>`;
  }).join("");
  const ratePath = smoothPath(items.map((row, index) => ({ x: center(index), y: yRate(row.newActiveRate) })));
  const rateDots = items.map((row, index) => `<circle class="chart-point" cx="${center(index)}" cy="${yRate(row.newActiveRate)}" r="3.4" fill="#fff" stroke="#f0a020" stroke-width="2"/>`).join("");
  const rateLabels = items.map((row, index) => `<text class="share-value-label" text-anchor="middle" x="${center(index)}" y="${Math.max(pad.top + 12, yRate(row.newActiveRate) - 12)}">${percent(row.newActiveRate)}</text>`).join("");
  const months = items.map((row, index) => `<text class="axis-label" text-anchor="middle" x="${center(index)}" y="${height - 8}">${monthAxisLabel(row.key)}</text>`).join("");
  node.innerHTML = `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img">${bars}${barLabels}<path class="line" stroke="#f0a020" d="${ratePath}"/>${rateDots}${rateLabels}${months}</svg>`;
  attachChartTooltip(node, items, [], (row) => [
    { label: "新增会员数量", value: compact(row.added), color: "#eb6f92" },
    { label: "开卡成交人数", value: count.format(row.newBuyers), color: "#2962ff" },
    { label: "新增会员成交活跃度", value: percent(row.newActiveRate), color: "#f0a020" },
  ], compact, center);
}
function renderEfficiencyChart(target, items) {
  const node = document.querySelector(target);
  if (!items.length) { node.replaceChildren(document.querySelector("#empty-state").content.cloneNode(true)); return; }
  const colors = { member: "#2962ff", store: "#787b86" };
  node.innerHTML = `<div class="efficiency-row"><div class="subchart-header"><span>客单价</span></div><div class="efficiency-chart" id="aov-mini-chart"></div></div><div class="efficiency-row"><div class="subchart-header"><span>转化率</span></div><div class="efficiency-chart" id="conversion-mini-chart"></div></div>`;
  renderCharts("#aov-mini-chart", items, [{ label: "会员客单价", color: colors.member, value: (row) => row.memberAov }, { label: "店铺客单价", color: colors.store, value: (row) => row.storeAov }], { format: (value) => `¥${value.toFixed(0)}`, tooltip: true, area: false, points: true, grid: false, minWidth: 0, minHeight: 0, fixedTickStep: 10, dataLabels: true, showAxis: false, alignMonths: true, padding: { left: 48, right: 24, top: 22, bottom: 54 }, lineLabelTopMargin: 12, lineLabelBottomMargin: "free" });
  renderCharts("#conversion-mini-chart", items, [{ label: "会员成交转化率", color: colors.member, value: (row) => row.memberConversion }, { label: "店铺成交转化率", color: colors.store, value: (row) => row.storeConversion }], { format: percent, tooltip: true, area: false, points: true, grid: false, minWidth: 0, minHeight: 0, fixedTickStep: .03, dataLabels: true, showAxis: false, alignMonths: true, padding: { left: 48, right: 24, top: 22, bottom: 54 }, lineLabelTopMargin: 12, lineLabelBottomMargin: "free" });
}
function renderMemberMonthlyChart(target, rows) {
  const node = document.querySelector(target);
  const items = rows.map((row) => ({ key: row.key, label: row.label, visitors: row.memberVisitors, buyers: row.memberBuyers, added: row.added, conversion: row.memberConversion }));
  const width = (node.clientWidth || 300), height = node.clientHeight || 240;
  const pad = { left: 48, right: 24, top: 14, bottom: 28 }, rateTop = pad.top + 20, rateBottom = Math.round(height * .29), barTop = rateBottom + 22, baseline = height - pad.bottom;
  const plotWidth = width - pad.left - pad.right, xStep = plotWidth / items.length, center = (index) => pad.left + xStep * (index + .5);
  const rateHigh = Math.max(.03, Math.ceil(Math.max(...items.map((item) => item.conversion), .01) / .03) * .03), yRate = (value) => rateBottom - value / rateHigh * (rateBottom - rateTop);
  const linePath = smoothPath(items.map((item, index) => ({ x: center(index), y: yRate(item.conversion) })));
  const dots = items.map((item, index) => `<circle class="chart-point" cx="${center(index)}" cy="${yRate(item.conversion)}" r="3" fill="#fff" stroke="${C.amber}" stroke-width="2"/><text class="bar-value-label" fill="${C.amber}" text-anchor="middle" x="${center(index)}" y="${Math.max(pad.top + 11, yRate(item.conversion) - 9)}">${percent(item.conversion)}</text>`).join("");
  const series = [{ label: "会员访客数", field: "visitors", color: C.teal }, { label: "新增会员数", field: "added", color: C.coral }, { label: "会员成交用户数", field: "buyers", color: C.violet }];
  const maximum = Math.max(...items.flatMap((item) => series.map((entry) => item[entry.field])), 1) * 1.14;
  const yBar = (value) => baseline - value / maximum * (baseline - barTop), barWidth = xStep >= 48 ? 10 : Math.max(6, Math.min(10, xStep * .22)), gap = 3, cluster = series.length * barWidth + (series.length - 1) * gap;
  const bars = items.flatMap((item, index) => series.map((entry, offset) => { const value = item[entry.field], y = yBar(value), x = center(index) - cluster / 2 + offset * (barWidth + gap), labelX = x + barWidth / 2 + (offset === 0 ? -2 : offset === 2 ? 2 : 0), labelAnchor = offset === 0 ? "end" : offset === 2 ? "start" : "middle", labelY = y - 6 - (offset === 1 ? 14 : 0); return `<rect class="bar" fill="${entry.color}" x="${x}" y="${y}" width="${barWidth}" height="${baseline - y}"/><text class="bar-value-label" fill="${entry.color}" text-anchor="${labelAnchor}" x="${labelX}" y="${labelY}">${compact(value)}</text>`; })).join("");
  const labels = items.map((item, index) => `<text class="axis-label" text-anchor="middle" x="${center(index)}" y="${height - 8}">${monthAxisLabel(item.key)}</text>`).join("");
  node.innerHTML = `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img"><text class="metric-label" text-anchor="end" x="${pad.left - 10}" y="${(rateTop + rateBottom) / 2 + 3}">会员转化率</text><text class="metric-label" text-anchor="end" x="${pad.left - 10}" y="${(barTop + baseline) / 2 + 3}">人数</text><path class="line" stroke="${C.amber}" d="${linePath}"/>${dots}${bars}${labels}</svg>`;
  attachChartTooltip(node, items, [], (item) => [{ label: "会员访客数", value: count.format(item.visitors), color: C.teal }, { label: "新增会员数", value: count.format(item.added), color: C.coral }, { label: "会员成交用户数", value: count.format(item.buyers), color: C.violet }, { label: "会员转化率", value: percent(item.conversion), color: C.amber }], count.format, center);
}function renderNewOldAmountChart(target, items) {
  const node = document.querySelector(target), width = (node.clientWidth || 260), height = (node.clientHeight || 160);
  const pad = { left: 48, right: 24, top: 30, bottom: 28 }, baseline = height - pad.bottom;
  const plotWidth = width - pad.left - pad.right;
  const xStep = plotWidth / Math.max(1, items.length), center = (index) => pad.left + xStep * (index + .5);
  const maximum = Math.max(...items.flatMap((item) => [item.newGmv, item.oldGmv]), 1), amountStep = 200000, amountHigh = Math.ceil(maximum / amountStep) * amountStep * 1.18;
  const y = (value) => baseline - value / amountHigh * (baseline - pad.top), barWidth = 10;
  const shares = items.map((item) => item.newGmv / ((item.newGmv + item.oldGmv) || 1)), sharePosition = valueY(shares, 21, 51);
  const sharePath = smoothPath(items.map((item, index) => ({ x: center(index), y: sharePosition(shares[index]) })));
  const bars = items.map((item, index) => { const cx = center(index), newY = y(item.newGmv), oldY = y(item.oldGmv), share = shares[index], shareY = sharePosition(share); return `<rect class="new-share-label-bg" x="${cx - 16}" y="${shareY - 13}" width="32" height="17" rx="3"/><text class="bar-value-label new-share-label" fill="#2962ff" font-size="10" font-weight="700" text-anchor="middle" x="${cx}" y="${shareY}">${percent0(share)}</text><rect class="bar" fill="#2962ff" x="${cx - barWidth - 2}" y="${newY}" width="${barWidth}" height="${baseline - newY}"/><text class="bar-value-label" fill="#2962ff" text-anchor="middle" x="${cx - barWidth / 2 - 2}" y="${newY - 7}">¥${compact(item.newGmv)}</text><rect class="bar" fill="#f0a020" x="${cx + 2}" y="${oldY}" width="${barWidth}" height="${baseline - oldY}"/><text class="bar-value-label" fill="#f0a020" text-anchor="middle" x="${cx + barWidth / 2 + 2}" y="${oldY - 18}">¥${compact(item.oldGmv)}</text>`; }).join("");
  const labels = items.map((item, index) => `<text class="axis-label" text-anchor="middle" x="${center(index)}" y="${height - 8}">${monthAxisLabel(item.key)}</text>`).join("");
  node.innerHTML = `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img"><path class="line" stroke="#eb6f92" d="${sharePath}"/>${bars}${labels}</svg>`;
  attachChartTooltip(node, items, [], (item) => [{ label: "会员新客成交金额", value: `¥${money.format(item.newGmv)}`, color: "#2962ff" }, { label: "会员老客成交金额", value: `¥${money.format(item.oldGmv)}`, color: "#f0a020" }, { label: "会员新客占比", value: percent(item.newGmv / ((item.newGmv + item.oldGmv) || 1)), color: "#2962ff" }], count.format, center);
}
function renderNewOldBuyerChart(target, items) {
  const node = document.querySelector(target), width = (node.clientWidth || 260), height = (node.clientHeight || 160);
  const pad = { left: 48, right: 24, top: 30, bottom: 28 }, baseline = height - pad.bottom;
  const plotWidth = width - pad.left - pad.right;
  const xStep = plotWidth / Math.max(1, items.length), center = (index) => pad.left + xStep * (index + .5);
  const maximum = Math.max(...items.flatMap((item) => [item.newBuyers, item.oldBuyers]), 1) * 1.24, y = (value) => baseline - value / maximum * (baseline - pad.top), barWidth = 10;
  const shares = items.map((item) => item.newBuyers / ((item.newBuyers + item.oldBuyers) || 1)), sharePosition = valueY(shares, 21, 51);
  const sharePath = smoothPath(items.map((item, index) => ({ x: center(index), y: sharePosition(shares[index]) })));
  const bars = items.map((item, index) => {
    const cx = center(index), newY = y(item.newBuyers), oldY = y(item.oldBuyers), share = shares[index], shareY = sharePosition(share);
    return `<rect class="new-share-label-bg" x="${cx - 16}" y="${shareY - 13}" width="32" height="17" rx="3"/><text class="bar-value-label new-share-label" fill="#2962ff" font-size="10" font-weight="700" text-anchor="middle" x="${cx}" y="${shareY}">${percent0(share)}</text><rect class="bar" fill="#2962ff" x="${cx - barWidth - 2}" y="${newY}" width="${barWidth}" height="${baseline - newY}"/><text class="bar-value-label" fill="#2962ff" text-anchor="end" x="${cx - 3}" y="${newY - 7}">${count.format(item.newBuyers)}</text><rect class="bar" fill="#f0a020" x="${cx + 2}" y="${oldY}" width="${barWidth}" height="${baseline - oldY}"/><text class="bar-value-label" fill="#f0a020" text-anchor="start" x="${cx + 5}" y="${oldY - 7}">${count.format(item.oldBuyers)}</text>`;
  }).join("");
   const labels = items.map((item, index) => `<text class="axis-label" text-anchor="middle" x="${center(index)}" y="${height - 8}">${monthAxisLabel(item.key)}</text>`).join("");
  node.innerHTML = `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img"><path class="line" stroke="#eb6f92" d="${sharePath}"/>${bars}${labels}</svg>`;
  attachChartTooltip(node, items, [], (item) => [{ label: "会员新客成交人数", value: count.format(item.newBuyers), color: "#2962ff" }, { label: "会员老客成交人数", value: count.format(item.oldBuyers), color: "#f0a020" }, { label: "会员新客占比", value: percent(item.newBuyers / ((item.newBuyers + item.oldBuyers) || 1)), color: "#2962ff" }], count.format, center);
}
function renderNewOldValueChart(target, items) {
  const node = document.querySelector(target), width = (node.clientWidth || 260), height = (node.clientHeight || 160);
  const pad = { left: 48, right: 24, top: 30, bottom: 28 }, baseline = height - pad.bottom;
  const plotWidth = width - pad.left - pad.right;
  const xStep = plotWidth / Math.max(1, items.length), center = (index) => pad.left + xStep * (index + .5);
  const values = items.flatMap((item) => [item.newAov, item.oldAov, item.memberAov]), low = Math.max(0, Math.floor(Math.min(...values) / 10) * 10 - 10), high = Math.max(low + 10, Math.ceil(Math.max(...values) / 10) * 10 + 10);
  const y = (value) => baseline - (value - low) / (high - low) * (baseline - pad.top), barWidth = 10, gap = 3, cluster = barWidth * 3 + gap * 2;
  const series = [{ field: "memberAov", color: "#089981", label: "会员整体客单价" }, { field: "newAov", color: "#2962ff", label: "会员新客客单价" }, { field: "oldAov", color: "#f0a020", label: "会员老客客单价" }];
  const bars = items.flatMap((item, index) => {
    const columns = series.map((entry, offset) => {
      const value = item[entry.field], x = center(index) - cluster / 2 + offset * (barWidth + gap), top = y(value), centerX = x + barWidth / 2;
      const label = offset === 0
        ? { x: centerX - 2, anchor: "end" }
        : offset === 1
          ? { x: centerX, anchor: "middle" }
          : { x: centerX + 10, anchor: "start" };
      return { entry, value, x, top, centerX, label };
    });
    return columns.map((column, offset) => { const labelY = Math.max(pad.top + 9, column.top - (offset === 0 ? 14 : 7)); return `<rect class="bar" fill="${column.entry.color}" x="${column.x}" y="${column.top}" width="${barWidth}" height="${baseline - column.top}"/><text class="bar-value-label" fill="${column.entry.color}" text-anchor="${column.label.anchor}" x="${column.label.x}" y="${labelY}">¥${column.value.toFixed(0)}</text>`; }).join("");
   }).join("");  const labels = items.map((item, index) => `<text class="axis-label" text-anchor="middle" x="${center(index)}" y="${height - 8}">${monthAxisLabel(item.key)}</text>`).join("");
  node.innerHTML = `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img">${bars}${labels}</svg>`;
  attachChartTooltip(node, items, [], (item) => [{ label: "会员整体客单价", value: `¥${item.memberAov.toFixed(0)}`, color: "#089981" }, { label: "会员新客客单价", value: `¥${item.newAov.toFixed(0)}`, color: "#2962ff" }, { label: "会员老客客单价", value: `¥${item.oldAov.toFixed(0)}`, color: "#f0a020" }], (value) => `¥${value.toFixed(0)}`, center);
}
function renderValueRetention(target, items) {
  const node = document.querySelector(target);
  const pairLegend = `<div class="mini-legend"><span class="legend-dot new-customer">会员新客</span><span class="legend-dot old-customer">会员老客</span><span class="legend-dot new-share-series">会员新客占比</span></div>`;
  const valueLegend = `<div class="mini-legend"><span class="legend-dot store-series">会员整体</span><span class="legend-dot new-customer">会员新客</span><span class="legend-dot old-customer">会员老客</span></div>`;
  node.innerHTML = `<div class="retention-block"><div class="retention-title"><span>成交金额</span>${pairLegend}</div><div class="retention-chart" id="new-old-amount-chart"></div></div><div class="retention-block"><div class="retention-title"><span>成交人数</span>${pairLegend}</div><div class="retention-chart" id="new-old-buyer-chart"></div></div><div class="retention-block"><div class="retention-title"><span>客单价</span>${valueLegend}</div><div class="retention-chart" id="new-old-value-chart"></div></div><div class="retention-block"><div class="retention-title"><span>复购留存</span><div class="mini-legend"><span class="legend-dot repeat30">30 天复购率</span><span class="legend-dot repeat90">90 天复购率</span></div></div><div class="retention-chart" id="retention-trend-chart"></div></div>`;
  renderNewOldAmountChart("#new-old-amount-chart", items);
  renderNewOldBuyerChart("#new-old-buyer-chart", items);
  renderNewOldValueChart("#new-old-value-chart", items);
  renderCharts("#retention-trend-chart", items, [{ label: "30 天复购率", color: C.teal, value: (row) => row.repeat30 }, { label: "90 天复购率", color: C.violet, value: (row) => row.repeat90 }], { format: percent, tooltip: true, area: false, points: true, grid: false, minWidth: 0, minHeight: 0, fixedTickStep: .1, dataLabels: true, showAxis: false, padding: { left: 48, right: 24, top: 16, bottom: 28 }, alignMonths: true });
}
function renderMemberStoreConversionChart(target, items, selectedKey) {
  const node = document.querySelector(target);
  if (!node) return;
  if (!items.length) { node.replaceChildren(document.querySelector("#empty-state").content.cloneNode(true)); return; }
  const memberColor = "#2962ff", storeColor = "#787b86";
  const width = (node.clientWidth || 300), height = (node.clientHeight || 220);
  const pad = { left: 48, right: 24, top: 32, bottom: 30 };
  const plotWidth = width - pad.left - pad.right, baseline = height - pad.bottom;
  const slot = plotWidth / Math.max(1, items.length), center = (index) => pad.left + slot * (index + .5);
  const step = .05;
  const peak = Math.max(...items.flatMap((item) => [item.memberConversion, item.storeConversion]), 0);
  const high = Math.max(step, Math.ceil(peak * 1.02 / step) * step);
  const y = (value) => baseline - value / high * (baseline - pad.top);
  const ticks = Array.from({ length: Math.round(high / step) + 1 }, (_, index) => index * step);
  const yLabels = ticks.map((value) => `<text class="axis-label" x="0" y="${(y(value) + 3).toFixed(1)}">${(value * 100).toFixed(0)}%</text>`).join("");
  const series = [
    { color: memberColor, label: "会员转化率", field: "memberConversion", upper: true },
    { color: storeColor, label: "店铺转化率", field: "storeConversion", upper: false },
  ];
  const layers = series.map((line) => {
    const points = items.map((item, index) => ({ x: center(index), y: y(item[line.field]) }));
    const path = smoothPath(points);
    const marks = items.map((item, index) => {
      const pointX = center(index), pointY = y(item[line.field]);
      const dot = `<circle class="chart-point" cx="${pointX.toFixed(1)}" cy="${pointY.toFixed(1)}" r="3" fill="#fff" stroke="${line.color}" stroke-width="2"/>`;
      const peerValue = index >= 0 ? item[line.field === "memberConversion" ? "storeConversion" : "memberConversion"] : 0;
      const isUpperLine = item[line.field] >= peerValue;
      const labelY = isUpperLine ? pointY - 10 : pointY + 18;
      const label = `<text class="bar-value-label" fill="${line.color}" text-anchor="middle" x="${pointX.toFixed(1)}" y="${labelY.toFixed(1)}">${percent(item[line.field])}</text>`;
      return dot + label;
    }).join("");
    return `<path class="line" stroke="${line.color}" stroke-width="2" d="${path}"/>${marks}`;
  }).join("");
  const labels = items.map((item, index) => `<text class="axis-label" text-anchor="middle" x="${center(index).toFixed(1)}" y="${height - 8}">${monthAxisLabel(item.key)}</text>`).join("");
  node.innerHTML = `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img">${yLabels}${layers}${labels}</svg>`;
  attachChartTooltip(node, items, [], (item) => [
    { label: "会员转化率", value: percent(item.memberConversion), color: memberColor },
    { label: "店铺转化率", value: percent(item.storeConversion), color: storeColor },
    { label: "会员高出", value: `${((item.memberConversion - item.storeConversion) * 100).toFixed(1)}pct`, color: C.violet },
  ], percent, center);
}
function dailyItems(rows) {
  return rows.map((row) => {
    const added = +row[F.added] || 0, newBuyers = +row[F.newBuyers] || 0, visitors = +row[F.memberVisitors] || 0, buyers = +row[F.memberBuyers] || 0;
    const memberGmv = +row[F.memberGmv] || 0, storeGmv = +row[F.storeGmv] || 0, storeBuyers = +row[F.storeBuyers] || 0;
    const newGmv = +row[F.newGmv] || 0, oldGmv = +row[F.oldGmv] || 0, oldBuyers = +row[F.oldBuyers] || 0;
    return { key: row.日期, label: `${Number(row.日期.slice(-2))}日`, added, newGmv, oldGmv, newBuyers, oldBuyers, newActiveRate: newBuyers / (added || 1), visitors, buyers, conversion: buyers / (visitors || 1), aov: memberGmv / (buyers || 1), newAov: newGmv / (newBuyers || 1), oldAov: oldGmv / (oldBuyers || 1), buyerShare: buyers / (storeBuyers || 1), gmvShare: memberGmv / (storeGmv || 1) };
  });
}function dailyLabels(items, height, center) {
  const every = Math.max(1, Math.ceil(items.length / 15));
  return items.map((item, index) => (index % every === 0 || index === items.length - 1) ? `<text class="axis-label" text-anchor="middle" x="${center(index)}" y="${height - 8}">${item.label}</text>` : "").join("");
}
function renderDailyBarsLine(target, items, { bars, line, barLabel, lineLabel }) {
  const node = document.querySelector(target), width = (node.clientWidth || 300), height = (node.clientHeight || 200);
  const pad = { left: 52, right: 16, top: 16, bottom: 28 }, plotWidth = width - pad.left - pad.right, center = (index) => pad.left + (index + .5) * plotWidth / items.length;
  const lineTop = pad.top + 18, lineBottom = Math.round(height * .34), barTop = Math.round(height * .48), baseline = height - pad.bottom;
  const lineValues = items.map((item) => line.value(item)), lineHigh = Math.max(line.step, Math.ceil(Math.max(...lineValues, .001) / line.step) * line.step), yLine = (value) => lineBottom - value / lineHigh * (lineBottom - lineTop);
  const maxBar = Math.max(...items.flatMap((item) => bars.map((series) => series.value(item))), 1) * 1.14, yBar = (value) => baseline - value / maxBar * (baseline - barTop);
  const group = plotWidth / items.length, barWidth = group >= 38 ? 10 : Math.max(6, Math.min(10, group / (bars.length + 1))), gap = 3, cluster = bars.length * barWidth + (bars.length - 1) * gap;
  const linePath = smoothPath(lineValues.map((value, index) => ({ x: center(index), y: yLine(value) })));
  const lineDots = lineValues.map((value, index) => `<circle class="chart-point" cx="${center(index)}" cy="${yLine(value)}" r="2.9" fill="#fff" stroke="${line.color}" stroke-width="1.9"/><text class="line-value-label" fill="${line.color}" text-anchor="middle" x="${center(index)}" y="${Math.max(pad.top + 10, yLine(value) - 12)}">${line.format(value)}</text>`).join("");
  const barMarks = items.flatMap((item, index) => bars.map((series, offset) => { const value = series.value(item), x = center(index) - cluster / 2 + offset * (barWidth + gap), y = yBar(value), labelX = x + barWidth / 2 + (offset === 0 ? -1 : 1), labelAnchor = offset === 0 ? "end" : "start"; return `<rect class="bar" fill="${series.color}" x="${x}" y="${y}" width="${barWidth}" height="${baseline - y}"/><text class="bar-value-label" fill="${series.color}" text-anchor="${labelAnchor}" x="${labelX}" y="${y - 7}">${series.format(value)}</text>`; })).join("");
  node.innerHTML = `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img"><text class="metric-label" text-anchor="end" x="${pad.left - 12}" y="${(lineTop + lineBottom) / 2 + 3}">${lineLabel}</text><text class="metric-label" text-anchor="end" x="${pad.left - 12}" y="${(barTop + baseline) / 2 + 3}">${barLabel}</text><path class="line" stroke="${line.color}" d="${linePath}"/>${lineDots}${barMarks}${dailyLabels(items, height, center)}</svg>`;
  attachChartTooltip(node, items, [], (item) => [...bars.map((series) => ({ label: series.label, value: series.format(series.value(item)), color: series.color })), { label: line.label, value: line.format(line.value(item)), color: line.color }], count.format, center);
}
function renderDailyLineChart(target, items, series, metricLabel) {
  const node = document.querySelector(target), width = (node.clientWidth || 300), height = (node.clientHeight || 200);
  const pad = { left: 52, right: 16, top: 16, bottom: 28 }, plotWidth = width - pad.left - pad.right, center = (index) => pad.left + (index + .5) * plotWidth / items.length;
  const values = series.flatMap((line) => items.map((item) => line.value(item))), step = series[0].step || 1, low = Math.max(0, Math.floor(Math.min(...values) / step) * step - step), high = Math.max(low + step, Math.ceil(Math.max(...values) / step) * step + step), y = (value) => height - pad.bottom - (value - low) / (high - low) * (height - pad.top - pad.bottom);
  const labelLayout = series.map(() => Array(items.length));
  items.forEach((item, index) => {
    const ranked = series.map((line, seriesIndex) => ({ seriesIndex, y: y(line.value(item)) })).sort((a, b) => a.y - b.y);
    if (ranked.length === 1) { labelLayout[ranked[0].seriesIndex][index] = { offset: -16, dx: 0 }; return; }
    if (ranked.length === 2) {
      labelLayout[ranked[0].seriesIndex][index] = { offset: -16, dx: 0 };
      labelLayout[ranked[1].seriesIndex][index] = { offset: 18, dx: 0 };
      return;
    }
    const [top, middle, bottom] = ranked;
    labelLayout[top.seriesIndex][index] = { offset: -16, dx: 0 };
    labelLayout[bottom.seriesIndex][index] = { offset: 18, dx: 0 };
    const topGap = middle.y - top.y, bottomGap = bottom.y - middle.y, placeAbove = topGap >= bottomGap;
    labelLayout[middle.seriesIndex][index] = { offset: placeAbove ? -16 : 18, dx: Math.min(topGap, bottomGap) < 18 ? (index % 2 ? -12 : 12) : 0 };
  });
  const marks = series.map((line, seriesIndex) => { const values = items.map((item) => line.value(item)), path = smoothPath(values.map((value, index) => ({ x: center(index), y: y(value) }))); const dots = values.map((value, index) => { const pointY = y(value), label = labelLayout[seriesIndex][index], labelY = Math.min(height - pad.bottom - 12, Math.max(pad.top + 14, pointY + label.offset)); return `<circle class="chart-point" cx="${center(index)}" cy="${pointY}" r="2.9" fill="#fff" stroke="${line.color}" stroke-width="1.9"/><text class="line-value-label" fill="${line.color}" text-anchor="middle" x="${center(index) + label.dx}" y="${labelY}">${line.format(value)}</text>`; }).join(""); return `<path class="line" stroke="${line.color}" d="${path}"/>${dots}`; }).join("");
  node.innerHTML = `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img">${marks}${dailyLabels(items, height, center)}</svg>`;
  attachChartTooltip(node, items, series, null, count.format, center);
}
function renderDailyAovBars(target, items) {
  const node = document.querySelector(target), width = (node.clientWidth || 300), height = (node.clientHeight || 300);
  // Match the shared day-axis geometry used by every chart in this section.
  const pad = { left: 52, right: 16, top: 14, bottom: 28 };
  const series = [
    { label: "会员整体客单价", color: C.teal, value: (item) => item.aov },
    { label: "会员新客客单价", color: C.violet, value: (item) => item.newAov },
    { label: "会员老客客单价", color: C.amber, value: (item) => item.oldAov },
  ];
  const plotWidth = width - pad.left - pad.right, group = plotWidth / items.length;
  const barWidth = Math.max(6, Math.min(12, group * .35));
  const center = (index) => pad.left + (index + .5) * group;
  const rowGap = 16, rowHeight = (height - pad.top - pad.bottom - rowGap * (series.length - 1)) / series.length;
  const showDataLabels = group >= 28;
  const rows = series.map((line, rowIndex) => {
    const values = items.map((item) => line.value(item));
    const low = Math.max(0, Math.floor(Math.min(...values) / 10) * 10 - 10);
    const high = Math.max(low + 10, Math.ceil(Math.max(...values) / 10) * 10 + 10);
    const rowTop = pad.top + rowIndex * (rowHeight + rowGap), baseline = rowTop + rowHeight;
    const y = (value) => baseline - (value - low) / (high - low) * (rowHeight - 14);
    const average = values.reduce((total, value) => total + value, 0) / values.length;
    const averageY = y(average);
    const bars = items.map((item, index) => {
      const value = line.value(item), top = y(value), x = center(index) - barWidth / 2;
      const dataLabel = showDataLabels ? `<text class="bar-value-label" fill="${line.color}" text-anchor="middle" x="${center(index)}" y="${Math.max(rowTop + 10, top - 6)}">¥${value.toFixed(0)}</text>` : "";
      return `<rect class="bar" fill="${line.color}" x="${x}" y="${top}" width="${barWidth}" height="${Math.max(1, baseline - top)}"><title>${item.label} ${line.label}: ¥${value.toFixed(0)}</title></rect>${dataLabel}`;
    }).join("");
    return `<line class="average-line" x1="${pad.left}" x2="${width - pad.right}" y1="${averageY}" y2="${averageY}"/><text class="average-label" text-anchor="end" x="${pad.left - 8}" y="${averageY + 4}">均值 ¥${average.toFixed(0)}</text>${bars}`;
  }).join("");
  node.innerHTML = `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img">${rows}${dailyLabels(items, height, center)}</svg>`;
  attachChartTooltip(node, items, series, null, (value) => `¥${value.toFixed(0)}`, center);
}
function renderDailyNewOldBarsLine(target, items, { metric, newValue, oldValue, format }) {
  const node = document.querySelector(target), width = (node.clientWidth || 320), height = (node.clientHeight || 240);
  const pad = { left: 52, right: 16, top: 18, bottom: 28 }, plotWidth = width - pad.left - pad.right;
  const center = (index) => pad.left + (index + .5) * plotWidth / items.length;
  const lineTop = pad.top + 16, lineBottom = Math.round(height * .34), barTop = Math.round(height * .50), baseline = height - pad.bottom;
  const newValues = items.map(newValue), oldValues = items.map(oldValue);
  const shares = items.map((item, index) => newValues[index] / ((newValues[index] + oldValues[index]) || 1));
  const shareLow = Math.max(0, Math.floor(Math.min(...shares) / .05) * .05 - .05);
  const shareHigh = Math.max(shareLow + .05, Math.ceil(Math.max(...shares) / .05) * .05 + .05);
  const yShare = (value) => lineBottom - (value - shareLow) / (shareHigh - shareLow) * (lineBottom - lineTop);
  const maximum = Math.max(...newValues, ...oldValues, 1) * 1.16;
  const yBar = (value) => baseline - value / maximum * (baseline - barTop);
  const group = plotWidth / items.length, barWidth = group >= 42 ? 10 : group >= 30 ? 8 : 6, gap = 3, cluster = barWidth * 2 + gap;
  const sharePath = smoothPath(shares.map((share, index) => ({ x: center(index), y: yShare(share) })));
  const shareMarks = shares.map((share, index) => {
    const x = center(index), y = yShare(share), label = percent0(share), labelWidth = Math.max(27, label.length * 6 + 8), labelY = Math.max(pad.top + 11, y - 13);
    return `<rect class="new-share-label-bg" x="${x - labelWidth / 2}" y="${labelY - 11}" width="${labelWidth}" height="15" rx="3"/><circle class="chart-point" cx="${x}" cy="${y}" r="2.9" fill="#fff" stroke="${C.coral}" stroke-width="1.9"/><text class="line-value-label new-share-label" fill="${C.coral}" text-anchor="middle" x="${x}" y="${labelY}">${label}</text>`;
  }).join("");
  // Keep daily values visible whenever the available slot can fit two compact labels.
  const showBarLabels = group >= 44;
  const bars = items.flatMap((item, index) => {
    const cx = center(index), newY = yBar(newValues[index]), oldY = yBar(oldValues[index]);
    const newX = cx - cluster / 2, oldX = newX + barWidth + gap;
    const newLabel = showBarLabels ? `<text class="bar-value-label" fill="${C.violet}" text-anchor="middle" x="${newX + barWidth / 2}" y="${Math.max(barTop - 7, newY - 8)}">${format(newValues[index])}</text>` : "";
    const oldLabel = showBarLabels ? `<text class="bar-value-label" fill="${C.amber}" text-anchor="middle" x="${oldX + barWidth / 2}" y="${Math.max(barTop - 7, oldY - 19)}">${format(oldValues[index])}</text>` : "";
    return `<rect class="bar" fill="${C.violet}" x="${newX}" y="${newY}" width="${barWidth}" height="${Math.max(1, baseline - newY)}"/><rect class="bar" fill="${C.amber}" x="${oldX}" y="${oldY}" width="${barWidth}" height="${Math.max(1, baseline - oldY)}"/>${newLabel}${oldLabel}`;
  }).join("");
  // Keep the shared left padding so this chart's day axis stays aligned with the other daily charts.
  node.innerHTML = `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img"><path class="line" stroke="${C.coral}" d="${sharePath}"/>${shareMarks}${bars}${dailyLabels(items, height, center)}</svg>`;
  attachChartTooltip(node, items, [], (item) => {
    const newMetric = newValue(item), oldMetric = oldValue(item), share = newMetric / ((newMetric + oldMetric) || 1);
    return [{ label: `会员新客${metric}`, value: format(newMetric), color: C.violet }, { label: `会员老客${metric}`, value: format(oldMetric), color: C.amber }, { label: "会员新客占比", value: percent(share), color: C.coral }];
  }, format, center);
}
function renderDailySection(monthKey, { updateCharts = true } = {}) {
  const effectiveMonth = byMonth.has(monthKey) ? monthKey : currentMonth;
  const rows = byMonth.get(effectiveMonth) || [];
  const items = dailyItems(rows);
  document.querySelector(".daily-grid").classList.toggle("daily-dense", items.length > 20);
  document.querySelector("#daily-caption").textContent = `${effectiveMonth} · ${items.length} 天日度数据`;
  if (!items.length) return;
  const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const shiftDate = (value, days) => {
    const date = new Date(`${value}T12:00:00`);
    date.setDate(date.getDate() + days);
    return dateKey(date);
  };
  const weekStart = (value) => {
    const date = new Date(`${value}T12:00:00`);
    date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
    return dateKey(date);
  };
  const rangeLabel = (start, end) => {
    if (!start || !end) return "";
    const startMonth = Number(start.slice(5, 7));
    const endMonth = Number(end.slice(5, 7));
    const startDay = Number(start.slice(8, 10));
    const endDay = Number(end.slice(8, 10));
    return startMonth === endMonth ? `${startMonth}月${startDay}-${endDay}日` : `${startMonth}月${startDay}日-${endMonth}月${endDay}日`;
  };
  const monthStart = rows[0]?.日期;
  const monthEnd = rows.at(-1)?.日期;
   const lastCompleteWeekEnd = shiftDate(monthEnd, -new Date(`${monthEnd}T12:00:00`).getDay());
  const lastCompleteWeekStart = shiftDate(lastCompleteWeekEnd, -6);
  const defaultStart = lastCompleteWeekStart >= monthStart ? lastCompleteWeekStart : monthStart;
  const defaultEnd = lastCompleteWeekStart >= monthStart ? lastCompleteWeekEnd : monthEnd;
  const isAvailableDate = (value) => value && value >= monthStart && value <= monthEnd;
  if (!isAvailableDate(state.dailyAnalysisStart) || !isAvailableDate(state.dailyAnalysisEnd) || state.dailyAnalysisStart > state.dailyAnalysisEnd) {
    state.dailyAnalysisStart = defaultStart;
    state.dailyAnalysisEnd = defaultEnd;
  }
  const analysisStartInput = document.querySelector("#daily-analysis-start");
  const analysisEndInput = document.querySelector("#daily-analysis-end");
  [analysisStartInput, analysisEndInput].forEach((input) => {
    input.min = monthStart;
    input.max = monthEnd;
  });
  analysisStartInput.value = state.dailyAnalysisStart;
  analysisEndInput.value = state.dailyAnalysisEnd;
  const currentWeekRows = rows.filter((row) => row.日期 >= state.dailyAnalysisStart && row.日期 <= state.dailyAnalysisEnd);
  const periodLength = Math.round((new Date(`${state.dailyAnalysisEnd}T12:00:00`) - new Date(`${state.dailyAnalysisStart}T12:00:00`)) / 86400000) + 1;
  const priorStart = shiftDate(state.dailyAnalysisStart, -periodLength);
  const priorEnd = shiftDate(state.dailyAnalysisStart, -1);
  const priorWeekRows = data.rows.filter((row) => row.日期 >= priorStart && row.日期 <= priorEnd);
  const currentWeek = summarize(currentWeekRows, "current-week");
  const priorWeek = priorWeekRows.length === currentWeekRows.length ? summarize(priorWeekRows, "prior-week") : null;
  const currentRange = rangeLabel(state.dailyAnalysisStart, state.dailyAnalysisEnd);
  const priorRange = priorWeek ? rangeLabel(priorStart, priorEnd) : "";
  const comparisonPrefix = priorWeek ? `${currentRange} VS ${priorRange}` : `${currentRange}（暂无完整前期数据对比）`;
  const amountChange = (value, priorValue) => {
    if (priorValue === null || priorValue === undefined) return "暂无可比";
    const delta = Math.round(value - priorValue);
    return `较上一周期${delta >= 0 ? "增加" : "减少"}¥${compact(Math.abs(delta))}`;
  };
  const amountChangeExact = (value, priorValue) => {
    if (priorValue === null || priorValue === undefined) return "暂无可比";
    const delta = Math.round(value - priorValue);
    return `较上一周期${delta >= 0 ? "增加" : "减少"}¥${money.format(Math.abs(delta))}`;
  };
  const peopleChange = (value, priorValue) => {
    if (priorValue === null || priorValue === undefined) return "暂无可比";
    const delta = Math.round(value - priorValue);
    return `较上一周期${delta >= 0 ? "增加" : "减少"}${count.format(Math.abs(delta))}人`;
  };
  const rateChange = (value, priorValue) => {
    if (priorValue === null || priorValue === undefined) return "暂无可比";
    const delta = (value - priorValue) * 100;
    return `较上一周期${delta >= 0 ? "上升" : "下降"}${Math.abs(delta).toFixed(1)}pct`;
  };
  const signedRateChange = (value, priorValue) => {
    if (priorValue === null || priorValue === undefined) return "暂无可比";
    const delta = (value - priorValue) * 100;
    return `${delta >= 0 ? "+" : "-"}${Math.abs(delta).toFixed(1)}pct`;
  };
  const weekOverWeek = (value, priorValue) => {
    if (priorValue === null || priorValue === undefined || !Number.isFinite(priorValue) || priorValue === 0) return "暂无可比";
    const delta = value / priorValue - 1;
    return `${delta >= 0 ? "+" : ""}${percent(delta)}`;
  };
  const withWeekOverWeek = (changeText, value, priorValue) => priorValue === null || priorValue === undefined
    ? changeText
    : `${changeText}（环比 ${weekOverWeek(value, priorValue)}）`;
  const average = (summary, field) => summary[field] / (summary.days || 1);
  const currentAverageAdded = average(currentWeek, "added");
  const priorAverageAdded = priorWeek ? average(priorWeek, "added") : null;
  const currentAverageNewBuyers = average(currentWeek, "newBuyers");
  const priorAverageNewBuyers = priorWeek ? average(priorWeek, "newBuyers") : null;
  const newAmountShare = currentWeek.newGmv / (currentWeek.memberGmv || 1);
  const priorNewAmountShare = priorWeek ? priorWeek.newGmv / (priorWeek.memberGmv || 1) : null;
  const newBuyerShare = currentWeek.newBuyers / (currentWeek.memberBuyers || 1);
  const priorNewBuyerShare = priorWeek ? priorWeek.newBuyers / (priorWeek.memberBuyers || 1) : null;
  document.querySelector("#daily-new-member-summary").textContent = `${comparisonPrefix}：日均新增会员 ${count.format(Math.round(currentAverageAdded))}人，${peopleChange(currentAverageAdded, priorAverageAdded)}。日均开卡会员新客成交 ${count.format(Math.round(currentAverageNewBuyers))}人，${peopleChange(currentAverageNewBuyers, priorAverageNewBuyers)}。新增会员成交活跃度 ${percent(currentWeek.newActiveRate)}，${rateChange(currentWeek.newActiveRate, priorWeek?.newActiveRate)}。`;
  document.querySelector("#daily-member-conversion-summary").textContent = `${comparisonPrefix}：会员访客 ${compact(currentWeek.memberVisitors)}，${peopleChange(currentWeek.memberVisitors, priorWeek?.memberVisitors)}。成交用户 ${count.format(currentWeek.memberBuyers)}，${peopleChange(currentWeek.memberBuyers, priorWeek?.memberBuyers)}。转化率 ${percent(currentWeek.memberConversion)}，${rateChange(currentWeek.memberConversion, priorWeek?.memberConversion)}。`;
  document.querySelector("#daily-member-aov-summary").textContent = `${comparisonPrefix}：会员整体客单 ¥${money.format(currentWeek.memberAov)}，${amountChange(currentWeek.memberAov, priorWeek?.memberAov)}。会员新客客单 ¥${money.format(currentWeek.newAov)}，${amountChange(currentWeek.newAov, priorWeek?.newAov)}。会员老客客单 ¥${money.format(currentWeek.oldAov)}，${amountChange(currentWeek.oldAov, priorWeek?.oldAov)}。`;
  document.querySelector("#daily-member-share-summary").textContent = `${comparisonPrefix}：会员成交人数占比 ${percent(currentWeek.memberBuyerShare)}，${rateChange(currentWeek.memberBuyerShare, priorWeek?.memberBuyerShare)}。会员成交金额占比 ${percent(currentWeek.memberGmvShare)}，${rateChange(currentWeek.memberGmvShare, priorWeek?.memberGmvShare)}。`;
  document.querySelector("#daily-new-old-amount-summary").textContent = `${comparisonPrefix}：会员新客成交金额 ¥${compact(currentWeek.newGmv)}，${amountChangeExact(currentWeek.newGmv, priorWeek?.newGmv)}。会员老客成交金额 ¥${compact(currentWeek.oldGmv)}，${amountChangeExact(currentWeek.oldGmv, priorWeek?.oldGmv)}。会员新客金额占比 ${percent(newAmountShare)}，${rateChange(newAmountShare, priorNewAmountShare)}。`;
  document.querySelector("#daily-new-old-buyer-summary").textContent = `${comparisonPrefix}：会员新客成交人数 ${count.format(currentWeek.newBuyers)}人，${peopleChange(currentWeek.newBuyers, priorWeek?.newBuyers)}。会员老客成交人数 ${count.format(currentWeek.oldBuyers)}人，${peopleChange(currentWeek.oldBuyers, priorWeek?.oldBuyers)}。会员新客人数占比 ${percent(newBuyerShare)}，${rateChange(newBuyerShare, priorNewBuyerShare)}。`;
  const volumeDelta = currentWeek.memberGmv - (priorWeek?.memberGmv || 0);
  const newAmountDelta = currentWeek.newGmv - (priorWeek?.newGmv || 0);
  const oldAmountDelta = currentWeek.oldGmv - (priorWeek?.oldGmv || 0);
  const conversionDelta = currentWeek.memberConversion - (priorWeek?.memberConversion || 0);
  const leadingIsNew = volumeDelta >= 0
    ? newAmountDelta >= oldAmountDelta
    : newAmountDelta <= oldAmountDelta;
  const leadingSegment = leadingIsNew ? "会员新客" : "会员老客";
  const leadingChange = leadingIsNew ? newAmountDelta : oldAmountDelta;
  const leadingBuyers = leadingIsNew ? currentWeek.newBuyers : currentWeek.oldBuyers;
  const priorLeadingBuyers = leadingIsNew ? priorWeek?.newBuyers : priorWeek?.oldBuyers;
  const leadingAov = leadingIsNew ? currentWeek.newAov : currentWeek.oldAov;
  const priorLeadingAov = leadingIsNew ? priorWeek?.newAov : priorWeek?.oldAov;
  const driverText = !priorWeek ? "暂无完整上一周期数据，暂不生成对比结论。" : (() => {
    const buyerDelta = leadingBuyers - priorLeadingBuyers;
    const aovDelta = leadingAov - priorLeadingAov;
    const totalDirection = volumeDelta >= 0 ? "增长" : "下滑";
    const buyerText = `${leadingSegment}成交人数较上一周期${buyerDelta >= 0 ? "增加" : "减少"}${count.format(Math.abs(Math.round(buyerDelta)))}人`;
    const aovText = `客单价${aovDelta >= 0 ? "提升" : "下降"}¥${money.format(Math.abs(Math.round(aovDelta)))}`;
    const sameDirection = (leadingChange >= 0 && buyerDelta >= 0 && aovDelta >= 0) || (leadingChange < 0 && buyerDelta <= 0 && aovDelta <= 0);
    const mechanism = sameDirection
      ? `成交人数与客单价同步${leadingChange >= 0 ? "提升" : "走弱"}`
      : `成交人数与客单价变化共同作用`;
    return `${leadingSegment}成交金额较上一周期${leadingChange >= 0 ? "增加" : "减少"}¥${money.format(Math.abs(Math.round(leadingChange)))}（环比 ${weekOverWeek(leadingIsNew ? currentWeek.newGmv : currentWeek.oldGmv, leadingIsNew ? priorWeek.newGmv : priorWeek.oldGmv)}），是本周期成交${totalDirection}的主要${totalDirection === "增长" ? "驱动" : "拖累"}：${buyerText}，${aovText}，${mechanism}。`;
  })();
  const conversionText = !priorWeek ? "" : `${conversionDelta < 0 ? "转化率走弱，需要关注访客承接和成交效率。" : "转化率保持改善，成交效率稳定。"}`;
  const analysisLines = [
    `<span class="analysis-line"><strong>${comparisonPrefix}</strong></span>`,
    `<span class="analysis-line">会员成交金额 ¥${compact(currentWeek.memberGmv)}，${withWeekOverWeek(amountChange(currentWeek.memberGmv, priorWeek?.memberGmv), currentWeek.memberGmv, priorWeek?.memberGmv)}。</span>`,
    `<span class="analysis-line">会员访客 ${compact(currentWeek.memberVisitors)}，${withWeekOverWeek(peopleChange(currentWeek.memberVisitors, priorWeek?.memberVisitors), currentWeek.memberVisitors, priorWeek?.memberVisitors)}。成交人数 ${count.format(currentWeek.memberBuyers)}人，${withWeekOverWeek(peopleChange(currentWeek.memberBuyers, priorWeek?.memberBuyers), currentWeek.memberBuyers, priorWeek?.memberBuyers)}。转化率 ${percent(currentWeek.memberConversion)}，较上一周期 ${signedRateChange(currentWeek.memberConversion, priorWeek?.memberConversion)}。会员客单 ¥${money.format(currentWeek.memberAov)}，${withWeekOverWeek(amountChange(currentWeek.memberAov, priorWeek?.memberAov), currentWeek.memberAov, priorWeek?.memberAov)}。</span>`,
    `<span class="analysis-line">新增会员 ${count.format(currentWeek.added)}人，${withWeekOverWeek(peopleChange(currentWeek.added, priorWeek?.added), currentWeek.added, priorWeek?.added)}。开卡会员新客成交 ${count.format(currentWeek.newBuyers)}人，${withWeekOverWeek(peopleChange(currentWeek.newBuyers, priorWeek?.newBuyers), currentWeek.newBuyers, priorWeek?.newBuyers)}。新增会员成交活跃度 ${percent(currentWeek.newActiveRate)}，较上一周期 ${signedRateChange(currentWeek.newActiveRate, priorWeek?.newActiveRate)}。</span>`,
    `<span class="analysis-line">会员新客成交金额 ¥${compact(currentWeek.newGmv)}，${withWeekOverWeek(amountChange(currentWeek.newGmv, priorWeek?.newGmv), currentWeek.newGmv, priorWeek?.newGmv)}。成交人数 ${count.format(currentWeek.newBuyers)}人，${withWeekOverWeek(peopleChange(currentWeek.newBuyers, priorWeek?.newBuyers), currentWeek.newBuyers, priorWeek?.newBuyers)}。客单价 ¥${money.format(currentWeek.newAov)}，${withWeekOverWeek(amountChange(currentWeek.newAov, priorWeek?.newAov), currentWeek.newAov, priorWeek?.newAov)}。</span>`,
    `<span class="analysis-line">会员老客成交金额 ¥${compact(currentWeek.oldGmv)}，${withWeekOverWeek(amountChange(currentWeek.oldGmv, priorWeek?.oldGmv), currentWeek.oldGmv, priorWeek?.oldGmv)}。成交人数 ${count.format(currentWeek.oldBuyers)}人，${withWeekOverWeek(peopleChange(currentWeek.oldBuyers, priorWeek?.oldBuyers), currentWeek.oldBuyers, priorWeek?.oldBuyers)}。客单价 ¥${money.format(currentWeek.oldAov)}，${withWeekOverWeek(amountChange(currentWeek.oldAov, priorWeek?.oldAov), currentWeek.oldAov, priorWeek?.oldAov)}。</span>`,
    `<span class="analysis-line">会员新客成交金额占比 ${percent(newAmountShare)}，较上一周期 ${signedRateChange(newAmountShare, priorNewAmountShare)}。</span>`,
    `<span class="analysis-line"><strong class="analysis-alert">${driverText} ${conversionText}${priorWeek && oldAmountDelta < 0 ? ` 会员老客成交人数环比 ${weekOverWeek(currentWeek.oldBuyers, priorWeek.oldBuyers)}，需持续关注会员老客承接。` : ""}</strong></span>`,
  ];
  document.querySelector("#daily-weekly-analysis").innerHTML = analysisLines.join("");
  if (updateCharts) {
    renderDailyBarsLine("#daily-new-member-chart", items, { bars: [{ label: "新增会员数量", color: C.coral, value: (item) => item.added, format: compact }, { label: "开卡会员新客成交人数", color: C.violet, value: (item) => item.newBuyers, format: compact }], line: { label: "新增会员成交活跃度", color: C.amber, value: (item) => item.newActiveRate, format: percent, step: .05 }, barLabel: "人数", lineLabel: "活跃度" });
    renderDailyBarsLine("#daily-member-conversion-chart", items, { bars: [{ label: "会员访客数", color: C.teal, value: (item) => item.visitors, format: compact }, { label: "会员成交人数", color: C.violet, value: (item) => item.buyers, format: compact }], line: { label: "会员转化率", color: C.amber, value: (item) => item.conversion, format: percent, step: .03 }, barLabel: "人数", lineLabel: "转化率" });
    renderDailyAovBars("#daily-member-aov-chart", items);
    renderDailyLineChart("#daily-member-share-chart", items, [{ label: "会员成交人数占比", color: C.violet, value: (item) => item.buyerShare, format: percent, step: .05 }, { label: "会员成交金额占比", color: C.amber, value: (item) => item.gmvShare, format: percent, step: .05 }], "店铺占比");
    renderDailyNewOldBarsLine("#daily-new-old-amount-chart", items, { metric: "金额", newValue: (item) => item.newGmv, oldValue: (item) => item.oldGmv, format: (value) => `¥${compact(value)}` });
    renderDailyNewOldBarsLine("#daily-new-old-buyer-chart", items, { metric: "人数", newValue: (item) => item.newBuyers, oldValue: (item) => item.oldBuyers, format: (value) => count.format(value) });
  }
}function renderDetails(summary, prior) {
  const aovGap = summary.memberAov - summary.storeAov;
  const conversionGap = summary.memberConversion - summary.storeConversion;
  compositeCards("#overview-kpis", [
    { label: "开卡会员成交金额", value: `¥${compact(summary.memberGmv)}`, detail: change(summary.memberGmv, prior?.memberGmv), accent: C.blue, context: [{ label: "会员成交金额占比", value: percent0(summary.memberGmvShare) }, { label: "店铺总成交金额", value: `¥${compact(summary.storeGmv)}`, detail: change(summary.storeGmv, prior?.storeGmv) }] },
    { label: "会员总成交人数", value: compact(summary.memberBuyers), detail: change(summary.memberBuyers, prior?.memberBuyers), accent: C.blue, context: [{ label: "会员成交人数占比", value: percent0(summary.memberBuyerShare) }, { label: "店铺总成交人数", value: compact(summary.storeBuyers), detail: change(summary.storeBuyers, prior?.storeBuyers) }] },
    { label: "会员客单价", value: `¥${summary.memberAov.toFixed(0)}`, detail: change(summary.memberAov, prior?.memberAov), accent: C.blue, context: [{ label: "店铺客单价", value: `¥${summary.storeAov.toFixed(0)}`, detail: change(summary.storeAov, prior?.storeAov) }, { label: "会员较店铺", value: `${aovGap >= 0 ? "高出" : "低于"}¥${Math.abs(aovGap).toFixed(0)}`, className: aovGap >= 0 ? "positive" : "negative", comparison: true }] },
    { label: "会员成交转化率", value: percent(summary.memberConversion), detail: change(summary.memberConversion, prior?.memberConversion, "pct"), accent: C.blue, context: [{ label: "店铺成交转化率", value: percent(summary.storeConversion), detail: change(summary.storeConversion, prior?.storeConversion, "pct") }, { label: "会员较店铺", value: `${conversionGap >= 0 ? "高出" : "低于"}${Math.abs(conversionGap * 100).toFixed(1)}pct`, className: conversionGap >= 0 ? "positive" : "negative", comparison: true }] },
    { label: "新增会员成交活跃度", value: percent(summary.newActiveRate), detail: change(summary.newActiveRate, prior?.newActiveRate, "pct"), accent: C.teal, context: [{ label: "新增有效会员", value: compact(summary.added), detail: change(summary.added, prior?.added) }, { label: "开卡会员新客成交人数", value: compact(summary.newBuyers), detail: change(summary.newBuyers, prior?.newBuyers) }] },
  ]);
  cards("#member-kpis", [
    ["期末有效开卡会员", compact(summary.activeTotal), change(summary.activeTotal, prior?.activeTotal), C.blue],
    ["有效净增开卡会员", compact(summary.net), change(summary.net, prior?.net), C.teal],
    ["有效新增开卡会员", compact(summary.added), change(summary.added, prior?.added), C.violet],
    ["有效解绑开卡会员", compact(summary.unbound), change(summary.unbound, prior?.unbound), C.coral],
    ["开卡会员成交转化率", percent(summary.memberConversion), change(summary.memberConversion, prior?.memberConversion, "pct"), C.amber],
    ["30 天复购率", percent(summary.repeat30), change(summary.repeat30, prior?.repeat30, "pct"), C.teal],
  ]);
  cards("#lifecycle-kpis", [
    ["新增开卡会员", compact(summary.newCards), change(summary.newCards, prior?.newCards), C.blue],
    ["开卡会员新客成交金额", `¥${compact(summary.newGmv)}`, change(summary.newGmv, prior?.newGmv), C.amber],
    ["新增会员成交活跃度", percent(summary.newActiveRate), change(summary.newActiveRate, prior?.newActiveRate, "pct"), C.teal],
    ["开卡会员老客成交金额", `¥${compact(summary.oldGmv)}`, change(summary.oldGmv, prior?.oldGmv), C.violet],
    ["开卡会员老客成交贡献", percent(summary.oldGmvShare), change(summary.oldGmvShare, prior?.oldGmvShare, "pct"), C.coral],
    ["开卡会员老客复购率", percent(summary.oldRepeat), change(summary.oldRepeat, prior?.oldRepeat, "pct"), C.teal],
  ]);
}
function renderInsights(summary, prior) {
  const memberShare = summary.memberGmvShare, active = summary.newActiveRate, oldShare = summary.oldGmvShare;
  const messages = [
    [memberShare >= (prior?.memberGmvShare || memberShare) ? C.teal : C.coral, `<strong>开卡会员贡献 ${percent(memberShare)}</strong>，当前月开卡会员成交金额占自营店整体成交金额。`],
    [active >= (prior?.newActiveRate || active) ? C.teal : C.coral, `<strong>新增会员成交活跃度 ${percent(active)}</strong>，计算为当月开卡会员新客成交数除以Sheet1 有效新增会员数。`],
    [C.violet, `<strong>会员老客成交贡献 ${percent(oldShare)}</strong>，用于判断当月会员销售对会员老客复购的依赖程度。`],
    [C.coral, `<strong>月末未成交开卡会员 ${compact(summary.unconverted)}</strong>，成交流失开卡会员 ${compact(summary.churned)}，适合作为激活与召回人群池。`],
  ];
  document.querySelector("#insights").innerHTML = messages.map(([tone, text]) => `<div class="insight"><i style="--tone:${tone}"></i><span>${text}</span></div>`).join("");
}
function renderTable() {
  document.querySelector("#detail-table").innerHTML = monthly.slice().reverse().map((row) => `<tr><td>${row.label}</td><td>¥${money.format(row.storeGmv)}</td><td>¥${money.format(row.memberGmv)}</td><td>${percent(row.memberGmvShare)}</td><td>${count.format(row.newCards)}</td><td>${percent(row.newActiveRate)}</td></tr>`).join("");
}
function render() {
  document.querySelector(".primary-grid").classList.toggle("dense-months", monthly.length > 8);
  document.querySelector(".value-retention-panel").classList.toggle("retention-stacked", monthly.length > 9);
  const summary = state.month === "all" ? summarize(data.rows, "all") : monthly.find((row) => row.key === state.month);
  const prior = comparison(summary);
  const comparisonPeriod = comparisonRange(summary);
  const currentLabel = summary.label;
  document.querySelector("#overview-caption").textContent = `${currentLabel} · ${summary.days} 天数据`;
  const historicalMonths = monthly.filter((row) => row.key !== summary.key);
  const monthlyAverage = (getter) => historicalMonths.length ? historicalMonths.reduce((total, row) => total + getter(row), 0) / historicalMonths.length : 0;
  const avgConversionRate = monthlyAverage((row) => row.memberConversion);
  const avgActiveRate = monthlyAverage((row) => row.newActiveRate);
  const pctVs = (current, prior) => {
    if (prior === null || prior === undefined || !Number.isFinite(prior)) return "暂无可比";
    const delta = (current - prior) * 100;
    if (Math.abs(delta) < 0.05) return "持平";
    const text = `${delta > 0 ? "高" : "低"} ${Math.abs(delta).toFixed(1)}pct`;
    return delta < 0 ? `<span class="analysis-alert">${text}</span>` : text;
  };
  const dailyNewMembers = Math.round(summary.added / Math.max(summary.days, 1));
  const avgDailyNewMembers = monthlyAverage((row) => row.added / Math.max(row.days, 1));
  const dailyNewGap = Math.round(dailyNewMembers - avgDailyNewMembers);
  const contributionLine = summary.memberGmvShare >= 0.6 ? `会员成交金额占比 ${percent(summary.memberGmvShare)}，高于60%，无异常` : `<span class="analysis-alert">会员成交金额占比 ${percent(summary.memberGmvShare)}，低于60%，需关注</span>`;
  const overviewPeriod = comparisonPeriod ? `${comparisonPeriod.current} VS ${comparisonPeriod.prior}` : `${currentLabel}${summary.isMtd ? " MTD" : ""}`;
  document.querySelector("#overview-analysis").innerHTML = `<strong class="analysis-lead">经营解读</strong><span class="analysis-line">${overviewPeriod}</span><span class="analysis-line">会员访客 ${compact(summary.memberVisitors)}，成交用户 ${compact(summary.memberBuyers)}，转化率 ${percent(summary.memberConversion)}（VS历史月均 ${percent(avgConversionRate)}，${pctVs(summary.memberConversion, avgConversionRate)}；环比 ${pctVs(summary.memberConversion, prior?.memberConversion)}）</span><span class="analysis-line">新增会员 ${compact(summary.added)}（日均新增 ${compact(dailyNewMembers)}人，VS历史日均 ${compact(Math.round(avgDailyNewMembers))}人，偏差 ${dailyNewGap >= 0 ? "+" : ""}${dailyNewGap}人），新增会员成交活跃度 ${percent(summary.newActiveRate)}（VS历史月均 ${percent(avgActiveRate)}，${pctVs(summary.newActiveRate, avgActiveRate)}；环比 ${pctVs(summary.newActiveRate, prior?.newActiveRate)}），<span class="analysis-alert">新增会员首单激活偏弱，建议关注承接</span></span><span class="analysis-line">${contributionLine}</span>`;  const [, mtdMonth, mtdDay] = data.maxDate.split("-");
  document.querySelector("#current-month").textContent = `MTD · ${Number(mtdMonth)}月${Number(mtdDay)}日`;
document.querySelector("#member-monthly-summary").textContent = `${currentLabel}${summary.isMtd ? " MTD" : ""}：会员访客 ${compact(summary.memberVisitors)}，成交用户 ${compact(summary.memberBuyers)}，转化率 ${percent(summary.memberConversion)}；新增会员 ${compact(summary.added)}，新增会员成交活跃度 ${percent(summary.newActiveRate)}。`;
  const oldAov = summary.oldGmv / (summary.oldBuyers || 1);
  document.querySelector("#value-retention-summary").textContent = `${currentLabel}${summary.isMtd ? " MTD" : ""}：会员新客成交 ¥${compact(summary.newGmv)}，会员老客成交 ¥${compact(summary.oldGmv)}，会员老客贡献 ${percent(summary.oldGmvShare)}；会员新客/会员老客客单 ¥${summary.newAov.toFixed(0)}/¥${oldAov.toFixed(0)}，30/90 天复购率 ${percent(summary.repeat30)}/${percent(summary.repeat90)}。`;
  renderDetails(summary, prior);
  renderSalesChart("#sales-trend-chart", monthly);
  renderOverviewNewMemberChart("#overview-new-member-chart", monthly);
  renderEfficiencyChart("#efficiency-chart", monthly);
  renderMemberMonthlyChart("#member-monthly-chart", monthly);
  renderValueRetention("#value-retention-chart", monthly);
  renderMemberStoreConversionChart("#member-store-conversion-chart", monthly, state.month);
  const conversionIndex = monthly.findIndex((row) => row.key === state.month);
  const conversionPrior = conversionIndex > 0 ? monthly[conversionIndex - 1] : null;
  const conversionDelta = (current, prior) => Number.isFinite(prior) ? `${current >= prior ? "+" : ""}${((current - prior) * 100).toFixed(1)}pct` : "首个可比月";
  const conversionGap = (summary.memberConversion - summary.storeConversion) * 100;
  document.querySelector("#member-store-conversion-summary").textContent = `${currentLabel}${summary.isMtd ? " MTD" : ""}：会员转化率 ${percent(summary.memberConversion)}，店铺转化率 ${percent(summary.storeConversion)}，会员${conversionGap >= 0 ? "高" : "低"} ${Math.abs(conversionGap).toFixed(1)}pct；较上月 会员 ${conversionDelta(summary.memberConversion, conversionPrior?.memberConversion)}、店铺 ${conversionDelta(summary.storeConversion, conversionPrior?.storeConversion)}。`;
  renderDailySection(state.month);
  renderInsights(summary, prior); renderTable();
  syncSelectLabels();
  closeMenus();
  document.querySelector("#current-month").classList.toggle("selected", state.month === currentMonth);
}
const selector = document.querySelector("#month-select");
const yearSelector = document.querySelector("#year-select");
const monthMenu = document.querySelector("#month-menu");
const yearMenu = document.querySelector("#year-menu");
const dailyAnalysisStart = document.querySelector("#daily-analysis-start");
const dailyAnalysisEnd = document.querySelector("#daily-analysis-end");
const years = [...new Set(monthKeys.map((key) => key.slice(0, 4)))];
const monthKeysForYear = (year) => monthKeys.filter((key) => key.startsWith(`${year}-`));
function buildMenu(menu, entries, current, type) {
  menu.innerHTML = entries.slice().reverse().map((entry) => `<button class="menu-item${entry === current ? " on" : ""}" type="button" role="option" data-type="${type}" data-value="${entry}">${type === "year" ? `${entry} 年` : `${Number(entry.slice(5, 7))} 月`}</button>`).join("");
}
function closeMenus() {
  [monthMenu, yearMenu].forEach((menu) => { if (menu) menu.hidden = true; });
  [selector, yearSelector].forEach((button) => { if (button) button.setAttribute("aria-expanded", "false"); });
}
function syncSelectLabels() {
  yearSelector.textContent = `${state.month.slice(0, 4)} 年`;
  selector.textContent = `${Number(state.month.slice(5, 7))} 月`;
}
function toggleMenu(menu, button, entries, current, type) {
  const willOpen = menu.hidden;
  closeMenus();
  if (!willOpen) return;
  buildMenu(menu, entries, current, type);
  menu.hidden = false;
  button.setAttribute("aria-expanded", "true");
}
yearSelector.addEventListener("click", (event) => {
  event.stopPropagation();
  toggleMenu(yearMenu, yearSelector, years, state.month.slice(0, 4), "year");
});
selector.addEventListener("click", (event) => {
  event.stopPropagation();
  toggleMenu(monthMenu, selector, monthKeysForYear(state.month.slice(0, 4)), state.month, "month");
});
[monthMenu, yearMenu].forEach((menu) => menu.addEventListener("click", (event) => {
  event.stopPropagation();
  const item = event.target.closest("[data-value]");
  if (!item) return;
  state.month = item.dataset.type === "year" ? monthKeysForYear(item.dataset.value).at(-1) : item.dataset.value;
  closeMenus();
  render();
}));
document.addEventListener("click", closeMenus);
document.querySelector("#current-month").addEventListener("click", () => { state.month = currentMonth; render(); });
const tabButtons = [...document.querySelectorAll(".tab")];
tabButtons.forEach((tab) => tab.addEventListener("click", () => {
  tabButtons.forEach((item) => item.classList.toggle("active", item === tab));
  document.querySelectorAll(".view").forEach((view) => view.classList.toggle("active", view.id === `view-${tab.dataset.view}`));
  requestAnimationFrame(() => render());
}));
let resizeTimer = null;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => render(), 150);
});
document.querySelector("#data-range").textContent = `${data.minDate} 至 ${data.maxDate}`;
document.querySelector("#scope-note").textContent = "口径：Sheet1 与 Sheet3 均代表开卡会员；Sheet3 仅用于会员新老客与生命周期拆分，不额外叠加成交金额。环比：选择周期与其前一连续同长度周期比较。";
dailyAnalysisStart.addEventListener("change", () => {
  if (dailyAnalysisEnd.value && dailyAnalysisStart.value > dailyAnalysisEnd.value) dailyAnalysisEnd.value = dailyAnalysisStart.value;
  state.dailyAnalysisStart = dailyAnalysisStart.value;
  state.dailyAnalysisEnd = dailyAnalysisEnd.value;
  renderDailySection(state.month, { updateCharts: false });
});
dailyAnalysisEnd.addEventListener("change", () => {
  if (dailyAnalysisStart.value && dailyAnalysisEnd.value < dailyAnalysisStart.value) dailyAnalysisStart.value = dailyAnalysisEnd.value;
  state.dailyAnalysisStart = dailyAnalysisStart.value;
  state.dailyAnalysisEnd = dailyAnalysisEnd.value;
  renderDailySection(state.month, { updateCharts: false });
});
render();
