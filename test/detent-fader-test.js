import assert from "node:assert";
import {it} from "vitest";
import {interpolateNumber, interpolateRound, interpolateDiscrete} from "d3-interpolate";
import {assertInDelta} from "./asserts.js";

// 五档锁定读数：8、19、33、52、71。五段在推子行程上各占 0.2，
// 起跳点恰好落在 0.2 / 0.4 / 0.6 / 0.8，边界当场切到下一档。
const LOCKS = [8, 19, 33, 52, 71];
const SEGMENT_WIDTH = 1 / LOCKS.length;

// 连续读数是从首档 8 到末档 71 的直线：C(t) = 8 + 63t。
const continuous = interpolateNumber(LOCKS[0], LOCKS[LOCKS.length - 1]);
// 取整那条是连续读数四舍五入（39.5 进成 40，23.75 进成 24）。
const rounded = interpolateRound(LOCKS[0], LOCKS[LOCKS.length - 1]);
// 锁定档是等宽五段的离散值：段内不动，到边界跳档。
const locked = interpolateDiscrete(LOCKS);

// 灯板上留下的全部锁定读数（故事结尾逐一点名）。
const LOCK_ROWS = [
  [0, 8],
  [0.199, 8],
  [0.2, 19],
  [0.399, 19],
  [0.4, 33],
  [0.5, 33],
  [0.599, 33],
  [0.6, 52],
  [0.799, 52],
  [0.8, 71],
  [0.9, 71],
  [1, 71]
];

// 故事里逐点记录的连续读数（四位小数）与取整值。
const READING_ROWS = [
  [0, 8, 8],
  [0.199, 20.5370, 21],
  [0.2, 20.6000, 21],
  [0.25, 23.7500, 24],
  [0.399, 33.1370, 33],
  [0.4, 33.2000, 33],
  [0.5, 39.5000, 40],
  [0.599, 45.7370, 46],
  [0.6, 45.8000, 46],
  [0.75, 55.2500, 55],
  [0.799, 58.3370, 58],
  [0.8, 58.4000, 58],
  [0.9, 64.7000, 65],
  [1, 71.0000, 71]
];

it("连续读数沿 8 到 71 的直线走，每个记录点都对得上四位小数", () => {
  assert.strictEqual(continuous(0), 8);
  assert.strictEqual(continuous(1), 71);
  READING_ROWS.forEach(([t, expected]) => {
    assertInDelta(continuous(t), expected, 1e-9);
  });
  // 斜率就是首尾高差 63；0.2 的行程对应 12.6。
  assertInDelta(continuous(0.2) - continuous(0), 12.6, 1e-12);
  assertInDelta(continuous(1) - continuous(0), 63, 1e-12);
});

it("取整读数是连续读数的四舍五入，两个半位都进位", () => {
  READING_ROWS.forEach(([t, , expectedRounded]) => {
    assert.strictEqual(rounded(t), expectedRounded);
  });
  assert.strictEqual(rounded(0), 8);
  assert.strictEqual(rounded(1), 71);
  assert.strictEqual(rounded(0.25), 24); // 23.75
  assert.strictEqual(rounded(0.5), 40); // 39.5
});

it("五档锁定在灯板记录的十二个位置上一个不差", () => {
  LOCK_ROWS.forEach(([t, expected]) => {
    assert.strictEqual(locked(t), expected, `locked(${t}) should be ${expected}`);
  });
});

it("每一档守着一段 0.2 的等宽区间，边界上当场切到下一档", () => {
  assertInDelta(SEGMENT_WIDTH, 0.2, 1e-17);
  // 五段中点分别落在 8、19、33、52、71 的守区内。
  [0.1, 0.3, 0.5, 0.7, 0.9].forEach((t, i) => {
    assert.strictEqual(locked(t), LOCKS[i]);
  });
  // 临界前 0.001 仍守旧档，临界值本身已经跳到新档。
  const boundaries = [
    [0.2, 8, 19],
    [0.4, 19, 33],
    [0.6, 33, 52],
    [0.8, 52, 71]
  ];
  boundaries.forEach(([b, before, after]) => {
    assert.strictEqual(locked(b - 0.001), before);
    assert.strictEqual(locked(b), after);
  });
  // 最后一档从 0.8 一直咬到推子走完，不是等到 1 才亮；0.8 到 1 锁定不再变化。
  [0.8, 0.85, 0.9, 0.95, 1].forEach(t => assert.strictEqual(locked(t), 71));
  assert.strictEqual(locked(0.8), 71);
  assert.strictEqual(locked(0.9), 71);
  assert.strictEqual(locked(1), 71);
});

it("五段跨度都是 0.2 且总和为 1，相邻档高差是 11、14、19、19", () => {
  const bounds = [0, 0.2, 0.4, 0.6, 0.8, 1];
  for (let i = 0; i < 5; ++i) {
    assertInDelta(bounds[i + 1] - bounds[i], 0.2, 1e-12);
  }
  assertInDelta(bounds[5] - bounds[0], 1, 1e-12);

  const diffs = LOCKS.slice(1).map((v, i) => v - LOCKS[i]);
  assert.deepStrictEqual(diffs, [11, 14, 19, 19]);
  assert.strictEqual(19 - 8, 11);
  assert.strictEqual(33 - 19, 14);
  assert.strictEqual(52 - 33, 19);
  assert.strictEqual(71 - 52, 19);
  assert.strictEqual(11 + 14, 25);
  assert.strictEqual(11 + 14 + 19, 44);
  assert.strictEqual(11 + 14 + 19 + 19, 63);
  assert.strictEqual(LOCKS[4] - LOCKS[0], 63);
});

it("四次起跳连续读数只挪 0.0630，锁定却一下子跳 11、14、19、19", () => {
  const jumps = [
    [0.199, 0.2, 8, 19, 11],
    [0.399, 0.4, 19, 33, 14],
    [0.599, 0.6, 33, 52, 19],
    [0.799, 0.8, 52, 71, 19]
  ];
  jumps.forEach(([a, b, oldLock, newLock, jump]) => {
    assertInDelta(continuous(b) - continuous(a), 0.063, 1e-9);
    assert.strictEqual(locked(a), oldLock);
    assert.strictEqual(locked(b), newLock);
    assert.strictEqual(newLock - oldLock, jump);
  });
  // 0.199 时连续读数已经高出锁定 12.5370，灯仍不跟着走。
  assertInDelta(continuous(0.199) - locked(0.199), 12.537, 1e-9);
});

it("三套读数在分家段的差值与交会点都与记录一致", () => {
  // 两头重合：t=0 与 t=1 三条读数都是 8 / 71。
  assert.strictEqual(continuous(0), 8);
  assert.strictEqual(rounded(0), 8);
  assert.strictEqual(locked(0), 8);
  assert.strictEqual(continuous(1), 71);
  assert.strictEqual(rounded(1), 71);
  assert.strictEqual(locked(1), 71);

  // 0.2：取整 21 比锁定 19 多 2。
  assert.strictEqual(rounded(0.2) - locked(0.2), 2);
  assertInDelta(continuous(0.2) - locked(0.2), 1.6, 1e-9);
  // 0.25：24 - 19 = 5。
  assert.strictEqual(rounded(0.25) - locked(0.25), 5);
  // 0.399：取整 33 已经碰到下一档的数（LOCKS[2]），锁定还停在 19（LOCKS[1]）。
  assert.strictEqual(rounded(0.399), LOCKS[2]);
  assert.strictEqual(locked(0.399), LOCKS[1]);
  // 0.4：取整 33 与锁定 33 暂时碰上，连续读数 33.2。
  assert.strictEqual(rounded(0.4), 33);
  assert.strictEqual(locked(0.4), 33);
  assert.strictEqual(rounded(0.4) === locked(0.4), true);
  assertInDelta(continuous(0.4), 33.2, 1e-9);
  // 0.5：40 - 33 = 7；39.5 再进一位才到 40。
  assert.strictEqual(rounded(0.5) - locked(0.5), 7);
  assertInDelta(continuous(0.5), 39.5, 1e-9);
  // 0.6：锁定 52 反高过取整 46 共 6，高过连续 45.8 共 6.2。
  assert.strictEqual(locked(0.6) - rounded(0.6), 6);
  assertInDelta(locked(0.6) - continuous(0.6), 6.2, 1e-9);
  // 0.75：取整 55 反超锁定 52 共 3。
  assert.strictEqual(rounded(0.75) - locked(0.75), 3);
  // 0.8：锁定 71 高过取整 58 共 13、高过连续 58.4 共 12.6，领先守到走完。
  assert.strictEqual(locked(0.8) - rounded(0.8), 13);
  assertInDelta(locked(0.8) - continuous(0.8), 12.6, 1e-9);
  // 0.9：71 - 65 = 6。
  assert.strictEqual(locked(0.9) - rounded(0.9), 6);
});

it("谁高谁低的弧线：前段取整不低于锁定，0.6 与 0.8 锁定反超", () => {
  // 0.199 到 0.599，取整一直不低于锁定；0.4 打平一次。
  [0.199, 0.2, 0.25, 0.399, 0.4, 0.5, 0.599].forEach(t => {
    assert.ok(rounded(t) >= locked(t), `rounded(${t})=${rounded(t)} should be >= locked=${locked(t)}`);
  });
  assert.strictEqual(rounded(0.4), locked(0.4));
  // 过了 0.6 锁定升到 52，取整只有 46。
  assert.ok(locked(0.6) > rounded(0.6));
  // 0.75 取整又到 55，反超 3。
  assert.ok(rounded(0.75) > locked(0.75));
  // 0.8 锁定直接跳到最后一档 71，取整只有 58，这段领先一直守到推子走完。
  [0.8, 0.9, 1].forEach(t => {
    assert.ok(locked(t) >= rounded(t), `locked(${t})=${locked(t)} should be >= rounded=${rounded(t)}`);
  });
  assert.strictEqual(rounded(1), locked(1));
});

it("取整路上的 21、24、40、46、58、65 不写进锁定档", () => {
  [21, 24, 40, 46, 58, 65].forEach(value => {
    assert.ok(!LOCKS.includes(value), `${value} is a rounded reading, not a detent level`);
  });
  // 推子收到 1，锁定停在最后一档 71，与连续/取整会合。
  assert.strictEqual(locked(1), 71);
  assert.strictEqual(continuous(1), rounded(1));
  assert.strictEqual(rounded(1), 71);
});
