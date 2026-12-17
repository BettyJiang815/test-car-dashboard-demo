import { useMemo, useState } from "react";
import {
  Activity,
  CalendarDays,
  CarFront,
  ChevronDown,
  Clock3,
  ExternalLink,
  Gauge,
  Info,
  MapPin,
  Route,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  AVAILABLE_DAYS,
  CARS,
  DAILY,
  DATA_END,
  META,
  REALTIME_META,
  carProfile,
  carRanking,
  carSummary,
  dailySeries,
  dateRange,
  shiftDate,
  fmtClock,
  fmtDay,
  kpiOf,
  toHours,
  taskDetailUrl,
  TASK_HOME_URL,
} from "@/lib/board";

const MAIN = "#1B8354";
const MUTED = "#94A3B8";
const BLUE = "#2E6BE6";
const AMBER = "#B45309";

/** 排名维度：排序用 k，展示用 of() */
const RANK_METRICS = [
  { k: "minutes", t: "时长", unit: "h", color: MAIN, of: (c) => c.hours },
  { k: "km", t: "里程", unit: "km", color: BLUE, of: (c) => c.km },
  { k: "points", t: "点位", unit: "个", color: AMBER, of: (c) => c.points },
];

/** 日期快捷选择 */
const DATE_SHORTCUTS = [
  { k: "d7", t: "近 7 天", days: 7 },
  { k: "d14", t: "近 14 天", days: 14 },
  { k: "all", t: "全部", days: 0 },
];

const cityList = [...new Set(CARS.map((c) => c.city).filter((c) => c && c !== "-"))];
const typeList = [...new Set(CARS.map((c) => c.type))];

const SectionTitle = ({ icon: Icon, title, desc, right }) => (
  <div className="flex items-end justify-between gap-3 mb-4">
    <div className="flex items-center gap-2.5">
      <span className="grid place-items-center h-8 w-8 rounded-lg bg-[#EEF6F2] text-[#1B8354]">
        <Icon className="h-4 w-4" />
      </span>
      <div>
        <h2 className="text-[15px] font-semibold tracking-tight text-slate-900">{title}</h2>
        {desc ? <p className="text-xs text-slate-500 mt-0.5">{desc}</p> : null}
      </div>
    </div>
    {right}
  </div>
);

/** 原生下拉筛选：点开即选 */
const SelectFilter = ({ label, value, onChange, options, accent }) => (
  <label className="relative inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 pl-3 pr-6 py-1.5 text-xs hover:border-slate-300 transition-colors">
    <span className="text-slate-400">{label}</span>
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        "appearance-none bg-transparent outline-none cursor-pointer font-medium",
        accent ? "text-[#1B8354]" : "text-slate-700",
      )}
    >
      {options.map((o) => (
        <option key={o.k} value={o.k}>
          {o.t}
        </option>
      ))}
    </select>
    <ChevronDown className="pointer-events-none absolute right-1.5 h-3.5 w-3.5 text-slate-400" />
  </label>
);

const KpiCard = ({ icon: Icon, label, value, unit, sub, accent }) => (
  <Card className="border-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] rounded-2xl p-4 bg-white hover:shadow-md transition-shadow">
    <div className="flex items-center gap-2 text-xs text-slate-500">
      <span
        className={cn(
          "grid place-items-center h-6 w-6 rounded-md",
          accent ? "bg-[#EAF2FF] text-[#2E6BE6]" : "bg-[#EEF6F2] text-[#1B8354]",
        )}
      >
        <Icon className="h-3.5 w-3.5" />
      </span>
      <span className="truncate">{label}</span>
    </div>
    <div className="mt-2.5 flex items-end gap-1">
      <span className="text-[28px] leading-none font-semibold tracking-tight text-slate-900 tabular-nums">{value}</span>
      {unit ? <span className="text-xs text-slate-500 mb-1">{unit}</span> : null}
    </div>
    {sub ? <div className="mt-1.5 text-[11px] text-slate-400">{sub}</div> : null}
  </Card>
);

const MetricPanel = ({ icon: Icon, title, desc, series, dataKey, unit, color, total, stats, link, scope }) => (
  <Card className="rounded-2xl border-slate-200/80 bg-white p-5">
    <SectionTitle
      icon={Icon}
      title={title}
      desc={desc}
      right={
        <div className="flex items-center gap-2.5">
          {scope ? (
            <span
              title={scope.title}
              className="inline-flex items-center gap-1 max-w-[220px] truncate rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-500"
            >
              <CarFront className="h-2.5 w-2.5 shrink-0" />
              <span className="truncate">{scope.text}</span>
            </span>
          ) : null}
          {link ? (
            <a
              href={link.href}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 rounded-md bg-[#EEF6F2] px-1.5 py-0.5 text-[11px] font-medium text-[#1B8354] hover:bg-[#DCEFE5]"
            >
              {link.text}
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
          ) : null}
        </div>
      }
    />
    <div className="h-[150px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={series} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EEF0F3" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={fmtDay}
            tick={{ fontSize: 10, fill: MUTED }}
            axisLine={false}
            tickLine={false}
            interval={2}
          />
          <YAxis tick={{ fontSize: 10, fill: MUTED }} axisLine={false} tickLine={false} />
          <Tooltip content={<ChartTip unit={unit} />} cursor={{ fill: "rgba(15,23,42,0.04)" }} />
          <Bar dataKey={dataKey} name={title} fill={color} radius={[3, 3, 0, 0]} maxBarSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
    <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-4 gap-2">
      {total ? (
        <div className="text-center">
          <div className="text-[10px] text-slate-400">累计</div>
          <div className="text-sm font-semibold tabular-nums text-slate-800 mt-0.5">{total}</div>
        </div>
      ) : null}
      {stats.map((s) => (
        <div key={s.label} className="text-center">
          <div className="text-[10px] text-slate-400">{s.label}</div>
          <div className="text-sm font-semibold tabular-nums text-slate-800 mt-0.5">{s.value}</div>
        </div>
      ))}
    </div>
  </Card>
);

const ChartTip = ({ active, payload, label, unit }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-lg">
      <div className="text-[11px] text-slate-500 mb-1">{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="flex items-center gap-2 text-xs text-slate-700">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.fill }} />
          <span>{p.name}</span>
          <span className="font-semibold tabular-nums">
            {p.value}
            {unit}
          </span>
        </div>
      ))}
    </div>
  );
};

const Index = () => {
  const [typeFilter, setTypeFilter] = useState("all");
  const [cityFilter, setCityFilter] = useState("all");
  const [carFilter, setCarFilter] = useState("all");
  const [rankMetric, setRankMetric] = useState("minutes");
  const [startDate, setStartDate] = useState(DATA_END);
  const [endDate, setEndDate] = useState(DATA_END);

  const scopeCars = useMemo(
    () =>
      CARS.filter(
        (c) =>
          (typeFilter === "all" || c.type === typeFilter) &&
          (cityFilter === "all" || c.city === cityFilter),
      ),
    [typeFilter, cityFilter],
  );

  const activeCar = scopeCars.some((c) => c.name === carFilter) ? carFilter : "all";
  const visibleCars = useMemo(
    () => scopeCars.filter((c) => activeCar === "all" || c.name === activeCar).map((c) => c.name),
    [scopeCars, activeCar],
  );

  const viewDates = useMemo(() => dateRange(startDate, endDate), [startDate, endDate]);
  const spanDays = viewDates.length;

  // 图表口径范围：说清楚当前统计的是哪几台车
  const scope = useMemo(() => {
    const n = visibleCars.length;
    const tags = [];
    if (typeFilter !== "all") tags.push(typeFilter);
    if (cityFilter !== "all") tags.push(cityFilter);
    const full = `共 ${n} 台：${visibleCars.join("、")}`;
    if (n === 0) return { text: "无匹配车辆", title: "当前筛选下没有车辆" };
    if (n >= CARS.length) return { text: `全部 ${n} 台车`, title: full };
    if (n === 1) return { text: visibleCars[0], title: full };
    if (n <= 3) return { text: visibleCars.join("、"), title: full };
    return { text: `${tags.length ? `${tags.join(" · ")} · ` : ""}${n} 台车`, title: full };
  }, [visibleCars, typeFilter, cityFilter]);

  // 车型 / 城市选项互相收敛，避免选出「某车型 + 无该车型的城市」这类空组合
  const typeOptions = useMemo(
    () => typeList.filter((t) => cityFilter === "all" || CARS.some((c) => c.type === t && c.city === cityFilter)),
    [cityFilter],
  );
  const cityOptions = useMemo(
    () => cityList.filter((c) => typeFilter === "all" || CARS.some((x) => x.city === c && x.type === typeFilter)),
    [typeFilter],
  );

  const rows = useMemo(
    () => DAILY.filter((r) => visibleCars.includes(r.car) && r.date >= startDate && r.date <= endDate),
    [visibleCars, startDate, endDate],
  );
  const lastDate = endDate;
  const prevDate = spanDays > 1 ? viewDates[spanDays - 2] : null;
  const hasPrev = Boolean(prevDate);

  const todayRows = rows.filter((r) => r.date === lastDate);
  const todayKpi = kpiOf(todayRows, visibleCars.length);
  // 当日无任务的车：KPI 卡片上直接点名，不要只给个数
  const idleCars = visibleCars.filter((c) => !todayRows.some((r) => r.car === c && r.tasks > 0));
  // 有任务记录但无行驶路由（如事故处理等非行车任务）的条数：不计入趟数，但点名时提醒一句，避免看着像漏数据
  const nonDrivingTasks = (car) => {
    const r = todayRows.find((x) => x.car === car);
    return r ? Math.max(0, (r.allTasks || 0) - (r.tasks || 0)) : 0;
  };
  const prevKpi = kpiOf(prevDate ? rows.filter((r) => r.date === prevDate) : [], visibleCars.length);
  const allKpi = kpiOf(rows, visibleCars.length);

  const series = useMemo(() => dailySeries(rows, viewDates), [rows, viewDates]);
  const activeDays = useMemo(() => series.filter((d) => d.active > 0).length || 1, [series]);
  const carStats = useMemo(() => carSummary(rows), [rows]);
  const fleetRows = useMemo(
    () =>
      visibleCars.map((name) => {
        const s = carStats.find((c) => c.car === name);
        const p = carProfile(name);
        return {
          car: name,
          type: p.type,
          city: p.city,
          park: p.park,
          sdKm: s ? s.sdKm : 0,
          sdPoints: s ? s.sdPoints : 0,
          tasks: s ? s.tasks : 0,
          hours: s ? s.hours : 0,
          minutes: s ? s.minutes : 0,
          days: s ? s.days : 0,
          avgSdKm: s ? s.avgSdKm : 0,
          km: s ? s.km : 0,
          sdRatio: s ? s.sdRatio : 0,
        };
      }),
    [visibleCars, carStats],
  );
  const fleetTotal = useMemo(
    () =>
      fleetRows.reduce(
        (a, c) => ({
          sdKm: Math.round((a.sdKm + c.sdKm) * 10) / 10,
          sdPoints: a.sdPoints + c.sdPoints,
          tasks: a.tasks + c.tasks,
          hours: Math.round((a.hours + c.hours) * 10) / 10,
          km: Math.round((a.km + c.km) * 10) / 10,
        }),
        { sdKm: 0, sdPoints: 0, tasks: 0, hours: 0, km: 0 },
      ),
    [fleetRows],
  );

  const barData = carRanking(carStats, rankMetric).map((c) => ({ ...c, label: c.car }));
  const singleVin = visibleCars.length === 1 ? carProfile(visibleCars[0]).vin : "";
  const sourceLink = singleVin
    ? { href: taskDetailUrl(singleVin, lastDate), text: "项目主页" }
    : { href: TASK_HOME_URL, text: "项目主页" };

  const totalHours = toHours(rows.reduce((s, r) => s + (r.drivingMin || 0), 0));
  const deltaHours = toHours(todayKpi.minutes - prevKpi.minutes);
  const deltaTasks = todayKpi.tasks - prevKpi.tasks;
  const deltaPoints = todayKpi.points - prevKpi.points;
  const round1 = (n) => Math.round((n || 0) * 10) / 10;

  const detailRows = [...rows].sort((a, b) => (a.date === b.date ? a.car.localeCompare(b.car) : b.date.localeCompare(a.date)));
  const isRealtime = Boolean(REALTIME_META && endDate === REALTIME_META.date);

  return (
    <div className="min-h-screen bg-[#F5F6F8] text-slate-900">
      <div className="mx-auto max-w-[1360px] px-6 py-7">
        {/* 顶部 */}
        <header className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="grid place-items-center h-9 w-9 rounded-xl bg-[#0F172A] text-[#FFD100]">
                <CarFront className="h-5 w-5" />
              </span>
              <div>
                <h1 className="text-[22px] font-semibold tracking-tight leading-tight">测试车运行看板</h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  {CARS.length} 台测试车 · 运行时长 / 里程 / 点位每日统计
                </p>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <label
              title="按日切换：选哪一天，看板就展示那一天的车辆数据"
              className="relative inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white border border-slate-200 pl-3 pr-7 py-1.5 hover:border-slate-300 transition-colors"
            >
              <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
              <span className="text-slate-400">查看</span>
              <select
                value={endDate}
                onChange={(e) => {
                  if (!e.target.value) return;
                  setStartDate(e.target.value);
                  setEndDate(e.target.value);
                }}
                className="appearance-none bg-transparent outline-none cursor-pointer font-semibold text-slate-800 tabular-nums"
              >
                {AVAILABLE_DAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                    {REALTIME_META && d === REALTIME_META.date ? "（今日实时）" : ""}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-slate-400" />
            </label>

            {isRealtime ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF6F2] border border-[#CFE8DB] px-3 py-1.5 text-[#1B8354]">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#12B76A] opacity-70" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#12B76A]" />
                </span>
                实时 · 截至 {REALTIME_META.generatedAt.slice(11, 19)}
              </span>
            ) : (
              <span
                title={`数据按天从运单与路由记录入库。最新有任务日 ${META.range.end}。`}
                className="inline-flex cursor-help items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1.5"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#12B76A]" />
                数据入库至 {META.hiveThrough || META.range.end}
                <span className="text-slate-300">·</span>
                更新 {META.generatedAt.slice(5, 16)}
              </span>
            )}
          </div>
        </header>

        {/* KPI */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5 mb-3.5">
          <KpiCard
            icon={CarFront}
            label={`${fmtDay(lastDate)} 出车车辆`}
            value={`${todayKpi.active}`}
            unit={`/ ${todayKpi.totalCars} 台`}
            sub={
              todayKpi.active === todayKpi.totalCars ? (
                "全部在线"
              ) : (
                <span className="block leading-snug" title={`${idleCars.length} 台当日无任务：${idleCars.join("、")}`}>
                  {idleCars.length} 台无任务：
                  <span className="inline-flex flex-wrap gap-x-0.5 align-bottom">
                    {idleCars.map((c, i) => (
                      <span key={c} className="whitespace-nowrap">
                        {c}
                        {nonDrivingTasks(c) > 0 ? `（另有 ${nonDrivingTasks(c)} 条非行车任务）` : ""}
                        {i < idleCars.length - 1 ? "、" : ""}
                      </span>
                    ))}
                  </span>
                </span>
              )
            }
          />
          <KpiCard
            icon={Clock3}
            label={`${fmtDay(lastDate)} 运行时长`}
            value={todayKpi.hours}
            unit="h"
            sub={hasPrev ? `较前一日 ${deltaHours >= 0 ? "+" : ""}${deltaHours} h` : `${spanDays} 天内无对比日`}
          />
          <KpiCard
            icon={Route}
            label={`${fmtDay(lastDate)} 无图里程`}
            value={todayKpi.sdKm}
            unit="km"
            accent
            sub={`占全部 ${todayKpi.sdRatio}% · 趟均 ${todayKpi.sdKmPerTask} km`}
          />
          <KpiCard
            icon={MapPin}
            label={`${fmtDay(lastDate)} 无图点位`}
            value={todayKpi.sdPoints}
            unit="个"
            accent
            sub={hasPrev ? `较前一日 ${todayKpi.sdPoints - prevKpi.sdPoints >= 0 ? "+" : ""}${todayKpi.sdPoints - prevKpi.sdPoints} 个` : `${spanDays} 天内无对比日`}
          />
          <KpiCard
            icon={Activity}
            label={`${fmtDay(lastDate)} 任务数`}
            value={todayKpi.tasks}
            unit="趟"
            sub={hasPrev ? `较前一日 ${deltaTasks >= 0 ? "+" : ""}${deltaTasks} 趟` : `${spanDays} 天内无对比日`}
          />
        </div>

        {/* 口径说明：把「平台回传通知」与「看板数据」分开，避免误判为看板故障 */}
        <p className="mb-4 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-400">
          <Info className="mt-0.5 h-3 w-3 shrink-0" />
          <span>
            {isRealtime
              ? `${REALTIME_META.generatedAt.slice(5, 19)} 实时拉取：任务一结束即可看到里程与点位，不必等 T+1（口径与正式入库数据完全一致）。次日入库后会以正式数据覆盖同一行。`
              : `数据按天从运单与路由记录入库（T+1），最新 ${META.range.end}${
                  META.hiveThrough && META.hiveThrough > META.range.end
                    ? `（已入库至 ${META.hiveThrough}，该批车当日无任务，看板停在上一个有任务日）`
                    : ""
                }。平台「快速上传任务上传失败 / 车端文件不存在」属车端训练数据回传通知，不计入本看板，也不会影响下方任何数值。`}
          </span>
        </p>

        {/* 车辆汇总表：一眼看全 */}
        <Card className="rounded-2xl border-slate-200/80 bg-white overflow-hidden mb-6">
          <div className="p-5 pb-3.5">
            <SectionTitle
              icon={Gauge}
              title="车辆汇总"
              desc={`${spanDays} 天累计 · 按车号列出，无图口径`}
              right={
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#F8FAFC] border border-slate-200 px-2.5 py-1.5">
                    <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="date"
                      value={startDate}
                      min={META.range.start}
                      max={endDate}
                      onChange={(e) => e.target.value && setStartDate(e.target.value)}
                      className="bg-transparent outline-none text-xs text-slate-700 tabular-nums"
                    />
                    <span className="text-slate-300">~</span>
                    <input
                      type="date"
                      value={endDate}
                      min={startDate}
                      max={META.range.end}
                      onChange={(e) => e.target.value && setEndDate(e.target.value)}
                      className="bg-transparent outline-none text-xs text-slate-700 tabular-nums"
                    />
                  </div>
                  <div className="inline-flex items-center gap-0.5 rounded-xl bg-[#F8FAFC] border border-slate-200 p-0.5">
                    {DATE_SHORTCUTS.map((s) => (
                      <button
                        key={s.k}
                        onClick={() => {
                          setEndDate(META.range.end);
                          setStartDate(s.days ? shiftDate(META.range.end, -(s.days - 1)) : META.range.start);
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] text-slate-600 hover:bg-white"
                      >
                        {s.t}
                      </button>
                    ))}
                  </div>
                </div>
              }
            />
            <div className="flex flex-wrap items-center gap-2">
              <SelectFilter
                label="车型"
                value={typeFilter}
                onChange={setTypeFilter}
                options={[{ k: "all", t: "全部" }, ...typeOptions.map((t) => ({ k: t, t }))]}
              />
              <SelectFilter
                label="城市"
                value={cityFilter}
                onChange={setCityFilter}
                options={[{ k: "all", t: "全部" }, ...cityOptions.map((c) => ({ k: c, t: c }))]}
              />
              <SelectFilter
                label="车号"
                value={activeCar}
                onChange={setCarFilter}
                options={[{ k: "all", t: "全部" }, ...scopeCars.map((c) => ({ k: c.name, t: c.name }))]}
                accent
              />
              <span className="ml-auto text-xs text-slate-400">
                {visibleCars.length} 台车 · {spanDays} 天 · 合计 {fleetTotal.sdKm} km / {fleetTotal.sdPoints} 点
              </span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[124px] whitespace-nowrap">车号</TableHead>
                  <TableHead className="w-[70px]">车型</TableHead>
                  <TableHead className="w-[80px]">城市</TableHead>
                  <TableHead className="text-right">无图里程</TableHead>
                  <TableHead className="text-right">无图点位</TableHead>
                  <TableHead className="text-right">无图占比</TableHead>
                  <TableHead className="text-right">任务数</TableHead>
                  <TableHead className="text-right">运行时长</TableHead>
                  <TableHead className="text-right">全部里程</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fleetRows.map((c) => (
                  <TableRow key={c.car} className="hover:bg-[#F8FBF9]">
                    <TableCell className="font-medium text-slate-800 whitespace-nowrap">{c.car}</TableCell>
                    <TableCell className="text-slate-500">{c.type}</TableCell>
                    <TableCell className="text-slate-500">{c.city}</TableCell>
                    <TableCell className="text-right tabular-nums font-semibold text-slate-800">
                      {c.sdKm ? `${c.sdKm} km` : <span className="text-slate-300">—</span>}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-slate-700">
                      {c.sdPoints || <span className="text-slate-300">—</span>}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-slate-500">{c.sdRatio}%</TableCell>
                    <TableCell className="text-right tabular-nums text-slate-600">{c.tasks}</TableCell>
                    <TableCell className="text-right tabular-nums text-slate-600">
                      {c.minutes > 0 && c.hours < 0.1 ? "<0.1" : c.hours} h
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-slate-400">{c.km} km</TableCell>
                  </TableRow>
                ))}
                {fleetRows.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={9} className="text-center text-xs text-slate-400 py-10">
                      当前筛选下没有车辆，请调整车型 / 城市 / 车号
                    </TableCell>
                  </TableRow>
                ) : null}
                <TableRow className="bg-[#F5F6F8] hover:bg-[#F5F6F8] font-medium">
                  <TableCell className="text-slate-700">合计</TableCell>
                  <TableCell />
                  <TableCell />
                  <TableCell className="text-right tabular-nums text-slate-900">{fleetTotal.sdKm} km</TableCell>
                  <TableCell className="text-right tabular-nums text-slate-900">{fleetTotal.sdPoints}</TableCell>
                  <TableCell className="text-right tabular-nums text-slate-500">
                    {fleetTotal.km ? round1((fleetTotal.sdKm / fleetTotal.km) * 100) : 0}%
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-slate-700">{fleetTotal.tasks}</TableCell>
                  <TableCell className="text-right tabular-nums text-slate-700">{fleetTotal.hours} h</TableCell>
                  <TableCell className="text-right tabular-nums text-slate-500">{fleetTotal.km} km</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </Card>

        {/* 里程 / 点位趋势 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 mb-6">
          <MetricPanel
            icon={Route}
            title="每日无图里程"
            desc="MAPLESS_WITH_SD_DATA 段折线长度合计"
            series={series}
            dataKey="sdKm"
            unit=" km"
            color={BLUE}
            scope={scope}
            total={`${allKpi.sdKm} km`}
            stats={[
              { label: "日均", value: `${round1(allKpi.sdKm / activeDays)} km` },
              { label: "趟均", value: `${allKpi.sdKmPerTask} km` },
              { label: "占全部", value: `${allKpi.sdRatio}%` },
            ]}
            link={sourceLink}
          />
          <MetricPanel
            icon={MapPin}
            title="每日无图点位"
            desc="终点落无图段的去重站点（按车按天）"
            series={series}
            dataKey="sdPoints"
            unit=" 个"
            color={MAIN}
            scope={scope}
            total={`${allKpi.sdPoints} 个`}
            stats={[
              { label: "日均", value: `${round1(allKpi.sdPoints / activeDays)} 个` },
              { label: "车均", value: `${visibleCars.length ? round1(allKpi.sdPoints / visibleCars.length) : 0} 个` },
              { label: "单日峰值", value: `${Math.max(...series.map((d) => d.sdPoints))} 个` },
            ]}
            link={sourceLink}
          />
        </div>

        <Tabs defaultValue="overview" className="space-y-5">
          <TabsList className="bg-white border border-slate-200 rounded-xl p-1 h-auto">
            <TabsTrigger value="overview" className="text-xs rounded-lg px-4 py-1.5 data-[state=active]:bg-[#0F172A] data-[state=active]:text-white">
              运行总览
            </TabsTrigger>
            <TabsTrigger value="detail" className="text-xs rounded-lg px-4 py-1.5 data-[state=active]:bg-[#0F172A] data-[state=active]:text-white">
              每日明细
            </TabsTrigger>
            <TabsTrigger value="fleet" className="text-xs rounded-lg px-4 py-1.5 data-[state=active]:bg-[#0F172A] data-[state=active]:text-white">
              车辆资源
            </TabsTrigger>
          </TabsList>

          {/* 总览 */}
          <TabsContent value="overview" className="space-y-4 mt-0">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <Card className="lg:col-span-2 rounded-2xl border-slate-200/80 p-5 bg-white">
                <SectionTitle
                  icon={TrendingUp}
                  title="每日运行时长趋势"
                  desc="筛选范围内合计，单位：小时"
                  right={
                    <div className="flex items-center gap-2.5">
                      <span
                        title={scope.title}
                        className="inline-flex items-center gap-1 max-w-[220px] truncate rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-500"
                      >
                        <CarFront className="h-2.5 w-2.5 shrink-0" />
                        <span className="truncate">{scope.text}</span>
                      </span>
                      <span className="text-xs text-slate-400 tabular-nums">
                        累计 {totalHours} h · 日均 {toHours(allKpi.minutes / spanDays)} h
                      </span>
                    </div>
                  }
                />
                <div className="h-[248px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={series} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                      <defs>
                        <linearGradient id="gHours" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={MAIN} stopOpacity={0.24} />
                          <stop offset="100%" stopColor={MAIN} stopOpacity={0.01} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EEF0F3" vertical={false} />
                      <XAxis
                        dataKey="date"
                        tickFormatter={fmtDay}
                        tick={{ fontSize: 11, fill: MUTED }}
                        axisLine={false}
                        tickLine={false}
                        interval={1}
                      />
                      <YAxis tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTip unit="h" />} labelFormatter={(v) => v} />
                      <Area
                        type="monotone"
                        dataKey="hours"
                        name="运行时长"
                        stroke={MAIN}
                        strokeWidth={2}
                        fill="url(#gHours)"
                        dot={false}
                        activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff" }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="rounded-2xl border-slate-200/80 p-5 bg-white">
                <SectionTitle
                  icon={Gauge}
                  title="车辆排名"
                  desc={`近 ${spanDays} 天累计`}
                  right={
                    <div className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5">
                      {RANK_METRICS.map((m) => (
                        <button
                          key={m.k}
                          onClick={() => setRankMetric(m.k)}
                          className={cn(
                            "px-2 py-1 rounded-md text-[10px] font-medium transition-colors",
                            rankMetric === m.k ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700",
                          )}
                        >
                          {m.t}
                        </button>
                      ))}
                    </div>
                  }
                />
                <div className="space-y-2.5 max-h-[248px] overflow-y-auto pr-1">
                  {barData.slice(0, 10).map((c, i) => {
                    const meta = RANK_METRICS.find((m) => m.k === rankMetric);
                    const val = meta.of(c);
                    const max = Math.max(1, ...barData.map((b) => meta.of(b)));
                    return (
                      <div key={c.car}>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="flex items-center gap-2">
                            <span className="w-4 text-[10px] text-slate-400 tabular-nums">{i + 1}</span>
                            <span className="font-medium text-slate-700">{c.car}</span>
                            <span className="text-[10px] text-slate-400">{carProfile(c.car).city}</span>
                          </span>
                          <span className="tabular-nums text-slate-600">
                            {val} {meta.unit} · {c.days} 天
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${Math.max(3, (val / max) * 100)}%`, background: meta.color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>

          </TabsContent>

          {/* 明细 */}
          <TabsContent value="detail" className="mt-0">
            <Card className="rounded-2xl border-slate-200/80 bg-white overflow-hidden">
              <div className="p-5 pb-3">
                <SectionTitle
                  icon={Activity}
                  title="每日运行明细"
                  desc="按日期倒序；空白天数不出现在表中"
                  right={<span className="text-xs text-slate-400">{detailRows.length} 条记录</span>}
                />
              </div>
              <div className="max-h-[620px] overflow-y-auto">
                <Table>
                  <TableHeader className="sticky top-0 bg-white z-10">
                    <TableRow className="hover:bg-white">
                      <TableHead className="text-xs">日期</TableHead>
                      <TableHead className="text-xs">车号</TableHead>
                      <TableHead className="text-xs">车型</TableHead>
                      <TableHead className="text-xs">城市</TableHead>
                      <TableHead className="text-xs text-right">任务数</TableHead>
                      <TableHead className="text-xs text-right">运行时长</TableHead>
                      <TableHead className="text-xs text-right">无图里程</TableHead>
                      <TableHead className="text-xs text-right">无图点位</TableHead>
                      <TableHead className="text-xs text-right">全部里程</TableHead>
                      <TableHead className="text-xs text-right">首班</TableHead>
                      <TableHead className="text-xs text-right">末班</TableHead>
                      <TableHead className="text-xs text-right">核查</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detailRows.map((r) => {
                      const p = carProfile(r.car);
                      return (
                        <TableRow key={`${r.date}-${r.car}`} className="hover:bg-slate-50/70">
                          <TableCell className="text-xs tabular-nums">
                            <a
                              href={taskDetailUrl(p.vin, r.date)}
                              target="_blank"
                              rel="noreferrer"
                              title="在本项目主页查看"
                              className="inline-flex items-center gap-1 text-slate-600 hover:text-[#1B8354] hover:underline"
                            >
                              {r.date}
                              <ExternalLink className="h-2.5 w-2.5 opacity-60" />
                            </a>
                          </TableCell>
                          <TableCell className="text-xs font-medium">{r.car}</TableCell>
                          <TableCell>
                            <Badge variant="secondary" className="text-[10px] font-normal bg-slate-100 text-slate-600">
                              {p.type}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-slate-500">{p.city}</TableCell>
                          <TableCell className="text-xs text-right tabular-nums">{r.tasks}</TableCell>
                          <TableCell className="text-xs text-right tabular-nums font-medium">
                            {toHours(r.drivingMin)} h
                          </TableCell>
                          <TableCell className="text-xs text-right tabular-nums font-medium text-slate-800">
                            {r.sdKm} km
                          </TableCell>
                          <TableCell className="text-xs text-right tabular-nums font-medium text-slate-800">{r.sdPoints}</TableCell>
                          <TableCell className="text-xs text-right tabular-nums text-slate-400">{r.km} km</TableCell>
                          <TableCell className="text-xs text-right tabular-nums text-slate-500">{fmtClock(r.firstStart)}</TableCell>
                          <TableCell className="text-xs text-right tabular-nums text-slate-500">{fmtClock(r.lastEnd)}</TableCell>
                          <TableCell className="text-right">
                            <a
                              href={taskDetailUrl(p.vin, r.date)}
                              target="_blank"
                              rel="noreferrer"
                              title="在本项目主页查看"
                              className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#1B8354] hover:underline"
                            >
                              查看
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </Card>
          </TabsContent>

          {/* 车辆资源 */}
          <TabsContent value="fleet" className="mt-0">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {CARS.filter((c) => visibleCars.includes(c.name)).map((c) => {
                const stat = carStats.find((s) => s.car === c.name);
                return (
                  <Card key={c.name} className="rounded-2xl border-slate-200/80 bg-white p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2.5">
                        <span className="grid place-items-center h-9 w-9 rounded-xl bg-[#0F172A] text-[#FFD100]">
                          <CarFront className="h-4 w-4" />
                        </span>
                        <div>
                          <a
                            href={taskDetailUrl(c.vin, META.range.end)}
                            target="_blank"
                            rel="noreferrer"
                            title="在本项目主页查看"
                            className="text-sm font-semibold leading-tight inline-flex items-center gap-1 hover:text-[#1B8354] hover:underline"
                          >
                            {c.name}
                            <ExternalLink className="h-3 w-3 opacity-50" />
                          </a>
                          <div className="text-[11px] text-slate-500 mt-0.5">{c.plate}</div>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] font-normal border-slate-300 text-slate-600">
                        {c.type}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-y-2 mt-3.5 text-[11px]">
                      <div className="text-slate-400">城市</div>
                      <div className="text-slate-700 text-right">{c.city}</div>
                      <div className="text-slate-400">场地</div>
                      <div className="text-slate-700 text-right">{c.park}</div>
                      <div className="text-slate-400">安全员</div>
                      <div className="text-slate-700 text-right truncate" title={c.driver}>{c.driver}</div>
                      <div className="text-slate-400">用车目的</div>
                      <div className="text-slate-700 text-right truncate" title={c.purpose}>{c.purpose}</div>
                    </div>
                    <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400">近 {spanDays} 天累计</span>
                        <span className="text-slate-600 tabular-nums">
                          {stat ? `${stat.days} 天 · ${stat.km} km · ${stat.points} 点` : "无数据"}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px]">
                        <a
                          href={taskDetailUrl(c.vin, META.range.end)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#1B8354] hover:underline"
                        >
                          项目主页
                        </a>
                        <a
                          href={TASK_HOME_URL}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#1B8354] hover:underline"
                        >
                          车辆管理
                        </a>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </TabsContent>
        </Tabs>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>
            数据来源：任务平台驾驶任务 + 数仓任务明细 · 运行时长 = 当日各任务时段并集（重叠去重、单任务上限 4h）
          </span>
          <span>里程 = 任务路由长度按日累计（缺失取高德导航距离）· 点位 = 当日去重站点数</span>
        </footer>
      </div>
    </div>
  );
};

export default Index;
