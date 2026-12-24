# TokTaken 设计系统规范（Living Design System）

> 本文档是 **TokTaken** 前端视觉、排版、图标、色彩、布局与交互规范的**唯一权威活文档（Single Source of Truth）**。
> 所有人类贡献者与 AI 编程助手在设计、实现或修改 `apps/web` 中的任何界面时，均**必须**严格遵循本规范，并在引入新模式时同步演进本文档。

---

## 1. 设计理念与视觉基调

TokTaken 控制台的视觉基调对标 **Google Account（Material 3）** 的克制信息架构：以高呼吸感的浅冷灰画布承载纯白内容卡片，消除多余分割线与重装饰，让开发者把注意力聚焦于账户身份、设备接入状态与实时 Token 遥测数据。

### 核心设计原则

1. **无边界浅冷灰画布**：全局使用极浅冷灰画布（`--background`），顶部导航栏与左侧导航栏直接融入画布，不使用生硬的底边框或侧边框割裂空间。
2. **纯白表面承托信息**：核心内容面板、搜索框、登录卡片与交互浮层采用纯白表面（`--card` / `--popover`）与柔和圆角（`rounded-2xl` / `rounded-3xl` / `rounded-full`），通过表面对比而非重阴影建立层级。
3. **高对比中性排版**：正文、标题与导航文字保持接近纯黑的高对比度中性色（`#1f1f1f` 级），次要说明使用沉稳中灰（`#444746` 级），杜绝大面积低透明度“发灰”文字导致的可读性退化。
4. **柔和彩色圆形导航徽标**：侧边栏以柔和马卡龙色系正圆徽标区分功能域，激活态以标志性天蓝胶囊 + 深海蓝实心圆 + 纯白实心图标形成清晰且不刺眼的视觉锚点。
5. **功能克制与零冗余装饰**：不堆砌无信息增益的渐变背景、霓虹描边、多余角标或装饰性分割线；所有视觉元素均服务于信息层级与操作反馈。

---

## 2. 字体与排版规范（Typography）

### 2.1 字体族（Font Stack）

字体通过 Google Fonts 在 `apps/web/nuxt.config.ts` 的 `app.head.link` 中加载，并在 `apps/web/app/assets/css/tailwind.css` 的 `@theme inline` 中绑定为全局语义变量：

| 语义变量 | 字体栈（Font Stack） | 适用场景 |
| --- | --- | --- |
| `--font-sans` / `--font-heading` | `'Google Sans', 'Noto Sans SC', system-ui, -apple-system, sans-serif` | 全局主界面、品牌排印、导航、标题、正文与按钮 |
| `--font-mono` | `'Google Sans Code', 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` | 设备 ID、设备密钥前缀、Request / Turn ID、API 端点与代码片段 |

> **数字对齐规则**：所有 Token 计数、成本金额、延迟（ms）与时间序列数值展示必须启用 `tabular-nums`（等宽数字），防止实时刷新或列对齐时产生水平抖动。

### 2.2 字号、字重与行高阶梯表

| 排版层级 | 字号 | 字重 | 行高 | 推荐语义色 / 基准参考 | Tailwind 类示例 | 典型使用场景 |
| --- | --- | --- | --- | --- | --- | --- |
| **顶部品牌标题（英文）** | `22px` | `500`（Medium） | `28px` | `text-foreground`（基准 `#1f1f1f`） | `text-[22px] font-medium leading-7 tracking-[-0.01em] text-foreground` | 顶部栏左侧 `TokTaken` 品牌名（无方框图标） |
| **顶部品牌标题（中文后缀）** | `22px` | `400`（Normal） | `28px` | `text-muted-foreground`（基准 `#444746`） | `text-[22px] font-normal leading-7 text-muted-foreground` | 紧跟品牌名后的 `控制台` 产品后缀 |
| **控制台居中身份主标题** | `28px` | `400`–`500` | `36px` | `text-foreground`（基准 `#1f1f1f`） | `text-[28px] font-normal leading-9 tracking-[-0.01em] text-foreground` | 控制台首页居中用户名 / 欢迎主标题（如 Google Account 居中大标题） |
| **页面主标题** | `24px` | `500`（Medium） | `32px` | `text-foreground` | `text-2xl font-medium leading-8 tracking-tight text-foreground` | 子页面顶部 `PageHeader` 主标题（个人与组织、设备与密钥、安全性与登录等） |
| **卡片 / 区块标题** | `16px` | `500`（Medium） | `24px` | `text-foreground` | `text-base font-medium leading-6 text-foreground` | 卡片标题、`SectionPanel` 区块标题、弹窗标题 |
| **侧边栏导航项** | `14px` | `500`（Medium） | `20px` | `text-sidebar-foreground`（基准 `#1f1f1f`） | `text-sm font-medium leading-5 text-sidebar-foreground` | 左侧导航主条目；激活态为 `text-sidebar-accent-foreground`，**严禁**大面积发灰或降透明度 |
| **正文（Body）** | `14px` | `400`（Normal） | `20px` | `text-foreground` / `text-muted-foreground` | `text-sm font-normal leading-5` | 卡片说明文字、表单标签描述、列表内容、身份副标题（邮箱/Handle） |
| **辅助说明 / 底部链接** | `12px` | `400`（Normal） | `16px` | `text-muted-foreground` | `text-xs font-normal leading-4 text-muted-foreground` | 侧边栏底部链接（隐私权/条款/帮助/关于）、表单提示、底部隐私声明、时间戳 |

---

## 3. 图标规范（Google Icons / Material Symbols ONLY）

### 3.1 强制图标体系与封装组件

TokTaken 全站统一使用 **Google Material Symbols（`Material Symbols Outlined` 可变字体）**，并通过唯一封装组件 `<GoogleIcon />` 渲染：

- **组件路径**：`apps/web/app/components/common/GoogleIcon.vue`
- **字体加载**：在 `apps/web/nuxt.config.ts` 中引入 Google Fonts `Material Symbols Outlined` 可变字体（包含 `opsz,wght,FILL,GRAD` 四轴）。
- **标准调用方式**：

```vue
<!-- 默认描边态（20px） -->
<GoogleIcon name="devices" :size="20" />

<!-- 激活 / 强调实心填充态（20px） -->
<GoogleIcon name="home" :filled="true" :size="20" />
```

### 3.2 禁用边界与例外说明

1. **严禁使用 Lucide**：在业务与布局代码（`components/common/**`、`components/layout/**`、`components/features/**`、`lib/**`、`pages/**`）中**绝对禁止**引入 `@lucide/vue` 或 `lucide-vue-next`。
2. **严禁手写杂乱 SVG**：不得在业务组件中内联手写通用功能图标 SVG。
3. **唯一允许的例外**：
   - **第三方品牌徽标**：如 GitHub OAuth 登录按钮中的官方品牌 SVG。
   - **`shadcn-vue` 原子原语**：`apps/web/app/components/ui/**` 由 `shadcn-vue` CLI 托管，保持 CLI 生成产物原样，不手工修改其内部图标实现。

### 3.3 可变字体轴规范（`font-variation-settings`）

`<GoogleIcon />` 必须严格控制 Material Symbols 的四个可变轴，保证全站图标笔画粗细、视觉重心与光学尺寸高度一致：

| 轴（Axis） | 默认描边态 | 实心强调 / 激活态 | 说明 |
| --- | --- | --- | --- |
| `FILL` | `0` | `1` | 默认态使用 `FILL 0`；**侧边栏当前激活项**及需要强视觉锚点的状态图标使用 `FILL 1` |
| `wght` | `400` | `400` | 固定为标准常规字重 `400`，保持 Material 3 轻盈克制的线条感 |
| `GRAD` | `0` | `0` | 常规浅色/暗色表面默认 `0` |
| `opsz` | `20` 或 `24` | `20` 或 `24` | `size <= 20` 时对应 `opsz 20`；`size >= 24` 时对应 `opsz 24`，确保小尺寸下像素清晰锐利 |

对应 CSS 变量形式示例：

```css
/* 描边态 */
font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 20;

/* 激活实心态 */
font-variation-settings: 'FILL' 1, 'wght' 400, 'GRAD' 0, 'opsz' 20;
```

### 3.4 TokTaken 标准图标映射表

| 功能域 / 交互场景 | Material Symbols 名称（`name`） | 默认态 | 激活态 | 建议尺寸 | 备注 |
| --- | --- | --- | --- | --- | --- |
| **首页 / 概览** | `home` | `FILL 0` | `FILL 1` | `20px` | 控制台主入口 |
| **个人与组织** | `groups` | `FILL 0` | `FILL 1` | `20px` | 个人空间、组织与成员 |
| **Token 统计** | `auto_awesome` / `bar_chart` | `FILL 1` | `FILL 1` | `20px` | 侧边栏主入口优先 `auto_awesome`，图表视图可用 `bar_chart` |
| **Harness 接入** | `hub` | `FILL 0` | `FILL 1` | `20px` | Agent Harness 上报与连接拓扑 |
| **设备与密钥** | `badge` / `devices` | `FILL 0` | `FILL 1` | `20px` | 设备列表与设备采集密钥（Device Key） |
| **安全性与登录** | `lock` | `FILL 0` | `FILL 1` | `20px` | OAuth 绑定身份、登录态与安全审计 |
| **模型与成本** | `account_balance_wallet` | `FILL 1` | `FILL 1` | `20px` | 模型单价、预算配额与费用归因 |
| **数据与存储** | `toggle_off` / `database` | `FILL 0` | `FILL 1` | `20px` | 隐私数据控制与存储配置 |
| **顶部帮助** | `help` | `FILL 0` | — | `22px` | 顶栏右侧帮助入口 |
| **顶部快捷入口** | `apps` | `FILL 0` | — | `22px` | 顶栏右侧九宫格快捷菜单 |
| **移动端菜单** | `menu` | `FILL 0` | — | `22px` | 顶栏左侧抽屉开关 |
| **搜索** | `search` | `FILL 0` | — | `20px` | 控制台居中搜索栏与筛选框 |
| **退出登录** | `logout` | `FILL 0` | — | `18px` | 账户菜单登出动作 |
| **下拉展开 / 切换** | `expand_more` / `unfold_more` | `FILL 0` | — | `18px` | 空间切换器与下拉选择器 |
| **新建 / 复制 / 关闭** | `add` / `content_copy` / `close` | `FILL 0` | — | `18px` | 通用工具动作图标 |
| **邀请链接 / 失效链接** | `link` / `link_off` | `FILL 0` | — | `18px` / `28px` | 组织分享邀请链接与无效链接兜底 |
| **重置 / 刷新** | `refresh` | `FILL 0` | — | `18px` | 重置邀请链接与手动刷新 |
| **邀请成员 / 移除成员** | `person_add` / `person_remove` | `FILL 0` | — | `18px` | 邀请确认卡片标头与移除成员操作 |
| **角色权限与创建人转让** | `admin_panel_settings` / `shield_person` / `swap_horiz` | `FILL 0` | — | `18px` | 设为管理员、取消管理员与转让创建人身份 |
| **退出组织 / 更多操作** | `exit_to_app` / `more_vert` | `FILL 0` | — | `18px` / `20px` | 退出组织入口与成员行 RBAC 菜单触发器 |
| **确认成功 / 已过期 / 已失效** | `check_circle` / `schedule` / `cancel` | `FILL 0` / `FILL 1` | `FILL 1` | `16px`–`28px` | 选中态、已是成员提示、过期与撤销邀请状态 |
| **Token 洞察 / 空状态** | `insights` | `FILL 0` | — | `20px` / `32px` | Token 统计 KPI 徽标与未采集空态引导 |
| **缓存命中 / 推理 / 性能延迟** | `bolt` / `psychology` / `speed` | `FILL 0` / `FILL 1` | `FILL 1` | `20px` | 缓存命中率、输出与推理占比、调用延迟指标卡 |
| **模型与请求类型筛选** | `memory` / `layers` | `FILL 0` | — | `16px`–`18px` | Token 统计顶部筛选栏下拉选择器 |
| **错误与异常提示** | `error` | `FILL 0` | — | `20px` | 统计请求异常提示与告警横幅 |

---

## 4. 色彩体系与语义 Token

所有颜色定义集中维护于 `apps/web/app/assets/css/tailwind.css`（使用 OKLCH 色彩空间与语义 CSS 变量），并通过 `@theme inline` 暴露为 Tailwind v4 工具类。

### 4.1 全局画布、表面与语义色

| 语义 Token | Tailwind 工具类前缀 | 浅色基准参考（Light） | 暗色适配规则（Dark） | 职责说明 |
| --- | --- | --- | --- | --- |
| `--background` | `bg-background` | 浅冷灰 `#f0f4f8` | 深冷岩灰（`oklch(0.16 0.012 255)`） | 全局主画布，与顶栏、侧边栏无缝融合 |
| `--card` / `--popover` | `bg-card` / `bg-popover` | 纯白 `#ffffff` | 抬升深灰（`oklch(0.21 0.014 255)`） | 内容卡片、登录卡片、下拉菜单与弹窗表面 |
| `--foreground` | `text-foreground` | 高对比深中性色 `#1f1f1f` | 浅冷白（`oklch(0.95 0.008 248)`） | 标题、品牌主名、正文与核心数据（正文不加 `antialiased`，保持中文自然笔画粗细） |
| `--muted-foreground` | `text-muted-foreground` | 中灰 `#444746` | 柔和浅灰（`oklch(0.71 0.018 250)`） | 品牌中文后缀、副标题、辅助说明、底部链接 |
| `--primary` | `bg-primary` / `text-primary` | Google Blue `#0b57d0` | 提亮天青蓝（`oklch(0.72 0.14 252)`） | 主操作按钮、链接高亮与核心焦点态 |
| `--primary-foreground` | `text-primary-foreground` | 纯白 `#ffffff` | 深海蓝（`oklch(0.18 0.04 255)`） | 主按钮前景文字与图标 |
| `--secondary` / `--muted` | `bg-secondary` / `bg-muted` | 极浅冷灰底 `#e7eef6` / `#e9eef6` | 次级深表面（`oklch(0.26 0.018 255)`） | 次要按钮、标签底色、骨架占位 |
| `--border` / `--input` | `border-border` / `border-input` | 极细浅冷灰边框 `#dde3ea` | 低透明白边（`oklch(1 0 0 / 12%–16%)`） | 卡片描边、输入框边界与轻量分组 |
| `--destructive` | `bg-destructive` / `text-destructive` | 语义警示红 `#b3261e` | 提亮珊瑚红（`oklch(0.704 0.191 22.216)`） | 删除、吊销密钥与错误告警 |
| `--chart-1` ~ `--chart-5` | `bg-chart-1..5` | 蓝 / 青绿 / 紫 / 琥珀 / 玫红 5 色序列 | 暗色高可读性提亮 5 色序列 | Token 时间序列、模型分布与成本拆解图表 |

### 4.2 侧边栏核心语义 Token

| 语义 Token | Tailwind 类 | 浅色基准参考（Light） | 暗色适配规则（Dark） | 视觉用途 |
| --- | --- | --- | --- | --- |
| `--sidebar` | `bg-sidebar` | 与 `--background` 一致（`#f0f4f8`） | 与暗色 `--background` 一致 | 侧边栏背景（与画布浑然一体） |
| `--sidebar-foreground` | `text-sidebar-foreground` | 高可读深中性 `#1f1f1f` | 浅冷白（`oklch(0.92 0.008 248)`） | 非激活态导航文字 |
| `--sidebar-accent` | `bg-sidebar-accent` | 标志性天蓝 `#c2e7ff` | 深蓝胶囊底（`oklch(0.29 0.055 245)`） | 激活项 `w-fit` 完整圆角胶囊背景 |
| `--sidebar-accent-foreground` | `text-sidebar-accent-foreground` | 高对比炭黑 `#1f1f1f` | 浅冰蓝（`oklch(0.92 0.04 235)`） | 激活项导航文字 |
| `--sidebar-primary` | `bg-sidebar-primary` | 深海蓝 `#004a77` | 亮天蓝实心圆（`oklch(0.74 0.13 245)`） | 激活项 `36px` 实心正圆图标底色 |
| `--sidebar-primary-foreground` | `text-sidebar-primary-foreground` | 与外层胶囊同色天蓝 `#c2e7ff`（**非纯白**） | 深海蓝（`oklch(0.18 0.04 255)`） | 激活项内部 `20px` `FILL 1` 实心图标前景色 |

### 4.3 侧边栏 8 组柔和彩色圆形徽标 Token

参考 Google Account 左侧导航的彩色圆标色盘，系统预置 8 组柔和底色 + 同色系深色前景图标 Token（定义于 `apps/web/app/assets/css/tailwind.css`）：

| Token 组 | 背景类 / 前景类 | 浅色模式（Light：柔和马卡龙圆底 + 深同色图标） | 暗色模式（Dark：低明度同色圆底 + 高亮柔和前景图标） | 推荐映射模块 |
| --- | --- | --- | --- | --- |
| **`nav-blue`** | `bg-nav-blue` / `text-nav-blue-foreground` | `#aec6f6` / `#1c419a` | 深蓝底 `oklch(0.32 0.07 260)` / 亮蓝 `oklch(0.84 0.095 260)` | 概览、个人与组织 |
| **`nav-purple`** | `bg-nav-purple` / `text-nav-purple-foreground` | `#d4bbf8` / `#502b9e` | 深紫底 `oklch(0.32 0.08 300)` / 亮紫 `oklch(0.84 0.11 300)` | Token 统计、AI 方案与洞察 |
| **`nav-indigo`** | `bg-nav-indigo` / `text-nav-indigo-foreground` | `#d4bbf8` / `#502b9e` | 深紫蓝底 `oklch(0.32 0.075 286)` / 亮紫蓝 `oklch(0.84 0.105 286)` | Harness 接入、关联拓扑 |
| **`nav-emerald`** | `bg-nav-emerald` / `text-nav-emerald-foreground` | `#87d392` / `#255128` | 深绿底 `oklch(0.32 0.075 148)` / 亮绿 `oklch(0.84 0.105 148)` | 设备与密钥、个人档案 |
| **`nav-sky`** | `bg-nav-sky` / `text-nav-sky-foreground` | `#92cdfa` / `#1d4973` | 深空蓝底 `oklch(0.32 0.075 240)` / 亮空蓝 `oklch(0.85 0.095 240)` | 安全性与登录 |
| **`nav-cyan`** | `bg-nav-cyan` / `text-nav-cyan-foreground` | `#92cdfa` / `#1d4973` | 深青底 `oklch(0.32 0.07 232)` / 亮青 `oklch(0.85 0.095 232)` | 模型与成本、钱包与配额 |
| **`nav-amber`** | `bg-nav-amber` / `text-nav-amber-foreground` | `#f4b98b` / `#6d3813` | 深琥珀底 `oklch(0.34 0.08 55)` / 亮杏 `oklch(0.86 0.1 55)` | 数据与存储、隐私设置 |
| **`nav-rose`** | `bg-nav-rose` / `text-nav-rose-foreground` | `#f3b2e1` / `#811751` | 深玫底 `oklch(0.33 0.08 348)` / 亮粉 `oklch(0.85 0.105 348)` | 成员协作、分享与告警 |

### 4.4 禁止魔法颜色硬编码（铁律）

- **严禁**在任何 `.vue` 模板或 TypeScript 样式映射中写死十六进制或 RGB 魔法颜色（例如 `bg-[#c2e7ff]`、`text-[#1f1f1f]`、`text-[#444746]`、`border-[#e0e3e7]`）。
- **必须**全部使用语义化 Tailwind Token（如 `bg-background`、`bg-card`、`text-foreground`、`text-muted-foreground`、`bg-sidebar-accent`、`bg-nav-emerald` 等），并使用 `cn()` 合并条件类名。
- 如确需新增语义色彩，必须先在 `apps/web/app/assets/css/tailwind.css` 同时声明 `:root` 与 `.dark` 双主题变量，再同步记录至本节。

---

## 5. 核心布局与组件视觉规格

### 5.1 顶部导航栏（Console Topbar）

对应组件：`apps/web/app/components/layout/console/ConsoleTopbar.vue`、`ConsoleBrand.vue`、`ScopeSwitcherDropdown.vue`、`ConsoleAccountMenu.vue`。

- **尺寸与表面**：
  - 固定高度 `64px`（`h-16`），`sticky top-0 z-30`。
  - 与画布无边界融为一体，**禁止添加底部边框（`border-b`）**；滚动时使用 `bg-background/90 backdrop-blur-md` 保持轻透。
  - 左右水平内边距：移动端 `16px`（`px-4`），桌面端 **`20px`**（`sm:px-5`，与左侧导航激活胶囊左缘严格垂直对齐）。
- **左侧区域（品牌排印）**：
  - 移动端显示 `menu` 圆形图标按钮（`md:hidden`）用于唤起 `ConsoleMobileDrawer`。
  - 品牌位严格采用**纯排印组合** `TokTaken 控制台`（无方框 Logo 图标）：`TokTaken` 为 `22px` / `font-medium`（`500`）/ `text-foreground`，后接 `控制台` 为 `22px` / `font-normal`（`400`）/ `text-muted-foreground`，两者间距 `6px`（`gap-1.5`）。
- **右侧区域（克制功能组）**：
  - **工作空间切换器**（`ScopeSwitcherDropdown`）：轻量圆角胶囊触发器，用于切换个人空间与组织空间。
  - **帮助按钮**：圆形幽灵图标按钮，使用 `<GoogleIcon name="help" :size="22" />`。
  - **快捷入口菜单**：圆形幽灵图标按钮，使用 `<GoogleIcon name="apps" :size="22" />`，展开 `rounded-2xl` 纯白浮层菜单。
  - **账户头像菜单**（`ConsoleAccountMenu`）：`36px`（`size-9`）圆形用户头像按钮，点击展开身份概览、工作区跳转与 `<GoogleIcon name="logout" />` 登出操作。

### 5.2 左侧导航栏（Console Sidebar）

对应组件：`apps/web/app/components/layout/console/ConsoleSidebar.vue`、`ConsoleSidebarNav.vue`、`ConsoleSidebarNavItem.vue`、`ConsoleSidebarFooter.vue`、`ConsoleMobileDrawer.vue`。

- **容器尺寸与定位**：
  - 桌面端宽度 **`276px`**（`md:w-[276px]`），水平内边距 **`20px`**（`px-5`，与顶栏左缘对齐），顶部间距 `12px`（`pt-3`），高度 `calc(100vh - 4rem)` 吸顶定位（`md:sticky md:top-16`）。
  - 导航列表项之间统一保留 **`4px` 间距（`gap-1`）**，每个导航项固定高度 **`48px`**（`h-12`），相邻 `36px` 圆形徽标之间恰好间隔 `16px`，同时确保悬停胶囊与激活胶囊之间留有清晰空隙。
  - 背景为 `bg-sidebar`（与 `--background` 一致），**无右侧分割线**。
- **垂直轴线对齐规则（关键细节）**：
  - 每一项导航图标均为 **`36px`（`size-9`）正圆徽标**，内部图标尺寸 **`20px`（`opsz 20`）**。
  - **激活态与非激活态的 `36px` 圆形徽标必须严格对齐在同一垂直轴线上**：所有导航项（无论激活与否）统一采用 **`6px` 上下左内边距（`p-1.5`）**与 **`10px` 图标文字间距（`gap-2.5`）**，确保从上到下所有圆形徽标左缘笔直对齐，绝不因激活胶囊包裹而左右错位。
- **激活态（Active Pill）**：
  - 采用 **`h-12 w-fit max-w-full`** 完整圆角天蓝胶囊包裹（`rounded-full bg-sidebar-accent p-1.5 pr-4`），胶囊高度 `48px`、宽度贴合当前条目文字内容。
  - 内部 `36px` 正圆为深海蓝实心底（`bg-sidebar-primary` `#004a77`），内嵌**与外层胶囊同色系的天蓝实心填充图标**（`text-sidebar-primary-foreground` `#c2e7ff`，`<GoogleIcon :name="item.icon" :filled="true" :size="20" />`）。
  - 文字为 `14px` / `font-medium` / `leading-5` / `text-sidebar-accent-foreground`（`#1f1f1f`）。
- **非激活态（Default & Hover）**：
  - 采用 `h-12` 圆角胶囊容器（可点击项为 `w-fit max-w-full rounded-full p-1.5 pr-3.5`，悬停时呈现 `hover:bg-foreground/[0.06]` 柔和胶囊底色）。
  - 内部 `36px` 正圆采用对应模块语义色（`bg-nav-*`）+ 深色同色系 `20px` 图标（`text-nav-*-foreground`，`<GoogleIcon :name="item.icon" :filled="Boolean(item.filled)" :size="20" />`）。
  - 文字保持高对比可读性（`text-[14px] font-medium leading-5 text-sidebar-foreground`），**不得大面积降透明发灰**。尚未开放的路线图条目可提供轻度态说明（如悬停可见 `即将上线`），但图标尺寸与对齐轴线必须与常规条目保持一致。
- **侧边栏底部（Sidebar Footer）**：
  - 固定沉底的横向辅助链接行：`12px`（`text-xs`）`text-muted-foreground`，包含 `隐私权`、`条款`、`帮助`、`关于`，悬停转为 `text-foreground`。
- **移动端抽屉（Mobile Drawer）**：
  - 小于 `md` 断点时隐藏固定侧边栏，通过 `ConsoleMobileDrawer` 复用同一套 `ConsoleSidebarNav` 与 `ConsoleSidebarFooter`。

### 5.3 登录页（Auth Layout）

对应布局与组件：`apps/web/app/layouts/auth.vue`、`apps/web/app/pages/login.vue`、`apps/web/app/components/features/auth/LoginCard.vue`。

- **页面布局**：全视口水平垂直居中（`flex min-h-screen w-full items-center justify-center bg-background p-4`），页面中不渲染顶栏与侧边栏。
- **登录卡片规格**：
  - 单卡片容器，最大宽度 **`420px`**（`w-full max-w-[420px]`），大圆角 **`rounded-3xl`**，纯白表面（`bg-card`）+ 极轻边框（`border border-border/70`），内边距充裕（`p-8`）。
  - **无密码设计**：仅展示 TokTaken 品牌标识、简洁标题说明、第三方 OAuth/OIDC 登录入口（GitHub 登录与 Logto 手机号登录）与必要错误提示（`LoginErrorAlert`）；**不提供**邮箱/密码表单、营销横幅或复杂多栏排版。

### 5.4 未登录首页 vs 已登录控制台隔离规范（GitHub 模式）

TokTaken 根路径 `/`（`apps/web/app/pages/index.vue`）遵循 **GitHub 模式** 的彻底态隔离，通过 `definePageMeta({ layout: false })` 与 `useAuthSessionQuery()` 动态切换布局壳层：

| 会话状态 | 渲染布局与视图 | 允许包含的内容 | 严禁出现的内容 |
| --- | --- | --- | --- |
| **会话解析中** | `AuthLoadingScreen` | 极简居中品牌加载态 | 未鉴权控制台骨架、公共页闪屏 |
| **未登录态（Guest）** | `layouts/public.vue` + `PublicHomeView` | 公共顶栏（品牌 + 登录入口）、产品定位 Hero、核心能力卡片、Device/Turn 采集接入预览、公共页脚 | 控制台侧边栏、账户头像菜单、空间切换器、内部空仪表盘 |
| **已登录态（Authenticated）** | `layouts/console.vue` + `ConsoleHomeView` | `ConsoleTopbar`、`ConsoleSidebar`、Google Account 风格居中身份主视觉（`96px` 头像、`28px` 居中主标题、邮箱/工作区信息、快捷入口卡片与隐私声明） | 公开营销落地页区块、公共页顶栏/页脚 |

> **子路由守卫**：所有控制台业务路由（`/analytics`、`/organizations`、`/devices`、`/security` 及未来 `/harnesses` 等）固定使用 `layout: 'console'`，并在未登录时由认证中间件引导至 `/login`。

### 5.5 组织管理页、确认弹窗与邀请同意页模式

- **组织列表与详情管理（`/organizations`、`/organizations/[id]`）**：
  - 使用 `layout: 'console'`，主内容沿用 `rounded-3xl` 纯白 `SectionPanel` 承载，面板头部通过 `#actions` 槽位放置圆角胶囊主操作（如 `创建组织`）或成员计数徽标（`tabular-nums`）。
  - 成员行与组织卡片统一采用 `rounded-2xl` 轻量嵌套表面（`bg-background/60 border border-border/75`），成员 RBAC 操作收敛在行尾 `DropdownMenu`（`more_vert`），对不可操作对象（自身与 `创建人`）不渲染冗余菜单按钮。
  - 高风险操作（创建组织、转让创建人身份、移除成员、退出组织）统一使用 CLI 托管的 `Dialog`（`rounded-3xl` 纯白弹窗，按钮采用 `rounded-full`）。
- **组织邀请同意页（`/invites/[token]`）**：
  - 公开可访问（未登录与已登录均可进入），复用 `layout: 'auth'` 的全视口居中单卡布局（`max-w-[460px] rounded-3xl bg-card border border-border/80`）。
  - 未登录访客展示明确登录引导并携带 `?next=/invites/<token>` 跳转 `/login`，登录后自动返回邀请页完成同意加入；无效 / 过期 / 已撤销状态展示居中圆形图标徽标（`link_off` / `schedule` / `cancel`）与清晰说明。

### 5.6 Token 统计分析页（`/analytics`）与图表色彩语义

对应页面与组件：`apps/web/app/pages/analytics.vue` 及 `apps/web/app/components/features/telemetry/*`。

- **宽画布壳层**：页面通过 `definePageMeta({ layout: 'console', wideContent: true })` 通知 `ConsoleShell` 将主内容区最大宽度由默认 `max-w-4xl` 放宽至 `max-w-6xl`，兼顾高密度图表阅读与四周冷灰画布呼吸感。
- **顶部筛选栏（`AnalyticsFilterBar`）**：纯白 `rounded-3xl` 卡片承载时间范围分段胶囊（`24 小时` / `7 天` / `30 天`）、聚合粒度切换（`1h` / `6h` / `1d`）、设备/Harness/模型/请求类型轻量 `DropdownMenu` 筛选胶囊与手动刷新按钮。
- **核心 KPI 卡片行（`AnalyticsKpiGrid`）**：4 列响应式纯白 `rounded-3xl` 卡片（总 Token 消耗、缓存命中率、输出与推理、调用与延迟），采用 `28px` `font-medium` `tabular-nums` 主数值与 `40px` 柔和彩色圆形徽标（`bg-nav-*`）。
- **纯 SVG 语义化图表色盘（`--chart-1` ~ `--chart-5`）**：所有趋势图、构成条与分布条严格使用 CSS 变量，天然支持浅色/暗色双模式：
  - `--chart-1`（蓝）：未命中输入（Uncached Input）与请求次数柱状图
  - `--chart-2`（青绿）：缓存读取（Cache Read）与 Harness 分布
  - `--chart-3`（紫）：输出 Token（Output）与请求类型分布
  - `--chart-4`（琥珀）：缓存写入（Cache Write）、按 TTL 划分的缓存档位（如 `5 分钟 (300s)` / `1 小时 (3600s)`）与平均延迟折线
  - `--chart-5`（玫红）：推理 Token（Reasoning）与平均 TTFT 首字延迟折线
- **联动交叉筛选与最近 Turn 列表**：点击模型、请求类型、Harness 或设备分布条即可直接切换顶部对应筛选条件；底部 `RecentTurnsCard` 使用等宽数字展示最近 Turn 的模型标签、调用耗时与精细 Token 构成。

### 5.7 通用卡片、圆角与间距约定

- **圆角阶梯**：
  - 标准功能卡片 / 区块容器：`rounded-2xl`（`16px`–`18px`）
  - 独立焦点卡片（登录卡、大型引导面板）：`rounded-3xl`（`24px`）
  - 导航胶囊、搜索栏、主操作按钮、圆形头像与徽标：`rounded-full`
  - 紧凑快捷芯片（Quick Chips）与下拉菜单项：`rounded-lg` / `rounded-xl`
- **主内容区宽度**：控制台主内容区默认居中限宽（一般内容 `max-w-4xl`，高密度分析图表页可放宽至 `max-w-6xl`），四周保留充足画布呼吸留白（`px-4 sm:px-8 pb-12 pt-4`）。
- **状态反馈**：加载态优先使用与最终布局几何一致的骨架屏（`Skeleton`）；空状态卡片保持纯白容器、单一清晰的引导行动按钮与 Material Symbols 图标。

---

## 6. 文档持续维护协议（Living Document Governance）

`docs/design-system.md` 不是一次性静态文档，而是随 TokTaken 演进持续更新的**活规范**。

### 6.1 必须同步更新本规范的触发场景

每当开发工作涉及以下任一变更时，**必须在同一个 Commit / PR 中**同步更新 `docs/design-system.md`：

1. **新增页面或修改核心壳层**：新增控制台页面、抽屉、弹窗模式，或调整 Topbar / Sidebar / Auth / Public 布局尺寸与交互规范。
2. **变更语义色彩 Token**：在 `apps/web/app/assets/css/tailwind.css` 中新增、调整或废弃任何 CSS 变量（含 `:root`、`.dark`、`--nav-*`、`--chart-*`）。
3. **调整字体与排版阶梯**：更改 Google Fonts 引入配置、字号/字重/行高阶梯或等宽数字排版规则。
4. **扩展标准图标映射**：为新业务模块（如 Token 统计、Harness 接入、告警、模型定价等）选定新的 Material Symbols 图标名称，均须登记至第 3.4 节映射表，防止同类概念出现多图标混用。
5. **新增跨模块基础组件**：在 `apps/web/app/components/common/` 中沉淀新的复用 UI 组件或其视觉规范。

### 6.2 PR / 提交审查必查清单（Design Review Gate）

在代码审查与提交前，贡献者及 AI Agent 必须逐项确认：

- [ ] **字体合规**：未引入未登记的第三方字体；主界面延续 `Google Sans` + `Noto Sans SC`，ID / 密钥 / 数值指标正确使用等宽字体或 `tabular-nums`。
- [ ] **图标合规**：所有应用与布局代码仅使用 `<GoogleIcon />`（Material Symbols Outlined），未新增 `@lucide/vue` 导入或手写通用 SVG；激活态与非激活态 `FILL` 轴使用准确。
- [ ] **色彩合规**：Vue 模板与 TS 代码中零硬编码魔法十六进制颜色，全部使用语义 Tailwind Token，且浅色/暗色双模式对比度均清晰可读。
- [ ] **几何对齐**：控制台顶栏无底边框、左侧导航 `36px` 正圆徽标严格沿同一垂直轴线对齐、导航项间距 `4px`、激活态为 `w-fit` 天蓝胶囊包裹。
- [ ] **文档同步**：本次变更涉及的任何新 Token、图标映射、排版或布局模式均已同步写入 `docs/design-system.md`。
