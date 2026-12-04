import { useMemo, useState } from "react";
import {
  Activity,
  CalendarDays,
  CarFront,
  Clock3,
  ExternalLink,
  Gauge,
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
  CARS,
  DAILY,
  META,
  carProfile,
  carRanking,
  carSummary,
  dailySeries,
  dateRange,
  shiftDate,
  fmtClock,
  fmtDay,
  heatColor,
  heatMatrix,
  kpiOf,
  toHours,
  walleTaskUrl,
  WALLE_VEHICLE_URL,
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
const TYPE_ORDER = ["H24", "H24G", "M61", "S26"];
const typeList = TYPE_ORDER.filter((t) => CARS.some((c) => c.type === t));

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

const MetricPanel = ({ icon: Icon, title, desc, series, dataKey, unit, color, total, stats, link }) => (
  <Card className="rounded-2xl border-slate-200/80 bg-white p-5">
    <SectionTitle
      icon={Icon}
      title={title}
      desc={desc}
      right={
        <div className="flex items-center gap-2.5">
          <span className="text-xs text-slate-400 tabular-nums">{total}</span>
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
    <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-3 gap-2">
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
  const [startDate, setStartDate] = useState(META.range.start);
  const [endDate, setEndDate] = useState(META.range.end);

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

  const rows = useMemo(
    () => DAILY.filter((r) => visibleCars.includes(r.car) && r.date >= startDate && r.date <= endDate),
    [visibleCars, startDate, endDate],
  );
  const lastDate = endDate;
  const prevDate = spanDays > 1 ? viewDates[spanDays - 2] : null;
  const hasPrev = Boolean(prevDate);

  const todayRows = rows.filter((r) => r.date === lastDate);
  const todayKpi = kpiOf(todayRows, visibleCars.length);
  const prevKpi = kpiOf(prevDate ? rows.filter((r) => r.date === prevDate) : [], visibleCars.length);
  const allKpi = kpiOf(rows, visibleCars.length);

  const series = useMemo(() => dailySeries(rows, viewDates), [rows, viewDates]);
  const activeDays = useMemo(() => series.filter((d) => d.active > 0).length || 1, [series]);
  const carStats = useMemo(() => carSummary(rows), [rows]);
  const heat = useMemo(() => heatMatrix(rows, visibleCars, viewDates), [rows, visibleCars, viewDates]);
  const heatMax = useMemo(() => Math.max(1, ...heat.flatMap((r) => r.cells.map((c) => c.minutes))), [heat]);

  const barData = carRanking(carStats, rankMetric).map((c) => ({ ...c, label: c.car }));
  const singleVin = visibleCars.length === 1 ? carProfile(visibleCars[0]).vin : "";
  const sourceLink = singleVin
    ? { href: walleTaskUrl(singleVin, lastDate), text: "项目主页" }
    : { href: WALLE_VEHICLE_URL, text: "项目主页" };

  const totalHours = toHours(rows.reduce((s, r) => s + (r.drivingMin || 0), 0));
  const deltaHours = toHours(todayKpi.minutes - prevKpi.minutes);
  const deltaTasks = todayKpi.tasks - prevKpi.tasks;
  const deltaPoints = todayKpi.points - prevKpi.points;
  const round1 = (n) => Math.round((n || 0) * 10) / 10;

  const detailRows = [...rows].sort((a, b) => (a.date === b.date ? a.car.localeCompare(b.car) : b.date.localeCompare(a.date)));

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
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1.5">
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
            <div className="inline-flex items-center gap-0.5 rounded-full bg-white border border-slate-200 p-0.5">
              {DATE_SHORTCUTS.map((s) => (
                <button
                  key={s.k}
                  onClick={() => {
                    setEndDate(META.range.end);
                    setStartDate(s.days ? shiftDate(META.range.end, -(s.days - 1)) : META.range.start);
                  }}
                  className="px-2.5 py-1 rounded-full text-[11px] text-slate-600 hover:bg-slate-100"
                >
                  {s.t}
                </button>
              ))}
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#12B76A]" />
              数据更新 {META.generatedAt}
            </span>
          </div>
        </header>

        {/* 筛选 */}
        <div className="space-y-2.5 mb-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 rounded-xl bg-white border border-slate-200 p-1">
              {[{ k: "all", t: "全部车型" }, ...typeList.map((t) => ({ k: t, t }))].map((o) => (
                <button
                  key={o.k}
                  onClick={() => setTypeFilter(o.k)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                    typeFilter === o.k ? "bg-[#0F172A] text-white" : "text-slate-600 hover:bg-slate-100",
                  )}
                >
                  {o.t}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-white border border-slate-200 p-1">
              {[{ k: "all", t: "全部城市" }, ...cityList.map((t) => ({ k: t, t }))].map((o) => (
                <button
                  key={o.k}
                  onClick={() => setCityFilter(o.k)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                    cityFilter === o.k ? "bg-[#0F172A] text-white" : "text-slate-600 hover:bg-slate-100",
                  )}
                >
                  {o.t}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-400 ml-auto">
              当前 {visibleCars.length} 台车 · {spanDays} 天
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-white border border-slate-200 p-1">
            {[{ k: "all", t: "全部车号" }, ...scopeCars.map((c) => ({ k: c.name, t: c.name }))].map((o) => (
              <button
                key={o.k}
                onClick={() => setCarFilter(o.k)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                  activeCar === o.k ? "bg-[#1B8354] text-white" : "text-slate-600 hover:bg-slate-100",
                )}
              >
                {o.t}
              </button>
            ))}
            <span className="ml-2 text-[11px] text-slate-400">选车号可看单车里程 / 点位</span>
          </div>
        </div>

        {/* KPI */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5 mb-3.5">
          <KpiCard
            icon={CarFront}
            label={`${fmtDay(lastDate)} 出车车辆`}
            value={`${todayKpi.active}`}
            unit={`/ ${todayKpi.totalCars} 台`}
            sub={todayKpi.active === todayKpi.totalCars ? "全部在线" : `${todayKpi.totalCars - todayKpi.active} 台当日无任务`}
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
            label={`${fmtDay(lastDate)} 行驶里程`}
            value={todayKpi.km}
            unit="km"
            accent
            sub={`趟均 ${todayKpi.kmPerTask} km`}
          />
          <KpiCard
            icon={MapPin}
            label={`${fmtDay(lastDate)} 点位数`}
            value={todayKpi.points}
            unit="个"
            accent
            sub={hasPrev ? `较前一日 ${deltaPoints >= 0 ? "+" : ""}${deltaPoints} 个` : `${spanDays} 天内无对比日`}
          />
          <KpiCard
            icon={Activity}
            label={`${fmtDay(lastDate)} 任务数`}
            value={todayKpi.tasks}
            unit="趟"
            sub={hasPrev ? `较前一日 ${deltaTasks >= 0 ? "+" : ""}${deltaTasks} 趟` : `${spanDays} 天内无对比日`}
          />
        </div>

        {/* 里程 / 点位趋势 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 mb-6">
          <MetricPanel
            icon={Route}
            title="每日里程数"
            desc="全部车辆合计，单位 km"
            series={series}
            dataKey="km"
            unit=" km"
            color={BLUE}
            total={`累计 ${allKpi.km} km`}
            stats={[
              { label: "日均", value: `${round1(allKpi.km / activeDays)} km` },
              { label: "趟均", value: `${allKpi.kmPerTask} km` },
              { label: "点均", value: `${allKpi.kmPerPoint} km` },
            ]}
            link={sourceLink}
          />
          <MetricPanel
            icon={MapPin}
            title="每日点位数"
            desc="当日去重站点数（起点 + 终点合并去重）"
            series={series}
            dataKey="points"
            unit=" 个"
            color={MAIN}
            total={`累计 ${allKpi.points} 个`}
            stats={[
              { label: "日均", value: `${round1(allKpi.points / activeDays)} 个` },
              { label: "车均", value: `${visibleCars.length ? round1(allKpi.points / visibleCars.length) : 0} 个` },
              { label: "单日峰值", value: `${Math.max(...series.map((d) => d.points))} 个` },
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
                  desc="全网测试车合计，单位：小时"
                  right={
                    <span className="text-xs text-slate-400">
                      累计 {totalHours} h · 日均 {toHours(allKpi.minutes / spanDays)} h
                    </span>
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

            <Card className="rounded-2xl border-slate-200/80 p-5 bg-white">
              <SectionTitle
                icon={CalendarDays}
                title="车辆 × 日期 出勤热力图"
                desc="颜色越深运行时长越长，空白为当日无任务"
                right={
                  <div className="flex items-center gap-1 text-[10px] text-slate-400">
                    少
                    {["bg-slate-100", "bg-[#E3F3EA]", "bg-[#B7E4CD]", "bg-[#66C29A]", "bg-[#1B8354]", "bg-[#0F5132]"].map(
                      (c) => (
                        <span key={c} className={cn("h-2.5 w-4 rounded-sm", c)} />
                      ),
                    )}
                    多
                  </div>
                }
              />
              <div className="overflow-x-auto">
                <div className="min-w-[860px]">
                  <div className="flex items-center mb-1.5">
                    <div className="w-[92px] shrink-0" />
                    <div className="flex flex-1 gap-1">
                      {viewDates.map((d) => (
                        <div key={d} className="flex-1 text-center text-[10px] text-slate-400 leading-none h-4">
                          {d.endsWith("01") ? fmtDay(d) : d.slice(8)}
                        </div>
                      ))}
                    </div>
                    <div className="w-[54px] shrink-0 text-right text-[10px] text-slate-400">合计</div>
                  </div>
                  {heat.map((row) => (
                    <div key={row.car} className="flex items-center gap-1 mb-1">
                      <div className="w-[84px] shrink-0  text-xs text-slate-600 truncate pr-1">{row.car}</div>
                      <div className="flex flex-1 gap-1">
                        {row.cells.map((c) => (
                          <div
                            key={c.date}
                            title={`${row.car} · ${c.date}\n${c.present ? `${c.tasks} 趟 / ${toHours(c.minutes)} h / ${c.km} km / ${c.points} 点` : "无任务"}`}
                            className={cn(
                              "flex-1 h-6 rounded-[4px] grid place-items-center text-[9px] tabular-nums transition-transform hover:scale-110 cursor-default",
                              heatColor(c.minutes, heatMax),
                            )}
                          >
                            {c.minutes ? Math.round((c.minutes / 60) * 10) / 10 : ""}
                          </div>
                        ))}
                      </div>
                      <div className="w-[50px] shrink-0 text-right text-[11px] tabular-nums text-slate-500">
                        {Math.round((row.total / 60) * 10) / 10}h
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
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
                      <TableHead className="text-xs text-right">里程</TableHead>
                      <TableHead className="text-xs text-right">点位</TableHead>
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
                              href={walleTaskUrl(p.vin, r.date)}
                              target="_blank"
                              rel="noreferrer"
                              title="在 Walle 查看该车当天任务"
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
                          <TableCell className="text-xs text-right tabular-nums text-slate-700">{r.km} km</TableCell>
                          <TableCell className="text-xs text-right tabular-nums text-slate-700">{r.points}</TableCell>
                          <TableCell className="text-xs text-right tabular-nums text-slate-500">{fmtClock(r.firstStart)}</TableCell>
                          <TableCell className="text-xs text-right tabular-nums text-slate-500">{fmtClock(r.lastEnd)}</TableCell>
                          <TableCell className="text-right">
                            <a
                              href={walleTaskUrl(p.vin, r.date)}
                              target="_blank"
                              rel="noreferrer"
                              title="在 Walle 查看该车当天任务"
                              className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#1B8354] hover:underline"
                            >
                              Walle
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
                            href={walleTaskUrl(c.vin, META.range.end)}
                            target="_blank"
                            rel="noreferrer"
                            title="在 Walle 查看该车任务列表"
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
                          href={walleTaskUrl(c.vin, META.range.end)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#1B8354] hover:underline"
                        >
                          Walle 任务列表
                        </a>
                        <a
                          href={WALLE_VEHICLE_URL}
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
            数据来源：Walle FC 驾驶任务 + Hive FC op_task · 运行时长 = 当日各任务时段并集（重叠去重、单任务上限 4h）
          </span>
          <span>里程 = 任务路由长度按日累计（缺失取高德导航距离）· 点位 = 当日去重站点数</span>
        </footer>
      </div>
    </div>
  );
};

export default Index;
