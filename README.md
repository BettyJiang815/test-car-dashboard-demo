# 测试车运行看板 · Test Car Operations Dashboard

> 面向无人配送测试车队的每日运行看板：**里程、作业点次、任务数、运行时长、首末单时刻**。
> 支持日期区间筛选、单车钻取、多维排名、趋势对比、车×日热力矩阵，以及一键跳转原始任务核对。

**🔗 在线预览**：[bettyjiang815.github.io/test-car-dashboard-demo](https://bettyjiang815.github.io/test-car-dashboard-demo/)

React 18 + Vite 5 + TailwindCSS + shadcn/ui + Recharts，纯前端静态数据快照，`npm run dev` 即可跑。

![React](https://img.shields.io/badge/React-18-149ECA?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-3-38BDF8?logo=tailwindcss&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-green)

![看板首屏](./docs/screenshot.png)

---

> [!IMPORTANT]
> **本仓库是演示版。**
> 车辆编号、城市、园区、车牌、安全员姓名、VIN 均为虚构，里程与点次数值在原值基础上做过扰动处理，**不代表任何真实运营情况**。
> 生产版本接入的是公司内部的数仓与任务管理平台，不在本仓库内。

---

## 为什么做这个

无人配送测试车队的日常管理有一个很具体的痛点：**里程和点位散落在两个系统里**。

- 任务管理系统能看到每一趟任务，但要按车按天汇总里程很麻烦；
- 数仓有任务粒度明细，但不提供「这台车今天跑了多少」这种面向人的视图；
- 想要对比「哪台车跑得最多」「周末到底有没有出车」「这台车是不是闲置了」，只能手工导表。

这个看板就是把两侧数据离线对齐成一张 `日期 × 车辆` 的宽表，再套一层前端交互，让这些问题变成点几下鼠标的事。

## 功能

| 模块 | 说明 |
|---|---|
| **KPI 概览** | 周期内总里程、总作业点次、总任务数、总运行时长、日均里程、活跃车辆数 |
| **日期区间筛选** | 起止日期双选择器 + 「近 7 天 / 近 14 天 / 全部」快捷胶囊，全页联动 |
| **车辆总览** | 每台车的车型 / 城市 / 园区 / 车牌 / 安全员 / VIN，周期里程与点次，绿标直达明细 |
| **排名榜** | 里程 / 任务数 / 点次 / 时长四种维度切换 |
| **趋势图** | 每日里程、每日点次、多车对比曲线 |
| **热力矩阵** | 车 × 日期，颜色深浅表示当日里程，一眼看出空白与异常 |
| **明细表** | 一日一车一行，含首单开始、末单结束、里程、点次、核查入口 |

### 「周期内」是什么意思

指**顶部所选的日期区间**，默认 34 天（2026-11-01 ~ 2026-12-04）。所有标注「周期内」的数字都是这个区间的累计值，不是滚动窗口。

## 快速开始

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # 产物在 dist/
npm run preview  # 预览构建产物
```

要求 Node ≥ 18。

## 数据模型

看板不调用任何运行时接口——所有数据来自 `src/data/metrics.js` 这个静态模块：

```js
export const META  = { generatedAt, range: { start, end }, demo };
export const CARS  = [{ name, type, city, park, plate, driver, purpose, group, vin }];
export const DAILY = [[date, car, tasks, drivingMin, firstStart, lastEnd, km, points], ...];
```

`DAILY` 用**数组而非对象**，是因为 200+ 行的快照里列名重复 200 遍纯属浪费；数组顺序固定，压缩后体积可降一半以上。

要接自己的数据，只需要产出一份同结构的 `metrics.js`。`src/lib/board.js` 里的所有函数都是纯函数，输入 `DAILY`、输出图表数据，与数据来源完全解耦：

```js
dateRange(start, end)          // 枚举区间内日期
carProfile(name)               // 查车辆档案
dailySeries(rows, dates)       // 按车展开成完整日期序列（无数据补 0）
carSummary(name, dates)        // 单车周期汇总
carRanking(dates, metric)      // 排名
heatMatrix(dates)              // 车 × 日 热力矩阵
kpiOf(dates)                   // 顶部 KPI
taskUrl(vin, date)        // 生成明细深链（演示版指向本仓库）
```

## 指标口径

| 指标 | 定义 | 说明 |
|---|---|---|
| **里程** | 每个任务的路由长度按日求和 | 是**规划路线长度**，任务提前判定成功时仍按全长计入，会偏高 |
| **作业点次** | 每个任务起终点按「车 × 日」去重后累加 | 同一辆车同一天到同一站点只算一次，跨天重复计 |
| **任务数** | 按任务 ID 去重 | 与任务平台条数可能有小数级差异 |
| **运行时长** | 当日所有任务的时段**区间并集** | 重叠去重、单任务封顶 4 小时、裁剪到当天 |
| **日均里程** | 周期总里程 ÷ 有数据的天数 | 分母不含完全无任务的空白天 |
| **活跃车辆** | 周期内里程 > 0 的车 | |

### 点位为什么有三个数字

同一份数据，三种去重口径差距很大：

| 口径 | 含义 |
|---|---|
| 作业点次（看板展示） | 车 × 天 × 站点，跨天累加 |
| 车 × 站点去重 | 同一辆车去过的不同站点数 |
| 全局去重 | 全场不同站点数 |

看板选「作业点次」是因为它衡量的是**工作量**而非**覆盖范围**。如果你的管理目标是覆盖率，应该换成全局去重，两者数值能差 40% 以上。

## 目录结构

```
.
├── index.html
├── package.json
├── vite.config.js          # @ → ./src 别名
├── tailwind.config.js
├── postcss.config.js
├── jsconfig.json
└── src/
    ├── main.jsx
    ├── App.jsx
    ├── index.css
    ├── components/ui/      # shadcn/ui 原子组件（card / badge / tabs / table）
    ├── data/metrics.js     # 唯一数据源（静态快照）
    ├── lib/
    │   ├── board.js        # 纯函数：筛选 / 聚合 / 排名 / 热力 / 深链
    │   └── utils.js        # cn()
    └── pages/Index.jsx     # 单页看板
```

## 设计说明

**为什么是静态快照而不是实时接口？**

需求是「每天看一次数据」，不是「秒级监控」。静态快照换来三个好处：

1. 零后端、零鉴权，`dist/` 扔任何静态托管就能用；
2. 打开即出图，没有首屏 loading 和数据抖动；
3. 历史数据可回溯——每次刷新数据都是一次 commit，能 diff 出「昨天和今天哪里变了」。

代价是数据新鲜度取决于刷新频率。生产版是每日定时刷新 + 手动触发。

**为什么不做图表库封装？**

页面只有柱状、折线、热力三种图，Recharts 直接写比套一层抽象组件更短、更好调。抽象留给真正复用的 `board.js`——那里才是逻辑密集区。

## 已知局限

- **里程偏高**：口径是规划路线长度，任务提前结束仍计全长。曾观测到单日里程隐含时速 74.5 km/h 的异常值（末端配送场景正常为 13–24 km/h），根因是同一行程下的多个任务各自计入了完整路线长度。修正方案是按行程去重，尚未实施。
- **双源覆盖差异**：极少数日期里，数仓有任务但任务平台查不到记录，该日运行时长会记为 0，里程与点次不受影响。
- **无单测**：`board.js` 是纯函数，补测试成本很低，目前靠人工核对。

## Roadmap

- [ ] 里程按行程去重，消除重复计数
- [ ] 数据自动刷新 + 变更告警
- [ ] 导出 Excel / CSV
- [ ] 周环比、月环比
- [ ] `board.js` 单元测试

## License

[MIT](./LICENSE)
