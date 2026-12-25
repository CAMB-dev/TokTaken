# TokTaken 设计系统规范

`apps/web` 视觉与交互的唯一依据。新增页面、改动 token、排版、布局或图标映射时，在同一个提交里更新本文。

TokTaken 使用一套面向数据密集型后台的 Material Design 3 设计系统，**只有浅色主题**。

## 1. 代码位置

| 内容 | 位置 |
| --- | --- |
| 设计 token（`--md-sys-*`、`--ds-*`、shadcn 变量映射） | `apps/web/app/assets/css/design-system/tokens.css` |
| `.ds-*` 组件样式 | `apps/web/app/assets/css/design-system/components.css` |
| Tailwind 主题桥接与少量覆盖 | `apps/web/app/assets/css/tailwind.css` |
| Google Sans 字体（OFL） | `apps/web/app/assets/fonts/google-sans/` |
| 图表几何与序列定义 | `apps/web/app/lib/chart-geometry.ts`、`telemetry-chart.ts` |

`<html>` 带 `ds`，`<body>` 带 `ds-root`，传送到 `body` 的弹窗和菜单因此能继承同一套样式。`ds-root` 不能放到 `<html>`：它的 14px 字号会改变 rem 基准。

## 2. 原则

1. 白色卡片直接放在 `#F0F4F9` 画布上，不描边、不投影。阴影只用于菜单、提示框、弹窗。
2. 按语义角色取色，组件里不写十六进制颜色；容器色与对应的 `on-*` 成对使用。
3. 每个区域最多一个填充按钮（`.ds-btn--filled`）。同一操作区按钮等高，用样式区分主次。
4. 控制台内容区不设最大宽度，靠增加列数利用宽屏。只有说明文字限制行长（68–76ch）。
5. 文案只写必要信息。不放实现细节和安全声明。

## 3. 排版

全站一个无衬线字体族，字重只用 400 和 500，不使用等宽字体。

| 类 | 字号 / 行高 / 字重 | 用途 |
| --- | --- | --- |
| `.ds-figure` | 36 / 44 / 400 | 指标卡主数字，配 `.ds-unit` |
| `.ds-h1` | 28 / 36 / 400 | 页面标题 |
| `.ds-headline-s` | 24 / 32 / 400 | 弹窗标题 |
| `.ds-title-l` | 22 / 28 / 400 | 品牌、特性标题 |
| `.ds-title-m` | 16 / 24 / 500 | 卡片标题 |
| `.ds-title-s` | 14 / 20 / 500 | 列表项标题 |
| `.ds-caption` | 14 / 20 / 400 | 次要说明 |
| `.ds-micro` | 12 / 16 / 400 | 辅助信息、坐标轴 |

首页主标题用 45 / 52（手机 36 / 44）。成列数字加 `.ds-num`，表格数字列用 `.is-num`（右对齐、等宽数字）；大数字用比例数字。

## 4. 色彩

- **主色** `--primary` `#0B57D0`；**选中态** `--secondary` `#C2E7FF`；**错误** `--destructive` `#B3261E`。
- **表面**：画布 `--background`，卡片 `--card`，菜单 `--popover`，弹窗与标签 `--muted`。
- **状态**：`StatusBadge` 固定为图标 + 文字 + 颜色，色调有 `success`、`warning`、`danger`、`info`、`neutral`。
- **色调**：`blue`、`purple`、`green`、`cyan`、`orange`、`pink`、`yellow`，定义在 `lib/tones.ts`，用于导航图标和头像。成员与组织按 ID 固定取色（`toneForId`）。

图表颜色绑定指标，不随排名或筛选变化：

| 指标 | 颜色 |
| --- | --- |
| 缓存读取、请求次数、平均延迟、单序列占比 | `--chart-1` |
| 未命中输入、平均 TTFT | `--chart-2` |
| 输出 | `--chart-3` |
| 缓存写入 | `--chart-4` |

## 5. 形状与尺寸

- 圆角：输入框和菜单 4px，筛选片 8px，提示条 12px，卡片 16px，弹窗 28px，按钮与徽标全圆角。
- 高度：按钮与输入框 40px，紧凑按钮和筛选片 32px，表头 52px，表格行 64px，导航项 48px。
- 间距：卡片内边距 24px，卡片间距 20px，页面章节间距 40px。
- 悬停 8%、按下 10% 的状态层（`.ds-state`）；键盘焦点为 3px 外框。

## 6. 图标

只通过 `<GoogleIcon />` 使用 Material Symbols **Rounded**（字重 400）。默认描边；导航图标、色调图标和状态徽标用实心。按钮内 18px，卡片与列表 20px，图标按钮 24px。仅图标的按钮必须有 `aria-label` 和 `title`。

例外：GitHub 标志（`GithubMark`）、产品标志（`TokTakenLogoMark`）、`components/ui/**` 内的 shadcn 原语。

| 场景 | 图标 | 场景 | 图标 |
| --- | --- | --- | --- |
| 概览 | `home` | 组织 | `corporate_fare` |
| Token 统计 | `insights` | 个人空间 | `person` |
| 个人与组织 | `groups` | 管理空间 | `settings` |
| 设备与密钥 | `devices` | 搜索 / 刷新 | `search` / `refresh` |
| 安全性与登录 | `lock` | 退出 | `logout` |
| Harness 接入 | `hub` | 新建 / 复制 | `add` / `content_copy` |
| 模型与成本 | `account_balance_wallet` | 更多操作 | `more_vert` |
| 数据与存储 | `database` | 下拉 / 进入 | `arrow_drop_down` / `chevron_right` |
| 总 Token | `toll` | 设为 / 取消管理员 | `admin_panel_settings` / `shield_person` |
| 缓存命中率 | `bolt` | 转让 / 移除成员 | `swap_horiz` / `person_remove` |
| 输出 Token | `psychology` | 加载失败 / 加载中 | `cloud_off` / `progress_activity` |
| 请求 / 平均延迟 | `speed` / `timer` | 邀请过期 / 撤销 / 无效 | `schedule` / `cancel` / `link_off` |

设备类型：`desktop_windows`、`laptop_mac`、`dns`、`deployed_code`、`memory`。

## 7. 布局

### 7.1 控制台外壳

`ConsoleShell` 使用 `.ds-shell`：64px 顶栏 + 256px 导航（可收起为 72px，状态存在本地）+ 独立滚动的 `.ds-page`。空间切换的下拉面板（`ScopeSwitcherMenu`）是白底、28px 圆角、无边框的浮层，投影用 `--ds-elevation-popover`，内部为「切换空间」标题、空间列表（当前项浅蓝底加对勾）和底部「管理空间」入口。空间切换在侧栏顶部、顶栏下方、导航列表上方，按钮默认带半透明底色（`surface-container-high` 60%），悬停或展开时不透明；侧栏收起时只显示图标。视口小于 840px 时导航变成顶部横向滚动条，空间切换位于其上方，搜索与导航开关隐藏。

未开放的模块显示灰色图标和「即将上线」标签，不可点击。

### 7.2 宽度分档

断点跟随内容区宽度，写作 `@min-[1100px]/page:`，不用视口断点。

| 内容宽度 | 指标卡 | Token 统计页 |
| --- | --- | --- |
| < 700px | 1 列 | 单列 |
| 700–1099px | 2 列 | 趋势图整行，其余 2 列 |
| 1100–1599px | 4 列 | 趋势 8 + 构成 4；模型 5 + 分布 7；表格整行 |
| 1600–2199px | 4 列 | 趋势 6 + 构成 3 + 模型 3；分布 3 + 表格 9 |
| ≥ 2200px | 5 列 | 同上，指标行补「平均延迟」 |

表格放不下时在卡片内横向滚动，页面本身不能出现横向滚动。

### 7.3 页面

| 页面 | 结构 |
| --- | --- |
| `/` 未登录 | 首页：主标题 + 示例数据预览、核心能力、三步接入。最大宽度 1440px |
| `/` 已登录 | 概览：近 7 天指标、趋势、用量最多的模型、账号与接入入口 |
| `/analytics` | 时间范围与粒度在页头，维度筛选用筛选片；全部筛选同步到 URL |
| `/organizations` | 个人空间与组织在同一张表，页头创建组织 |
| `/organizations/:id` | 成员表 + 邀请链接；转让与退出收进更多菜单 |
| `/devices` | 设备列表、接入步骤、支持的设备类型 |
| `/security` | 登录方式表 + 当前会话 |
| `/login`、`/auth/callback/*`、`/invites/*` | 居中单卡，最大宽度 448px，不渲染外壳 |

`/` 按登录状态切换布局，两种状态的内容不混用。

## 8. 通用组件

位于 `components/common/`，新页面优先复用：

- 结构：`PageHeader`、`SectionPanel`（`flush` 用于表格）、`EmptyState`、`StepList`
- 数据：`KpiCard`、`TickBar`、`ProgressMeter`
- 状态：`StatusBadge`、`InlineAlert`、`SpinnerIcon`
- 操作：`MenuPanel` + `MenuItem` + `MenuDivider`、`MenuSelect`、`SegmentedTabs`
- 表单与弹窗：`AppDialog`、`FormField`
- 图形：`GoogleIcon`、`ToneIcon`、`EntityAvatar`

按钮、输入框、筛选片、表格直接用原生元素加 `.ds-*` 类。菜单、弹窗、头像的行为来自 shadcn-vue，样式由上面的封装覆盖，不改 `components/ui/**`。

## 9. 图表

- Y 轴从 0 开始，刻度取整。不使用双 Y 轴，Token、请求、延迟分开切换。
- 没有请求的时间段，延迟是缺失值：折线断开，孤立读数画成圆点。
- 单序列不显示图例。提示框列出该时间段的全部读数。
- 图表可聚焦，左右方向键逐段查看。
- 首次加载用骨架屏；切换筛选时保留旧数据并降低透明度。

## 10. 格式与文案

| 类型 | 规则 | 示例 |
| --- | --- | --- |
| Token、计数 | 1000 进位；1 位整数保留 2 位小数，其余 1 位 | `1.53M`、`15.3M` |
| 百分比 | 1 位小数，小于 1% 时 2 位 | `82.5%`、`0.37%` |
| 时间 | 24 小时制，浏览器时区；统计页标出时区 | `2026-10-30 09:42` |
| 空值 | 一律 `—` | |

- 称呼用「你」。按钮用动词（「创建」「退出组织」），不用「确定」。
- 错误说明发生了什么、接下来怎么做；字段错误显示在字段下方，并把焦点移到该字段。
- 中文与英文、数字之间留一个空格。

## 11. 提交前检查

- [ ] 在 1440、1920、2560 和 390px 宽度下检查，导航展开与收起都看过
- [ ] 页面没有横向滚动
- [ ] 组件里没有十六进制颜色，状态不只靠颜色表达
- [ ] 只用键盘可以完成操作，焦点可见
- [ ] 本文已同步更新
