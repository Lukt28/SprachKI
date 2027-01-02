// Mobilität ohne Auto: was Bahn & Carsharing kosten gegen ein eigenes Auto.
// Alles liegt im Zustand des Widgets auf dem Gerät: nichts wird gesendet.
const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([key, s]) => [key, s.default]));

const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o, hidden: undefined })),
    quiet: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o, hidden: undefined })),
    round: (icon, label, action, args, o) => Button({ action, args, hidden: o?.hidden }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o, hidden: undefined })),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

const P = (light, dark) => ({ light, dark });
const S = system({ ground: P("#FFBFDC", "#3E162B"), well: P("#FFA3CF", "#53223B"), ink: P("#331123", "#FFECF4"), gray: P("#331123BF", "#FFECF4B8"), accent: P("#800953", "#FFA9D2"), muted: P("#331123B8", "#FFECF49E") });
const { t, second, main, quiet, round, hero, box, root, ink, accent, muted } = S;
const TRACK = { color: ink, opacity: 0.15 }, CAR = P("#331123A6", "#FFECF4A6");
const LEFT = { maxWidth: "infinity", frameAlign: "leading" }, MINE = { privacy: true };
const CHOICES = [200, 250, 300, 350, 400, 500, 600, 800].map(n => n + " € im Monat");

// Alle Zahlen aus Einstellungen und Tageslog
function numbers(ctx) {
  const set = settingsOf(ctx), zone = ctx.timeZone, today = dayOf(ctx.now, zone);
  const perMonth = parseInt(set.option, 10) || 350;
  const picked = set.date ? dayOf(set.date, zone) : NaN;
  const start = Number.isFinite(picked) ? picked : (ctx.state.since ?? today);
  const days = Math.max(0, today - start + 1), perDay = perMonth * 12 / 365.25;
  const log = ctx.state.days ?? {};
  let spent = 0;
  for (const k in log) if (+k >= start && +k <= today) spent += log[k];
  const car = perDay * days, p = partsOf(today);
  let thisMonth = 0;
  for (const k in log) { const q = partsOf(+k); if (q.year === p.year && q.month === p.month) thisMonth += log[k]; }
  return { perMonth, perDay, start, today, days, spent, car, saved: car - spent, thisMonth, log };
}
const euro = (ctx, v, cents) => new Intl.NumberFormat(ctx.locale, { style: "currency", currency: "EUR", maximumFractionDigits: cents ? 2 : 0, minimumFractionDigits: cents ? 2 : 0 }).format(v);
const monthsBack = (n, today) => { const p = partsOf(today); return Array.from({ length: n }, (_, i) => { let m = p.month - (n - 1 - i), y = p.year; while (m < 1) { m += 12; y--; } return { y, m }; }); };
const monthSums = (N, n) => monthsBack(n, N.today).map(({ y, m }) => { let s = 0; for (const k in N.log) { const q = partsOf(+k); if (q.year === y && q.month === m && +k >= N.start) s += N.log[k]; } return { x: formatOf("de-DE", { month: "short", timeZone: "UTC" }).format(new Date(dayAt(y, m, 1) * DAY)).replace(".", ""), y: s }; });

// Kopf: Ersparnis oder Mehrkosten
const top = (ctx, N, font = 34, label) => {
  const up = N.saved >= 0, v = euro(ctx, Math.abs(N.saved));
  return hero(label ?? (up ? "Ohne Auto gespart" : "Mehr als ein Auto"), v, v.length > 7 ? 28 : font, MINE);
};
// Zwei Gleise: Auto über Du
const rails = (ctx, N, w, gap = 4, plain = false, bh = 12) => {
  const max = Math.max(N.car, N.spent, 1);
  const rail = (label, value, share, fill) => VStack({ align: "leading", spacing: gap, width: w },
    HStack({ spacing: 6 }, second(label, 13, LEFT), plain ? null : t(euro(ctx, value), 13, "semibold", { monospacedDigit: true, fixedSize: true, ...MINE })),
    ZStack({ align: "leading", width: w, height: bh }, Capsule({ fill: TRACK, width: w, height: bh }), Capsule({ fill, width: Math.max(bh, share * w), height: bh, accentable: fill === accent, opacity: fill === accent ? 1 : 0.85, ...MINE })));
  return VStack({ align: "leading", spacing: 8, label: "Du gegen ein eigenes Auto" },
    rail("Eigenes Auto", N.car, N.car / max, accent), rail("Bahn & Co.", N.spent, N.spent / max, ink));
};
const buttons = (ctx, w) => HStack({ spacing: 8, width: w },
  quiet("+1 €", "add", { by: 1 }), main("+5 €", "add", { by: 5 }, { maxWidth: "infinity" }), quiet("+20 €", "add", { by: 20 }),
  round("arrow-bend-up-left", "Letzten Betrag zurücknehmen", "undo", {}, { hidden: !(ctx.state.undo ?? []).length }));
// Die Tage dieses Monats: jeder Tag ohne Auto ist ein voller Punkt
const daysBlock = (ctx, N, w, cols = 16) => {
  const p = partsOf(N.today), first = dayAt(p.year, p.month, 1), n = partsOf(dayAt(p.year, p.month + 1, 0)).n, cell = w / cols;
  const data = Array.from({ length: n }, (_, i) => { const d = first + i; return d >= N.start && d <= N.today ? 1 : 0; });
  return VStack({ align: "leading", spacing: 6, maxWidth: "infinity" },
    second("Tage ohne Auto: " + N.days + " · diesen Monat " + data.filter(Boolean).length + " von " + n, 13),
    Dots({ data, columns: cols, gap: 0.3, color: accent, today: N.today - first, width: w, height: Math.ceil(n / cols) * cell, label: "Tage ohne Auto in diesem Monat" }));
};
const since = (ctx, N) => "seit " + sayDay(N.start, ctx.locale, { day: "numeric", month: "short", year: "numeric" });
const history = (ctx, N, n, h) => {
  const data = monthSums(N, n);
  return data.some(d => d.y > 0)
    ? VStack({ align: "leading", spacing: 6, maxWidth: "infinity" }, second("Bahn & Co. pro Monat · Linie: Auto", 13),
        Chart({ type: "bar", data, color: accent, goal: N.perMonth, barRadius: 4, yAxis: false, axisColor: muted, height: h, maxWidth: "infinity", ...MINE }))
    : facts(ctx, N);
};
const facts = (ctx, N) => {
  const cell = (label, v) => VStack({ align: "leading", spacing: 4, maxWidth: "infinity" }, second(label, 13), t(euro(ctx, v, v < 100), 15, "semibold", MINE));
  return VStack({ align: "leading", spacing: 8, maxWidth: "infinity" }, second("Ein eigenes Auto kostet", 13),
    HStack({ spacing: 12, align: "top" }, cell("am Tag", N.perDay), cell("im Monat", N.perMonth), cell("im Jahr", N.perMonth * 12)));
};

widget = {
  layout: 2,
  settings: {
    option: { title: "Eigenes Auto kostet", type: "list", choices: CHOICES, default: "350 € im Monat" },
    date: { title: "Ohne Auto seit", type: "date", default: null },
  },
  initialState: { since: null, days: {}, undo: [] },
  refreshMinutes: 720,
  async load(ctx) { if (ctx.state.since == null) ctx.state.since = dayOf(ctx.now, ctx.timeZone); },
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    async add(ctx, args) {
      const by = Number(args?.by) || 0, d = dayOf(ctx.now, ctx.timeZone);
      if (ctx.state.since == null) ctx.state.since = d;
      const days = ctx.state.days ?? (ctx.state.days = {});
      days[d] = Math.round(((days[d] ?? 0) + by) * 100) / 100;
      ctx.state.undo = [...(ctx.state.undo ?? []), [d, by]].slice(-20);
    },
    async undo(ctx) {
      const last = (ctx.state.undo ?? []).pop();
      if (!last) return;
      const [d, by] = last, days = ctx.state.days ?? {};
      days[d] = Math.round(((days[d] ?? 0) - by) * 100) / 100;
      if (days[d] <= 0) delete days[d];
    },
  },
  render(ctx) {
    const N = numbers(ctx), f = ctx.family, W = ctx.width, H = ctx.height, col = { ...root, align: "leading", spacing: 0 };
    if (f === "small") return VStack(col,
      top(ctx, N, 28, "Ohne Auto"),
      second(N.saved >= 0 ? "gespart" : "mehr bezahlt", 15, { margin: { top: 2 } }),
      Spacer({ minLength: 8 }),
      HStack({ spacing: 8 }, main("+5 €", "add", { by: 5 }, { maxWidth: "infinity", height: 36 }), round("arrow-bend-up-left", "Letzten Betrag zurücknehmen", "undo", {}, { hidden: !(ctx.state.undo ?? []).length })));
    if (f === "medium") { const rw = W - 40 - 156, undo = round("arrow-bend-up-left", "Letzten Betrag zurücknehmen", "undo", {}, { hidden: !(ctx.state.undo ?? []).length });
      return HStack({ ...col, spacing: 16, align: "top" },
        VStack({ align: "leading", spacing: 0, width: 140, maxHeight: "infinity" }, top(ctx, N, 34, N.saved >= 0 ? "Gespart" : "Mehr bezahlt"), Spacer({ minLength: 8 }),
          HStack({ spacing: 8 }, main("+5 €", "add", { by: 5 }, { maxWidth: "infinity" }), undo)),
        VStack({ align: "leading", spacing: 0, width: rw, maxHeight: "infinity" }, rails(ctx, N, rw, 4, true, 16), Spacer({ minLength: 8 }),
          HStack({ spacing: 8 }, quiet("+1 €", "add", { by: 1 }, { maxWidth: "infinity" }), quiet("+20 €", "add", { by: 20 }, { maxWidth: "infinity" })))); }
    if (f === "extraWide") {
      const cw = (W - 40 - 32) / 2;
      return HStack({ ...root, spacing: 32, align: "top", padding: { horizontal: 4, vertical: 4 } },
        VStack({ align: "leading", spacing: 16, width: cw, maxHeight: "infinity" }, top(ctx, N), second(since(ctx, N), 15), rails(ctx, N, cw), Spacer({ minLength: 0 }), buttons(ctx, cw)),
        VStack({ align: "leading", spacing: 16, width: cw, maxHeight: "infinity" }, monthSums(N, 6).some(d => d.y > 0) ? history(ctx, N, 12, 110) : null, facts(ctx, N), daysBlock(ctx, N, cw), Spacer({ minLength: 0 })));
    }
    const xl = f === "extraLarge";
    return VStack(col,
      top(ctx, N, xl ? 48 : 34),
      second(since(ctx, N) + " · diesen Monat " + euro(ctx, N.thisMonth), 15, { margin: { top: 4 }, minScale: 0.8, ...MINE }),
      VStack({ margin: { top: 16 } }, rails(ctx, N, W - 40)),
      VStack({ margin: { top: 16 }, maxWidth: "infinity", height: xl ? 106 : 86, frameAlign: "topLeading" }, history(ctx, N, xl ? 12 : 6, xl ? 84 : 64)),
      xl ? VStack({ margin: { top: 16 }, maxWidth: "infinity" }, daysBlock(ctx, N, W - 40, 11)) : null,
      Spacer({ minLength: 8 }),
      buttons(ctx, W - 40));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => VStack({ spacing: 0 }, Icon("train", { font: 17 }), Text(euro(ctx, numbers(ctx).saved), { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6, privacy: true })),
    rectangular: ctx => { const N = numbers(ctx); return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      Text("Ohne Auto", { font: 15, weight: "semibold", lineLimit: 1 }),
      Text((N.saved >= 0 ? euro(ctx, N.saved) + " gespart" : euro(ctx, -N.saved) + " mehr"), { font: 15, lineLimit: 1, minScale: 0.6, privacy: true }),
      Text("Diesen Monat " + euro(ctx, N.thisMonth), { font: 15, lineLimit: 1, minScale: 0.6, color: "secondary", privacy: true })); },
    inline: ctx => { const N = numbers(ctx); return Text(N.saved >= 0 ? euro(ctx, N.saved) + " ohne Auto gespart" : euro(ctx, -N.saved) + " mehr als Auto", { lineLimit: 1, minScale: 0.6, privacy: true }); },
  },
  control: ctx => ({ title: "+5 € Fahrt", value: "Monat " + euro(ctx, numbers(ctx).thisMonth), icon: "coins", action: "add", args: { by: 5 }, privacy: true }),
};
