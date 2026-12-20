// 紫微斗數排盤核心邏輯（三合派為主）
// 純函式、零相依，可在瀏覽器與 Node 中使用。

export const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
export const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
export const PALACE_NAMES = [
'命宮', '兄弟宮', '夫妻宮', '子女宮', '財帛宮', '疾厄宮',
'遷移宮', '交友宮', '官祿宮', '田宅宮', '福德宮', '父母宮',
];
export const SIHUA_TYPES = ['祿', '權', '科', '忌'];
export const LUNAR_MONTH_NAMES = [
'正月', '二月', '三月', '四月', '五月', '六月',
'七月', '八月', '九月', '十月', '冬月', '臘月',
];
export const LUNAR_DAY_NAMES = [
'初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
'十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
'廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十',
];

export const DEFAULT_SETTINGS = {
// 閏月算法：'split15' 十五日（含）前算本月、之後算下月；'next' 算下月；'current' 算本月
leapMonthMode: 'split15',
// 晚子時（23:00–23:59）是否算次日
lateZiNextDay: true,
// 真太陽時（平均太陽時修正，未含均時差）
trueSolar: { enabled: false, longitude: 121.56, standardMeridian: 120},
};

export function mod(n, m) {
return ((n % m) + m) % m;
}

/** 西元年（農曆年）→ 年干支索引。1984 年為甲子年。 */
export function stemBranchOfYear(year) {
const offset = year - 4;
return { stem: mod(offset, 10), branch: mod(offset, 12)};
}

export function hourBranchFromTime(hour) {
// 子時 23–01、丑時 01–03、……
return mod(Math.floor((hour + 1) / 2), 12);
}

/**
* 國曆 → 農曆。利用 Intl 的 chinese calendar。
* 回傳 { year（農曆年）, month, day, isLeap}
* 不支援的環境會丟出帶中文說明的 Error。
*/
export function solarToLunar({ year, month, day}) {
let parts;
try {
const fmt = new Intl.DateTimeFormat('en-u-ca-chinese', {
year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC',
});
parts = fmt.formatToParts(new Date(Date.UTC(year, month - 1, day)));
} catch {
throw new Error('此瀏覽器不支援農曆換算（Intl chinese calendar），請改用農曆直接輸入。');
}
const get = (type) => parts.find((p) => p.type === type)?.value;
const relatedYear = Number(get('relatedYear'));
const monthRaw = get('month')?? '';
const lunarDay = Number(get('day'));
const m = /^(\d+)(bis)?$/.exec(monthRaw);
if (!relatedYear ||!m ||!lunarDay) {
throw new Error('農曆換算失敗，此瀏覽器可能不支援 chinese calendar，請改用農曆直接輸入。');
}
return { year: relatedYear, month: Number(m[1]), day: lunarDay, isLeap: Boolean(m[2])};
}

/** 依閏月設定回傳排盤用的有效月份（1–12）。 */
export function effectiveLunarMonth(lunar, leapMonthMode = DEFAULT_SETTINGS.leapMonthMode) {
if (!lunar.isLeap) return lunar.month;
let month = lunar.month;
if (leapMonthMode === 'next') month += 1;
else if (leapMonthMode === 'split15' && lunar.day > 15) month += 1;
else if (leapMonthMode!== 'current' && leapMonthMode!== 'split15') {
throw new Error(`未知的閏月算法：${leapMonthMode}`);
}
return month > 12? month - 12: month;
}

/**
* 紫微星定位。
* bureau 為五行局數（水二=2、木三=3、金四=4、土五=5、火六=6），day 為農曆日。
* 算法：商 = ceil(day / bureau)，差 = 商*bureau - day；
* 差為偶數自寅宮順加差、奇數逆減差（以「寅宮 + 商 - 1」為基準）。
*/
export function ziweiBranchFor(bureau, day) {
const quotient = Math.ceil(day / bureau);
const diff = quotient * bureau - day;
const base = 2 + quotient - 1; // 寅宮起
return mod(diff % 2 === 0? base + diff: base - diff, 12);
}

// 十干四化（祿、權、科、忌）。採用通行三合派表；
// 戊干右弼化科、庚干太陰化科、壬干左輔化科等處各派有異，見 README 說明。
const SIHUA_TABLE = {
0: ['廉貞', '破軍', '武曲', '太陽'], // 甲
1: ['天機', '天梁', '紫微', '太陰'], // 乙
2: ['天同', '天機', '文昌', '廉貞'], // 丙
3: ['太陰', '天同', '天機', '巨門'], // 丁
4: ['貪狼', '太陰', '右弼', '天機'], // 戊
5: ['武曲', '貪狼', '天梁', '文曲'], // 己
6: ['太陽', '武曲', '太陰', '天同'], // 庚
7: ['巨門', '太陽', '文曲', '文昌'], // 辛
8: ['天梁', '紫微', '左輔', '武曲'], // 壬
9: ['破軍', '巨門', '太陰', '貪狼'], // 癸
};

export function sihuaForStem(stem) {
return SIHUA_TABLE[mod(stem, 10)].map((star, i) => ({ type: SIHUA_TYPES[i], star}));
}

/** 大限方向：陽男陰女順行（+1），陰男陽女逆行（-1）。 */
export function decadeDirection(yearStem, gender) {
const isYangStem = mod(yearStem, 10) % 2 === 0;
const forward = (isYangStem && gender === 'male') || (!isYangStem && gender === 'female');
return forward? 1: -1;
}

// 小限一歲起宮（依生年支三合組）：寅午戌起辰、申子辰起戌、巳酉丑起未、亥卯未起丑
const SMALL_LIMIT_START = { 2: 4, 6: 4, 10: 4, 8: 10, 0: 10, 4: 10, 5: 7, 9: 7, 1: 7, 11: 1, 3: 1, 7: 1};

/** 小限宮位：男順女逆，一歲一宮（虛歲）。 */
export function smallLimitBranch(yearBranch, gender, age) {
const start = SMALL_LIMIT_START[mod(yearBranch, 12)];
const step = gender === 'male'? 1: -1;
return mod(start + step * (age - 1), 12);
}

/** 三方四正：本宮、對宮、三合兩宮。 */
export function sanFangSiZheng(branch) {
return {
self: mod(branch, 12),
opposite: mod(branch + 6, 12),
trines: [mod(branch + 4, 12), mod(branch + 8, 12)],
};
}

// 納音五行（六十甲子每兩位一組）
const NAYIN_ELEMENTS = [
'金', '火', '木', '土', '金', '火', '水', '土', '金', '木',
'水', '土', '火', '木', '水', '金', '火', '木', '土', '金',
'火', '水', '土', '金', '木', '水', '土', '火', '木', '水',
];
const BUREAU_NUMBER = { 水: 2, 木: 3, 金: 4, 土: 5, 火: 6};
const BUREAU_LABEL = { 水: '水二局', 木: '木三局', 金: '金四局', 土: '土五局', 火: '火六局'};

export function bureauForStemBranch(stem, branch) {
let sexagenary = mod(stem, 10);
while (sexagenary % 12!== mod(branch, 12)) sexagenary += 10;
const element = NAYIN_ELEMENTS[Math.floor(sexagenary / 2)];
return { element, number: BUREAU_NUMBER[element], label: BUREAU_LABEL[element]};
}

// 命主（依命宮地支）、身主（依生年地支）
const MING_ZHU = ['貪狼', '巨門', '祿存', '文曲', '廉貞', '武曲', '破軍', '武曲', '廉貞', '文曲', '祿存', '巨門'];
const SHEN_ZHU = ['火星', '天相', '天梁', '天同', '文昌', '天機', '火星', '天相', '天梁', '天同', '文昌', '天機'];

// 天魁、天鉞（依生年干）：甲戊庚丑未、乙己子申、丙丁亥酉、壬癸卯巳、辛午寅
const KUI_YUE = {
0: [1, 7], 4: [1, 7], 6: [1, 7],
1: [0, 8], 5: [0, 8],
2: [11, 9], 3: [11, 9],
8: [3, 5], 9: [3, 5],
7: [6, 2],
};
// 祿存（依生年干）
const LU_CUN = [2, 3, 5, 6, 5, 6, 8, 9, 11, 0];
// 天馬（依生年支三合組）
const TIAN_MA = { 2: 8, 6: 8, 10: 8, 8: 2, 0: 2, 4: 2, 5: 11, 9: 11, 1: 11, 11: 5, 3: 5, 7: 5};
// 火星、鈴星子時起點（依生年支三合組）
const HUO_LING_START = {
2: [1, 3], 6: [1, 3], 10: [1, 3], // 寅午戌：火丑鈴卯
8: [2, 10], 0: [2, 10], 4: [2, 10], // 申子辰：火寅鈴戌
5: [3, 10], 9: [3, 10], 1: [3, 10], // 巳酉丑：火卯鈴戌
11: [9, 10], 3: [9, 10], 7: [9, 10], // 亥卯未：火酉鈴戌
};

export const STAR_TYPES = {
紫微: 'main', 天機: 'main', 太陽: 'main', 武曲: 'main', 天同: 'main', 廉貞: 'main',
天府: 'main', 太陰: 'main', 貪狼: 'main', 巨門: 'main', 天相: 'main', 天梁: 'main',
七殺: 'main', 破軍: 'main',
左輔: 'auspicious', 右弼: 'auspicious', 文昌: 'auspicious', 文曲: 'auspicious',
天魁: 'auspicious', 天鉞: 'auspicious', 祿存: 'auspicious', 天馬: 'auspicious',
擎羊: 'malefic', 陀羅: 'malefic', 火星: 'malefic', 鈴星: 'malefic',
地空: 'malefic', 地劫: 'malefic',
};
const STAR_ORDER = Object.keys(STAR_TYPES);

function validateSolar(solar) {
const { year, month, day, hour = 0, minute = 0} = solar?? {};
if (![year, month, day, hour, minute].every(Number.isFinite)) {
throw new Error('國曆日期時間不完整，請檢查輸入。');
}
const d = new Date(Date.UTC(year, month - 1, day, hour, minute));
if (d.getUTCFullYear()!== year || d.getUTCMonth()!== month - 1 || d.getUTCDate()!== day
|| hour < 0 || hour > 23 || minute < 0 || minute > 59) {
throw new Error('國曆日期不存在，請檢查年月日與時間。');
}
return { year, month, day, hour, minute};
}

function validateLunar(lunar) {
const { year, month, day, isLeap = false, hourBranch, lateZi = false} = lunar?? {};
if (![year, month, day, hourBranch].every(Number.isFinite)
|| month < 1 || month > 12 || day < 1 || day > 30 || hourBranch < 0 || hourBranch > 11) {
throw new Error('農曆輸入不正確：月份需 1–12、日需 1–30、時辰需選定。');
}
return { year, month, day, isLeap: Boolean(isLeap), hourBranch, lateZi: Boolean(lateZi)};
}

function normalizeSettings(settings = {}) {
return {
leapMonthMode: settings.leapMonthMode?? DEFAULT_SETTINGS.leapMonthMode,
lateZiNextDay: settings.lateZiNextDay?? DEFAULT_SETTINGS.lateZiNextDay,
trueSolar: {...DEFAULT_SETTINGS.trueSolar,...(settings.trueSolar?? {})},
};
}

/**
* 建立命盤。
* input: {
* name, gender: 'male'|'female', calendar: 'solar'|'lunar',
* solar: {year, month, day, hour, minute},
* lunar: {year, month, day, isLeap, hourBranch, lateZi},
* settings: {leapMonthMode, lateZiNextDay, trueSolar:{enabled, longitude, standardMeridian}}
*}
*/
export function createChart(input) {
const settings = normalizeSettings(input.settings);
const gender = input.gender === 'male'? 'male': 'female';
const warnings = [];
let lunar;
let hourBranch;
let lateZi = false;
let solarInput = null;
let adjustedSolar = null;

if (input.calendar === 'lunar') {
const raw = validateLunar(input.lunar);
lunar = { year: raw.year, month: raw.month, day: raw.day, isLeap: raw.isLeap};
hourBranch = raw.hourBranch;
lateZi = raw.lateZi;
if (settings.trueSolar.enabled) {
warnings.push('真太陽時僅適用於國曆輸入，農曆模式未套用。');
}
if (lateZi && settings.lateZiNextDay) {
// 農曆直接輸入無法得知該月大小，廿九/三十跨日僅作近似並提醒。
if (lunar.day >= 29) warnings.push('晚子時算次日跨越月底，農曆模式無法確認該月大小，結果可能差一日，請核對。');
lunar = {...lunar, day: lunar.day + 1};
if (lunar.day > 30) {
lunar = { year: lunar.year + (lunar.month === 12? 1: 0), month: lunar.month === 12? 1: lunar.month + 1, day: 1, isLeap: false};
}
}
} else {
solarInput = validateSolar(input.solar);
let { year, month, day, hour, minute} = solarInput;
if (settings.trueSolar.enabled) {
const { longitude, standardMeridian} = settings.trueSolar;
if (!Number.isFinite(longitude) ||!Number.isFinite(standardMeridian)) {
throw new Error('真太陽時經度輸入不正確。');
}
// 平均太陽時修正：每度經度差 4 分鐘（未含均時差）
const offsetMinutes = Math.round((longitude - standardMeridian) * 4);
const d = new Date(Date.UTC(year, month - 1, day, hour, minute + offsetMinutes));
year = d.getUTCFullYear(); month = d.getUTCMonth() + 1; day = d.getUTCDate();
hour = d.getUTCHours(); minute = d.getUTCMinutes();
}
adjustedSolar = { year, month, day, hour, minute};
lateZi = hour === 23;
hourBranch = hourBranchFromTime(hour);
let convYear = year; let convMonth = month; let convDay = day;
if (lateZi && settings.lateZiNextDay) {
const d = new Date(Date.UTC(year, month - 1, day + 1));
convYear = d.getUTCFullYear(); convMonth = d.getUTCMonth() + 1; convDay = d.getUTCDate();
}
lunar = solarToLunar({ year: convYear, month: convMonth, day: convDay});
}

const effMonth = effectiveLunarMonth(lunar, settings.leapMonthMode);
if (lunar.isLeap && effMonth === 1 && lunar.month === 12) {
warnings.push('閏臘月下半月以次年正月排盤（年干支仍用出生年），各派處理不一，請留意。');
}

const { stem: yearStem, branch: yearBranch} = stemBranchOfYear(lunar.year);

// 命宮：寅宮起正月順數至生月，再逆數至生時；身宮順數至生時
const mingBranch = mod(2 + (effMonth - 1) - hourBranch, 12);
const shenBranch = mod(2 + (effMonth - 1) + hourBranch, 12);

// 宮干：五虎遁定寅宮干，再順布
const yinStem = mod(yearStem % 5 * 2 + 2, 10); // 甲己丙寅、乙庚戊寅、丙辛庚寅、丁壬壬寅、戊癸甲寅
const palaceStem = (branch) => mod(yinStem + mod(branch - 2, 12), 10);
const palaceNameOf = (branch) => PALACE_NAMES[mod(mingBranch - branch, 12)];

const bureau = bureauForStemBranch(palaceStem(mingBranch), mingBranch);

// 安星
const placement = {};
const ziwei = ziweiBranchFor(bureau.number, lunar.day);
const ziweiSeries = { 紫微: 0, 天機: -1, 太陽: -3, 武曲: -4, 天同: -5, 廉貞: -8};
for (const [star, offset] of Object.entries(ziweiSeries)) placement[star] = mod(ziwei + offset, 12);
const tianfu = mod(4 - ziwei, 12);
const tianfuSeries = { 天府: 0, 太陰: 1, 貪狼: 2, 巨門: 3, 天相: 4, 天梁: 5, 七殺: 6, 破軍: 10};
for (const [star, offset] of Object.entries(tianfuSeries)) placement[star] = mod(tianfu + offset, 12);

placement.左輔 = mod(4 + effMonth - 1, 12); // 辰宮起正月順數
placement.右弼 = mod(10 - (effMonth - 1), 12); // 戌宮起正月逆數
placement.文昌 = mod(10 - hourBranch, 12); // 戌宮起子時逆數
placement.文曲 = mod(4 + hourBranch, 12); // 辰宮起子時順數
const [kui, yue] = KUI_YUE[yearStem];
placement.天魁 = kui;
placement.天鉞 = yue;
placement.祿存 = LU_CUN[yearStem];
placement.擎羊 = mod(LU_CUN[yearStem] + 1, 12);
placement.陀羅 = mod(LU_CUN[yearStem] - 1, 12);
placement.天馬 = TIAN_MA[yearBranch];
const [huoStart, lingStart] = HUO_LING_START[yearBranch];
placement.火星 = mod(huoStart + hourBranch, 12);
placement.鈴星 = mod(lingStart + hourBranch, 12);
placement.地空 = mod(11 - hourBranch, 12); // 亥宮起子時逆數
placement.地劫 = mod(11 + hourBranch, 12); // 亥宮起子時順數

const birthSihua = sihuaForStem(yearStem);
const birthSihuaByStar = Object.fromEntries(birthSihua.map((s) => [s.star, s.type]));

// 大限
const direction = decadeDirection(yearStem, gender);
const decades = Array.from({ length: 12}, (_, order) => {
const branch = mod(mingBranch + direction * order, 12);
const startAge = bureau.number + order * 10;
return {
order,
branch,
palaceName: palaceNameOf(branch),
stem: palaceStem(branch),
startAge,
endAge: startAge + 9,
sihua: sihuaForStem(palaceStem(branch)),
};
});
const decadeByBranch = Object.fromEntries(decades.map((d) => [d.branch, d]));

const palaces = BRANCHES.map((branchName, branch) => {
const stars = STAR_ORDER
.filter((star) => placement[star] === branch)
.map((star) => ({
name: star,
type: STAR_TYPES[star],
birthSihua: birthSihuaByStar[star]?? null,
}));
return {
branch,
branchName,
stem: palaceStem(branch),
stemName: STEMS[palaceStem(branch)],
palaceName: palaceNameOf(branch),
isMing: branch === mingBranch,
isShen: branch === shenBranch,
stars,
decade: decadeByBranch[branch],
};
});

return {
name: input.name?.trim() || '未命名',
gender,
genderLabel: gender === 'male'? '男': '女',
calendar: input.calendar === 'lunar'? 'lunar': 'solar',
solarInput,
adjustedSolar,
lunar: {...lunar, effectiveMonth: effMonth, hourBranch, hourName: `${BRANCHES[hourBranch]}時`, lateZi},
yearStem,
yearBranch,
yearStemBranch: `${STEMS[yearStem]}${BRANCHES[yearBranch]}`,
mingBranch,
shenBranch,
bureau,
mingZhu: MING_ZHU[mingBranch],
shenZhu: SHEN_ZHU[yearBranch],
birthSihua,
decadeDirection: direction,
decades,
palaces,
placement,
settings,
warnings,
};
}

/** 流年資訊：流年命宮在流年地支宮，流年四化依流年干；附虛歲與小限宮。 */
export function flowYearInfo(chart, year) {
const { stem, branch} = stemBranchOfYear(year);
const age = year - chart.lunar.year + 1; // 虛歲
return {
year,
stem,
branch,
stemBranch: `${STEMS[stem]}${BRANCHES[branch]}`,
mingBranch: branch,
sihua: sihuaForStem(stem),
age,
smallLimitBranch: age >= 1? smallLimitBranch(chart.yearBranch, chart.gender, age): null,
};
}

/** 相對於某個「命宮位置」的宮名（大限/流年宮名逆布）。 */
export function relativePalaceName(baseMingBranch, branch) {
return PALACE_NAMES[mod(baseMingBranch - branch, 12)];
}

export function lunarText(lunar) {
const { stem, branch} = stemBranchOfYear(lunar.year);
const leap = lunar.isLeap? '閏': '';
return `${STEMS[stem]}${BRANCHES[branch]}年${leap}${LUNAR_MONTH_NAMES[lunar.month - 1]}${LUNAR_DAY_NAMES[lunar.day - 1]}`;
}

/** 結構化文字，方便複製貼給 AI 或他人分析。 */
export function formatChartText(chart, { decade = null, flowYear = null} = {}) {
const lines = [];
lines.push(`${chart.name}（${chart.genderLabel}）`);
if (chart.solarInput) {
const s = chart.solarInput;
lines.push(`國曆：${s.year}-${String(s.month).padStart(2, '0')}-${String(s.day).padStart(2, '0')} ${String(s.hour).padStart(2, '0')}:${String(s.minute).padStart(2, '0')}`);
}
lines.push(`農曆：${lunarText(chart.lunar)} ${chart.lunar.hourName}`);
lines.push(`五行局：${chart.bureau.label}　命宮：${BRANCHES[chart.mingBranch]}　身宮：${chart.palaces[chart.shenBranch].palaceName}（${BRANCHES[chart.shenBranch]}）`);
lines.push(`命主：${chart.mingZhu}　身主：${chart.shenZhu}`);
lines.push(`生年四化：${chart.birthSihua.map((s) => `${s.star}化${s.type}`).join('、')}`);
lines.push(`大限方向：${chart.decadeDirection === 1? '順行': '逆行'}（陽男陰女順、陰男陽女逆）`);
lines.push('');
const ordered = [...chart.palaces].sort(
(a, b) => PALACE_NAMES.indexOf(a.palaceName) - PALACE_NAMES.indexOf(b.palaceName),
);
for (const p of ordered) {
const stars = p.stars.length
? p.stars.map((s) => s.name + (s.birthSihua? `（化${s.birthSihua}）`: '')).join('、')
: '（無主星/輔煞星）';
lines.push(`${p.palaceName}（${p.stemName}${p.branchName}${p.isShen? '·身宮': ''}，大限${p.decade.startAge}–${p.decade.endAge}歲）：${stars}`);
}
if (decade) {
lines.push('');
lines.push(`${decade.startAge}–${decade.endAge}歲 ${decade.palaceName}（${STEMS[decade.stem]}${BRANCHES[decade.branch]}）`);
lines.push(`大限四化：${decade.sihua.map((s) => `${s.star}化${s.type}`).join('、')}`);
}
if (flowYear) {
lines.push('');
lines.push(`${flowYear.year} ${flowYear.stemBranch}年（虛歲${flowYear.age}），流年命宮在${BRANCHES[flowYear.mingBranch]}宮（本命${chart.palaces[flowYear.mingBranch].palaceName}）`);
lines.push(`流年四化：${flowYear.sihua.map((s) => `${s.star}化${s.type}`).join('、')}`);
if (flowYear.smallLimitBranch!== null) {
lines.push(`小限宮：${BRANCHES[flowYear.smallLimitBranch]}宮（本命${chart.palaces[flowYear.smallLimitBranch].palaceName}）`);
}
}
lines.push('');
lines.push('（三合派排盤，僅供文化參考）');
return lines.join('\n');
}
