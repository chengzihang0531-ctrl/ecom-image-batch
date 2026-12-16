// 回归测试：纯逻辑 + i18n（node 直接跑，无依赖）
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const html = fs.readFileSync(path.join(__dirname, "..", "ecom-image-batch.html"), "utf8");
const script = html.match(/<script>([\s\S]*)<\/script>/)[1];
new Function(script); // 语法检查

const pure = script.match(/\/\*PURE-BEGIN\*\/([\s\S]*?)\/\*PURE-END\*\//)[1];
const P = {};
new Function(pure + ";Object.assign(this,{clampNum,fitCalc,targetSize,sanitizeFilename,baseName,renameOne,dedupeNames,formatBytes,fitQuality,crc32,makeZip,dHashFromGray,hammingDistance,groupSimilar,slicePlan,nineGridPlan,templateLayout,fitCalcFocal,removeBgData,adjustMaskAlpha,idSheetPlan,matteTypeForIndex,parsePriceNumber,discountPercent,wrapTextLines});").call(P);

// clampNum 空值回退默认（bug: 曾返回 0）
assert.strictEqual(P.clampNum("", 1, 100, 800), 800);
assert.strictEqual(P.clampNum(null, 1, 100, 7), 7);
assert.strictEqual(P.clampNum("abc", 1, 100, 7), 7);
assert.strictEqual(P.clampNum(9999, 1, 100, 7), 100);

// fitCalc / targetSize
assert.deepStrictEqual(P.fitCalc(100, 50, 800, 800, "contain"), { canvasW: 800, canvasH: 800, dx: 0, dy: 200, dw: 800, dh: 400 });
assert.strictEqual(P.targetSize("detail", 100, 10000).h, 20000); // 极端长图封顶
assert.strictEqual(P.targetSize("custom", 0, 0, "", "").w, 800); // 空自定义回退
assert.strictEqual(P.targetSize("nope", 10, 10).w, 800);

// 文件名：特殊字符 / Windows 保留名 / 超长
assert.strictEqual(P.sanitizeFilename('a/b:c*d?e"f<g>h|i'), "a_b_c_d_e_f_g_h_i");
assert.strictEqual(P.sanitizeFilename("CON"), "CON_");
assert.strictEqual(P.sanitizeFilename("aux"), "aux_");
assert.ok(P.sanitizeFilename("x".repeat(300)).length <= 120);
assert.strictEqual(P.sanitizeFilename("..."), "image");
assert.strictEqual(P.baseName("a.b.jpg"), "a.b");
assert.strictEqual(P.baseName(".jpg"), ".jpg");

// 改名：$ 特殊模式不能被替换吞掉（bug）
assert.strictEqual(P.renameOne("{name}-{n}", { start: 1, digits: 3, sku: "$&" }, 0, "a$&.jpg"), "a$&-001");
assert.strictEqual(P.renameOne("{sku}_{n}", { start: 9, digits: 2, sku: "AB$'" }, 1, "x.jpg"), "AB$'_10");
assert.deepStrictEqual(P.dedupeNames(["a", "A", "a", "a-2", "a"]), ["a", "A-2", "a-3", "a-2-2", "a-4"]);

assert.strictEqual(P.formatBytes(-5), "0 B");
assert.strictEqual(P.formatBytes(2048), "2.0 KB");

// fitQuality 二分
(async () => {
  const r = await P.fitQuality(async q => ({ size: Math.round(q * 100000), blob: q }), 30000, 0.88);
  assert.ok(r.size <= 30000 && !r.over);
  const r2 = await P.fitQuality(async q => ({ size: 99999, blob: q }), 100, 0.88);
  assert.ok(r2.over);

  // ZIP 结构
  const zip = P.makeZip([{ name: "中文.jpg", data: new Uint8Array([1, 2, 3]) }, { name: "b.png", data: new Uint8Array([9]) }]);
  assert.strictEqual(zip[0], 0x50); assert.strictEqual(zip[1], 0x4b);
  fs.writeFileSync("/tmp/ecom-test.zip", zip);

  // dHash / 分组
  const gray = Array.from({ length: 72 }, (_, i) => i);
  const hash = P.dHashFromGray(gray);
  assert.strictEqual(hash.length, 64);
  assert.deepStrictEqual(P.groupSimilar(["0000", "0001", "1111"], 1), [[0, 1]]);

  // 切片 / 九宫格（含极小图不越界）
  assert.deepStrictEqual(P.slicePlan(2500, 1000), [{ y: 0, h: 1000 }, { y: 1000, h: 1000 }, { y: 2000, h: 500 }]);
  const cells = P.nineGridPlan(1000, 701);
  assert.strictEqual(cells.reduce((a, c) => a + c.w * c.h, 0), 1000 * 701);
  P.nineGridPlan(1, 1).forEach(c => { assert.ok(c.x + c.w <= 1 && c.y + c.h <= 1); });

  // 证件照排版原点不为负
  const plan = P.idSheetPlan(1800, 1200, 295, 413, 24);
  assert.ok(plan.count >= 8 && plan.positions.every(p => p.x >= 0 && p.y >= 0));
  assert.ok(P.idSheetPlan(100, 100, 295, 413, 24).positions[0].x >= 0);

  // 洪泛去底：封闭白洞保留
  const w = 20, h = 20, data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = 255; data[i * 4 + 3] = 255; }
  for (let y = 5; y < 15; y++) for (let x = 5; x < 15; x++) { const i = (y * w + x) * 4; data[i] = 200; data[i + 1] = 0; data[i + 2] = 0; }
  for (let y = 8; y < 12; y++) for (let x = 8; x < 12; x++) { const i = (y * w + x) * 4; data[i] = data[i + 1] = data[i + 2] = 255; }
  P.removeBgData(data, w, h, 40, 30, null);
  assert.strictEqual(data[3], 0); // 角落背景透明
  assert.strictEqual(data[(10 * w + 10) * 4 + 3], 255); // 封闭白洞保留
  assert.strictEqual(data[(6 * w + 6) * 4 + 3], 255); // 主体保留

  // 价格/折扣
  assert.strictEqual(P.parsePriceNumber("¥1,299.50"), 1299.5);
  assert.strictEqual(P.discountPercent("¥99", "¥199"), 50);
  assert.strictEqual(P.discountPercent("¥199", "¥99"), 0);
  assert.strictEqual(P.discountPercent("", ""), 0);
  assert.strictEqual(P.discountPercent("$80", "$100"), 20);

  // 标题折行
  const measure = s => [...s].length * 10;
  assert.deepStrictEqual(P.wrapTextLines("夏季冰丝凉席", 1000, measure, 2), ["夏季冰丝凉席"]);
  const lines = P.wrapTextLines("夏季冰丝凉席可水洗透气亲肤柔软学生宿舍专用", 100, measure, 2);
  assert.strictEqual(lines.length, 2);
  assert.ok(lines[1].endsWith("…"));
  assert.deepStrictEqual(P.wrapTextLines("", 100, measure, 2), [""]);
  const en = P.wrapTextLines("Summer cooling mat washable breathable soft", 120, measure, 2);
  assert.ok(en.length <= 2);

  // i18n：10 语言 key 对齐、无空译文、无中文残留（非中文语言）
  const i18nCode = script.match(/var I18N = (\{[\s\S]*?\n\});\nvar \$ =/)[1];
  const I18N = eval("(" + i18nCode + ")");
  const langs = Object.keys(I18N);
  assert.strictEqual(langs.length, 10, langs.join(","));
  const baseKeys = Object.keys(I18N.zh).sort();
  for (const lang of langs) {
    assert.deepStrictEqual(Object.keys(I18N[lang]).sort(), baseKeys, lang + " keys");
    for (const [k, v] of Object.entries(I18N[lang])) assert.ok(String(v).trim(), lang + "." + k + " empty");
  }
  const cjk = /[\u4e00-\u9fff]/;
  for (const lang of ["en", "vi", "ms", "fr", "id", "ru", "es"]) {
    for (const [k, v] of Object.entries(I18N[lang])) {
      assert.ok(!cjk.test(v), `${lang}.${k} 中文残留: ${v}`);
    }
  }
  // HTML 里 data-i18n key 都有翻译
  const used = [...html.matchAll(/data-i18n(?:-ph)?="([^"]+)"/g)].map(m => m[1]);
  for (const k of new Set(used)) assert.ok(I18N.zh[k], "missing i18n " + k);
  console.log("ALL TESTS OK, i18n keys:", baseKeys.length, "langs:", langs.length);
})().catch(e => { console.error(e); process.exit(1); });
