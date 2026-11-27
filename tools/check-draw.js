/* 抽一桌的自检：node tools/check-draw.js */
const assert = require('assert');
const fmt = require('../utils/format');

const fridge = [{ name: '番茄' }, { name: '鸡蛋' }, { name: '小葱' }];
const dishes = [
  { id: 1, name: '番茄炒蛋', emoji: '🍅', cat: '素菜', ing: ['番茄', '鸡蛋'] },
  { id: 2, name: '番茄牛腩', emoji: '🥩', cat: '荤菜', ing: ['番茄', '牛腩'] },       // 差 1，可抽
  { id: 3, name: '玉米排骨汤', emoji: '🍲', cat: '汤', ing: ['玉米', '排骨', '盐'] }, // 差 3，不抽
  { id: 4, name: '蛋花汤', emoji: '🥚', cat: '汤', ing: ['鸡蛋', '小葱'] }            // 齐了
];

// 1) 一荤一素一汤；荤菜只有差一样的，允许；汤跳过差三样的
const combo = fmt.pickCombo(dishes, fridge, () => 0);
assert.equal(combo.length, 3);
assert.deepEqual(combo.map(x => x.cat), ['荤菜', '素菜', '汤']);
assert.equal(combo[0].name, '番茄牛腩');
assert.deepEqual(combo[0].miss, ['牛腩']);
assert.equal(combo[1].name, '番茄炒蛋');
assert.equal(combo[2].name, '蛋花汤');
assert.ok(!combo[2].miss.length);

// 2) 有齐的菜时优先齐的，即使随机数落在后面
const both = [
  { id: 1, name: '缺一的汤', emoji: '🍲', cat: '汤', ing: ['鸡蛋', '紫菜'] },
  { id: 2, name: '齐了的汤', emoji: '🍲', cat: '汤', ing: ['鸡蛋'] }
];
const prefer = fmt.pickCombo(both, fridge, () => 0.99);
assert.equal(prefer[2].name, '齐了的汤');

// 3) 三类都凑不齐 -> 明确空位，不抛错
const none = fmt.pickCombo(
  [{ id: 9, name: '玉米排骨汤', emoji: '🍲', cat: '汤', ing: ['玉米', '排骨', '盐'] }],
  fridge, () => 0
);
assert.ok(none.every(x => x.empty));
assert.deepEqual(none.map(x => x.cat), ['荤菜', '素菜', '汤']);

// 4) 空菜单也不崩
assert.ok(fmt.pickCombo([], fridge, () => 0).every(x => x.empty));

console.log('OK 抽一桌：', combo.map(x => x.cat + ':' + x.name).join(' / '));
