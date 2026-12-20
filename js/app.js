import {
  BRANCHES,
  createChart,
  flowYearInfo,
  formatChartText,
  lunarText,
  relativePalaceName,
  sanFangSiZheng,
} from './ziwei.js';

const $ = (id) => document.getElementById(id);

// 4x4 盤面位置（地支 → [row, col]，1 起算；中央 2x2 為資訊區）
const GRID_POS = {
  5: [1, 1], 6: [1, 2], 7: [1, 3], 8: [1, 4],
  4: [2, 1], 9: [2, 4],
  3: [3, 1], 10: [3, 4],
  2: [4, 1], 1: [4, 2], 0: [4, 3], 11: [4, 4],
};
const STORAGE_KEY = 'ziwei-charts-v1';

let mode = 'solar';
let chart = null;
let selectedBranch = null;
let selectedDecadeOrder = 0;
let selectedYear = null;

// ---------- 表單 ----------
function fillHourOptions() {
  const sel = $('in-lunar-hour');
  const ranges = ['23–01', '01–03', '03–05', '05–07', '07–09', '09–11',
    '11–13', '13–15', '15–17', '17–19', '19–21', '21–23'];
  BRANCHES.forEach((b, i) => {
    const opt = document.createElement('option');
    opt.value = String(i);
    opt.textContent = i === 0 ? `早子時（00–01）` : `${b}時（${ranges[i]}）`;
    sel.appendChild(opt);
  });
  const late = document.createElement('option');
  late.value = 'lateZi';
  late.textContent = '晚子時（23–24）';
  sel.appendChild(late);
  sel.value = '7'; // 未時
}

function setMode(next) {
  mode = next;
  $('mode-solar').classList.toggle('active', mode === 'solar');
  $('mode-lunar').classList.toggle('active', mode === 'lunar');
  $('solar-fields').hidden = mode !== 'solar';
  $('lunar-fields').hidden = mode !== 'lunar';
}

function collectInput() {
  const settings = {
    leapMonthMode: $('set-leap').value,
    lateZiNextDay: $('set-latezi').checked,
    trueSolar: {
      enabled: $('set-truesolar').checked,
      longitude: Number($('set-longitude').value),
      standardMeridian: Number($('set-meridian').value),
    },
  };
  const input = {
    name: $('in-name').value,
    gender: $('in-gender').value,
    calendar: mode,
    settings,
  };
  if (mode === 'solar') {
    const [year, month, day] = $('in-solar-date').value.split('-').map(Number);
    const [hour, minute] = $('in-solar-time').value.split(':').map(Number);
    if (!year || !month || !day || Number.isNaN(hour)) throw new Error('請填寫國曆日期與時間。');
    input.solar = { year, month, day, hour, minute: minute || 0 };
  } else {
    const hourVal = $('in-lunar-hour').value;
    input.lunar = {
      year: Number($('in-lunar-year').value),
      month: Number($('in-lunar-month').value),
      day: Number($('in-lunar-day').value),
      isLeap: $('in-lunar-leap').checked,
      hourBranch: hourVal === 'lateZi' ? 0 : Number(hourVal),
      lateZi: hourVal === 'lateZi',
    };
  }
  return input;
}

function applyInput(input) {
  $('in-name').value = input.name ?? '';
  $('in-gender').value = input.gender ?? 'female';
  setMode(input.calendar === 'lunar' ? 'lunar' : 'solar');
  if (input.solar) {
    const s = input.solar;
    $('in-solar-date').value =
      `${s.year}-${String(s.month).padStart(2, '0')}-${String(s.day).padStart(2, '0')}`;
    $('in-solar-time').value =
      `${String(s.hour).padStart(2, '0')}:${String(s.minute ?? 0).padStart(2, '0')}`;
  }
  if (input.lunar) {
    $('in-lunar-year').value = input.lunar.year;
    $('in-lunar-month').value = input.lunar.month;
    $('in-lunar-day').value = input.lunar.day;
    $('in-lunar-leap').checked = Boolean(input.lunar.isLeap);
    $('in-lunar-hour').value = input.lunar.lateZi ? 'lateZi' : String(input.lunar.hourBranch);
  }
  const st = input.settings ?? {};
  if (st.leapMonthMode) $('set-leap').value = st.leapMonthMode;
  if (st.lateZiNextDay !== undefined) $('set-latezi').checked = st.lateZiNextDay;
  if (st.trueSolar) {
    $('set-truesolar').checked = Boolean(st.trueSolar.enabled);
    if (st.trueSolar.longitude !== undefined) $('set-longitude').value = st.trueSolar.longitude;
    if (st.trueSolar.standardMeridian !== undefined) $('set-meridian').value = st.trueSolar.standardMeridian;
  }
}

// ---------- 排盤與渲染 ----------
function currentDecade() {
  return chart.decades[selectedDecadeOrder];
}
function currentFlow() {
  return selectedYear ? flowYearInfo(chart, selectedYear) : null;
}

function sihuaBadges(starName, decade, flow) {
  let html = '';
  const d = decade?.sihua.find((s) => s.star === starName);
  if (d) html += `<span class="badge small sihua-${d.type}" title="大限化${d.type}">限${d.type}</span>`;
  const f = flow?.sihua.find((s) => s.star === starName);
  if (f) html += `<span class="badge small sihua-${f.type}" title="流年化${f.type}">年${f.type}</span>`;
  return html;
}

function renderChart() {
  const grid = $('chart-grid');
  grid.innerHTML = '';
  const decade = currentDecade();
  const flow = currentFlow();
  const sf = sanFangSiZheng(selectedBranch);
  const sanfangSet = new Set([sf.self, sf.opposite, ...sf.trines]);

  for (const palace of chart.palaces) {
    const [row, col] = GRID_POS[palace.branch];
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'palace';
    cell.style.gridRow = String(row);
    cell.style.gridColumn = String(col);
    cell.dataset.branch = String(palace.branch);
    if (palace.branch === selectedBranch) cell.classList.add('selected');
    else if (sanfangSet.has(palace.branch)) cell.classList.add('in-sanfang');
    if (decade && palace.branch === decade.branch) cell.classList.add('is-decade-ming');
    if (flow && palace.branch === flow.mingBranch) cell.classList.add('is-flow-ming');
    cell.setAttribute('aria-label', `${palace.palaceName} ${palace.stemName}${palace.branchName}`);

    const starsHtml = palace.stars.map((star) => {
      const birth = star.birthSihua
        ? `<span class="badge sihua-${star.birthSihua}" title="生年化${star.birthSihua}">${star.birthSihua}</span>`
        : '';
      return `<span class="star ${star.type}">${star.name}${birth}${sihuaBadges(star.name, decade, flow)}</span>`;
    }).join('');

    const tags = [];
    if (decade) tags.push(`<span class="tag">限·${relativePalaceName(decade.branch, palace.branch).replace('宮', '')}</span>`);
    if (flow) tags.push(`<span class="tag flow">流·${relativePalaceName(flow.mingBranch, palace.branch).replace('宮', '')}</span>`);
    if (flow && flow.smallLimitBranch === palace.branch) tags.push('<span class="tag small-limit">小限</span>');

    cell.innerHTML = `
      <span class="stars">${starsHtml || '<span class="star malefic">—</span>'}</span>
      <span class="palace-foot">
        <span class="decade-ages">${palace.decade.startAge}–${palace.decade.endAge}歲</span>
        <span class="ganzhi">${palace.stemName}${palace.branchName}</span><br>
        <span class="palace-name">${palace.palaceName}</span>
        ${palace.isShen ? '<span class="shen-mark">·身宮</span>' : ''}
        <span class="palace-tags">${tags.join('')}</span>
      </span>`;
    cell.addEventListener('click', () => {
      selectedBranch = palace.branch;
      renderAll();
    });
    grid.appendChild(cell);
  }

  // 中央資訊區
  const center = document.createElement('div');
  center.className = 'center-info';
  const solarLine = chart.solarInput
    ? `國曆 ${chart.solarInput.year}-${String(chart.solarInput.month).padStart(2, '0')}-${String(chart.solarInput.day).padStart(2, '0')} ${String(chart.solarInput.hour).padStart(2, '0')}:${String(chart.solarInput.minute).padStart(2, '0')}`
    : '農曆輸入';
  const sihuaLine = chart.birthSihua
    .map((s) => `${s.star}<b class="${s.type}">化${s.type}</b>`).join('　');
  center.innerHTML = `
    <div class="ci-name">${escapeHtml(chart.name)}</div>
    <div class="ci-line">${chart.genderLabel}命 · ${chart.bureau.label}</div>
    <div class="ci-line muted">${solarLine}</div>
    <div class="ci-line">農曆 ${lunarText(chart.lunar)} ${chart.lunar.hourName}</div>
    <div class="ci-line">命宮 ${BRANCHES[chart.mingBranch]} · 身宮 ${chart.palaces[chart.shenBranch].palaceName}（${BRANCHES[chart.shenBranch]}）</div>
    <div class="ci-line">命主 ${chart.mingZhu} · 身主 ${chart.shenZhu}</div>
    <div class="ci-sihua">${sihuaLine}</div>
    ${decade ? `<div class="ci-line muted">大限 ${decade.startAge}–${decade.endAge}歲 ${decade.palaceName}${flow ? ` · 流年 ${flow.year} ${flow.stemBranch}` : ''}</div>` : ''}
  `;
  grid.appendChild(center);

  drawLines(sf);
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function cellCenter(branch) {
  const [row, col] = GRID_POS[branch];
  return { x: (col - 0.5) * 25, y: (row - 0.5) * 25 };
}

function drawLines(sf) {
  const svg = $('chart-lines');
  const pairs = [
    [sf.self, sf.opposite],
    [sf.self, sf.trines[0]],
    [sf.self, sf.trines[1]],
    [sf.trines[0], sf.trines[1]],
  ];
  svg.innerHTML = pairs.map(([a, b]) => {
    const p1 = cellCenter(a);
    const p2 = cellCenter(b);
    return `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" />`;
  }).join('');
}

function renderLimitBars() {
  const decadeChips = $('decade-chips');
  decadeChips.innerHTML = '';
  chart.decades.forEach((decade) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip' + (decade.order === selectedDecadeOrder ? ' active' : '');
    chip.innerHTML = `${decade.startAge}–${decade.endAge}歲<small>${decade.palaceName}</small>`;
    chip.addEventListener('click', () => {
      selectedDecadeOrder = decade.order;
      // 流年跳到此大限第一年（虛歲換算西元年）
      selectedYear = chart.lunar.year + decade.startAge - 1;
      renderAll();
    });
    decadeChips.appendChild(chip);
  });

  const yearChips = $('year-chips');
  yearChips.innerHTML = '';
  const decade = currentDecade();
  for (let age = decade.startAge; age <= decade.endAge; age += 1) {
    const year = chart.lunar.year + age - 1;
    const flow = flowYearInfo(chart, year);
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip' + (year === selectedYear ? ' active' : '');
    chip.innerHTML = `${year}<small>${flow.stemBranch} · ${age}歲</small>`;
    chip.addEventListener('click', () => {
      selectedYear = year;
      renderAll();
    });
    yearChips.appendChild(chip);
  }
  if (selectedYear) $('in-flow-year').value = selectedYear;
}

function renderDetail() {
  const sf = sanFangSiZheng(selectedBranch);
  const decade = currentDecade();
  const flow = currentFlow();
  const roles = [
    { branch: sf.self, role: '本宮' },
    { branch: sf.opposite, role: '對宮' },
    { branch: sf.trines[0], role: '三合' },
    { branch: sf.trines[1], role: '三合' },
  ];
  $('detail-title').textContent =
    `三方四正 — ${chart.palaces[selectedBranch].palaceName}（${BRANCHES[selectedBranch]}）`;
  $('detail-body').innerHTML = `<div class="detail-grid">${roles.map(({ branch, role }) => {
    const p = chart.palaces[branch];
    const starText = p.stars.length
      ? p.stars.map((s) => {
        const marks = [];
        if (s.birthSihua) marks.push(`生年化${s.birthSihua}`);
        const d = decade?.sihua.find((x) => x.star === s.name);
        if (d) marks.push(`大限化${d.type}`);
        const f = flow?.sihua.find((x) => x.star === s.name);
        if (f) marks.push(`流年化${f.type}`);
        return s.name + (marks.length ? `（${marks.join('、')}）` : '');
      }).join('、')
      : '無主星／輔煞星（借對宮星曜參看）';
    return `<div class="detail-card">
      <h3>${p.palaceName} ${p.stemName}${p.branchName}<span class="role">${role}</span></h3>
      <p>${starText}</p>
      <p class="muted">大限 ${p.decade.startAge}–${p.decade.endAge} 歲${p.isShen ? ' · 身宮所在' : ''}</p>
    </div>`;
  }).join('')}</div>`;
}

function renderAll() {
  renderChart();
  renderLimitBars();
  renderDetail();
}

function doChart({ keepSelection = false } = {}) {
  const errorEl = $('form-error');
  const warningEl = $('form-warning');
  errorEl.hidden = true;
  warningEl.hidden = true;
  try {
    chart = createChart(collectInput());
  } catch (err) {
    errorEl.textContent = err.message;
    errorEl.hidden = false;
    return;
  }
  if (chart.warnings.length) {
    warningEl.textContent = chart.warnings.join(' ');
    warningEl.hidden = false;
  }
  if (!keepSelection) {
    selectedBranch = chart.mingBranch;
    const currentYear = new Date().getFullYear();
    const age = currentYear - chart.lunar.year + 1;
    const decade = chart.decades.find((d) => age >= d.startAge && age <= d.endAge)
      ?? chart.decades[0];
    selectedDecadeOrder = decade.order;
    selectedYear = currentYear;
  }
  renderAll();
}

// ---------- 保存 / 載入 ----------
function loadSaved() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? [];
  } catch {
    return [];
  }
}
function storeSaved(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}
function renderSaved() {
  const list = loadSaved();
  const ul = $('saved-list');
  ul.innerHTML = '';
  $('saved-empty').hidden = list.length > 0;
  list.forEach((item) => {
    const li = document.createElement('li');
    const label = document.createElement('span');
    label.className = 'saved-name';
    label.textContent = item.label;
    const loadBtn = document.createElement('button');
    loadBtn.type = 'button';
    loadBtn.textContent = '載入';
    loadBtn.addEventListener('click', () => {
      applyInput(item.input);
      doChart();
    });
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.textContent = '刪除';
    delBtn.addEventListener('click', () => {
      storeSaved(loadSaved().filter((x) => x.id !== item.id));
      renderSaved();
    });
    li.append(label, loadBtn, delBtn);
    ul.appendChild(li);
  });
}

// ---------- 事件 ----------
$('mode-solar').addEventListener('click', () => setMode('solar'));
$('mode-lunar').addEventListener('click', () => setMode('lunar'));
$('btn-chart').addEventListener('click', () => doChart());
$('btn-print').addEventListener('click', () => window.print());
$('btn-flow-year').addEventListener('click', () => {
  const year = Number($('in-flow-year').value);
  if (!chart || !Number.isFinite(year)) return;
  selectedYear = year;
  const age = year - chart.lunar.year + 1;
  const decade = chart.decades.find((d) => age >= d.startAge && age <= d.endAge);
  if (decade) selectedDecadeOrder = decade.order;
  renderAll();
});
$('btn-copy').addEventListener('click', async () => {
  if (!chart) return;
  const text = formatChartText(chart, { decade: currentDecade(), flowYear: currentFlow() });
  try {
    await navigator.clipboard.writeText(text);
    $('btn-copy').textContent = '已複製';
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    $('btn-copy').textContent = '已複製';
  }
  setTimeout(() => { $('btn-copy').textContent = '複製命盤文字'; }, 1500);
});
$('btn-save').addEventListener('click', () => {
  let input;
  try {
    input = collectInput();
    createChart(input); // 驗證可排盤才保存
  } catch (err) {
    $('form-error').textContent = err.message;
    $('form-error').hidden = false;
    return;
  }
  const when = input.calendar === 'solar'
    ? `${input.solar.year}-${input.solar.month}-${input.solar.day}`
    : `農曆${input.lunar.year}-${input.lunar.month}-${input.lunar.day}`;
  const list = loadSaved();
  list.unshift({
    id: Date.now(),
    label: `${input.name?.trim() || '未命名'}（${input.gender === 'male' ? '男' : '女'} · ${when}）`,
    input,
  });
  storeSaved(list);
  renderSaved();
});
window.addEventListener('resize', () => {
  if (chart) drawLines(sanFangSiZheng(selectedBranch));
});

// ---------- 初始化 ----------
fillHourOptions();
renderSaved();
doChart();
