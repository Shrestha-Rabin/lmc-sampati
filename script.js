const $ = (id) => document.getElementById(id);
const INCOMPLETE = "अपूर्ण";

const fyLabel = (y) => `${y}/${String((y + 1) % 100).padStart(2, "0")}`;
const money = (n) => n === null ? INCOMPLETE : n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

// ---------- गणना (Excel का सूत्र अनुसार) ----------

// स्ल्याब: [देखि, सम्म, दर]
function slabs(value, list) {
  return list.reduce((t, [lo, hi, r]) => t + Math.max(0, Math.min(value, hi) - lo) * r, 0);
}

function taxFor(year, v) {
  const oldTax = v <= 1000000 ? 0 : 300 + slabs(v, [
    [2000000, 5000000, 0.0005], [5000000, 10000000, 0.0025],
    [10000000, 20000000, 0.005], [20000000, Infinity, 0.015]]);
  if (year <= 2072) return oldTax;

  if (year <= 2074) {
    const midTax = 300 + slabs(v, [
      [1000000, 2000000, 0.0003], [2000000, 3000000, 0.0004], [3000000, 5000000, 0.0008],
      [5000000, 10000000, 0.0015], [10000000, 20000000, 0.003], [20000000, Infinity, 0.004]]);
    return Math.max(oldTax, midTax); // पुरानो दरभन्दा कम नहुने
  }

  return 500 + slabs(v, [
    [3000000, 5000000, 0.0008], [5000000, 10000000, 0.0015],
    [10000000, 20000000, 0.003], [20000000, Infinity, 0.0055]]);
}

// पङ्क्तिमा लागू हुने दर (वैकल्पिक दर छानिएको भए त्यही)
const rateOf = (s) => RATES.find((r) => r.name === (s.alt || s.type));
const isBlank = (s) => !s.type && !s.built && !s.area && !s.alt;

// कुनै वर्षमा एउटा संरचनाको प्रारम्भिक मूल्य; null = अपूर्ण
function baseValue(s, year) {
  if (isBlank(s)) return 0;
  const r = rateOf(s);
  if (!s.type || !s.built || !r || !(r.dep > 0)) return null;
  if (year < Number(s.built)) return 0;
  const price = year < 2073 ? r.old : r.new;
  const area = Number(s.area);
  return area > 0 && price > 0 ? area * price : null;
}

// प्रयोग नछानेमा: आवासीय
const useOf = (s) => s.use || "res";
const byArea = (table, area) => table.find(([upTo]) => area <= upTo)[1];

// एक वर्षको शुल्क: हरेक घरको छुट्टाछुट्टै, घर बनेको आ.व. देखि
function feesFor(year, list) {
  const fees = { electricity: 0, registration: REGISTRATION_FEE, environment: 0, fire: 0 };
  for (const s of list) {
    if (!(baseValue(s, year) > 0)) continue;
    const use = useOf(s);
    const area = Number(s.area);
    fees.electricity += ELECTRICITY_FEE[use];
    fees.environment += use === "joint" ? JOINT_ENVIRONMENT_FEE : byArea(ENVIRONMENT_FEES, area);
    fees.fire += byArea(FIRE_FEES, area);
  }
  return fees;
}

function yearRow(year, land, list) {
  let value = 0, yearDep = 0, totalDep = 0;
  for (const s of list) {
    const base = baseValue(s, year);
    if (base === null) return { year, land, value: null };
    if (base === 0) continue;
    const r = rateOf(s);
    const rate = r.dep / 100;
    const age = year - Number(s.built);
    value += base;
    totalDep += Math.min(base, Math.max(0, Math.min(age, r.max)) * base * rate);
    if (age >= 1 && age <= r.max) {
      yearDep += Math.min(base * rate, Math.max(0, base * (1 - (age - 1) * rate)));
    }
  }
  const net = Math.max(0, value - totalDep);
  const total = land + net;
  const tax = taxFor(year, total);
  const fine = year <= PENALTY_UNTIL ? tax * PENALTY_RATE : 0;
  const fees = feesFor(year, list);
  const fee = fees.electricity + fees.registration + fees.environment + fees.fire;
  const due = tax + fine;
  return { year, land, value, yearDep, totalDep, net, total, tax, fine, due, ...fees, fee, grand: due + fee };
}

function calculate(land, from, to, list) {
  const rows = [];
  for (let y = from; y <= to; y++) rows.push(yearRow(y, land, list));
  const ok = rows.every((r) => r.value !== null);
  const values = list.map((s) => baseValue(s, to));
  return {
    rows,
    values,
    structureValue: values.includes(null) ? null : values.reduce((a, b) => a + b, 0),
    count: values.filter((v) => v > 0).length,
    fine: ok ? rows.reduce((a, r) => a + r.fine, 0) : null,
    fee: ok ? rows.reduce((a, r) => a + r.fee, 0) : null,
    grand: ok ? rows.reduce((a, r) => a + r.grand, 0) : null
  };
}

// ---------- पेज ----------

const structures = [{ type: RATES[6].name, built: "2076", area: "1500", alt: "", use: "" }];

function options(list, selected, blank) {
  const items = blank ? [["", blank], ...list] : list;
  return items.map(([v, t]) =>
    `<option value="${v}"${String(v) === String(selected) ? " selected" : ""}>${t}</option>`).join("");
}

const years = (first) =>
  Array.from({ length: LAST_YEAR - first + 1 }, (_, i) => [first + i, fyLabel(first + i)]);
const typeList = () => RATES.map((r) => [r.name, r.name]);

function drawStructures() {
  $("structures").innerHTML = structures.map((s, i) => `
    <tr data-i="${i}">
      <td><select data-key="type" aria-label="संरचनाको प्रकार">${options(typeList(), s.type, "छान्नुहोस्")}</select></td>
      <td><select data-key="built" aria-label="बनेको आ.व.">${options(years(FIRST_BUILD_YEAR), s.built, "छान्नुहोस्")}</select></td>
      <td><input data-key="area" type="number" min="0" step="any" value="${s.area}" aria-label="क्षेत्रफल"></td>
      <td><select data-key="alt" aria-label="वैकल्पिक दर">${options(typeList(), s.alt, "—")}</select></td>
      <td><select data-key="use" aria-label="प्रयोग">${options(Object.entries(USES), useOf(s))}</select></td>
      <td class="num old"></td><td class="num new"></td><td class="num dep"></td><td class="num max"></td>
      <td class="num value"></td>
      <td class="no-print"><button type="button" class="remove" aria-label="हटाउनुहोस्">×</button></td>
    </tr>`).join("");
  $("add").disabled = structures.length >= MAX_STRUCTURES;
  update();
}

function update() {
  const land = Number($("land").value) || 0;
  const from = Number($("from").value);
  const to = Number($("to").value);
  const result = calculate(land, from, to, structures);

  [...$("structures").rows].forEach((tr, i) => {
    const s = structures[i];
    const r = rateOf(s);
    for (const key of ["old", "new", "dep", "max"]) {
      tr.querySelector("." + key).textContent = r ? r[key] : "";
    }
    tr.querySelector('[data-key="use"]').value = useOf(s);
    tr.querySelector(".value").textContent = isBlank(s) ? "" : money(result.values[i]);
  });

  const badRange = from > to;
  const incomplete = result.structureValue === null || result.rows.some((r) => r.value === null);
  $("warning").hidden = !badRange && !incomplete;
  $("warning").textContent = badRange
    ? "कर लागू हुने आ.व. अन्तिम आ.व. भन्दा पछि हुन सक्दैन।"
    : "संरचनाको प्रकार, निर्माण आ.व. र क्षेत्रफल पूरा भर्नुहोस्।";

  $("sumValue").textContent = "रु. " + money(result.structureValue);
  $("sumCount").textContent = result.count;
  $("sumFine").textContent = badRange ? "—" : "रु. " + money(result.fine);
  $("sumTotal").textContent = badRange ? "—" : "रु. " + money(result.grand);
  $("sumFee").textContent = badRange ? "—" : "रु. " + money(result.fee);

  const keys = ["land", "value", "yearDep", "totalDep", "net", "total", "tax", "fine", "due",
    "electricity", "registration", "environment", "fire", "grand"];
  $("yearly").tBodies[0].innerHTML = result.rows.map((row) =>
    `<tr><td>${fyLabel(row.year)}</td>${keys.map((k) =>
      `<td class="num">${row.value === null && k !== "land" ? INCOMPLETE : money(row[k])}</td>`).join("")}</tr>`
  ).join("");
}

function drawRates() {
  $("rates").innerHTML = RATES.map((r, i) =>
    `<tr><td>${r.name}</td>${["old", "new", "dep", "max"].map((k) =>
      `<td><input type="number" min="0" step="any" data-i="${i}" data-key="${k}" value="${r[k]}" aria-label="${r.name} ${k}"></td>`
    ).join("")}</tr>`).join("");
}

$("from").innerHTML = options(years(FIRST_TAX_YEAR), 2076);
$("to").innerHTML = options(years(FIRST_TAX_YEAR), 2082);
["land", "from", "to"].forEach((id) => $(id).addEventListener("input", update));

$("structures").addEventListener("input", (e) => {
  structures[e.target.closest("tr").dataset.i][e.target.dataset.key] = e.target.value;
  update();
});
$("structures").addEventListener("click", (e) => {
  if (!e.target.classList.contains("remove")) return;
  structures.splice(e.target.closest("tr").dataset.i, 1);
  drawStructures();
});
$("add").addEventListener("click", () => {
  structures.push({ type: "", built: "", area: "", alt: "", use: "" });
  drawStructures();
});
$("rates").addEventListener("input", (e) => {
  RATES[e.target.dataset.i][e.target.dataset.key] = Number(e.target.value);
  update();
});
$("print").addEventListener("click", () => window.print());

drawRates();
drawStructures();
