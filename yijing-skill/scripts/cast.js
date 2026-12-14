#!/usr/bin/env node
// 三枚铜钱法摇卦
// 用法: node cast.js [--seed 12345] [--question "问题"]
// 约定: 字面记 3(阳), 背面记 2(阴); 三枚相加
//   6 老阴(变) / 7 少阳 / 8 少阴 / 9 老阳(变)
const crypto = require("crypto");

// 六爻二进制（自下而上，1=阳）→ 通行本卦序
const MAP = {
  "111111": 1, "000000": 2, "100010": 3, "010001": 4, "111010": 5, "010111": 6,
  "010000": 7, "000010": 8, "111011": 9, "110111": 10, "111000": 11, "000111": 12,
  "101111": 13, "111101": 14, "001000": 15, "000100": 16, "100110": 17, "011001": 18,
  "110000": 19, "000011": 20, "100101": 21, "101001": 22, "000001": 23, "100000": 24,
  "100111": 25, "111001": 26, "100001": 27, "011110": 28, "010010": 29, "101101": 30,
  "001110": 31, "011100": 32, "001111": 33, "111100": 34, "000101": 35, "101000": 36,
  "101011": 37, "110101": 38, "001010": 39, "010100": 40, "110001": 41, "100011": 42,
  "111110": 43, "011111": 44, "000110": 45, "011000": 46, "010110": 47, "011010": 48,
  "101110": 49, "011101": 50, "100100": 51, "001001": 52, "001011": 53, "110100": 54,
  "101100": 55, "001101": 56, "011011": 57, "110110": 58, "010011": 59, "110010": 60,
  "110011": 61, "001100": 62, "101010": 63, "010101": 64,
};

const NAMES = [
  "乾", "坤", "屯", "蒙", "需", "讼", "师", "比", "小畜", "履",
  "泰", "否", "同人", "大有", "谦", "豫", "随", "蛊", "临", "观",
  "噬嗑", "贲", "剥", "复", "无妄", "大畜", "颐", "大过", "坎", "离",
  "咸", "恒", "遁", "大壮", "晋", "明夷", "家人", "睽", "蹇", "解",
  "损", "益", "夬", "姤", "萃", "升", "困", "井", "革", "鼎",
  "震", "艮", "渐", "归妹", "丰", "旅", "巽", "兑", "涣", "节",
  "中孚", "小过", "既济", "未济",
];

const POS = ["初", "二", "三", "四", "五", "上"];
const TRIGRAM = { "111": "乾", "110": "兑", "101": "离", "100": "震", "011": "巽", "010": "坎", "001": "艮", "000": "坤" };

function symbol(n) {
  return String.fromCodePoint(0x4dc0 + n - 1);
}

function trigrams(bits) {
  const lower = TRIGRAM[bits.slice(0, 3).join("")];
  const upper = TRIGRAM[bits.slice(3, 6).join("")];
  return { upper, lower };
}

function makeRng(seed) {
  if (seed === undefined) {
    return () => crypto.randomInt(2);
  }
  // 简易可复现 RNG（mulberry32）
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) % 2;
  };
}

function main() {
  const argv = process.argv.slice(2);
  const seedIdx = argv.indexOf("--seed");
  const seed = seedIdx >= 0 ? Number(argv[seedIdx + 1]) : undefined;
  const qIdx = argv.indexOf("--question");
  const question = qIdx >= 0 ? argv[qIdx + 1] : null;

  const rng = makeRng(seed);
  const lines = [];

  for (let i = 0; i < 6; i++) {
    let sum = 0;
    const coins = [];
    for (let c = 0; c < 3; c++) {
      const head = rng() === 1; // 字面
      sum += head ? 3 : 2;
      coins.push(head ? "字" : "背");
    }
    const yang = sum === 7 || sum === 9;
    const moving = sum === 6 || sum === 9;
    lines.push({ i, sum, coins: coins.join(""), yang, moving });
  }

  const bits = lines.map((l) => (l.yang ? 1 : 0));
  const num = MAP[bits.join("")];
  const changedBits = lines.map((l) => (l.moving ? (l.yang ? 0 : 1) : l.yang ? 1 : 0));
  const changedNum = MAP[changedBits.join("")];

  const movingIdx = lines.filter((l) => l.moving).map((l) => l.i);
  const fmtPos = (l) => {
    const p = POS[l.i];
    const numChar = l.yang ? "九" : "六";
    if (l.i === 0) return `初${numChar}`;
    if (l.i === 5) return `上${numChar}`;
    return `${numChar}${p}`;
  };

  const out = [];
  out.push("=".repeat(34));
  if (question) out.push(`问：${question}`);
  out.push(seed !== undefined ? `随机种子：${seed}（可复现）` : `时间：${new Date().toLocaleString("zh-CN")}`);
  out.push("=".repeat(34));
  out.push("");
  out.push("【六爻】自下而上");
  for (const l of lines) {
    const bar = l.yang ? "━━━━━━" : "━━━ ━━━";
    out.push(
      `  ${fmtPos(l).padEnd(3, "　")}  ${bar}  ${l.sum}  ${l.coins}` +
        (l.moving ? "  动" : "")
    );
  }
  out.push("");
  out.push(`本卦：第 ${num} 卦 ${NAMES[num - 1]} ${symbol(num)}（${trigrams(bits).upper}上${trigrams(bits).lower}下）`);
  if (movingIdx.length === 0) {
    out.push("动爻：无（静卦，看卦辞，此时不宜动）");
    out.push("变卦：无");
  } else {
    out.push(`动爻：${movingIdx.map((i) => fmtPos(lines[i])).join("、")}`);
    out.push(`变卦：第 ${changedNum} 卦 ${NAMES[changedNum - 1]} ${symbol(changedNum)}（${trigrams(changedBits).upper}上${trigrams(changedBits).lower}下）`);
  }
  out.push("");
  out.push("解卦顺序：本卦看局面 → 动爻看最不稳处 → 变卦看趋势（不是结果）");
  console.log(out.join("\n"));
}

main();
