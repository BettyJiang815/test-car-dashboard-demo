import { DAILY as RAW_DAILY, CARS, META } from "@/data/metrics";

/** 原始紧凑行 [date, car, tasks, drivingMin, firstStart, lastEnd, km, points] -> 对象 */
export const DAILY = RAW_DAILY.map(
  ([date, car, tasks, drivingMin, firstStart, lastEnd, km, points]) => ({
    date,
    car,
    tasks,
    drivingMin,
    firstStart,
    lastEnd,
    km: km || 0,
    points: points || 0,
  }),
);

/** 保留 1 位小数 */
export const round1 = (n) => Math.round((n || 0) * 10) / 10;

/** 分钟 -> 小时（1 位小数） */
export const toHours = (min) => round1((min || 0) / 60);

/** 毫秒时间戳 -> HH:mm（东八区） */
export const fmtClock = (ms) => {
  if (!ms) return "--:--";
  const d = new Date(ms + 8 * 3600 * 1000);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
};

/** 2026-12-04 -> 12/04 */
export const fmtDay = (date) => date.slice(5).replace("-", "/");

/** 生成连续日期数组 */
export const dateRange = (start, end) => {
  const out = [];
  const s = new Date(`${start}T00:00:00Z`);
  const e = new Date(`${end}T00:00:00Z`);
  for (let d = s; d <= e; d = new Date(d.getTime() + 86400000)) {
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
};

/** 车辆静态信息（车型/城市/场地等），缺失字段兜底 */
export const carProfile = (name) => {
  const c = CARS.find((x) => x.name === name) || {};
  return {
    name,
    vin: c.vin || "",
    type: c.type || "-",
    city: c.city || "-",
    park: c.park || "-",
    plate: c.plate || "-",
    driver: c.driver || "-",
    purpose: c.purpose || "-",
    group: c.group || "-",
  };
};

export const ALL_DATES = dateRange(META.range.start, META.range.end);

/** 按日期汇总（缺勤天补 0）；dates 可传入筛选后的日期段 */
export const dailySeries = (rows, dates = ALL_DATES) => {
  const map = new Map();
  dates.forEach((d) =>
    map.set(d, { date: d, minutes: 0, tasks: 0, active: 0, km: 0, points: 0 }),
  );
  rows.forEach((r) => {
    const hit = map.get(r.date);
    if (!hit) return;
    hit.minutes += r.drivingMin || 0;
    hit.tasks += r.tasks || 0;
    hit.km += r.km || 0;
    hit.points += r.points || 0;
    hit.active += 1;
  });
  return [...map.values()].map((d) => ({
    ...d,
    hours: toHours(d.minutes),
    km: round1(d.km),
  }));
};

/** 按车汇总 */
export const carSummary = (rows) => {
  const map = new Map();
  rows.forEach((r) => {
    const cur = map.get(r.car) || { car: r.car, minutes: 0, tasks: 0, days: 0, km: 0, points: 0 };
    cur.minutes += r.drivingMin || 0;
    cur.tasks += r.tasks || 0;
    cur.km += r.km || 0;
    cur.points += r.points || 0;
    cur.days += 1;
    map.set(r.car, cur);
  });
  return [...map.values()]
    .map((c) => ({
      ...c,
      km: round1(c.km),
      hours: toHours(c.minutes),
      avgHours: c.days ? toHours(c.minutes / c.days) : 0,
      avgKm: c.days ? round1(c.km / c.days) : 0,
      avgPoints: c.days ? round1(c.points / c.days) : 0,
      kmPerPoint: c.points ? round1(c.km / c.points) : 0,
    }))
    .sort((a, b) => b.minutes - a.minutes);
};

/** 按指定指标排榜（metric: minutes / km / points / tasks） */
export const carRanking = (stats, metric = "km") =>
  [...stats].sort((a, b) => (b[metric] || 0) - (a[metric] || 0));

/** 车辆 × 日期 热力矩阵 */
export const heatMatrix = (rows, carNames, dates) => {
  const idx = new Map();
  rows.forEach((r) => idx.set(`${r.car}|${r.date}`, r));
  return carNames.map((car) => ({
    car,
    cells: dates.map((date) => {
      const r = idx.get(`${car}|${date}`);
      return {
        date,
        minutes: r ? r.drivingMin : 0,
        tasks: r ? r.tasks : 0,
        km: r ? r.km : 0,
        points: r ? r.points : 0,
        present: Boolean(r),
      };
    }),
    total: dates.reduce((sum, date) => sum + (idx.get(`${car}|${date}`)?.drivingMin || 0), 0),
    totalKm: round1(dates.reduce((sum, date) => sum + (idx.get(`${car}|${date}`)?.km || 0), 0)),
  }));
};

/** 热力色阶（分钟） */
export const heatColor = (minutes, max) => {
  if (!minutes) return "bg-slate-100 text-slate-300";
  const ratio = max ? minutes / max : 0;
  if (ratio > 0.75) return "bg-[#0F5132] text-white";
  if (ratio > 0.5) return "bg-[#1B8354] text-white";
  if (ratio > 0.3) return "bg-[#66C29A] text-[#08301F]";
  if (ratio > 0.15) return "bg-[#B7E4CD] text-[#08301F]";
  return "bg-[#E3F3EA] text-[#0F5132]";
};

/** 计算某日期集合的 KPI */
export const kpiOf = (rows, totalCars) => {
  const minutes = rows.reduce((s, r) => s + (r.drivingMin || 0), 0);
  const tasks = rows.reduce((s, r) => s + (r.tasks || 0), 0);
  const km = rows.reduce((s, r) => s + (r.km || 0), 0);
  const points = rows.reduce((s, r) => s + (r.points || 0), 0);
  const active = new Set(rows.map((r) => r.car)).size;
  return {
    active,
    totalCars,
    minutes,
    hours: toHours(minutes),
    tasks,
    km: round1(km),
    kmPerTask: tasks ? round1(km / tasks) : 0,
    points,
    pointsPerTask: tasks ? round1(points / tasks) : 0,
    kmPerPoint: points ? round1(km / points) : 0,
    avgHours: active ? toHours(minutes / active) : 0,
  };
};

/** 日期加减（返回 YYYY-MM-DD） */
export const shiftDate = (date, delta) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
};

/** Walle 驾驶任务列表链接（指定单日） */
// 演示版：深链指向项目主页，完整版指向 Walle 任务列表
export const walleTaskUrl = () => "https://github.com/BettyJiang815/test-car-dashboard-demo";

/** Walle 车辆管理页 */
export const WALLE_VEHICLE_URL = "https://github.com/BettyJiang815/test-car-dashboard-demo";

export { CARS, META };
