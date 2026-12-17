import { DAILY as RAW_DAILY, CARS, META } from "@/data/metrics";
import { TODAY } from "@/data/today";

/** 保留 1 位小数 */
export const round1 = (n) => Math.round((n || 0) * 10) / 10;

/**
 * 原始紧凑行 -> 对象
 * [date, car, tasks, drivingMin, firstStart, lastEnd, km, points, sdKm, sdPoints]
 * sdKm / sdPoints 为无图段口径（RS fusionRouteSegments 中 mapType=MAPLESS_WITH_SD_DATA）
 */
const HIST = RAW_DAILY.map(
  ([date, car, tasks, drivingMin, firstStart, lastEnd, km, points, sdKm, sdPoints]) => ({
    date,
    car,
    tasks,
    drivingMin,
    firstStart,
    lastEnd,
    km: km || 0,
    points: points || 0,
    sdKm: sdKm || 0,
    sdPoints: sdPoints || 0,
  }),
);

/** 今日实时数据（scripts/realtime.py 生成）：当天任务结束即可见，不等 T+1 */
export const REALTIME_META =
  TODAY && TODAY.date && Array.isArray(TODAY.rows) && TODAY.rows.length
    ? { date: TODAY.date, generatedAt: TODAY.generatedAt, activeCars: TODAY.rows.filter((r) => r.tasks > 0).length }
    : null;

const RT_ROWS = (REALTIME_META ? TODAY.rows : []).map((r) => ({
  date: TODAY.date,
  car: r.car,
  tasks: r.tasks || 0,
  allTasks: r.allTasks || 0,
  drivingMin: round1(r.drivingMin),
  firstStart: r.firstStart || 0,
  lastEnd: r.lastEnd || 0,
  km: round1(r.km),
  points: r.points || 0,
  sdKm: round1(r.sdKm),
  sdPoints: r.sdPoints || 0,
  realtime: true,
}));

/** 合并：同一天同一台车以实时行为准（T+1 后正式入库行会覆盖实时行） */
export const DAILY = (() => {
  if (!RT_ROWS.length) return HIST;
  // 实时只负责「今天」：历史日期一律以正式入库为准（否则实时万一拉挂了写 0，会把同一天的正数行盖掉）。
  const rtDate = TODAY.date;
  return [...HIST.filter((r) => r.date !== rtDate), ...RT_ROWS].sort((a, b) =>
    a.date === b.date ? a.car.localeCompare(b.car) : a.date.localeCompare(b.date),
  );
})();

/** 有数据的日期（倒序，首项为最新） */
export const AVAILABLE_DAYS = [...new Set(DAILY.map((r) => r.date))].sort().reverse();

/** 看板默认停留的日期：最近「有任务」的一天（早上还没发车时，不会一进来就是空表） */
export const DATA_END =
  AVAILABLE_DAYS.find((d) => DAILY.some((r) => r.date === d && r.tasks > 0)) ||
  AVAILABLE_DAYS[0] ||
  META.range.end;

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
    map.set(d, { date: d, minutes: 0, tasks: 0, active: 0, km: 0, points: 0, sdKm: 0, sdPoints: 0 }),
  );
  rows.forEach((r) => {
    const hit = map.get(r.date);
    if (!hit) return;
    hit.minutes += r.drivingMin || 0;
    hit.tasks += r.tasks || 0;
    hit.km += r.km || 0;
    hit.points += r.points || 0;
    hit.sdKm += r.sdKm || 0;
    hit.sdPoints += r.sdPoints || 0;
    hit.active += 1;
  });
  return [...map.values()].map((d) => ({
    ...d,
    hours: toHours(d.minutes),
    km: round1(d.km),
    sdKm: round1(d.sdKm),
  }));
};

/** 按车汇总 */
export const carSummary = (rows) => {
  const map = new Map();
  rows.forEach((r) => {
    const cur = map.get(r.car) || {
      car: r.car, minutes: 0, tasks: 0, days: 0, km: 0, points: 0, sdKm: 0, sdPoints: 0,
    };
    cur.minutes += r.drivingMin || 0;
    cur.tasks += r.tasks || 0;
    cur.km += r.km || 0;
    cur.points += r.points || 0;
    cur.sdKm += r.sdKm || 0;
    cur.sdPoints += r.sdPoints || 0;
    cur.days += 1;
    map.set(r.car, cur);
  });
  return [...map.values()]
    .map((c) => ({
      ...c,
      km: round1(c.km),
      sdKm: round1(c.sdKm),
      hours: toHours(c.minutes),
      avgHours: c.days ? toHours(c.minutes / c.days) : 0,
      avgKm: c.days ? round1(c.km / c.days) : 0,
      avgSdKm: c.days ? round1(c.sdKm / c.days) : 0,
      avgPoints: c.days ? round1(c.points / c.days) : 0,
      avgSdPoints: c.days ? round1(c.sdPoints / c.days) : 0,
      kmPerPoint: c.points ? round1(c.km / c.points) : 0,
      sdRatio: c.km ? round1((c.sdKm / c.km) * 100) : 0,
    }))
    .sort((a, b) => b.sdKm - a.sdKm);
};

/** 按指定指标排榜（metric: minutes / km / points / tasks） */
export const carRanking = (stats, metric = "km") =>
  [...stats].sort((a, b) => (b[metric] || 0) - (a[metric] || 0));

/** 计算某日期集合的 KPI */
export const kpiOf = (rows, totalCars) => {
  const minutes = rows.reduce((s, r) => s + (r.drivingMin || 0), 0);
  const tasks = rows.reduce((s, r) => s + (r.tasks || 0), 0);
  const km = rows.reduce((s, r) => s + (r.km || 0), 0);
  const points = rows.reduce((s, r) => s + (r.points || 0), 0);
  const sdKm = rows.reduce((s, r) => s + (r.sdKm || 0), 0);
  const sdPoints = rows.reduce((s, r) => s + (r.sdPoints || 0), 0);
  const active = new Set(rows.filter((r) => r.tasks > 0).map((r) => r.car)).size;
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
    sdKm: round1(sdKm),
    sdPoints,
    sdKmPerTask: tasks ? round1(sdKm / tasks) : 0,
    sdRatio: km ? round1((sdKm / km) * 100) : 0,
  };
};

/** 日期加减（返回 YYYY-MM-DD） */
export const shiftDate = (date, delta) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
};

/** 演示版深链：指向项目主页；完整版指向任务平台的任务列表 */
export const taskDetailUrl = () => "https://github.com/BettyJiang815/test-car-dashboard-demo";

/** 车辆管理页（演示版指向项目主页） */
export const TASK_HOME_URL = "https://github.com/BettyJiang815/test-car-dashboard-demo";

export { CARS, META };
