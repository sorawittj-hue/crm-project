/**
 * Reads figures out of a product description: a quote line, a datasheet, or the wording of the ICT standard itself.
 * Every reading keeps the line it came from, so a person can check it. Nothing is guessed: what is not written is not read.
 */
import { CPU_MODELS } from '../data/cpuModels.js';

const LIMIT = /(?:up\s*to|max(?:imum)?\.?|expandable|upgrad\w+|supports?|สูงสุด|อัปเกรด|อัพเกรด|เพิ่มได้|ขยายได้|รองรับ)[^\d\n]{0,28}$/i;

export function normalize(text) {
  return String(text || '')
    .replace(/[\u00A0\u2007\u202F]/g, ' ')
    .replace(/[๐-๙]/g, (digit) => digit.charCodeAt(0) - 0x0E50)
    .replace(/[®™©\u200B]/g, '')
    .replace(/\((?:R|TM)\)/g, '')
    .replace(/[×✕✖]/g, 'x')
    .replace(/[“”″]|''/g, '"')
    .replace(/[‐‑‒–—−]/g, '-')
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1');
}

/** Splits into lines. A short line without figures ("Memory") also labels the line below it. */
export function toLines(text) {
  const lines = [];
  let label = '';
  normalize(text).split(/\n|\s•\s|\t{2,}/).forEach((raw) => {
    const line = raw.replace(/\s+/g, ' ').replace(/^[-*•·▪●\s]+/, '').trim();
    if (!line) return;
    lines.push({ text: line, label });
    label = line.length <= 40 && !/\d/.test(line) ? line : '';
  });
  return lines;
}

/** Runs `read` on each line, and again with its label when the line alone says nothing. */
function scan(lines, read) {
  return lines.flatMap((line) => {
    let found = read(line.text);
    if (!found?.length && line.label) found = read(`${line.label}: ${line.text}`);
    return (found || []).map((f) => ({ ...f, from: line.text }));
  });
}

const matches = (text, pattern) => [...text.matchAll(pattern)];

// ── Processor ────────────────────────────────────────────────────────────────

let cpuPatterns = null;
const buildCpuPatterns = () => CPU_MODELS.map((cpu) => {
  const escaped = cpu.model.replace(/[+]/g, '\\+');
  const gap = '\\s*(?:processors?\\s*)?(?:pro\\s*)?';
  let source;
  if (/^i\d-/.test(cpu.model)) source = `\\b${escaped.replace('-', '[\\s-]*')}(K?F)?(?:\\s*vPro)?`;
  else if (/^Processor N/.test(cpu.model)) source = `\\b${cpu.model.split(' ')[1]}`;
  else if (/^Core/.test(cpu.model)) source = `\\b${escaped.split(' ').join(gap).replace(/^Core(.*?)Ultra/, '(?:Core$1)?Ultra')}(K?F)?`;
  else if (/^Xeon 6/.test(cpu.name)) source = `\\bXeon\\s*6?\\s*(?:processors?\\s*)?${escaped}`;
  else if (/^Xeon/.test(cpu.name)) source = `\\b${escaped.split(' ').join('\\s*')}`;
  else source = `\\b${cpu.name.replace(/[+]/g, '\\+').split(' ').join(gap)}`;
  return { cpu, pattern: new RegExp(`${source}(?![\\w+])`, 'i') };
});

/** The processors a text names, in the order it names them. */
export function findCpus(text) {
  cpuPatterns ||= buildCpuPatterns();
  const clean = normalize(text);
  return cpuPatterns
    .map(({ cpu, pattern }) => {
      const found = clean.match(pattern);
      if (!found) return null;
      const noGraphics = Boolean(found[1]);
      return { ...cpu, name: noGraphics ? `${cpu.name}F` : cpu.name, noGraphics, at: found.index };
    })
    .filter(Boolean)
    .sort((a, b) => a.at - b.at);
}

const CPU_LINE = /\bCPU\b|processor|\bIntel\b|\bAMD\b|\bCore\b|Xeon|Ryzen|EPYC|หน่วยประมวลผลกลาง|ซีพียู|Snapdragon|MediaTek|Helio|Dimensity|Exynos|Kirin|Unisoc|Celeron|Pentium|\bcores?\b|แกนหลัก|\d+C\s*\/\s*\d+T/i;
const CORE_WORDS = { dual: 2, quad: 4, hexa: 6, octa: 8, deca: 10 };

const readCores = (line) => {
  const pair = line.match(/\b(\d{1,3})\s*C\s*\/\s*(\d{1,3})\s*T\b/i);
  if (pair) return [{ value: Number(pair[1]) }];
  const counts = matches(line, /(\d{1,3})\s*-?\s*(?:cores?\b|แกนหลัก|คอร์)(?!\s*(?:GPU|graphics))/gi).map((m) => Number(m[1]));
  if (counts.length) return [{ value: Math.max(...counts) }];
  const word = line.match(/\b(dual|quad|hexa|octa|deca)[\s-]?core/i);
  return word ? [{ value: CORE_WORDS[word[1].toLowerCase()] }] : [];
};
const readThreads = (line) => {
  const pair = line.match(/\b\d{1,3}\s*C\s*\/\s*(\d{1,3})\s*T\b/i);
  if (pair) return [{ value: Number(pair[1]) }];
  return matches(line, /(\d{1,3})\s*-?\s*(?:threads?\b|แกนเสมือน|เธรด)/gi).slice(0, 1).map((m) => ({ value: Number(m[1]) }));
};
const FAST = /(?:up\s*to|max|turbo|boost|burst|สูงสุด)/i;
/** Clock speeds: `boost` when the wording says so, else the base clock. */
const readClocks = (line) => {
  if (!CPU_LINE.test(line) && !/clock|สัญญาณนาฬิกา/i.test(line)) return [];
  const all = matches(line, /(?<![\d.])(\d(?:\.\d{1,2})?)\s*(?:GHz|G(?=[\s,/)]|$))/gi).map((m) => {
    const before = line.slice(Math.max(0, m.index - 28), m.index).split(/GHz/i).at(-1);
    const after = line.slice(m.index + m[0].length, m.index + m[0].length + 14).split(/[,/;]/)[0];
    return { value: Number(m[1]), boost: FAST.test(before) || /^\s*\(?(?:max|turbo|boost)/i.test(after) };
  });
  if (all.length === 2 && !all.some((c) => c.boost)) all.sort((a, b) => a.value - b.value)[1].boost = true;
  return all;
};
const readCache = (line) => {
  const found = matches(line, /(\d{1,3}(?:\.\d{1,2})?)\s*M(?:B)?\b(?=[^\d\n]{0,22}(?:cache|แคช|L3))|(?:cache|แคช|L3)[^\n]{0,70}?(\d{1,3}(?:\.\d{1,2})?)\s*MB?\b/gi);
  const values = found.filter((m) => !/L[12]\b/i.test(line.slice(Math.max(0, m.index - 4), m.index + m[0].length).replace(/L3/gi, ''))).map((m) => Number(m[1] || m[2]));
  return values.length ? [{ value: Math.max(...values) }] : [];
};
const readCpuCount = (line) => {
  if (!CPU_LINE.test(line)) return [];
  const found = line.match(/\b([1-8])\s*x\s*(?:Intel|AMD|Xeon|EPYC|CPU|Processor)/i)
    || line.match(/(?:Xeon|EPYC|CPU|หน่วยประมวลผล).*จำนวน(?:ไม่น้อยกว่า)?\s*(\d)\s*(?:หน่วย|ตัว|CPU)/i)
    || line.match(/\bx\s*([1-8])\s*(?:CPUs?|processors?|ตัว|หน่วย)?$/i)
    || (/\bdual\s+(?:Intel|AMD|Xeon|EPYC|processor|CPU)/i.test(line) ? [0, 2] : null);
  return found ? [{ value: Number(found[1]) }] : [];
};

// ── Memory, storage, graphics: who owns "16 GB"? ─────────────────────────────

const OWNERS = [
  ['ram', /(?<!G)(?:LP)?DDR\d\w*|\bRAM\b|R?DIMMs?\b|หน่วยความจำหลัก|แรม|(?<!flash |video |graphics |cache )\bmemory\b|หน่วยความจำ(?!แบบ|\s*หลัก)/gi],
  ['storage', /\bSSDs?\b|NVMe|\bM\.2\b|solid[\s-]?state|\bHDDs?\b|hard\s?(?:disk|drive)|\bSATA\b|\bSAS\b|\bNL-SAS\b|eMMC|\bUFS\b|\bROM\b|\bstorage\b|หน่วยจัดเก็บข้อมูล|ฮาร์ดดิสก์|ความจุ|\brpm\b|รอบต่อนาที/gi],
  ['gpu', /\bRTX\b|\bGTX\b|GeForce|Quadro|\bRadeon (?:RX|Pro)\b|GDDR\d\w*|\bVRAM\b|graphics|การ์ดจอ|แสดงภาพ/gi],
  ['cache', /cache|แคช|\bL[23]\b/gi],
  ['flash', /\bflash\b/gi],
  ['buffer', /buffer/gi],
  ['lan', /\bLAN\b|ethernet|RJ-?45|\bNIC\b|\bnetwork\b/gi],
];
const SIZE = /(?:\b(\d{1,2})\s*x\s*)?(?<![\d.])(\d+(?:\.\d+)?)\s*(TB|GB|MB|KB)(?!\s*\/\s*s|ps|it|E\b)(?:\s*x\s*(\d{1,2})(?!\d|\s*[TGMK]B))?/gi;
const IN_GB = { TB: 1000, GB: 1, MB: 1 / 1024, KB: 1 / 1024 / 1024 };
const BREAK = /[,/;|+]/g;

/** Every size on the line with what it measures: the nearest word that names a part, not crossing another size. */
function ownedSizes(line) {
  const sizes = matches(line, SIZE).map((m) => ({
    start: m.index, end: m.index + m[0].length, count: Number(m[1] || m[4] || 0), gb: Number(m[2]) * IN_GB[m[3].toUpperCase()],
    limit: LIMIT.test(line.slice(Math.max(0, m.index - 45), m.index)),
  }));
  const words = OWNERS.flatMap(([owner, pattern]) => matches(line, pattern).map((m) => ({ owner, start: m.index, end: m.index + m[0].length })));
  if (!sizes.length) return [];
  const wordFirst = words.length && Math.min(...words.map((w) => w.start)) < sizes[0].start;
  return sizes.map((size, i) => {
    const near = words.map((word) => {
      const before = word.end <= size.start;
      const between = before ? line.slice(word.end, size.start) : line.slice(size.end, word.start);
      const crossed = sizes.some((other, j) => j !== i && (before ? other.start >= word.end && other.end <= size.start : other.start >= size.end && other.end <= word.start)
        && !/^[\s(]*$/.test(before ? line.slice(other.end, size.start) : line.slice(size.end, other.start)));
      const distance = between.length + (between.match(BREAK) || []).length * 12 + (crossed ? 60 : 0) + (before === Boolean(wordFirst) ? 0 : 1.5);
      return { owner: word.owner, distance };
    }).filter((w) => w.distance < 90).sort((a, b) => a.distance - b.distance);
    return { ...size, owner: near[0]?.owner || null };
  });
}

const readRam = (line) => {
  if (/แสดงภาพ|การ์ดจอ/.test(line) && !/DDR|\bRAM\b/i.test(line)) return [];
  const sizes = ownedSizes(line).filter((s) => s.owner === 'ram');
  const type = line.match(/(?<!G)(LP)?DDR(\d)/i);
  const fitted = sizes.filter((s) => !s.limit).map((s) => s.gb * (s.count || 1));
  if (!sizes.length && !type) return [];
  const speed = Number(line.match(/(\d{4})\s*(?:MT\/s|MHz)/i)?.[1]);
  const guess = speed >= 4800 ? 5 : speed >= 2133 && speed <= 3200 ? 4 : null;
  return [{
    value: fitted.length ? Math.max(...fitted) : null,
    onlyLimit: Boolean(sizes.length) && !fitted.length,
    gen: type ? Number(type[2]) : guess,
    speed: type ? null : speed || null,
    lp: Boolean(type?.[1]),
    ecc: /\bECC\b|\b(?:R|LR)DIMM|registered/i.test(line) && !/non-?ECC/i.test(line),
  }];
};

/** Tablets list storage beside the memory ("8GB/256GB"). Memory never reaches 32 GB there. */
const readTabletRam = (line) => ownedSizes(line).filter((s) => !s.limit && s.gb < 32).slice(0, 1).map((s) => ({ value: s.gb, onlyLimit: false, gen: null, ecc: false }));
const readTabletStorage = (line) => ownedSizes(line).filter((s) => !s.limit && s.gb >= 32 && s.gb <= 4000).map((s) => ({ value: s.gb, type: 'flash', rpm: null, count: 0 }));

const DRIVE_COUNT = /จำนวน(?:ไม่น้อยกว่า)?\s*(\d{1,2})\s*(?:หน่วย|ลูก|ตัว)|(\d{1,2})\s*(?:ลูก|ตัว)|\bx\s*(\d{1,2})\s*(?:drives?|units?|pcs?)?\s*$/i;
const driveType = (text) => {
  if (/\bSSDs?\b|NVMe|solid[\s-]?state|\bM\.2\b/i.test(text)) return 'ssd';
  if (/\bHDDs?\b|hard\s?(?:disk|drive)|\brpm\b|รอบต่อนาที|\b(?:5\.4|7\.2|10|15)K\b|NL-SAS|ฮาร์ดดิสก์/i.test(text)) return 'hdd';
  if (/eMMC|\bUFS\b/i.test(text)) return 'flash';
  return null;
};
const readRpm = (text) => {
  const found = text.match(/(\d{4,5})\s*(?:rpm|รอบ)/i) || text.match(/\b(5\.4|7\.2|10|15)K\b/i);
  return found ? Number(found[1]) * (Number(found[1]) < 100 ? 1000 : 1) : null;
};
const readDrives = (line) => {
  const all = ownedSizes(line);
  const owned = all.filter((s) => s.owner === 'storage' && !s.limit);
  return owned.map((size) => {
    const i = all.indexOf(size);
    // Up to the separator next to its neighbour: "256GB SSD + 1TB HDD" must not lend one drive the other's type
    const cut = (from, to) => from + Math.max(...[...line.slice(from, to).matchAll(/[+,;/]|และ/g)].map((m) => m.index), -1);
    const before = i ? cut(all[i - 1].end, size.start) : -1;
    const after = all[i + 1] ? cut(size.end, all[i + 1].start) : line.length;
    const own = line.slice(i ? Math.max(before, all[i - 1].end) : 0, after >= size.end ? after : all[i + 1]?.start ?? line.length);
    return { value: size.gb, type: driveType(own) || driveType(line), rpm: readRpm(own), count: size.count || Number(own.match(/(?:^|[\s,(])(\d{1,2})\s*x\s+[A-Z]/i)?.[1] || (line.match(DRIVE_COUNT) || []).slice(1).find(Boolean) || 0) };
  });
};

const readGpu = (line) => {
  const card = line.match(/\b((?:NVIDIA\s*)?(?:GeForce\s*)?(?:RTX|GTX|MX|Quadro|T)\s?-?(?:PRO\s*)?[A-Z]?\d{3,4}\w*(?:\s*(?:Ti|Ada|SUPER))?|Radeon\s*(?:RX|Pro)\s*\w+|Arc\s*(?:Pro\s*)?[AB]\d{2,3}\w?)/i);
  if (card) {
    const size = ownedSizes(line).find((s) => s.owner === 'gpu') || matches(line.slice(card.index), /(\d{1,2})\s*GB/gi).map((m) => ({ gb: Number(m[1]) }))[0];
    return [{ value: 'card', name: card[1].trim(), gb: size?.gb ?? null }];
  }
  const built = line.match(/(?:Intel\s*)?(?:UHD|HD|Iris(?:\s*Xe)?|Arc)\s*Graphics(?:\s*\d+)?|(?:AMD\s*)?Radeon\s*(?:\d+M\s*)?Graphics|Radeon\s*\d{3}M|integrated graphics|การ์ดจอ(?:ออนบอร์ด|ในตัว)/i);
  if (built) return [{ value: 'built-in', name: built[0].trim(), gb: null }];
  return /แสดงภาพ.*(?:ภายในหน่วยประมวลผลกลาง|ใช้หน่วยความจำหลัก)/.test(line) ? [{ value: 'built-in', name: 'กราฟิกในตัว', gb: null }] : [];
};

// ── Ports and radios ─────────────────────────────────────────────────────────

const chunksOf = (line) => line.split(/[,;|]|\s\+\s|\s\/\s|\sand\s|\s*และ\s*/i).map((c) => c.trim()).filter(Boolean);
const countIn = (chunk) => {
  const plain = chunk.replace(/gen\s*\d(?:\s*x\s*\d)?/gi, '').replace(/USB\s*(?:\d\.\d|\d(?!\d*\s*(?:ช่อง|พอร์ต|ports?)))/gi, 'USB');
  const found = plain.match(/(?:^|[\s(:])(\d{1,2})\s*x\s*(?=[A-Z(])/i) || plain.match(/x\s*(\d{1,2})(?![\d.]|\s*(?:GB?E|G\b|\d*GB))/i)
    || plain.match(/(?:^|[^\d./])(\d{1,3})\s*-?\s*(?:ports?|พอร์ต|ช่อง)/i) || plain.match(/^\s*(\d{1,2})\s+(?=USB|HDMI|RJ|LAN|GE\b|SFP|G)/i);
  if (found) return Number(found[1]);
  const word = plain.match(/\b(single|dual|quad)[\s-]?port/i);
  return word ? { single: 1, dual: 2, quad: 4 }[word[1].toLowerCase()] : 0;
};

/** What stands in brackets describes the port before it and is not another port. */
const joinBrackets = (line) => line.replace(/\([^()]*\)/g, (part) => part.replace(/[,;|]|\s[/+]\s|\sand\s|และ/gi, ' '));
const readUsb = (line) => chunksOf(joinBrackets(line))
  .filter((c) => /\bUSB|Thunderbolt|Type-?C\b/i.test(c) && !/^(?:with\b|USB\s*(?:PD|(?:up|down)stream)\b)/i.test(c) && !/keyboard|mouse|คีย์บอร์ด|แป้นพิมพ์|เมาส์|adapter|power bank/i.test(c))
  .map((c) => ({ value: Math.max(1, countIn(c)), stated: countIn(c) > 0, typeC: /USB[\s-]?C\b|Type[\s-]?C|Thunderbolt/i.test(c), typeA: /USB[\s-]?A\b|Type[\s-]?A\b/i.test(c), version: Number(c.match(/USB\s*(\d\.\d|\d(?!\d*\s*(?:ช่อง|พอร์ต|ports?)))(?![\d.]*\s*Gbps)/i)?.[1] || c.match(/USB[\s-]?C\s*(\d)(?!\d*\s*(?:ช่อง|พอร์ต|ports?))/i)?.[1] || 0) || (/Thunderbolt|Type-?C/i.test(c) ? 3 : null) }));

/** How many ports of one name: "2x HDMI", "HDMI 2 ช่อง". */
export const countPorts = (facts, name) => {
  const found = facts.lines.flatMap(({ text }) => chunksOf(joinBrackets(text)).filter((c) => name.test(c) && !/cable|สาย|adapter/i.test(c)).map((c) => ({ from: text, count: countIn(c) })));
  return { total: found.reduce((sum, f) => sum + (f.count || 1), 0), stated: found.every((f) => f.count), from: found[0]?.from || '' };
};

const LAN_SPEEDS = [
  [100000, /\b100\s*G(?:bE|E|b|bps)?\b/i], [40000, /\b40\s*G(?:bE|E|b|bps)?\b/i], [25000, /\b25\s*G(?:bE|E|b|bps)?\b/i],
  [10000, /\b10\s*G(?:b\s*E|E|b|bps|BASE-?\w+)?\b|\b10\s*Gigabit|SFP\+|10000\b/i], [5000, /(?<![\d.])5\s*G(?:bE|BASE-?T)\b/i], [2500, /RTL8125|\bI22[56]\b|\b2\.5\s*G(?:bE|E|b|bps|BASE-?T)?\b|\b2\.5\s*Gigabit/i],
  [1000, /gigabit|RTL81(?:11|68)|\bI21[0-9]\b|100\s*\/\s*1000|\b1\s*G(?:bE|E|b|bps)?\b|\bGbE\b|\bGE\b|10\s*\/\s*100\s*\/\s*1000|10\/1000|1000\s*(?:BASE-?\w+|Mbps|M\b)|\bSFP\b/i],
  [100, /10\s*\/\s*100\b|fast ethernet|100\s*(?:BASE-?\w+|Mbps)/i],
];
const LAN_WORD = /\bLAN\b|ethernet|RJ-?45|\bNIC\b|network|เครือข่าย|\bports?\b|พอร์ต|\bG?bE\b|\bGE\b|SFP|10\s*\/\s*100|BASE-?T|gigabit/i;
const readLan = (line) => {
  if (!LAN_WORD.test(line) || /throughput|switching capacity|forwarding/i.test(line)) return [];
  const plain = line.replace(/10\s*\/\s*100\s*\/\s*1000/g, '10/100/1000');
  return chunksOf(joinBrackets(plain.replace(/100\s*\/\s*1000/g, '100/1000'))).filter((c) => !/wi-?fi|wireless|802\.11|ไร้สาย|(?:\bUSB|Thunderbolt)(?!.*(?:LAN|RJ|ethernet))/i.test(c)).map((c) => {
    const speed = LAN_SPEEDS.find(([, pattern]) => pattern.test(c))?.[0] || (/RJ-?45|\bLAN\b|ethernet/i.test(c) ? 0 : null);
    if (speed == null) return null;
    const count = countIn(c.replace(/10\/100\/1000|\b10\/100\b/g, 'GE').replace(/(?<![\d.])(?:[\d.]+\s*\/\s*)*\d+(?:\.\d+)?\s*G(?:bE|E|b|bps)?\b/gi, 'GE'))
      || Number(c.match(/จำนวน\s*(?:ไม่น้อยกว่า)?\s*(\d{1,3})\s*(?:ช่อง|พอร์ต)/)?.[1] || 0);
    return { value: speed, count, sfp: /SFP/i.test(c), sfpPlus: /SFP\+|SFP28/i.test(c) };
  }).filter(Boolean);
};

const WIFI = [[7, /wi-?fi\s*7|802\.11\s*[^)\n]{0,24}\bbe\b/i], [6, /wi-?fi\s*6e?|802\.11\s*[^)\n]{0,24}\bax\b|11ax\b/i], [5, /wi-?fi\s*5|802\.11\s*[^)\n]{0,24}\bac\b|11ac\b/i], [4, /wi-?fi\s*4|802\.11\s*[^)\n]{0,24}\bn\b|11n\b/i]];
const readWifi = (line) => {
  const text = line.replace(/802\.11\s*(?=[a-z])/gi, '802.11 ').replace(/(802\.11 )([a-z/, ]+)/gi, (_, head, tail) => head + tail.replace(/[/,]+/g, ' '));
  const level = WIFI.find(([, pattern]) => pattern.test(text))?.[0];
  if (level) return [{ value: level }];
  return /wi-?fi|wireless lan|\bWLAN\b/i.test(line) ? [{ value: 0 }] : [];
};
export const WIFI_NAME = { 7: 'Wi-Fi 7 (802.11be)', 6: 'Wi-Fi 6 (802.11ax)', 5: 'Wi-Fi 5 (802.11ac)', 4: 'Wi-Fi 4 (802.11n)' };

// ── Pictures: displays, cameras, print resolution ────────────────────────────

const NAMED_SIZE = [[/\bUHD\b(?!\s*Graphics)|\b4K\b/i, 3840, 2160], [/\b2\.8K\b/i, 2880, 1800], [/\bWQXGA\b|\b2\.5K\b/i, 2560, 1600], [/\bWQHD\b|\bQHD\b|\b2K\b/i, 2560, 1440], [/\bWUXGA\b/i, 1920, 1200], [/\bFHD\b|full\s?HD|\b1080p\b/i, 1920, 1080], [/\bHD\+/i, 1600, 900], [/\bHD\b(?!\s*Graphics)|\b720p\b/i, 1280, 720]];
const CAMERA = /camera|webcam|กล้อง/i;
const pixels = (text) => {
  const exact = matches(text, /(\d{3,4})\s*x\s*(\d{3,4})(?!\s*(?:dpi|mm))/gi).map((m) => [Number(m[1]), Number(m[2])]).filter(([w]) => w >= 640);
  if (exact.length) return exact;
  const named = NAMED_SIZE.find(([pattern]) => pattern.test(text));
  return named ? [[named[1], named[2]]] : [];
};
/** Splits a line that describes both a screen and a camera, so "FHD" goes to the right one. */
const sides = (line) => {
  const parts = CAMERA.test(line) ? line.split(/[,;|/]|\s\+\s/) : [line];
  return { camera: parts.filter((p) => CAMERA.test(p)).join(' ') || (CAMERA.test(line) && parts.length === 1 ? line : ''), screen: CAMERA.test(line) ? parts.filter((p) => !CAMERA.test(p)).join(' ') : line };
};
const INCH = /(?<![\d.])(\d{1,2}(?:\.\d{1,2})?)\s*(?:"|นิ้ว|-?\s?inch(?:es)?\b|-?in\b(?!\s*1))/gi;
const SCREEN = /display|monitor|screen|panel|จอ|\bFHD\b|\bWUXGA\b|\bIPS\b|\bLED\b|\bLCD\b|\bnits\b|notebook|laptop|โน้?ต|tablet|\biPad\b|\bTab\b|แท็[บป]/i;
/** Width x depth x height is the machine, not its screen. */
const OUTSIDE = /[\d.]+\s*x\s*[\d./]+\s*x\s*[\d./]+/gi;
const readInches = (line) => {
  const { screen } = sides(line);
  if (/\b(?:HDD|SSD|SATA|SAS|bays?|rack|print|label|LFF|SFF)\b|ตู้/i.test(screen) && !SCREEN.test(screen)) return [];
  return matches(screen.replace(OUTSIDE, ''), INCH).map((m) => Number(m[1])).filter((n) => n >= 7 && n <= 65 && !(n === 19 && /rack|ตู้/i.test(line))).slice(0, 1).map((value) => ({ value }));
};
/** "HDMI 2.1, up to 4K/60Hz" is what the port can drive, not the screen. */
const DRIVES = /(?:up to|supports?|max(?:imum)?|รองรับ(?:สูงสุด|ถึง)?|สูงสุด)[^,;|]*(?:\b[458]K\b|\d{3,4}\s*x\s*\d{3,4})[^,;|]*/gi;
const readPixels = (line) => (/dpi/i.test(line) ? [] : pixels(/HDMI|display ?port|thunderbolt|USB-?C|graphics/i.test(line) ? sides(line).screen.replace(DRIVES, '') : sides(line).screen).map((value) => ({ value })));
const megapixels = (text) => {
  const mp = matches(text, /(\d{1,3}(?:\.\d+)?)\s*-?\s*(?:MP\b|megapixels?|ล้านพิกเซล|M(?=\s*(?:AF|FF|pixel)))/gi).map((m) => Number(m[1]));
  if (mp.length) return mp;
  return pixels(text).map(([w, h]) => (w * h) / 1e6);
};
const readCamera = (line) => {
  if (!CAMERA.test(line)) return [];
  const parts = line.split(/[,;|/]|\s\+\s|\s*และ\s*|(?=กล้อง)|(?=\b(?:front|rear|main)\b)/i);
  return parts.filter((p) => CAMERA.test(p) || /front|rear|หน้า|หลัง|\d\s*(?:MP|megapixel)/i.test(p)).map((p) => ({ part: p, mp: megapixels(p)[0] })).filter((p) => p.mp).map(({ part, mp }) => (
    { value: mp, side: /front|หน้า/i.test(part) ? 'front' : /rear|back|main|หลัง/i.test(part) ? 'rear' : null }
  ));
};

const readDpi = (line) => {
  if (!/dpi/i.test(line)) return [];
  const kind = (at) => {
    const before = line.slice(0, at);
    const scanAt = Math.max(before.toLowerCase().lastIndexOf('scan'), before.lastIndexOf('สแกน'));
    const printAt = Math.max(before.toLowerCase().lastIndexOf('print'), before.lastIndexOf('พิมพ์'));
    return scanAt > printAt ? 'scan' : printAt >= 0 ? 'print' : null;
  };
  const pairs = matches(line, /(\d{3,4})\s*(?:dpi)?\s*x\s*(\d{3,4})/gi).map((m) => ({ value: [Number(m[1]), Number(m[2])].sort((a, b) => a - b), show: `${m[1]} x ${m[2]} dpi`, use: kind(m.index) }));
  if (pairs.length) return pairs;
  return matches(line, /(\d{3,4})\s*dpi/gi).map((m) => ({ value: [Number(m[1]), Number(m[1])], show: `${m[1]} dpi`, use: kind(m.index) }));
};

const PPM = /(\d{1,3}(?:\.\d+)?)\s*(?:\/\s*(\d{1,3}(?:\.\d+)?)\s*)?(ppm|ipm|pages?\s*(?:per|\/)\s*min\w*|หน้า\s*(?:ต่อ|\/)\s*นาที|ภาพ\s*(?:ต่อ|\/)\s*นาที)/gi;
const MONO = /black|mono(?:chrome)?|\bB&?W\b|\bbk\b|ขาวดำ|สีดำ/gi;
const COLOR = /colou?r|(?<!ขาวดำ-)สี(?!ดำ)/gi;
const readPpm = (line) => {
  const last = (text, pattern) => matches(text, pattern).at(-1)?.index ?? -1;
  let start = 0;
  return matches(line, PPM).flatMap((m) => {
    const before = line.slice(start, m.index);
    const after = line.slice(m.index + m[0].length).split(/[,;/]|\d/)[0].slice(0, 24);
    start = m.index + m[0].length;
    if (/^\s*\(?letter/i.test(after)) return [];
    const unit = /ipm|ภาพ/i.test(m[3]) ? 'ipm' : 'ppm';
    const mono = last(before, MONO);
    const color = last(before, COLOR);
    let ink = mono === color ? null : mono > color ? 'mono' : 'color';
    if (/^\s*\(?(?:black|mono|b&?w|ขาวดำ)/i.test(after)) ink = 'mono';
    if (/^\s*\(?(?:colou?r|สี)/i.test(after)) ink = 'color';
    const use = /print|พิมพ์/i.test(before) ? 'print' : /scan|สแกน/i.test(line) ? 'scan' : null;
    const draft = /draft|ร่าง/i.test(before);
    const both = m[2] ? [{ value: Number(m[1]), ink: 'mono' }, { value: Number(m[2]), ink: 'color' }] : [{ value: Number(m[1]), ink }];
    return both.map((b) => ({ ...b, unit, use, draft }));
  });
};

const readSheets = (line) => {
  const text = line.replace(/output|ออก[^\s]*/gi, (w) => `▸${w}`);
  return matches(text, /(\d{2,4})\s*(?:-?\s*sheets?|แผ่น)/gi).map((m) => {
    const before = text.slice(Math.max(0, m.index - 40), m.index).split(/\d+\s*(?:-?\s*sheets?|แผ่น)/i).at(-1);
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 22).split(/[,;+(]/)[0];
    const near = `${before} ${after}`;
    const use = near.includes('▸') ? 'output' : /ADF|feeder|ป้อน/i.test(near) ? 'adf' : /optional|เพิ่มเติม|อุปกรณ์เสริม/i.test(near) ? 'optional' : /tray|cassette|input|multi-?purpose|bypass|ถาด|paper/i.test(`${near} ${line}`) ? 'tray' : null;
    return use ? { value: Number(m[1]), use } : null;
  }).filter(Boolean);
};

// ── Everything else is one figure with a unit ────────────────────────────────

/** `near`: the line must be about this. `unit`: first group is the number, `scale` turns it into the base unit. */
export const MEASURES = [
  { id: 'npu', label: 'NPU', near: /\bNPU\b|neural/i, unit: /(\d{1,3}(?:\.\d+)?)\s*TOPS/gi, suffix: 'TOPS' },
  { id: 'hz', label: 'Refresh rate', near: /refresh|\d\s*Hz\b/i, unit: /(?<!50\s*[-/]\s*)(?<![\d.])(\d{2,3})\s*Hz/gi, suffix: 'Hz' },
  { id: 'nits', label: 'ความสว่างจอ', near: /\d\s*nits?\b|cd\s*\/\s*m/i, unit: /(\d{2,4})\s*(?:nits?\b|cd\s*\/\s*m)/gi, suffix: 'nits' },
  { id: 'wh', label: 'แบตเตอรี่', near: /\d\s*Whr?\b/i, unit: /(\d{2,3}(?:\.\d+)?)\s*(?:Wh\b|Whr\b)/gi, suffix: 'Wh' },
  { id: 'contrast', label: 'Contrast', near: /contrast|:\s*1\b/i, unit: /(\d{3,7})\s*:\s*1(?!\d)/g, suffix: ':1' },
  { id: 'eps', label: 'Events per second', near: /EPS|events? per second/i, unit: /(\d+(?:\.\d+)?)\s*(k)?\s*(?:EPS\b|events? per second)/gi, scale: (m) => (m[2] ? 1000 : 1), suffix: 'eps' },
  { id: 'ngfw', label: 'NGFW throughput', near: /NGFW|next[\s-]?gen/i, unit: /(\d+(?:\.\d+)?)\s*(G|M)(?:bps|b\/s|bit)/gi, scale: (m) => (/m/i.test(m[2]) ? 0.001 : 1), suffix: 'Gbps' },
  { id: 'ips', label: 'IPS throughput', near: /\bIPS\b.*(?:throughput|bps)|intrusion.*bps/i, unit: /(\d+(?:\.\d+)?)\s*(G|M)(?:bps|b\/s|bit)/gi, scale: (m) => (/m/i.test(m[2]) ? 0.001 : 1), suffix: 'Gbps' },
  { id: 'throughput', label: 'Throughput', near: /^(?!.*(?:NGFW|next[\s-]?gen|\bIPS\b)).*throughput/i, unit: /(\d+(?:\.\d+)?)\s*(G|M)(?:bps|b\/s|bit)/gi, scale: (m) => (/m/i.test(m[2]) ? 0.001 : 1), suffix: 'Gbps' },
  { id: 'mac', label: 'MAC address', near: /\bMAC\b/i, unit: /(\d{1,6})\s*(K)?(?=\s*(?:MAC|entr|address|รายการ|$|[,;)]))/gi, scale: (m) => (m[2] ? 1000 : 1), min: 512, suffix: 'รายการ' },
  { id: 'segments', label: 'IPS segments', near: /segment/i, unit: /(\d{1,3})\s*(?:x\s*)?(?:IPS\s*)?segments?/gi, suffix: 'segment' },
  { id: 'users', label: 'ผู้ใช้งาน', near: /users?\b|mailbox|บัญชี/i, unit: /(\d{2,7})\s*(?:users?|mailbox\w*|บัญชี)/gi, suffix: 'บัญชี' },
  { id: 'days', label: 'เก็บ Log', near: /log|retention|เก็บ/i, unit: /(\d{2,4})\s*(?:days?|วัน)/gi, suffix: 'วัน' },
  { id: 'flash', label: 'Flash memory', near: /flash/i, size: 'flash', factor: 1024, suffix: 'MB' },
  { id: 'buffer', label: 'Input buffer', near: /buffer/i, size: 'buffer', factor: 1024 * 1024, suffix: 'KB' },
  { id: 'pins', label: 'หัวพิมพ์', near: /pin|เข็ม/i, unit: /(\d{1,2})\s*-?\s*(?:pins?\b|เข็ม)/gi, suffix: 'เข็ม' },
  { id: 'columns', label: 'ความกว้างพิมพ์', near: /column|คอลัมน์/i, unit: /(\d{2,3})\s*-?\s*(?:columns?\b|คอลัมน์)/gi, suffix: 'คอลัมน์' },
  { id: 'cps', label: 'ความเร็วพิมพ์', near: /cps|characters? per|ตัวอักษรต่อวินาที/i, unit: /(\d{2,4})\s*(?:cps\b|characters? per second|ตัวอักษรต่อวินาที)/gi, suffix: 'ตัวอักษร/วินาที' },
  { id: 'plies', label: 'กระดาษสำเนา', near: /cop(?:y|ies)|\bpart|สำเนา|ชั้น/i, unit: /(\d)\s*(?:ชั้น|-?\s*parts?\b|-?\s*pl(?:y|ies)\b)|\b1\s*(?:original)?\s*\+\s*(\d)/gi, scale: (m) => (m[2] ? 1 : 1), add: (m) => (m[2] ? 1 : 0), only: 'dot', suffix: 'ชั้น' },
  { id: 'copies', label: 'ทำสำเนา', near: /cop(?:y|ies)|สำเนา/i, unit: /(\d{2,3})\s*(?:copies|สำเนา|ชุด)/gi, suffix: 'สำเนา' },
  { id: 'va', label: 'กำลังไฟ', near: /VA\b/i, unit: /(\d+(?:\.\d+)?)\s*(k)?VA\b/gi, scale: (m) => (m[2] ? 1000 : 1), only: 'ups', suffix: 'VA' },
  { id: 'watt', label: 'กำลังไฟ', near: /W\b|watt|วัตต์/i, unit: /(\d+(?:\.\d+)?)\s*(k)?\s*(?:W\b|watts?\b|วัตต์)/gi, scale: (m) => (m[2] ? 1000 : 1), only: 'ups', suffix: 'W' },
  { id: 'rackU', label: 'ขนาดตู้', near: /\d\s*U\b/i, unit: /(\d{1,2})\s*U\b/gi, only: 'rack', suffix: 'U' },
  { id: 'outlets', label: 'ช่องเสียบไฟ', near: /outlet|เต้า|ช่องเสียบ|ปลั๊ก|socket|\bPDU\b/i, unit: /(\d{1,2})\s*(?:x\s*)?(?:-?\s*(?:way|outlets?|sockets?|port)|เต้า\S*|ช่อง\S*|ปลั๊ก)/gi, suffix: 'ช่อง' },
  { id: 'fans', label: 'พัดลม', near: /\bfans?\b|พัดลม/i, unit: /(\d{1,2})\s*(?:x\s*)?(?:cooling\s*)?(?:fans?\b|ตัว)/gi, only: 'rack', suffix: 'ตัว' },
  { id: 'layer', label: 'ความละเอียดต่อชั้น', near: /layer|ชั้น/i, unit: /(\d?\.\d{1,3})\s*(?:-\s*\d?\.\d+\s*)?(?:mm|มิลลิเมตร|มม)/gi, only: 'print3d', less: true, suffix: 'มม.' },
  { id: 'mms', label: 'ความเร็วพิมพ์', near: /mm\/s|มิลลิเมตรต่อวินาที|ips\b|inch(?:es)? per second/i, unit: /(\d{1,4}(?:\.\d+)?)\s*(?:mm\s*(?:\/\s*s\w*|per second)|มิลลิเมตรต่อวินาที|(ips\b|inch(?:es)? per second))/gi, scale: (m) => (m[2] ? 25.4 : 1), suffix: 'มม./วินาที' },
  { id: 'widthMm', label: 'หน้ากว้าง', near: /width|กว้าง/i, unit: /(\d{2,3}(?:\.\d+)?)\s*(?:mm\b(?!\s*\/)|มิลลิเมตร(?!ต่อ))/gi, only: 'thermal', suffix: 'มม.' },
  { id: 'mhz', label: 'สัญญาณนาฬิกา', near: /MHz/i, unit: /(\d{1,2}(?:\.\d+)?)\s*MHz/gi, only: 'cardreader', suffix: 'MHz' },
  { id: 'warranty', label: 'รับประกัน', near: /ประกัน|warranty|on-?site/i, unit: /(\d{1,2})\s*-?\s*(?:ปี|y(?:ea)?rs?\b|years?\b|Y\b)/gi, suffix: 'ปี' },
  { id: 'weight', label: 'น้ำหนัก', near: /น้ำหนัก|weight|กิโลกรัม|(?<![a-z])kgs?\b/i, unit: /(\d{1,3}(?:\.\d+)?)\s*(?:kgs?\b|กก|กิโลกรัม)/gi, less: true, suffix: 'กก.' },
  { id: 'bays', label: 'ช่องใส่ดิสก์', near: /ติดตั้ง\s*hard\s*disk|\bbays?\b|drive slots/i, unit: /(\d{1,2})\s*(?:x\s*)?(?:[\d.]+"\s*)?(?:hot[\s-]?\w+\s*)?(?:drive\s*)?(?:bays?\b|slots?\b|หน่วย)/gi, suffix: 'หน่วย' },
];

export const readMeasure = (measure, line, kind) => {
  if ((measure.only && measure.only !== kind) || !measure.near.test(line)) return [];
  if (measure.size) return ownedSizes(line).filter((s) => s.owner === measure.size).map((s) => ({ value: s.gb * measure.factor }));
  return matches(line, measure.unit)
    .map((m) => ({ value: Math.round((Number(m[1] || m[2]) * (measure.scale?.(m) || 1) + (measure.add?.(m) || 0)) * 100) / 100 }))
    .filter((v) => v.value > 0 && v.value >= (measure.min || 0));
};

const readMinutes = (line) => matches(line, /(?<![\d.])(\d{1,3}(?:\.\d+)?)\s*(?:(?:-|~|to|ถึง)\s*\d{1,3}\s*)?(?:min(?:ute)?s?\b|นาที)/gi)
  .filter((m) => !/(?:หน้า|ภาพ|แผ่น)\s*ต่อ\s*$/.test(line.slice(0, m.index)) && !/charge|recharge|ชาร์จ/i.test(line))
  .map((m) => {
    const near = line.slice(Math.max(0, m.index - 40), m.index + m[0].length + 24);
    return { value: Number(m[1]), full: /full[\s-]?load|100\s*%|เต็มกำลัง|โหลดเต็ม/i.test(near), half: /half|50\s*%|ครึ่ง/i.test(near) };
  });

const readVolts = (line) => {
  const side = /output|ขาออก/i.test(line) ? 'output' : /input|ขาเข้า/i.test(line) ? 'input' : null;
  if (!side || !/V(?:ac)?\b|volt|%/i.test(line)) return [];
  const range = line.match(/(\d{2,3})\s*(?:-|~|to|ถึง)\s*(\d{2,3})\s*V/i);
  const spread = line.match(/(?:±|\+\s*\/?\s*-)\s*(\d{1,2}(?:\.\d+)?)\s*%/);
  if (!range && !spread) return [];
  const base = Number(line.match(/\b(380|400|415|220|230|240)\b/)?.[1] || 220);
  return [{ value: spread ? Number(spread[1]) : null, side, base, range: range ? [Number(range[1]), Number(range[2])] : null, three: /3\s*-?\s*(?:phase|เฟส)|\b3P\b|3[øΦφ]/i.test(line) }];
};

const RAID = /\bRAID\b[^\d\n]{0,18}((?:\d{1,2}(?:\s*(?:,|\/|&|และ|and|or|หรือ)\s*(?:RAID\s*)?)?)+)/gi;
const readRaid = (line) => {
  const found = matches(line, RAID).flatMap((m) => m[1].match(/\d{1,2}/g).map(Number)).filter((n) => [0, 1, 5, 6, 10, 50, 60].includes(n));
  return found.length ? [{ value: [...new Set(found)] }] : [];
};

const CM = { mm: 0.1, 'มม': 0.1, 'มิลลิเมตร': 0.1, cm: 1, 'ซม': 1, 'เซนติเมตร': 1 };
const DIMENSIONS = [['width', /กว้าง|width|\bW\b|\bW(?=\d)/i], ['depth', /ลึก|depth|\bD\b|\bD(?=\d)/i], ['height', /สูง|height|\bH\b|\bH(?=\d)/i], ['length', /ยาว|length/i]];
/** "กว้าง 60 ซม. ลึก 110 ซม." or "W600 x D1100 x H2055 mm", in centimetres. */
const readDimensions = (line) => {
  const unit = line.match(/mm\b|cm\b|มม|ซม|มิลลิเมตร|เซนติเมตร/i)?.[0].toLowerCase();
  if (!unit) return [];
  const found = {};
  DIMENSIONS.forEach(([side, pattern]) => {
    const near = line.match(new RegExp(`(?:${pattern.source})[^\\d\\n]{0,16}(\\d{2,4}(?:\\.\\d+)?)`, 'i')) || line.match(new RegExp(`(\\d{2,4}(?:\\.\\d+)?)\\s*(?:mm|cm)?\\s*\\(?(?:${pattern.source})(?![A-Za-z])`, 'i'));
    if (near) found[side] = Math.round(Number(near[1]) * CM[unit] * 10) / 10;
  });
  return Object.keys(found).length ? [{ value: found }] : [];
};
/** A 3D printer's build volume: "220 x 220 x 250 mm". */
const readVolume = (line) => matches(line, /(\d{2,4})\s*x\s*(\d{2,4})\s*x\s*(\d{2,4})\s*(?:mm|มม|มิลลิเมตร)/gi)
  .filter(() => /build|print|volume|พื้นที่|พิมพ์|ชิ้นงาน/i.test(line)).map((m) => ({ value: m.slice(1, 4).map(Number) }));

const first = (list, pick = () => true) => list.find(pick) || null;

/** Everything the app can read from a product's text. `cpuName` picks one when a datasheet lists several. */
export function readFacts(text, { kind = null, cpuName = null } = {}) {
  const lines = toLines(text);
  const cpus = findCpus(text);
  const cpu = cpus.find((c) => c.name === cpuName) || cpus[0] || null;
  const cpuLines = lines.filter((l) => (CPU_LINE.test(l.text) || CPU_LINE.test(l.label)) && !/แสดงภาพ/.test(l.text));
  const clocks = scan(cpuLines, readClocks);
  const fromModel = (value) => (cpu && value ? { value, from: `ข้อมูลผู้ผลิตของ ${cpu.name}`, model: true } : null);
  const ram = scan(lines, kind === 'tablet' ? readTabletRam : readRam);
  const measures = Object.fromEntries(MEASURES.map((m) => [m.id, scan(lines, (line) => readMeasure(m, line, kind))]));
  if (cpu?.npu && !measures.npu.length) measures.npu = [fromModel(cpu.npu)];

  return {
    lines,
    text: lines.map((l) => l.text).join('\n'),
    cpus,
    cpu,
    cpuCount: first(scan(cpuLines, readCpuCount)),
    cores: fromModel(cpu?.cores) || first(scan(cpuLines, readCores)),
    threads: fromModel(cpu?.threads) || first(scan(cpuLines, readThreads)),
    boost: fromModel(cpu?.boost) || first(clocks, (c) => c.boost),
    base: fromModel(cpu?.base) || first(clocks, (c) => !c.boost),
    cache: fromModel(cpu?.cache) || first(scan(lines, readCache)),
    ram: ram.length ? {
      sizes: ram.filter((r) => r.value),
      onlyLimit: ram.some((r) => r.onlyLimit) && !ram.some((r) => r.value),
      gen: first(ram, (r) => r.gen),
      ecc: first(ram, (r) => r.ecc),
    } : null,
    drives: kind === 'tablet' ? scan(lines, readTabletStorage) : scan(lines, readDrives),
    raid: first(scan(lines, readRaid)),
    gpu: first(scan(lines, readGpu)) || (cpu && cpu.use !== 'server' && !cpu.noGraphics ? { value: 'built-in', name: 'กราฟิกในตัว CPU', from: `ข้อมูลผู้ผลิตของ ${cpu.name}`, model: true } : null),
    usb: scan(lines, readUsb),
    lan: scan(lines, readLan),
    wifi: scan(lines, readWifi).sort((a, b) => b.value - a.value)[0] || null,
    inches: scan(lines, readInches),
    pixels: scan(lines, readPixels),
    camera: scan(lines, readCamera),
    dpi: scan(lines, readDpi),
    ppm: scan(lines, readPpm),
    sheets: scan(lines, readSheets),
    minutes: scan(lines, readMinutes),
    volts: scan(lines, readVolts),
    dimensions: scan(lines, readDimensions),
    volume: first(scan(lines, readVolume)),
    measures,
  };
}

/** Finds a feature by name and says whether the text rules it out ("ไม่รองรับ", "optional"). */
export function findMention(facts, pattern) {
  const found = [];
  facts.lines.forEach(({ text }) => {
    const at = text.match(pattern);
    if (!at) return;
    const before = text.slice(Math.max(0, at.index - 18), at.index);
    const after = text.slice(at.index + at[0].length, at.index + at[0].length + 20);
    found.push({
      from: text,
      no: /(?:\bno|\bnot|without|ไม่มี|ไม่รองรับ|ไม่รวม|ไม่ได้)\s*$/i.test(before) || /^\s*[:-]?\s*(?:no\b|not\s|n\/a|ไม่มี|ไม่รองรับ|ไม่รวม)/i.test(after),
      extra: /optional|อุปกรณ์เสริม|ซื้อเพิ่ม|เพิ่มเงิน/i.test(before + after),
    });
  });
  return found.find((f) => !f.no && !f.extra) || found[0] || null;
}
