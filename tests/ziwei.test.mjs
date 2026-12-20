import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BRANCHES,
  createChart,
  decadeDirection,
  effectiveLunarMonth,
  flowYearInfo,
  formatChartText,
  sanFangSiZheng,
  sihuaForStem,
  smallLimitBranch,
  solarToLunar,
  ziweiBranchFor,
} from '../js/ziwei.js';

const branchName = (chart, star) => BRANCHES[chart.placement[star]];

test('已知範例：1988-03-08 14:30 女性', () => {
  const chart = createChart({
    name: '範例',
    gender: 'female',
    calendar: 'solar',
    solar: { year: 1988, month: 3, day: 8, hour: 14, minute: 30 },
  });
  // 農曆戊辰年正月廿一、未時
  assert.equal(chart.lunar.year, 1988);
  assert.equal(chart.lunar.month, 1);
  assert.equal(chart.lunar.day, 21);
  assert.equal(chart.lunar.isLeap, false);
  assert.equal(chart.yearStemBranch, '戊辰');
  assert.equal(chart.lunar.hourName, '未時');
  // 命宮未、命宮干支己未、火六局
  assert.equal(BRANCHES[chart.mingBranch], '未');
  assert.equal(chart.palaces[chart.mingBranch].stemName, '己');
  assert.equal(chart.bureau.label, '火六局');
  // 主星與輔煞星位置
  assert.equal(branchName(chart, '紫微'), '寅');
  assert.equal(branchName(chart, '天機'), '丑');
  assert.equal(branchName(chart, '太陽'), '亥');
  assert.equal(branchName(chart, '武曲'), '戌');
  assert.equal(branchName(chart, '天同'), '酉');
  assert.equal(branchName(chart, '廉貞'), '午');
  assert.equal(branchName(chart, '天府'), '寅');
  assert.equal(branchName(chart, '左輔'), '辰');
  assert.equal(branchName(chart, '右弼'), '戌');
  assert.equal(branchName(chart, '文昌'), '卯');
  assert.equal(branchName(chart, '文曲'), '亥');
  assert.equal(branchName(chart, '地空'), '辰');
  assert.equal(branchName(chart, '地劫'), '午');
  assert.equal(branchName(chart, '火星'), '酉');
  assert.equal(branchName(chart, '鈴星'), '巳');
  // 大限：命宮 6–15 歲，陽女逆行，下一大限兄弟宮
  assert.equal(chart.decades[0].palaceName, '命宮');
  assert.equal(chart.decades[0].startAge, 6);
  assert.equal(chart.decades[0].endAge, 15);
  assert.equal(chart.decadeDirection, -1);
  assert.equal(chart.decades[1].palaceName, '兄弟宮');
  assert.equal(chart.decades[1].startAge, 16);
});

test('國曆轉農曆（含閏月）', () => {
  assert.deepEqual(solarToLunar({ year: 1988, month: 3, day: 8 }),
    { year: 1988, month: 1, day: 21, isLeap: false });
  // 2023-03-22 為農曆閏二月初一
  assert.deepEqual(solarToLunar({ year: 2023, month: 3, day: 22 }),
    { year: 2023, month: 2, day: 1, isLeap: true });
  // 2024-02-09 為癸卯年臘月三十（除夕），relatedYear 應為 2023
  assert.deepEqual(solarToLunar({ year: 2024, month: 2, day: 9 }),
    { year: 2023, month: 12, day: 30, isLeap: false });
});

test('紫微定位：初一各局位置與範例', () => {
  // 初一：水二局丑、木三局辰、金四局亥、土五局午、火六局酉
  assert.equal(BRANCHES[ziweiBranchFor(2, 1)], '丑');
  assert.equal(BRANCHES[ziweiBranchFor(3, 1)], '辰');
  assert.equal(BRANCHES[ziweiBranchFor(4, 1)], '亥');
  assert.equal(BRANCHES[ziweiBranchFor(5, 1)], '午');
  assert.equal(BRANCHES[ziweiBranchFor(6, 1)], '酉');
  // 火六局廿一：紫微在寅
  assert.equal(BRANCHES[ziweiBranchFor(6, 21)], '寅');
  // 整除日：水二局初二紫微在寅、火六局初六紫微在寅
  assert.equal(BRANCHES[ziweiBranchFor(2, 2)], '寅');
  assert.equal(BRANCHES[ziweiBranchFor(6, 6)], '寅');
});

test('十干四化表', () => {
  const fmt = (stem) => sihuaForStem(stem).map((s) => `${s.star}化${s.type}`).join('、');
  assert.equal(fmt(0), '廉貞化祿、破軍化權、武曲化科、太陽化忌'); // 甲
  assert.equal(fmt(4), '貪狼化祿、太陰化權、右弼化科、天機化忌'); // 戊
  assert.equal(fmt(9), '破軍化祿、巨門化權、太陰化科、貪狼化忌'); // 癸
});

test('大限方向：陽男陰女順、陰男陽女逆', () => {
  assert.equal(decadeDirection(0, 'male'), 1); // 甲（陽）男順
  assert.equal(decadeDirection(1, 'female'), 1); // 乙（陰）女順
  assert.equal(decadeDirection(1, 'male'), -1); // 乙（陰）男逆
  assert.equal(decadeDirection(4, 'female'), -1); // 戊（陽）女逆
});

test('閏月算法設定', () => {
  const leapEarly = { year: 2023, month: 2, day: 10, isLeap: true };
  const leapLate = { year: 2023, month: 2, day: 20, isLeap: true };
  assert.equal(effectiveLunarMonth(leapEarly, 'split15'), 2);
  assert.equal(effectiveLunarMonth(leapLate, 'split15'), 3);
  assert.equal(effectiveLunarMonth(leapEarly, 'next'), 3);
  assert.equal(effectiveLunarMonth(leapLate, 'current'), 2);
  assert.equal(effectiveLunarMonth({ ...leapLate, isLeap: false }, 'next'), 2);
});

test('晚子時設定（國曆）', () => {
  const base = {
    gender: 'male', calendar: 'solar',
    solar: { year: 1988, month: 3, day: 8, hour: 23, minute: 30 },
  };
  const nextDay = createChart({ ...base, settings: { lateZiNextDay: true } });
  assert.equal(nextDay.lunar.day, 22); // 算次日：正月廿二
  assert.equal(nextDay.lunar.hourName, '子時');
  const sameDay = createChart({ ...base, settings: { lateZiNextDay: false } });
  assert.equal(sameDay.lunar.day, 21); // 算當日：正月廿一
  assert.equal(sameDay.lunar.hourName, '子時');
});

test('農曆直接輸入與晚子時', () => {
  const chart = createChart({
    gender: 'female', calendar: 'lunar',
    lunar: { year: 1988, month: 1, day: 21, isLeap: false, hourBranch: 7 },
  });
  assert.equal(BRANCHES[chart.mingBranch], '未');
  assert.equal(branchName(chart, '紫微'), '寅');

  const lateZi = createChart({
    gender: 'female', calendar: 'lunar',
    lunar: { year: 1988, month: 1, day: 21, isLeap: false, hourBranch: 0, lateZi: true },
    settings: { lateZiNextDay: true },
  });
  assert.equal(lateZi.lunar.day, 22);
});

test('三方四正', () => {
  const sf = sanFangSiZheng(7); // 未宮
  assert.equal(BRANCHES[sf.self], '未');
  assert.equal(BRANCHES[sf.opposite], '丑');
  assert.deepEqual(sf.trines.map((b) => BRANCHES[b]), ['亥', '卯']);
});

test('小限：申子辰年生起戌，男順女逆', () => {
  assert.equal(BRANCHES[smallLimitBranch(4, 'female', 1)], '戌'); // 辰年女 1 歲戌
  assert.equal(BRANCHES[smallLimitBranch(4, 'female', 2)], '酉'); // 逆行
  assert.equal(BRANCHES[smallLimitBranch(4, 'male', 2)], '亥'); // 順行
  assert.equal(BRANCHES[smallLimitBranch(6, 'male', 1)], '辰'); // 午年男 1 歲辰
});

test('流年：命宮地支與四化', () => {
  const chart = createChart({
    gender: 'female', calendar: 'solar',
    solar: { year: 1988, month: 3, day: 8, hour: 14, minute: 30 },
  });
  const flow = flowYearInfo(chart, 2026); // 丙午年
  assert.equal(flow.stemBranch, '丙午');
  assert.equal(BRANCHES[flow.mingBranch], '午');
  assert.equal(flow.sihua.map((s) => `${s.star}化${s.type}`).join('、'),
    '天同化祿、天機化權、文昌化科、廉貞化忌');
  assert.equal(flow.age, 39); // 虛歲
});

test('真太陽時修正（平均太陽時）', () => {
  // 經度 116.4（北京）相對 120 度標準經線慢約 14 分鐘：
  // 00:05 修正後為前一日 23:51，農曆日應退一日且為子時（晚子算次日關閉時）
  const chart = createChart({
    gender: 'male', calendar: 'solar',
    solar: { year: 1988, month: 3, day: 9, hour: 0, minute: 5 },
    settings: {
      lateZiNextDay: false,
      trueSolar: { enabled: true, longitude: 116.4, standardMeridian: 120 },
    },
  });
  assert.equal(chart.adjustedSolar.day, 8);
  assert.equal(chart.lunar.day, 21);
  assert.equal(chart.lunar.hourName, '子時');
});

test('複製文字包含關鍵資訊', () => {
  const chart = createChart({
    name: '範例', gender: 'female', calendar: 'solar',
    solar: { year: 1988, month: 3, day: 8, hour: 14, minute: 30 },
  });
  const text = formatChartText(chart, { decade: chart.decades[0], flowYear: flowYearInfo(chart, 2026) });
  assert.match(text, /火六局/);
  assert.match(text, /命宮（己未/);
  assert.match(text, /紫微/);
  assert.match(text, /流年/);
});
