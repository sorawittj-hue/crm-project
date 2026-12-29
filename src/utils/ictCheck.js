/**
 * Compares a product with the ICT standard, line by line.
 * The limits come from the wording of each requirement, not from a fixed list, so a new edition works as soon as it is read.
 * A line passes or fails only on something written in the product text. Anything else is left for a person ("ask").
 */
import { CPU_MODELS } from '../data/cpuModels.js';
import { MEASURES, WIFI_NAME, countPorts, findCpus, findMention, normalize, readFacts, readMeasure } from './ictFacts.js';

// ── What kind of product is it? ──────────────────────────────────────────────

const KINDS = [
  ['service', 'บริการเช่า', /^ค่าเช่า|^ค่าบริการ/, /co-?location|เช่า(?:ใช้|พื้นที่|ระบบ)|บริการ cloud/gi],
  ['antivirus', 'โปรแกรมป้องกันไวรัส', /ป้องกันไวรัส/, /antivirus|endpoint (?:security|protection)|ป้องกันไวรัส|kaspersky|bitdefender|trend micro|\bESET\b/gi],
  ['office', 'ชุดโปรแกรมสำนักงาน', /จัดการสำนักงาน/, /microsoft 365|office (?:home|ltsc|standard|20\d\d)|google workspace|WPS Office|โปรแกรมสำนักงาน/gi],
  ['os', 'ระบบปฏิบัติการ', /^ชุดโปรแกรมระบบปฏิบัติการ/, /windows server (?:standard|datacenter|20\d\d)|ชุดโปรแกรมระบบปฏิบัติการ/gi],
  ['dot', 'เครื่องพิมพ์ Dot Matrix', /dot matrix/i, /dot[\s-]?matrix|แคร่(?:สั้น|ยาว)|24[\s-]?pin|24 เข็ม|\bcps\b/gi],
  ['print3d', 'เครื่องพิมพ์ 3 มิติ', /3 มิติ|\b3D\b/i, /3D print|3 มิติ|filament|\bFDM\b|\bFFF\b|build volume/gi],
  ['thermal', 'เครื่องพิมพ์ความร้อน', /ความร้อน|thermal/i, /thermal transfer|direct thermal|label printer|barcode printer|พิมพ์บาร์โค้ด|พิมพ์ฉลาก/gi],
  ['mfpInk', 'มัลติฟังก์ชัน อิงค์แทงค์', /multifunction.*ฉีดหมึก/i, null],
  ['mfpLaser', 'มัลติฟังก์ชัน เลเซอร์', /multifunction/i, null],
  ['ink', 'เครื่องพิมพ์อิงค์แทงค์', /ฉีดหมึก|ink ?tank/i, null],
  ['laser', 'เครื่องพิมพ์เลเซอร์', /^เครื่องพิมพ์/, null],
  ['scanner', 'สแกนเนอร์', /^สแกนเนอร์/, /document scanner|sheet-?fed scanner|scansnap|scanner|สแกนเนอร์/gi],
  ['cardreader', 'เครื่องอ่านบัตร', /อ่านบัตร/, /smart ?card|อ่านบัตร|ISO\s*\/?\s*(?:IEC)?\s*7816/gi],
  ['ups', 'เครื่องสำรองไฟ', /สำรองไฟ/, /\bUPS\b|สำรองไฟ|\d\s*k?VA\b|line interactive|online double conversion/gi],
  ['monitor', 'จอภาพ', /^จอ/, /\bmonitor\b|จอภาพ|จอมอนิเตอร์|refresh rate|contrast ratio/gi],
  ['rack', 'ตู้ Rack', /^ตู้/, /rack cabinet|ตู้ ?rack|ตู้แร็ค|\b(?:15|27|36|42|45)\s?U\b|server cabinet/gi],
  ['ap', 'Access Point', /access point/i, /access point|\bMU-?MIMO\b|wireless ap\b|\bSSIDs?\b|ceiling mount/gi],
  ['firewall', 'Firewall', /firewall/i, /firewall|fortigate|\bNGFW\b|palo alto|sophos xgs?|\bUTM\b/gi],
  ['ips', 'IPS', /intrusion prevention/i, /intrusion prevention|\bIPS appliance|ips mode/gi],
  ['mail', 'e-Mail Security', /mail security|จดหมายอิเล็กทรอนิกส์/i, /e-?mail security|anti-?spam|smtp relay|fortimail/gi],
  ['balancer', 'Load Balancer', /load balanc/i, /load balancer|application delivery|round robin/gi],
  ['router', 'Router', /router/i, /\brouter\b|เราเตอร์|\bBGP\b/gi],
  ['switch', 'Switch', /switch/i, /\bswitch\b|สวิตช์|switching capacity|mac address table/gi],
  ['nas', 'NAS', /\bNAS\b/, /\bNAS\b|synology|qnap|network attached/gi],
  ['san', 'SAN', /\bSAN\b/, /\bSAN\b|storage array|dual controller|fib(?:re|er) channel|powervault|\bMSA\b/gi],
  ['log', 'จัดเก็บ Log', /log file/i, /log (?:appliance|management|collector)|\bEPS\b|events per second|จัดเก็บ log|พ\.?ร\.?บ\.?\s*คอม/gi],
  ['server', 'เซิร์ฟเวอร์', /แม่ข่าย/, /\bserver\b|แม่ข่าย|เซิร์ฟเวอร์|xeon|epyc|poweredge|proliant|thinksystem|\biDRAC\b|\biLO\b|\bR?DIMM\b|hot[\s-]?(?:plug|swap)/gi],
  ['tablet', 'แท็บเล็ต', /แท็[บป]เล็ต|tablet/i, /tablet|แท็[บป]เล็ต|\bipad\b|galaxy tab|matepad|stylus|\bs pen\b/gi],
  ['notebook', 'โน้ตบุ๊ก', /โน้ตบุ๊ก|notebook/i, /notebook|laptop|โน้?๊?ตบุ๊?[กค]|thinkpad|latitude|probook|elitebook|ideapad|travelmate|expertbook|vivobook|zenbook|chromebook|webcam|battery|แบตเตอรี่/gi],
  ['aio', 'All In One', /all in one/i, /all[\s-]?in[\s-]?one|\bAIO\b|ออลอินวัน/gi],
  ['desktop', 'คอมพิวเตอร์ตั้งโต๊ะ', /^เครื่องคอมพิวเตอร์/, /desktop|tower|\bSFF\b|\bPC\b|optiplex|prodesk|elitedesk|thinkcentre|veriton|expertcenter|ตั้งโต๊ะ|keyboard|mouse|คีย์บอร์ด|แป้นพิมพ์|เมาส์/gi],
];
export const KIND_LABEL = Object.fromEntries(KINDS.map(([id, label]) => [id, label]));
export const kindOfItem = (item) => item.kind || KINDS.find(([, , name]) => name.test(item.name))?.[0] || 'other';

const PRINTER = /printer|เครื่องพิมพ์|ปริ้น(?:เตอร์)?|ปริ๊นเตอร์|\bppm\b|\bipm\b|laserjet|ecotank|smart tank|หน้า(?:ต่อ|\/)นาที/gi;
const count = (text, pattern) => Math.min((text.match(pattern) || []).length, 4);

/** Guesses the kind of product. The first lines name it, so they weigh more. Returns null when nothing fits. */
export function detectKind(text) {
  const clean = normalize(text);
  const title = clean.split('\n').map((l) => l.trim()).find(Boolean)?.slice(0, 160) || '';
  const score = (pattern) => count(title, pattern) * 4 + count(clean, pattern);
  const scores = Object.fromEntries(KINDS.filter(([, , , words]) => words).map(([id, , , words]) => [id, score(words)]));

  const printer = score(PRINTER);
  if (printer >= 3 && !scores.dot && !scores.print3d && !scores.thermal && printer > scores.scanner) {
    const many = /multi-?function|all[\s-]?in[\s-]?one|\bMFP\b|มัลติฟังก์ชั่?น|copier|copy|ถ่ายเอกสาร|สแกน|\bscan/i.test(clean);
    const laser = /laser|เลเซอร์/i;
    const ink = /\bink\b|ink ?(?:jet|tank)|อิงค์|ฉีดหมึก|eco ?tank|smart ?tank|mega ?tank/i;
    const isInk = ink.test(title) || (!laser.test(title) && ink.test(clean) && !laser.test(clean));
    return many ? (isInk ? 'mfpInk' : 'mfpLaser') : isInk ? 'ink' : 'laser';
  }
  const named = KINDS.find(([, , name]) => name.test(title))?.[0];
  if (named) scores[named] = (scores[named] || 0) + 6;
  const use = readFacts(text).cpu?.use;
  if (use) scores[use] += 4;
  if (scores.aio) { scores.aio += 6; scores.desktop = 0; }
  const [best] = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  return best && best[1] > 1 ? best[0] : null;
}

/** The kind of product a TOR names in its own words: "PC", "คอมพิวเตอร์ตั้งโต๊ะ", "Printer สี". Null when it is none of ours. */
export function kindOfName(name) {
  const clean = normalize(name).replace(/ไมโครคอมพิวเตอร์/, 'คอมพิวเตอร์');
  const known = kindOfItem({ name: clean.replace(/^คอมพิวเตอร์/, 'เครื่องคอมพิวเตอร์') });
  const guess = /^(?:desktop|laser|other)$/.test(known) ? detectKind(clean) : null; // The loosest names: look closer
  return guess || (known === 'other' ? null : known);
}

// ── One requirement against the facts ────────────────────────────────────────

const PASS = 'pass';
const FAIL = 'fail';
const ASK = 'ask';

/** One TOR is checked against thousands of products, so what a requirement asks for is worked out once. */
const remember = (work) => {
  const known = new Map();
  return (text, ...rest) => {
    const key = `${rest.join('|')}|${text}`;
    if (!known.has(key)) {
      if (known.size > 600) known.clear();
      known.set(key, work(text, ...rest));
    }
    return known.get(key);
  };
};
const needFacts = remember((spec, kind) => readFacts(spec, { kind }));
const needMeasures = remember((spec, kind) => {
  const line = normalize(spec);
  return MEASURES.map((measure) => ({ measure, need: readMeasure(measure, line, kind)[0] })).filter(({ need }) => need);
});
const round = (n) => Math.round(n * 100) / 100;
const gb = (n) => (n >= 1000 ? `${round(n / 1000)} TB` : n < 1 ? `${Math.round(n * 1024)} MB` : `${round(n)} GB`);
const ask = (label, note = '') => ({ status: ASK, offer: '', note: note || `ไม่พบ${/^[ก-๙]/.test(label) ? '' : ' '}${label}` });

/** Judges every value found. A datasheet for a whole series can hold values on both sides of the limit: then a person decides. */
function judge(label, found, ok, show) {
  if (!found.length) return ask(label);
  const good = found.filter((f) => ok(f));
  const list = [...new Set(found.map((f) => show(f)))];
  const from = (good[0] || found[0]).from;
  if (good.length === found.length) return { status: PASS, offer: show(good.at(-1)), from, model: good[0].model };
  if (!good.length) return { status: FAIL, offer: show(found[0]), from, model: found[0].model };
  return { status: ASK, offer: list.join(' / '), from, note: `${label}มีหลายค่า เลือกให้ตรงรุ่นที่เสนอ` };
}
const atLeast = (need) => (f) => f.value >= need - 1e-9;

const CPU_WORDS = /หน่วยประมวลผลกลาง|\bCPU\b|processor|ซีพียู|\bCore\s*(?:i\d|Ultra)|\bRyzen\b|\bXeon\b/i;
const TIER = /\b(Core)\s*(?:Ultra\s*|i)?\s*([3579])\b|\b(Ryzen)\s*(?:AI\s*)?([3579])\b/i;
/** "Core i5 14th Gen": which family, tier and generation. */
const readTier = (text) => {
  const found = text.match(TIER);
  if (!found) return null;
  const gen = text.match(/(\d{2})\s*(?:th|st|nd|rd)?\s*gen|gen(?:eration)?\.?\s*(\d{2})\b|(?:รุ่นที่|เจน(?:เนอเรชั่น|เนอเรชัน)?(?:ที่)?)\s*(\d{2})/i);
  const model = text.match(/\bi[3579]-?\s?(\d{2})\d{3}/i);
  const newer = /Ultra/i.test(found[0]) ? 15 : /Core\s*[3579]/i.test(found[0]) ? 14 : 0;
  return { intel: Boolean(found[1]), tier: Number(found[2] || found[4]), gen: Number(gen?.[1] || gen?.[2] || gen?.[3] || model?.[1]) || newer, show: found[0].replace(/\s+/g, ' ') };
};
/** "ไม่น้อยกว่า Core i5 หรือเทียบเท่า" names no figures, so the tier decides. Another brand is for a person to judge. */
function tierCheck(spec, facts) {
  const need = readTier(spec);
  if (!need) return null;
  const line = facts.cpu ? null : facts.lines.find((l) => TIER.test(l.text))?.text;
  const has = readTier(facts.cpu?.name || line || '');
  const from = facts.cpu ? facts.lines.find((l) => findCpus(l.text)[0])?.text || '' : line;
  if (!has) return facts.cpu ? { status: ASK, offer: facts.cpu.name, from, note: `TOR ขอ ${need.show} ต้องเทียบระดับเอง` } : ask(' CPU');
  const offer = facts.cpu?.name || has.show;
  if (has.intel !== need.intel) return { status: ASK, offer, from, note: `TOR ขอ ${need.show} ต้องเทียบระดับเอง` };
  if (has.tier < need.tier || (need.intel && need.gen && has.gen && has.gen < need.gen)) return { status: FAIL, offer, from };
  return need.gen && !has.gen && need.gen > 0 && need.intel ? { status: ASK, offer, from, note: 'ไม่พบเจเนอเรชันของ CPU' } : { status: PASS, offer, from };
}

const cpuChecks = (spec, facts) => {
  if (!CPU_WORDS.test(spec)) return [];
  const checks = [];
  const need = needFacts(spec.replace(/64\s*bit/i, ''));
  const tier = need.cpu ? null : tierCheck(spec, facts);
  if (tier) checks.push(tier);
  const one = (value) => (value ? [value] : []);
  const cores = need.cores?.value;
  const threads = need.threads?.value;
  if (cores) checks.push(judge('จำนวนแกน', one(facts.cores), atLeast(cores), (f) => `${f.value} คอร์`));
  if (threads) checks.push(judge('จำนวนเธรด', one(facts.threads), atLeast(threads), (f) => `${f.value} เธรด`));
  const boost = Number(spec.match(/สูงสุด\s*ไม่น้อยกว่า\s*(\d(?:\.\d+)?)/)?.[1]);
  const base = Number(spec.match(/พื้นฐาน\s*ไม่น้อยกว่า\s*(\d(?:\.\d+)?)/)?.[1]);
  if (boost) checks.push(judge('ความเร็วสูงสุด', one(facts.boost), atLeast(boost), (f) => `สูงสุด ${f.value} GHz`));
  if (base) checks.push(judge('ความเร็วพื้นฐาน', one(facts.base), atLeast(base), (f) => `พื้นฐาน ${f.value} GHz`));
  const cache = Number(spec.match(/cache.*?ไม่น้อยกว่า\s*(\d+(?:\.\d+)?)\s*MB/i)?.[1]);
  if (cache) checks.push(judge('Cache', one(facts.cache), atLeast(cache), (f) => `Cache ${f.value} MB`));
  if (/server|แม่ข่าย/i.test(spec) && facts.cpu) {
    checks.push(facts.cpu.use === 'server' ? { status: PASS, offer: facts.cpu.name, from: facts.cpu.name } : { status: FAIL, offer: `${facts.cpu.name} ไม่ใช่ CPU สำหรับเซิร์ฟเวอร์` });
  } else if (!tier && checks.length && facts.cpu) checks[0].offer = `${facts.cpu.name} · ${checks[0].offer}`;
  const units = Number(spec.match(/จำนวน(?:ไม่น้อยกว่า)?\s*(\d)\s*หน่วย/)?.[1]);
  if (units > 1) checks.push(facts.cpuCount ? judge('จำนวน CPU', [facts.cpuCount], atLeast(units), (f) => `${f.value} CPU`) : ask('จำนวน CPU'));
  return checks;
};

const ramChecks = (spec, facts, kind) => {
  if (/flash|buffer|cache|แสดงภาพ|card|การ์ด/i.test(spec) || !/หน่วยความจำ|\bRAM\b|\bmemory\b|(?<!G)DDR\d/i.test(spec)) return [];
  const size = needFacts(`RAM ${spec}`).ram?.sizes[0]?.value;
  if (!size) return [];
  if (kind === 'tablet' && !/หลัก|RAM/.test(spec)) return [judge('ความจุเครื่อง', facts.drives, atLeast(size), (f) => gb(f.value))];
  const checks = [facts.ram?.onlyLimit ? ask('', 'พบเฉพาะขนาดสูงสุดที่รองรับ ไม่พบขนาดที่ติดตั้งมา') : judge('ขนาดหน่วยความจำ', facts.ram?.sizes || [], atLeast(size), (f) => gb(f.value))];
  const gen = Number(spec.match(/DDR(\d)/i)?.[1]);
  if (gen) {
    checks.push(facts.ram?.gen ? {
      status: facts.ram.gen.gen >= gen ? PASS : FAIL, offer: `${facts.ram.gen.lp ? 'LP' : ''}DDR${facts.ram.gen.gen}`, from: facts.ram.gen.from,
      note: facts.ram.gen.lp && facts.ram.gen.gen >= gen ? 'เป็น LPDDR ควรยืนยันกับหน่วยงานว่ารับได้' : facts.ram.gen.speed ? `ดูชนิดจากความเร็ว ${facts.ram.gen.speed}` : '',
    } : ask('ชนิด DDR'));
  }
  if (/\bECC\b/.test(spec)) checks.push(facts.ram?.ecc ? { status: PASS, offer: 'ECC', from: facts.ram.ecc.from } : ask(' ECC'));
  return checks;
};

const driveName = (d) => `${d.count > 1 ? `${d.count} x ` : ''}${gb(d.value)}${d.type === 'ssd' ? ' SSD' : d.type === 'hdd' ? ' HDD' : ''}${d.rpm ? ` ${d.rpm.toLocaleString('en-US')} rpm` : ''}`;
const DRIVE_LINE = /หน่วยจัดเก็บข้อมูล|\bSSD\b|solid state|hard ?(?:disk|drive)|\bHDD\b|ฮาร์ดดิส/i;
/** The drives a requirement accepts: "SAS 10,000 รอบ 1 TB หรือ ชนิด Solid State Drive 480 GB" is two. */
const driveOptions = (spec) => spec.split(/หรือ\s*ชนิด/).map((part) => ({
  size: Number(part.match(/([\d.]+)\s*(?:TB|GB)/)?.[1]) * (/[\d.]+\s*TB/.test(part) ? 1000 : 1),
  rpm: Number(normalize(part).match(/(\d{4,5})\s*รอบ/)?.[1]) || 0,
  ssd: /solid state|\bSSD\b|NVMe|M\.2/i.test(part),
})).filter((o) => o.size);
const driveCount = (spec) => Number(spec.match(/จำนวน(?:ไม่น้อยกว่า)?\s*(\d+)\s*(?:หน่วย|ลูก|ตัว)/)?.[1]) || 1;

const driveChecks = (spec, facts) => {
  if (!DRIVE_LINE.test(spec)) return [];
  const options = driveOptions(spec);
  if (!options.length) return [];
  const needCount = driveCount(spec);
  const ssdOption = options.find((o) => o.ssd);
  const ok = (d) => {
    if (d.type === 'ssd' || d.type === 'flash') return d.value >= (ssdOption || options[0]).size && !(d.type === 'flash' && ssdOption);
    return options.some((o) => !o.ssd && d.value >= o.size && (!o.rpm || (d.rpm || 0) >= o.rpm));
  };
  const main = facts.drives.filter((d) => d.value >= 32);
  const unsure = main.find((d) => (!d.type && ssdOption && d.value >= ssdOption.size) || (d.type === 'hdd' && !d.rpm && options.some((o) => o.rpm && d.value >= o.size)));
  if (unsure && !main.some(ok)) return [{ status: ASK, offer: driveName(unsure), from: unsure.from, note: unsure.type ? 'ไม่พบความเร็วรอบ' : 'ไม่ได้ระบุว่าเป็น SSD' }];
  const good = main.filter(ok);
  if (main.length && good.length && needCount === 1) return [{ status: PASS, offer: driveName(good[0]), from: good[0].from }];
  const checks = [judge('หน่วยจัดเก็บข้อมูล', main, ok, driveName)];
  if (needCount > 1 && good.length) {
    const total = good.reduce((sum, d) => sum + (d.count || 0), 0);
    checks.push(total ? { status: total >= needCount ? PASS : FAIL, offer: `${total} ลูก`, from: good[0].from } : ask('จำนวนดิสก์'));
  }
  return checks;
};

const gpuChecks = (spec, facts) => {
  const { gpu } = facts;
  if (!/แสดงภาพ.*หน่วยความจำ|กราฟฟิก|graphics? processing/i.test(spec)) {
    // As a customer writes it: "การ์ดจอแยก RTX 4060 8GB"
    if (!/การ์ดจอ|graphics? card|\bRTX\b|\bGTX\b|Quadro/i.test(spec) || /ออนบอร์ด|on-?board|ในตัว|integrated/i.test(spec)) return [];
    if (!gpu || gpu.model) return [ask('การ์ดจอแยก')];
    if (gpu.value !== 'card') return [{ status: FAIL, offer: gpu.name, from: gpu.from }];
    const need = needFacts(spec).gpu;
    const model = (name) => name?.match(/\d{3,4}/)?.[0];
    const offer = `${gpu.name}${gpu.gb ? ` ${gb(gpu.gb)}` : ''}`;
    const wanted = Number(spec.match(/(\d+)\s*GB/)?.[1]) || 0;
    if (wanted && gpu.gb && gpu.gb < wanted) return [{ status: FAIL, offer, from: gpu.from }];
    if (wanted && !gpu.gb) return [{ status: ASK, offer, from: gpu.from, note: 'ไม่พบขนาดหน่วยความจำการ์ดจอ' }];
    if (need?.value === 'card' && model(need.name) !== model(gpu.name)) return [{ status: ASK, offer, from: gpu.from, note: `TOR ระบุ ${need.name}` }];
    return [{ status: PASS, offer, from: gpu.from }];
  }
  if (!gpu) return [facts.cpu?.noGraphics ? { status: ASK, offer: facts.cpu.name, note: 'CPU รุ่นนี้ไม่มีกราฟิกในตัว ต้องมีการ์ดจอแยก' } : ask('กราฟิก')];
  const size = Number(spec.match(/(\d+)\s*GB/)?.[1]) || 0;
  if (gpu.value === 'card') {
    if (!size || gpu.gb >= size) return [{ status: PASS, offer: `${gpu.name}${gpu.gb ? ` ${gb(gpu.gb)}` : ''}`, from: gpu.from }];
    return [gpu.gb ? { status: FAIL, offer: `${gpu.name} ${gb(gpu.gb)}`, from: gpu.from } : { status: ASK, offer: gpu.name, from: gpu.from, note: 'ไม่พบขนาดหน่วยความจำการ์ดจอ' }];
  }
  if (size && !/หน่วยความจำหลักในการแสดงภาพ/.test(spec)) return [{ status: FAIL, offer: gpu.name, from: gpu.from }];
  return [{ status: PASS, offer: gpu.name, from: gpu.from, note: size ? 'ใช้หน่วยความจำหลักร่วมกัน เอกสารผู้ผลิตควรระบุว่าใช้ได้ถึงขนาดนี้' : '' }];
};

const raidChecks = (spec, facts) => {
  const need = needFacts(spec).raid?.value;
  if (!need) return [];
  if (!facts.raid) return [ask('ระดับ RAID')];
  const missing = need.filter((n) => !facts.raid.value.includes(n));
  return [{ status: missing.length ? FAIL : PASS, offer: `RAID ${facts.raid.value.join(', ')}`, from: facts.raid.from, note: missing.length ? `ไม่มี RAID ${missing.join(', ')}` : '' }];
};

const SPEED_NAME = { 100: '10/100 Mbps', 1000: 'Gigabit', 2500: '2.5 Gigabit', 5000: '5 Gigabit', 10000: '10 Gigabit', 25000: '25 Gigabit', 40000: '40 Gigabit', 100000: '100 Gigabit' };
const lanChecks = (spec, facts) => {
  const official = /network interface|ระบบเครือข่าย(?:พร้อม|\s*\()/i.test(spec);
  // As a customer writes it: "LAN Gigabit 2 พอร์ต"
  const free = !official && /\bLAN\b|RJ-?45|ethernet/i.test(spec) && !/wireless|ไร้สาย|สาย|cable|throughput|802\.3|\bPoE|power over/i.test(spec) ? needFacts(spec).lan[0] : null;
  if (!official && !free) return [];
  const sfp = /SFP\+/.test(spec);
  const need = free ? free.value : sfp ? 10000 : /10\s*gigabit/i.test(spec) ? 10000 : /gigabit/i.test(spec) ? 1000 : /10\/100/.test(spec) ? 100 : 0;
  const units = free ? free.count || 1 : Number(spec.match(/จำนวน\s*(?:ไม่น้อยกว่า)?\s*(\d+)\s*ช่อง/)?.[1]) || 1;
  const ports = facts.lan.filter((p) => (sfp ? p.sfpPlus : true));
  if ((!need && !free) || !ports.length) return [ask(sfp ? 'พอร์ต SFP+' : 'พอร์ตเครือข่าย')];
  const fast = ports.filter((p) => p.value >= need && (p.value || !ports.some((other) => other.value)));
  if (!fast.length) {
    const known = ports.find((p) => p.value);
    return [known ? { status: FAIL, offer: SPEED_NAME[known.value], from: known.from } : { ...ask('ความเร็วพอร์ต'), offer: 'LAN', from: ports[0].from, note: 'ไม่พบความเร็วพอร์ต' }];
  }
  const stated = fast.filter((p) => p.count);
  const total = stated.reduce((sum, p) => sum + p.count, 0);
  const bySpeed = new Map();
  fast.forEach((p) => { const name = sfp ? 'SFP+' : SPEED_NAME[p.value] || 'LAN'; bySpeed.set(name, (bySpeed.get(name) || 0) + p.count); });
  const offer = [...bySpeed].map(([name, n]) => (n ? `${name} ${n} ช่อง` : name)).join(' + ');
  const from = fast[0].from;
  if (total >= units || units === 1) return [{ status: PASS, offer, from }];
  return [stated.length === fast.length ? { status: FAIL, offer, from } : { status: ASK, offer, from, note: 'ไม่พบจำนวนช่อง' }];
};

const wifiChecks = (spec, facts) => {
  const need = /802\.11|wi-?fi\s*\d/i.test(spec) ? needFacts(spec).wifi?.value : 0;
  if (!need) return [];
  if (!facts.wifi) return [ask(' Wi-Fi')];
  if (!facts.wifi.value) return [{ status: ASK, offer: 'Wi-Fi', from: facts.wifi.from, note: 'ไม่ได้ระบุมาตรฐาน 802.11' }];
  if (/wi-?fi\s*6E/i.test(spec) && facts.wifi.value === 6 && !/6E/i.test(facts.wifi.from)) return [{ status: ASK, offer: WIFI_NAME[6], from: facts.wifi.from, note: 'ไม่พบว่าเป็น Wi-Fi 6E' }];
  return [{ status: facts.wifi.value >= need ? PASS : FAIL, offer: WIFI_NAME[facts.wifi.value], from: facts.wifi.from }];
};

const NOT_A_PORT = /keyboard|mouse|คีย์บอร์ด|แป้นพิมพ์|เมาส์|สาย|cable|flash|แฟลช|adapter|อะแดปเตอร์|\bdock|หูฟัง|headset|dongle/i;
const usbCheck = (facts, { version = 0, units = 1, type = '' }) => {
  const name = `USB${type && `-${type}`}`;
  const ports = facts.usb.filter((p) => (!version || !p.version || p.version >= version) && (type !== 'C' || p.typeC) && (type !== 'A' || !p.typeC));
  if (!ports.length) return ask(`พอร์ต ${name}`);
  const total = ports.reduce((sum, p) => sum + p.value, 0);
  const offer = `${name} ${total} ช่อง`;
  if (total >= units) return { status: PASS, offer, from: ports[0].from };
  return ports.every((p) => p.stated) ? { status: FAIL, offer, from: ports[0].from } : { status: ASK, offer: name, from: ports[0].from, note: 'ไม่พบจำนวนช่อง' };
};
/** "SD Card หรือ USB": either will do, which the features below look after. */
const EITHER_PORT = /(?:หรือ|\bor)\s*(?:USB|HDMI|VGA|Display ?Port)/i;
const usbChecks = (spec, facts) => {
  const found = spec.match(/แบบ (?:Parallel หรือ )?USB\s*(\d(?:\.\d)?)?.*?(?:ไม่น้อยกว่า|จำนวน)\s*(\d+)\s*ช่อง/) || spec.match(/แบบ USB\s*(\d(?:\.\d)?)?/);
  if (found) return [usbCheck(facts, { version: Number(found[1]) || 0, units: Number(found[2]) || 1 })];
  // As a customer writes it: "USB 3.0 3 ช่อง, USB-C 1 ช่อง"
  if (NOT_A_PORT.test(spec) || EITHER_PORT.test(spec)) return [];
  return needFacts(spec).usb.map((p) => usbCheck(facts, { version: /USB[\s-]*(?:Type[\s-]*)?[AC]?\s*\d/i.test(p.from) ? p.version || 0 : 0, units: p.value, type: p.typeC ? 'C' : p.typeA ? 'A' : '' }));
};

/** Names that come in versions, and how a datasheet writes them. "HDMI 2.1" is more than HDMI. */
const VERSIONED = [['HDMI', 'HDMI'], ['DisplayPort', 'Display\\s?Port|\\bDP'], ['Bluetooth', 'Bluetooth|\\bBT'], ['TPM', '\\bTPM']]
  .map(([label, names]) => [label, new RegExp(names, 'i'), new RegExp(`(?:${names})[^\\w\\n]{0,3}(?:v(?:er(?:sion)?)?\\.?|เวอร์ชั่?น|รุ่น)?\\s*(\\d\\.\\d)(?!\\d)`, 'gi')]);
const PORT = /^(?:HDMI|DisplayPort)$/;
const versionChecks = (spec, facts) => VERSIONED.flatMap(([label, name, version]) => {
  if (!name.test(spec) || /สายสำหรับเชื่อมต่อ/.test(spec) || EITHER_PORT.test(spec)) return [];
  const checks = [];
  const need = Number([...spec.matchAll(version)][0]?.[1]) || 0;
  if (need) checks.push(judge(`รุ่นของ ${label}`, facts.lines.flatMap(({ text }) => [...text.matchAll(version)].map((m) => ({ value: Number(m[1]), from: text }))), atLeast(need), (f) => `${label} ${f.value.toFixed(1)}`));
  const units = PORT.test(label) ? countPorts(needFacts(spec), name).total : 1;
  if (units > 1) {
    const { total, stated, from } = countPorts(facts, name);
    if (total) checks.push(total >= units ? { status: PASS, offer: `${label} ${total} ช่อง`, from } : { status: stated ? FAIL : ASK, offer: `${label} ${total} ช่อง`, from, note: stated ? '' : 'ไม่พบจำนวนช่อง' });
  }
  return checks;
});

const screenChecks = (spec, facts, kind) => {
  const checks = [];
  if (/กล้อง/.test(spec)) {
    const side = /ด้านหน้า/.test(spec) ? 'front' : /ด้านหลัง/.test(spec) ? 'rear' : null;
    const mega = Number(spec.match(/([\d.]+)\s*Megapixel/i)?.[1]);
    const need = mega || needFacts(spec).camera[0]?.value;
    const found = facts.camera.filter((c) => !side || c.side === side);
    return need ? [judge(side ? `กล้อง${side === 'front' ? 'หน้า' : 'หลัง'}` : 'กล้อง', found, atLeast(need), (f) => `${round(f.value)} MP`)] : [];
  }
  if (!/จอ|ขนาดไม่น้อยกว่า\s*[\d.]+\s*นิ้ว|การแสดงผล|monitor|display(?!\s?port)|screen/i.test(spec) && !(kind === 'monitor' && /ความละเอียด|resolution/i.test(spec))) return checks;
  const inches = Number(normalize(spec).match(/([\d.]+)\s*(?:นิ้ว|"|-?\s*inch)/i)?.[1]);
  if (inches) checks.push(judge('ขนาดจอ', facts.inches, atLeast(inches), (f) => `${f.value} นิ้ว`));
  const need = needFacts(spec).pixels[0]?.value;
  if (need) checks.push(judge('ความละเอียดจอ', facts.pixels, ({ value: [w, h] }) => Math.max(w, h) >= Math.max(...need) && Math.min(w, h) >= Math.min(...need), (f) => f.value.join(' x ')));
  return checks;
};

const printChecks = (spec, facts) => {
  const need = needFacts(spec);
  const checks = [];
  if (need.dpi.length) {
    const use = /สแกน/.test(spec) ? 'scan' : 'print';
    const [low, high] = need.dpi[0].value;
    const found = facts.dpi.filter((d) => d.use === use || d.use == null);
    const best = found.find((d) => d.value[0] >= low && d.value[1] >= high);
    checks.push(best ? { status: PASS, offer: best.show, from: best.from } : judge('ความละเอียด', found, () => false, (f) => f.show));
  }
  if (need.ppm.length) {
    const { ink, use } = need.ppm[0];
    const pool = facts.ppm.filter((p) => p.use === use || p.use == null || use == null);
    const found = pool.filter((p) => (ink === 'color' ? p.ink === 'color' : p.ink !== 'color'));
    const ok = (p) => need.ppm.some((n) => n.unit === p.unit && p.value >= n.value && (!p.draft || n.draft));
    const good = found.find(ok);
    checks.push(good ? { status: PASS, offer: `${good.value} ${good.unit}`, from: good.from } : judge(ink === 'color' ? 'ความเร็วพิมพ์สี' : 'ความเร็ว', found, () => false, (f) => `${f.value} ${f.unit}${f.draft ? ' (โหมดร่าง)' : ''}`));
  }
  const sheets = need.sheets.find((s) => s.use === 'tray' || s.use === 'adf');
  if (sheets) {
    const list = [...new Set(facts.sheets.filter((s) => s.use === sheets.use).map((s) => s.value))].sort((a, b) => b - a);
    const rest = list.slice(1).reduce((a, b) => a + b, 0);
    const total = sheets.use === 'adf' || rest === list[0] ? list[0] : (list[0] || 0) + rest;
    checks.push(total ? { status: total >= sheets.value ? PASS : FAIL, offer: `${total} แผ่น`, from: facts.sheets.find((s) => s.use === sheets.use).from } : ask(sheets.use === 'adf' ? 'ความจุถาดป้อนเอกสาร' : 'ความจุถาดกระดาษ'));
  }
  const zoom = spec.match(/(\d+)\s*ถึง\s*(\d+)\s*เปอร์เซ็นต์/);
  if (zoom) {
    const found = facts.text.match(/(\d{2})\s*%?\s*(?:-|to|ถึง|~)\s*(\d{3})\s*(?:%|เปอร์เซ็นต์)/i);
    checks.push(found ? { status: Number(found[1]) <= Number(zoom[1]) && Number(found[2]) >= Number(zoom[2]) ? PASS : FAIL, offer: `${found[1]} - ${found[2]}%`, from: found[0] } : ask('ช่วงย่อขยาย'));
  }
  return checks;
};

const powerChecks = (spec, facts) => {
  const need = needFacts(spec);
  const checks = [];
  if (need.minutes.length && /สำรองไฟ/.test(spec)) {
    const [minutes] = need.minutes;
    const pool = facts.minutes.filter((m) => !minutes.full || !m.half);
    const full = minutes.full ? pool.filter((m) => m.full) : pool;
    checks.push(minutes.full && pool.length && !full.length ? { status: ASK, offer: `${pool[0].value} นาที`, from: pool[0].from, note: 'ไม่ได้ระบุว่าเป็นค่าที่ Full Load' } : judge('ระยะเวลาสำรองไฟ', full, atLeast(minutes.value), (f) => `${f.value} นาที`));
  }
  const volts = spec.match(/Input|Output/) && spec.match(/(\d{3})(?:\/\d{3})?\s*(?:Vac)?\s*\+\/-\s*(\d+)\s*%/);
  if (volts) {
    const side = /Input/.test(spec) ? 'input' : 'output';
    const [base, spread] = [Number(volts[1]), Number(volts[2])];
    const [low, high] = [base * (1 - spread / 100), base * (1 + spread / 100)];
    const found = facts.volts.filter((v) => v.side === side);
    const ok = (v) => {
      const range = v.range || [v.base * (1 - v.value / 100), v.base * (1 + v.value / 100)];
      return side === 'input' ? range[0] <= low + 0.5 && range[1] >= high - 0.5 : range[0] >= low - 0.5 && range[1] <= (high * 230) / 220 + 0.5;
    };
    checks.push(judge(side === 'input' ? 'ช่วงแรงดันขาเข้า' : 'ช่วงแรงดันขาออก', found, ok, (v) => (v.range ? `${v.range.join(' - ')} V` : `±${v.value}%`)));
  }
  return checks;
};

const sizeChecks = (spec, facts, kind) => {
  const need = needFacts(spec.split('\n')[0], kind).dimensions[0]?.value;
  if (kind === 'print3d' && /พื้นที่ผลิต/.test(spec)) {
    const sides = matchAllNumbers(spec.split(/2\)/)[0].replace(/1\)/, ''));
    if (!facts.volume || sides.length < 3) return [ask('พื้นที่พิมพ์')];
    const sorted = (list) => [...list].sort((a, b) => b - a);
    return [{ status: sorted(facts.volume.value).every((n, i) => n >= sorted(sides)[i]) ? PASS : FAIL, offer: `${facts.volume.value.join(' x ')} มม.`, from: facts.volume.from }];
  }
  if (!need || kind !== 'rack') return [];
  const names = { width: 'กว้าง', depth: 'ลึก', height: 'สูง' };
  return Object.entries(names).filter(([side]) => need[side]).map(([side, name]) => (
    judge(`ความ${name}`, facts.dimensions.filter((d) => d.value[side]).map((d) => ({ value: d.value[side], from: d.from })), atLeast(need[side]), (f) => `${name} ${f.value} ซม.`)
  ));
};
const matchAllNumbers = (text) => (text.match(/\d+/g) || []).map(Number);

const measureChecks = (spec, facts, kind) => needMeasures(spec, kind).map(({ measure, need }) => {
  const show = (f) => `${f.value.toLocaleString('en-US')}${measure.suffix.startsWith(':') ? '' : ' '}${measure.suffix}`;
  return judge(measure.label, facts.measures[measure.id], (f) => (measure.less ? f.value <= need.value : f.value >= need.value), show);
});

// ── Features: something the product has or has not ───────────────────────────

/** [label, how the standard names it, how a datasheet may name it (when different)] */
const FEATURES = [
  ['Bluetooth', /bluetooth/i, /bluetooth|\bBT\s?\d|บลูทูธ/i], ['HDMI', /HDMI/], ['VGA', /\bVGA\b/, /\bVGA\b|D-?Sub/i], ['DisplayPort', /Display ?Port/i, /display ?port|\bDP\b/i],
  ['แป้นพิมพ์', /แป้นพิมพ์/, /keyboard|คีย์บอร์ด|แป้นพิมพ์|\bKB\b/i], ['เมาส์', /เมาส์/, /mouse|เมาส์/i],
  ['5G', /\b5G\b/, /(?<!2\.4\s*G(?:Hz)?\s*[/&+]\s*)\b5G\b(?!\s*(?:Hz|bE|bps))/i], ['ปากกา', /อุปกรณ์การเขียน/, /stylus|\bpen\b|pencil|ปากกา|อุปกรณ์การเขียน/i],
  ['Redundant', /Redundant/, /redundan|1\s*\+\s*1|dual[^,\n]{0,12}power|2\s*x\s*[^,\n]{0,12}(?:power|PSU)/i], ['Hot Swap', /Hot Swap/, /hot[\s-]?(?:swap|plug)[^,\n]{0,30}(?:power|PSU)|(?:power|PSU)[^,\n]{0,30}hot[\s-]?(?:swap|plug)/i],
  ['Dual Controller', /Dual Controller/, /dual[\s-]*(?:\w+[\s-]*)?controllers?|2\s*x\s*controllers?/i], ['NAS', /\bNAS\b/, /\bNAS\b|network attached/i], ['SAN', /\bSAN\b/, /\bSAN\b|iSCSI|fib(?:re|er) channel|\bFC\b/i],
  ['JBOD', /JBOD/], ['SMB', /\bSMB\b/, /\bSMB|\bCIFS\b/i], ['AFP', /\bAFP\b/], ['NFS', /\bNFS\b/], ['FTP', /\bFTP\b/, /\bS?FTPS?\b/i], ['SNMP', /\bSNMP\b/],
  ['IPv4', /IPv4/i, /IPv?[46]/i], ['IPv6', /IPv6/i, /IPv4\s*\/\s*(?:IP)?v?6|IPv6/i], ['Syslog', /syslog/i], ['HTTPS', /HTTPS/], ['HTTP', /HTTP(?!S)/, /HTTP/i], ['SSH', /\bSSH\b/, /\bSSH/i], ['Command line', /Command Line/i, /command[\s-]?line|\bCLI\b/i],
  ['Web Browser', /Web Browser/i, /web[\s-]?(?:browser|based|ui|gui|interface|smart|manage\w*|console)|HTTPS?\b/i],
  ['NAT', /\(NAT\)/, /\bNAT\b/], ['PAT', /\(PAT\)/, /\bPAT\b|\bNAPT\b/], ['Static Route', /Static(?=, Dynamic)/, /static(?: \w+)? rout|routing[^.\n]*static|static, dynamic/i], ['Dynamic Routing', /Dynamic Routing/, /dynamic rout|\bOSPF|\bBGP|\bRIP/i],
  ['BGP', /\bBGP\b/, /\bBGP/], ['OSPFv2', /OSPFv2/, /OSPF(?!v3)/i], ['OSPFv3', /OSPFv3/, /OSPFv3|OSPF\s*v2\s*\/\s*v?3/i], ['OSPF', /OSPF(?!v)/, /OSPF/i], ['RIPv2', /RIPv2|RIP-2/, /RIP\s*-?v?2|RIP\s*v?1\s*[/,&]\s*v?2/i], ['RIPv1', /RIP-1/, /RIP\s*-?v?1/i], ['RIPng', /RIPng/i],
  ['Static IPv4 Routing', /Static IPv4/, /static/i], ['Static IPv6 Routing', /Static IPv6/, /static[^.\n]*IPv6|IPv6[^.\n]*static/i],
  ['SMTP relay', /SMTP relay/i, /SMTP/i], ['MD5', /MD5/], ['SHA', /SHA-1/, /\bSHA/i], ['Transparent Mode', /Transparent/, /transparent/i], ['Passive', /Passive/, /passive|\bIDS\b/i], ['In-line', /In-line(?! Mode)/i, /in-?line/i], ['Bypass', /Bypass/, /bypass/i],
  ['WPA2', /WPA2/, /WPA-?2/i], ['WPA3', /WPA3/, /WPA-?3|WPA2\s*\/\s*(?:WPA)?3/i], ['WPA', /WPA(?!\d)/, /WPA/i], ['2.4 GHz', /2\.4 GHz/, /2\.4\s*G/i], ['5 GHz', /(?<![\d.])5 GHz/, /\b5\s*GHz|2\.4\s*G(?:Hz)?\s*[/&+]\s*5\s*G/i],
  ['PoE', /802\.3(?:af|at|bt)/, /802\.3\s?(?:af|at|bt)|\bPoE\+*/i], ['4x4 MIMO', /4x4/, /4\s*x\s*4/], ['MU-MIMO', /MU-MIMO/, /MU-?MIMO/i], ['Wireless Controller', /Wireless Controller/i, /controller/i],
  ['Round Robin', /Round Robin/, /round[\s-]?robin/i], ['High Availability', /High Availability/, /high[\s-]?availability|\bHA\b/i], ['Layer 4', /Layer4/, /\bL(?:ayer)?\s*-?4\b|L4/i], ['Layer 7', /Layer7/, /\bL(?:ayer)?\s*-?7\b|L4\s*[-/]\s*L?7/i],
  ['Layer 3', /Layer 3/, /\b(?:layer|L)\s?-?3\b|multilayer|OSPF/i], ['Layer 2', /Layer 2/, /\b(?:layer|L)\s?-?[23]\+?(?!\d)|unmanaged|smart (?:managed )?switch|\bswitch\b/i],
  ['Transceiver', /Transceiver/, /transceiver|SFP\+?\s*(?:module|SR|LR)|10G(?:BASE)?-?(?:SR|LR)|DAC\b/i], ['Appliance', /แบบ Appliance|Hardware Appliance|อุปกรณ์ Appliance/, /appliance|firewall|NGFW|hardware/i],
  ['ไฟแสดงสถานะ', /สัญญาณไฟแสดงสถานะ/, /\bLEDs?\b|ไฟแสดงสถานะ|สัญญาณไฟ/i], ['Parallel', /Parallel/, /parallel|centronics|IEEE\s*1284/i], ['SD Card', /SD-Card/, /\b(?:micro)?\s?SD\b/i],
  ['พิมพ์สองหน้าอัตโนมัติ', /กลับหน้าอัตโนมัติ|2 หน้าแบบอัตโนมัติ/, /(?<!manual )(?:duplex|two-?sided|2-?sided|double-?sided|dual-?scan)|(?:สองหน้า|2 หน้า|กลับหน้า)(?!.{0,12}(?:เอง|มือ|manual))/i],
  ['ADF', /Auto Document Feed/i, /\bR?ADF\b|auto(?:matic)?[\s-]document[\s-]feed|ป้อน(?:กระดาษ|เอกสาร)/i],
  ['พิมพ์', /เป็น Printer/, /print|พิมพ์/i], ['ถ่ายเอกสาร', /Copier|ถ่ายสำเนาเอกสาร/, /cop(?:y|ier|ies)|ถ่ายเอกสาร|ถ่ายสำเนา|สำเนา/i], ['สแกน', /Scanner ภายใน|^สามารถสแกนเอกสาร/, /scan|สแกน/i],
  ['Ink Tank', /Ink Tank/i, /ink ?tank|smart ?tank|eco ?tank|mega ?tank|อิงค์ ?แทงค์|ถังหมึก|refill ?tank/i],
  ['A3', /\bA3\b/], ['A4', /(?<!กระดาษ\s*(?:ขนาด)?\s*)\bA4\b/], ['Letter', /\bLetter\b/, /\bletter\b/i], ['Legal', /\bLegal\b/, /\blegal\b/i], ['กำหนดขนาดเอง', /กำหนดขนาดของกระดาษเอง/, /custom|กำหนดเอง|กำหนดขนาด|user[\s-]defined|\d+\s*x\s*\d+\s*(?:mm|มม)?\s*(?:-|to|ถึง)\s*\d+/i],
  ['Direct Thermal', /Direct Thermal/, /direct thermal/i], ['Thermal Transfer', /Thermal Transfer/, /thermal transfer/i],
  ['Code 128', /Code 128/, /code ?128/i], ['Code 39', /Code 39/, /code ?39/i], ['Code 93', /Code 93/, /code ?93/i], ['EAN-13', /EAN-13/, /EAN-?\s?13|\bEAN\b/i], ['QR Code', /QR code/i, /\bQR\b/i], ['Data Matrix', /Datamatrix/i, /data ?matrix/i], ['MaxiCode', /MaxiCode/i, /maxi ?code/i], ['PDF417', /PDF417/i, /PDF-?417/i],
  ['FFF/FDM', /\(FFF\)|\(FDM\)/, /\bFFF\b|\bFDM\b/i], ['SLA', /\(SLA\)/, /\bSLA\b|resin/i], ['ABS', /\(ABS\)/, /\bABS\b/], ['PLA', /\(PLA\)/, /\bPLA\b/], ['Nylon', /Nylon/, /nylon/i], ['STL', /\bSTL\b/, /\bSTL\b/i], ['OBJ', /\bOBJ\b/, /\bOBJ\b/i], ['3MF', /\b3MF\b/, /\b3MF\b/i],
  ['ISO 7816', /ISO\/IEC 7816/, /7816/], ['USB', /(?:แบบ|หรือ) USB(?! *[\d.]+ หรือดีกว่า)/, /\bUSB/i], ['5V', /5 Volts/, /\b5\s*V/i], ['3V', /3 Volts/, /\b3\s*V/i], ['1.8V', /1\.8 Volts/, /1\.8\s*V/i],
  ['พ.ร.บ.คอมพิวเตอร์', /พระราชบัญ/, /พ\.?\s?ร\.?\s?บ|พระราชบัญ|computer crime/i],
  ['Windows 11 Pro', /windows\s*11\s*pro/i, /\bwin(?:dows)?\s*11\s*p(?:ro(?:fessional)?)?\b/i],
  ['ระบบปฏิบัติการลิขสิทธิ์', /โปรแกรมระบบปฏิบัติการ/, /windows|chrome\s?os|harmony\s?os|mac\s?os|ipados|วินโดว์/i], ['เหล็กชุบสังกะสี', /Electro-galvanized/, /galvani[sz]ed|ชุบสังกะสี|เคลือบสังกะสี|ชุบด้วยไฟฟ้า/i],
  // Not in the standard, but common in a TOR
  ['On-site', /on-?\s?site|ณ\s*(?:ที่ตั้ง|สถานที่|หน่วยงาน)|ถึงที่/i, /on-?\s?site|ณ\s*(?:ที่ตั้ง|สถานที่|หน่วยงาน)|ถึงที่/i],
  ['Energy Star', /energy\s?star/i], ['EPEAT', /\bEPEAT\b/i], ['มอก.', /มอก\b|มอก\.|มาตรฐานผลิตภัณฑ์อุตสาหกรรม/, /มอก|\bTISI?\b/i], ['TPM', /\bTPM\b/i, /\bTPM\b|\bf?TPM\s?2/i],
  ['แป้นพิมพ์ภาษาไทย', /(?:แป้นพิมพ์|คีย์บอร์ด|keyboard)[^,;]{0,20}(?:ไทย|thai)/i, /(?:แป้นพิมพ์|คีย์บอร์ด|keyboard|\bKB\b)[^\n]{0,40}(?:ไทย|thai|\bTH\b)/i], ['สแกนลายนิ้วมือ', /ลายนิ้วมือ|finger\s?print/i], ['จอสัมผัส', /(?:จอ|ระบบ|แบบ)\s*สัมผัส|touch\s?screen/i, /touch(?!\s?pad)|สัมผัส/i], ['ไฟใต้แป้นพิมพ์', /back-?lit|เรืองแสง|ไฟ(?:ส่อง)?(?:ใต้|ที่)แป้น/i, /back-?li(?:t|ght)|เรืองแสง|ไฟ(?:ส่อง)?(?:ใต้|ที่)แป้น/i],
  ['กันแสงสะท้อน', /(?:ลด|กัน|ป้องกัน)(?:การ)?(?:แสง)?สะท้อน|anti-?\s?glare/i],
  ['อีเมล', /จดหมายอิเล็กทรอนิกส์ \(Email\)/, /outlook|e-?mail|gmail/i], ['เอกสาร', /ประมวลคำ/, /\bword\b|docs|writer|เอกสาร/i], ['ตารางคำนวณ', /ตารางการคำนวณ/, /excel|sheets|calc|ตาราง/i], ['นำเสนอ', /การนำเสนอข้อมูล/, /powerpoint|slides|impress|presentation|นำเสนอ/i], ['จัดการจากส่วนกลาง', /แบบรวมศูนย์/, /admin (?:center|console)|central(?:ized)? manage|ส่วนกลาง/i],
];

/** Groups the features a requirement names: "A หรือ B" needs one of them, "A, B และ C" needs all. */
const featureGroups = remember((spec) => {
  const text = spec.replace(/เช่น(?!.*อย่างน้อย).*$/s, '');
  const found = FEATURES.map(([label, need, have]) => ({ label, have: have || need, at: text.match(need)?.index, end: 0, need }))
    .filter((f) => f.at != null && !(/GHz$/.test(f.label) && /หน่วยประมวลผล/.test(text))).sort((a, b) => a.at - b.at);
  const groups = [];
  found.forEach((feature, i) => {
    const between = i ? text.slice(found[i - 1].at, feature.at) : '';
    if (i && /หรือ|\bor\b/.test(between)) groups.at(-1).push(feature);
    else groups.push([feature]);
  });
  return groups;
});

const WORD = /[A-Z][A-Za-z0-9]*(?:[-/. ](?:[A-Z0-9][A-Za-z0-9]*))*/g;
const COMMON = /^(?:CPU|RAM|Interface|Network|Memory|Log File|Input|Output|Hard Disk|Server|Level|Vac|Open Source|Public IP Address)$/i;

const featureChecks = (spec, facts, others) => {
  let groups = featureGroups(spec);
  if (!groups.length && !others) {
    groups = [...new Set((spec.replace(/เช่น.*?เป็นต้น/s, '').match(WORD) || []).filter((w) => w.length > 2 && !COMMON.test(w)))]
      .map((label) => [{ label, have: new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[\s-]+/g, '[\\s-]?'), 'i') }]);
  }
  const needsCable = /สายสำหรับเชื่อมต่อ/.test(spec);
  return groups.map((group) => {
    const seen = group.map((f) => ({ ...f, hit: findMention(facts, f.have) }));
    const good = seen.find((f) => f.hit && !f.hit.no && !f.hit.extra);
    const name = group.map((f) => f.label).join(' หรือ ');
    if (good) {
      if (needsCable && !/cable|สาย/i.test(good.hit.from)) return { status: ASK, offer: `พอร์ต ${good.label}`, from: good.hit.from, note: `ไม่พบว่าแถมสาย ${good.label}` };
      return { status: PASS, offer: good.label, from: good.hit.from };
    }
    const denied = seen.find((f) => f.hit?.no);
    if (denied && group.length === 1) return { status: FAIL, offer: `ไม่มี ${denied.label}`, from: denied.hit.from };
    const extra = seen.find((f) => f.hit?.extra);
    return extra ? { status: ASK, offer: '', from: extra.hit.from, note: `${extra.label} เป็นอุปกรณ์เสริม` } : { status: ASK, offer: '', missing: name };
  });
};

// Words the readers above answer for, or that ask for nothing
const PLAIN = new Set(`or and with the of for a an in on to at by from as is be must have has not no less than least more min minimum max maximum up above higher better equal equivalent
 type size capacity speed total number model spec specs specification specifications support supports include included includes unit units each new
 computer pc notebook laptop desktop all-in-one aio monitor display screen led lcd server workstation printer ups processor cpu ram memory storage disk drive hard solid state ssd hdd graphics graphic
 intel amd core cores thread threads cache base boost turbo gen generation ddr3 ddr4 ddr5 gb tb mb ghz mhz rpm inch inches pixel pixels fhd hd full wuxga uxga uhd qhd wqxga 4k 2k
 year years yr yrs warranty kg kgs weight usb hdmi wi-fi wifi wireless lan gigabit ethernet network interface port ports web camera webcam keyboard mouse windows os operating system service bit va w watt watts kva minute minutes min ppm dpi hz x`.split(/\s+/));
const AMOUNT_OF = /^(?:gb|tb|mb|[gm]hz|cores?|threads?|rpm|w|watts?|k?va|ppm|dpi|hz|kgs?|inch(?:es)?|years?)$/;
const CPU_NAME = /(?:core\s*)?(?:ultra|i[3579]|ryzen(?:\s*ai)?|xeon|athlon|celeron|pentium|epyc)[\s-]*[\w-]*(?:\s+[A-Z]{0,3}\d[\w-]*)?/gi;

/** Text to look words up in: no spaces, no dashes, one way of writing a PCIe generation and a memory speed. */
export const squash = (text) => text.toLowerCase().replace(/pcie\s*(\d)(?:\.0)?/g, 'pcie gen$1').replace(/(\d{4})\s*(?:mhz|mt\/s)/g, '$1').replace(/[\s-]+/g, '');

/** The words a line of the standard uses for this kind of item: the readers are written for them. */
const standardWords = (() => {
  const known = new WeakMap();
  return (standard, kind) => {
    if (!standard) return new Set();
    if (!known.has(standard)) known.set(standard, new Map());
    const kinds = known.get(standard);
    if (!kinds.has(kind)) kinds.set(kind, new Set(standard.items.filter((i) => kindOfItem(i) === kind).flatMap((i) => i.specs.join(' ').toLowerCase().match(/[a-z][\w+./-]*/g) || [])));
    return kinds.get(kind);
  };
})();

/**
 * What a requirement asks for that no reader answers for: words like "IPS", and amounts like "5600 MHz" that are missing
 * from `read`, the readers' own summary of the line. A line is never passed on half of it.
 */
export function unreadWords(spec, kind, standard, read = '') {
  const known = standardWords(standard, kind);
  const seen = squash(read);
  const numbers = new Set((read.replace(/,/g, '').match(/\d+(?:\.\d+)?/g) || []).map(Number));
  let text = spec.replace(/เช่น(?!.*อย่างน้อย).*$/s, ' ').replace(CPU_NAME, ' ').replace(/USB[\s-]*Type[\s-]*([AC])\b/gi, 'USB-$1');
  FEATURES.forEach(([, need]) => { text = text.replace(need, ' '); });
  const words = [...text.matchAll(/(\d[\d,.]*\s*%?\s*)?([A-Za-z][\w+./-]*)/g)]
    .map(([, amount = '', word]) => ({ amount: amount.trim(), word: word.replace(/[./-]+$/, '') }))
    .filter(({ amount, word }) => {
      const w = word.toLowerCase();
      if (seen.includes(squash(amount + word))) return false;
      if (!PLAIN.has(w) && !known.has(w)) return word.length > 1;
      return AMOUNT_OF.test(w) && amount && !numbers.has(Number(amount.replace(/[,%\s]/g, '')));
    });
  return [...new Set(words.map(({ amount, word }) => (amount ? `${amount} ${word}` : word)))];
}

const READERS = [cpuChecks, ramChecks, driveChecks, gpuChecks, raidChecks, lanChecks, wifiChecks, usbChecks, versionChecks, screenChecks, printChecks, powerChecks, sizeChecks, measureChecks];

/** "มีช่อง LAN … หรือ สามารถใช้งานผ่านเครือข่ายไร้สาย …": either half will do. */
const halves = (spec) => {
  const cut = spec.search(/หรือ\s*สามารถใช้งานผ่าน/);
  return cut > 0 ? [spec.slice(0, cut), spec.slice(cut)] : [spec];
};

function checkPart(spec, facts, kind) {
  const measured = READERS.flatMap((read) => read(spec, facts, kind));
  const checks = [...measured, ...featureChecks(spec, facts, measured.length)];
  if (!checks.length) return { status: ASK, offer: '', from: '', note: 'ข้อนี้ต้องดูจากเอกสารผู้ผลิต' };
  const missing = checks.map((c) => c.missing).filter(Boolean);
  const offers = [...new Set(checks.map((c) => c.offer).filter(Boolean))];
  const notes = [...new Set([...checks.map((c) => c.note), missing.length ? `ไม่พบ ${missing.join(', ')} ในข้อความ` : ''].filter(Boolean))];
  return {
    status: checks.some((c) => c.status === FAIL) ? FAIL : checks.some((c) => c.status === ASK) ? ASK : PASS,
    offer: offers.filter((offer) => !offers.some((other) => other.startsWith(`${offer} `))).join(' · '),
    bad: checks.filter((c) => c.status === FAIL).map((c) => c.note || c.offer).join(' · '),
    from: [...new Set(checks.map((c) => c.from).filter(Boolean))].slice(0, 3).join('\n'),
    note: notes.slice(0, 3).join(' · '),
  };
}

export function checkSpec(spec, facts, kind) {
  const results = halves(spec).map((part) => checkPart(part, facts, kind));
  return results.find((r) => r.status === PASS) || results.sort((a, b) => (a.status === ASK ? -1 : 1) - (b.status === ASK ? -1 : 1))[0];
}

/** One item of the standard against the product. `edits`: { [line]: { status, offer } } set by hand. */
export function checkItem(item, facts, { price = null, edits = {} } = {}) {
  const kind = kindOfItem(item);
  const rows = item.specs.map((spec, i) => {
    const result = checkSpec(spec, facts, kind);
    const edit = edits[i];
    return edit ? { ...result, spec, bad: '', note: '', ...edit, edited: true } : { ...result, spec };
  });
  const tally = (status) => rows.filter((r) => r.status === status).length;
  return {
    item, rows, pass: tally(PASS), fail: tally(FAIL), ask: tally(ASK),
    overPrice: Boolean(price && item.price && price > item.price),
    status: tally(FAIL) ? FAIL : tally(ASK) || !rows.length ? ASK : PASS,
  };
}

/** Every item of the same kind, best fit first: nothing failing, then the most confirmed, then the higher tier. */
export function rankItems(standard, text, { kind, cpuName = null, price = null }) {
  const facts = readFacts(text, { kind, cpuName });
  const results = standard.items
    .filter((item) => kindOfItem(item) === kind)
    .map((item) => checkItem(item, facts, { price }))
    .sort((a, b) => a.fail - b.fail || a.overPrice - b.overPrice || (b.pass - b.ask) - (a.pass - a.ask) || (b.item.price || 0) - (a.item.price || 0));
  return { facts, results };
}

/** Kinds this edition has items for, in the order they appear. */
export const kindsIn = (standard) => [...new Set(standard.items.map(kindOfItem))].map((id) => [id, KIND_LABEL[id] || 'อื่น ๆ']);

// ── What to look for ─────────────────────────────────────────────────────────

const TOPICS = [
  ['CPU', CPU_WORDS],
  ['กราฟิก', /แสดงภาพ.*หน่วยความจำ|ประมวลผลเพื่อแสดงภาพ|กราฟ+ิก|graphics|การ์ดจอ/i],
  ['RAID', /\bRAID\b/],
  ['ดิสก์', DRIVE_LINE],
  ['RAM', /หน่วยความจำ(?:หลัก)?|\bRAM\b|memory/i],
  ['Wi-Fi', /802\.11|Wi-?Fi|ไร้สาย/i],
  ['LAN', /network interface|ช่องเชื่อมต่อระบบเครือข่าย|\bLAN\b|ethernet/i],
  ['กล้อง', /กล้อง|webcam/i],
  ['จอ', /จอ|นิ้ว|monitor|display(?!\s?port)|screen|contrast|refresh rate/i],
  ['USB', /\bUSB\b/],
  ['ช่องต่อ', /HDMI|VGA|DisplayPort/i],
  ['ระบบปฏิบัติการ', /ระบบปฏิบัติการ|windows|operating system/i],
  ['ประกัน', /รับประกัน|warranty/i],
  ['น้ำหนัก', /น้ำหนัก|weight/i],
  ['กำลังไฟ', /\bVA\b|watts?\b|power supply/i],
  ['ไฟสำรอง', /สำรองไฟ/],
  ['ความเร็ว', /ความเร็ว/],
  ['ความละเอียด', /ความละเอียด/],
];

export const topicOf = (spec) => TOPICS.find(([, pattern]) => pattern.test(spec))?.[0] || '';

/** A requirement in few words, so a person can shop by it: { topic, short }. `short` is empty when only the full wording will do. */
export function needOf(spec, kind) {
  const topic = topicOf(spec);
  const drives = topic === 'ดิสก์' ? driveOptions(spec) : [];
  if (drives.length) {
    const count = driveCount(spec);
    const names = drives.map((d) => `${d.ssd ? 'SSD' : d.rpm ? 'HDD' : ''} ${gb(d.size)}${d.rpm ? ` ${d.rpm.toLocaleString('en-US')} rpm` : ''}`.trim());
    return { topic, short: `${names.join(' หรือ ')}${count > 1 ? ` · ${count} ลูก` : ''}` };
  }
  const tier = topic === 'CPU' && !findCpus(spec).length && readTier(spec);
  if (tier) return { topic, short: `${tier.show}${tier.gen && !/Ultra/i.test(tier.show) ? ` Gen ${tier.gen}` : ''} หรือเทียบเท่า` };
  const itself = halves(spec).map((part) => checkPart(part, readFacts(part, { kind }), kind).offer).filter(Boolean);
  const short = itself.join(' หรือ ');
  return { topic, short: short && /ไม่เกิน|ไม่มากกว่า/.test(spec) && !/ไม่น้อยกว่า|ไม่ต่ำกว่า/.test(spec) ? `ไม่เกิน ${short}` : short };
}

// ── Handy lists ──────────────────────────────────────────────────────────────

const USE_OF_KIND = { server: ['server'], desktop: ['desktop'], aio: ['desktop', 'notebook'], notebook: ['notebook'] };

/** Common processors that meet every processor line of an item. */
export function passingCpus(item) {
  const uses = USE_OF_KIND[kindOfItem(item)];
  if (!uses) return [];
  const lines = item.specs.filter((s) => CPU_WORDS.test(s) || /Neural/.test(s)).map((s) => s.replace(/จำนวน(?:ไม่น้อยกว่า)?\s*\d\s*หน่วย/, ''));
  if (!lines.length) return [];
  return [...CPU_MODELS].reverse().filter((cpu) => uses.includes(cpu.use)).filter((cpu) => { // Newest first
    const facts = readFacts(cpu.name, { kind: kindOfItem(item) });
    return facts.cpu?.name === cpu.name && lines.every((line) => checkSpec(line, facts, kindOfItem(item)).status === PASS);
  });
}

export const STATUS_TEXT = { pass: 'ผ่าน', fail: 'ไม่ผ่าน', ask: 'ต้องเช็กเอง' };
const SHEET_STATUS = { pass: 'ตรงตามข้อกำหนด', fail: 'ไม่ตรงตามข้อกำหนด', ask: 'รอตรวจสอบ' };
export const sheetColumns = (requirement) => ['ข้อ', requirement, 'คุณลักษณะที่เสนอ', 'ผลการเปรียบเทียบ'];

/** Rows of the comparison sheet, for the clipboard and for printing. */
export const sheetRows = (result) => result.rows.map((row, i) => [String(i + 1), row.spec, row.offer || '', SHEET_STATUS[row.status]]);
