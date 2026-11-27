# Kivisense CRM Design

本文件是仓库中唯一的 UI 视觉与交互规范。它整理现有 CRM 已经采用的语言，不创造另一套设计系统。

## 事实来源

发生冲突时，按以下顺序判断：

1. 本文件定义的视觉、密度与交互规则。
2. 当前已经成熟并被接受页面的产品结构和行为：Lead List / Detail、Deal List / Detail、Customer / Member List / Detail、AppShell、Sidebar、Header。
3. 已迁移页面在 `components/ui/` 与共享 CRM 组合中实现的 shadcn/ui 组件行为。
4. `tokens.css`、`app.css`、`components.css` 中仍符合本文件的共享语义与产品组合。
5. 迁移前页面的既有交互结果；旧 Semi 组件、类名和 token 只作为历史迁移输入，不是新增实现依据。
6. 外部产品参考；它们只提供交互思路，不提供视觉标准。

真实页面对业务信息结构、任务流程与密度具有事实优先级，但迁移前的 Semi primitive 外观、DOM 和类名不能推翻本文件规定的目标组件基础。若要有意改变成熟模式，应同时修改共享实现和本文件，不能在单个模块中悄悄建立新标准。

以下文件不是视觉规范：

- 模块需求、字段映射和业务规则；
- `*_ACCEPTANCE.md`、QA 证据、问题记录和历史截图；
- 过去某一轮的 UI 修正说明；
- 外部产品截图或描述。

## 当前视觉语言

Kivisense CRM 的实际特征是：

- 紧凑、平静、结构清楚、信息密度高；
- 浅灰画布、白色内容表面、轻边框、小圆角、克制阴影；
- 品牌绿色只用于重点、选中、状态和主要动作；
- 层级主要来自排版、对齐、边界和留白，不依赖装饰；
- 表格、工具栏、线性页签和信息侧栏承担主要信息组织；
- 状态标签低饱和、内容宽度自适应，不把所有字段做成 Tag；
- 不追求大标题、大留白、大圆角、渐变、玻璃效果或卡片墙。

颜色、字号、间距、圆角和响应式断点以 `tokens.css` 的语义变量及已迁移共享组件为准。迁移前 CSS 只提供需要复现的测量依据。新模块必须复用语义 token 与共享组合，不在文档、utility class 或模块 CSS 中复制一套近似值。

## 基础实现

- React 与 TypeScript 提供页面结构、状态连接和行为，Vite 负责构建。
- Tailwind CSS、仓库自有的 shadcn/ui 组件源码、所需 Radix primitives 与 Lucide Icons 是目标组件基础；Recharts 继续负责图表。
- `frontend-react/src/components/ui/` 只放通用 primitive，不读取 CRM store、Mock Data 或业务类型。
- `frontend-react/src/components/crm/` 组合 PageHeader、DataTable、DetailWorkspace、FormSheet、StatusBadge、EmptyState 等跨模块产品模式。
- `frontend-react/src/styles/tokens.css` 定义唯一的 Kivisense 语义 token，并映射到 Tailwind / shadcn 变量；组件和模块不能复制一套近似色值。
- `frontend-react/src/index.css` 只汇总 Tailwind 基础、正式 token 与正式样式入口。
- `app.css` 管理 AppShell、Sidebar、Topbar 与页面画布；`components.css` 管理无法仅靠 primitive 表达的共享产品组合。
- 模块 CSS 只处理该模块无法由共享结构表达的布局或组合，不重新实现 Dialog、Select、Tabs、Table、Tooltip 等基础交互。

正式实现不得导入 Semi、加载 Semi adapter / theme，或依赖 `.semi-*` 与 `--semi-*`。不要用兼容 wrapper 把 Semi 伪装成 shadcn/ui，也不要创建 `override.css`、`fix.css`、`legacy.css` 或其他补丁式样式来源。

## AppShell

保留当前 `AppShell` 的信息架构和行为，并以共享 shadcn/ui 组件重建其实现：

- 固定侧栏、紧凑 Topbar、面包屑、范围信息和用户入口；
- 侧栏使用分组导航、图标、计数与低强调选中态；
- 窄桌面自动折叠侧栏，页面内容不得产生 document 横向滚动；
- 模块只能增加合法导航项，不能重新定义 Shell 的尺寸、字体或色彩。
- 顶部工作区 Tab 用于在“销售 CRM”和“会员营销 CRM”之间切换；侧栏只显示当前工作区的导航，不把两个 bounded context 混排在同一导航树中。
- 正常业务导航不展示 Prototype 设置入口；恢复与演示维护能力不作为侧栏业务模块。

## 列表页

成熟列表页结构是：

`PageHeader → 可选的紧凑指标条 → data-surface → table-toolbar → Table`

- PageHeader 保持短标题和一个明确的主要动作；不在标题下重复解释页面用途，业务口径放到具体指标帮助或字段帮助中；
- 所有列表搜索使用全字段匹配，并包含已解析的关联对象字段；筛选工具栏控件统一为 10px 字号；
- “最后活动”和“创建时间”统一通过 locale-aware formatter 输出：中文为 `yyyy/MM/dd HH:mm:ss`，英文为英文月份格式并保留秒；
- Lead、Deal、Contact、Organization 等详情工作区统一使用 shadcn `TabsList` / `TabsTrigger` / `TabsContent`，每个活动面板以 shadcn `Card` 承载；
- 搜索与筛选集中在 toolbar，不用装饰卡片分散；
- 表格字段服务于识别、比较和行动；宽表在容器内部滚动；
- 主标识进入详情，常用操作直接显示，低频操作进入更多菜单；
- 分页、Loading、Empty、Error 和权限禁用使用现有共享状态；
- 指标条只在成熟页面已有或业务确实需要时使用，不把普通列表改造成 Dashboard。

## 详情页

成熟详情页结构是：

`DetailWorkspace → compact header → main record-tabs surface + optional information rail`

- 标题区呈现记录身份、必要状态和少量关键上下文；
- 主内容使用 shadcn 默认 `Tabs`，每个 `TabsContent` 以 `Card` 承载当前任务内容；
- 右侧 `SideSection` / `DataList` 只放真实业务身份、关系和上下文；
- 主区和侧栏沿用 `detail-grid` 的现有宽度与响应式行为；桌面信息栏以 320px 为基准，窄桌面可收至 290px，不能挤压主任务区；
- 不建立无边界白页，也不为每组字段创建独立 Card；
- Card 用于真实内容边界，不是装饰。保留一个主工作表面和必要的信息卡，避免嵌套与碎片化。
- 已经由产品确认的详情页信息架构不能在纯视觉精修中被重新分组、增加一级页签或改造成新的导航层级。
- 详情标题下的少量关键属性可以使用共享 `SummaryStrip`，相邻信息以 1px 内边框分隔；禁止用带宽度或背景色的 Separator 造成灰色缝隙。它不是第二套卡片，也不能重复整个右侧信息栏。
- 联系人、成员等“人”的关联记录使用头像 + 姓名 + 职位/联系方式的紧凑 Card；加载时使用与最终结构一致的 `Skeleton`，不能用一块无结构灰条代替。
- 详情信息卡只要当前角色具备写权限，就必须提供明确的编辑入口并打开可提交的编辑表单；装饰性铅笔、无动作按钮和只读占位不算编辑能力。

## 创建与编辑

- 简单业务对象优先使用 Quick Create / Edit Modal，在不离开当前工作区的前提下完成核心记录创建或轻量编辑；
- 当前页面上下文内较复杂的查看或编辑使用共享 Sheet；完整 Record Detail 使用独立详情页；
- 创建与编辑尽量使用相同字段顺序和表单结构；
- 普通表单使用现有 `form-stack` 或 `form-grid`，保持一到两列；
- Header、关闭、滚动区和 Footer 不做模块级重新设计；
- 从 DropdownMenu 打开 Dialog / Sheet 时先关闭菜单；子面板打开时隐藏父面板并保留上下文，避免多个可操作浮层叠在一起；
- 一个表单通常只有取消和一个主要提交动作；
- Contextual Sheet 的核心字段应通过复合信息单元、合理列宽或分组在抽屉内完整阅读，不能依赖横向滚动完成主要任务；
- Dialog 同样可用于确认或短暂聚焦的只读内容；它不是所有创建流程的强制容器；
- 只有流程存在强顺序、前一步决定后一步且无法合理先创建对象时，才使用 Wizard / Stepper；不能默认引入全屏向导或嵌套页面。
- 输入项使用 `Field → FieldLabel → control → FieldDescription / FieldError`。只有字段实际无效时，才同时在 `Field` 设置 `data-invalid`、在控件设置 `aria-invalid`；不能让所有字段默认处于错误态，也不能只显示 Toast 而缺少字段级定位。
- 可编辑的 Input、Select、Combobox 与 MultiSelect 使用白色表面；灰色背景只表示真正的 disabled / read-only 状态。提示文字必须解释用户下一步，不展示内部权限或数据实现术语。
- Select、Combobox、MultiSelect、DropdownMenu 和 Command 的弹层必须限定最大高度并支持纵向滚动；在桌面和 Sheet 内都要验证首项、末项与键盘导航可达。
- 单选方案使用 `RadioGroup` 的 Choice Card 组合；二态开关使用 `Switch`，需要解释时使用 Switch Choice Card。不要用 Button 或自制边框块模拟选择状态。
- 所有日期与日期时间选择通过共享 `DatePicker` / `DateRangePicker` 组合，底层使用 shadcn `Calendar + Popover`；业务页面不得直接呈现浏览器原生日期选择器。Dashboard 日期范围使用同一组合扩展快捷区间、双月日历、开始/结束日期和明确的取消/应用动作，不能退回普通 Select。

## 导航、页签与分页

- AppShell 使用共享 shadcn `Sidebar` 组合，保留分组、计数、折叠、移动端 Sheet、键盘与可访问名称；业务页面不得实现第二套侧栏。
- 同一层内容切换使用 shadcn `Tabs`。详情页和概览页使用默认 `TabsList` / `TabsTrigger` 表面，每个 `TabsContent` 使用真实 `Card` 形成明确内容边界；触发器保持内容宽度，不能平均拉伸成导航卡片。只有产品明确要求弱化层级时才使用 `variant="line"`。不要叠放两层同权重页签，也不要用 Button 组伪装 Tab。
- 数据列表使用共享 shadcn `Pagination` 组合。页数较多时显示首尾页、相邻页与省略号；只有业务需要时显示每页行数选择器，并在数据或页大小变化后修正当前页。
- Loading 使用与最终内容结构匹配的 shadcn `Skeleton`；Empty 和 Error 保持独立语义，不能用 Skeleton 表示空数据或错误。
- 图表使用共享 `ChartContainer / ChartTooltip / ChartTooltipContent` 组合并继承语义颜色；指标切换是数据视图控制，不额外创建装饰性 Dashboard 卡片。
- Dashboard 的汇总、趋势、分布和表格聚合指标必须在指标名称旁提供统一的 `CircleHelp + Tooltip + Popover`：悬浮提示可查看口径，点击展示时间范围、过滤范围、分子/分母、去重键和排除条件；图标必须有双语可访问名称，且不能嵌套在另一个 Button 中。

## 表格、状态与动作

- 使用共享 CRM DataTable（由 shadcn Table 组成；确有排序、筛选、分页或选择状态时才接入 TanStack Table）并保持现有行高、表头、Hover、边框及操作列；
- Sales Lead 列表的前三个业务字段固定为“线索描述、客户姓名、组织”：销售只填写一项必填描述，系统从描述自动生成兼容旧模型的内部标识，界面不要求销售另起名称；客户姓名使用头像身份单元，个人客户的组织明确显示“未关联组织”；加载态必须以相同列序呈现结构匹配的 shadcn `Skeleton`；
- 状态优先使用共享 `StatusBadge` 的低饱和语义；
- 每个页面只突出一个主要动作；
- 常用次级操作使用普通 secondary 或 ghost Button；
- 低频与危险操作进入 DropdownMenu，并在执行前用 AlertDialog 确认真实后果；
- 表格行操作默认保留一个常用动作，其余动作进入 More；不要把同权重操作全部平铺；
- 已经产生历史事实的运行中数量不能用普通编辑直接覆盖，应提供明确的“调整”动作并展示调整前后结果；
- 重复配置的批量生成应先预览数量与结果，再确认提交；表格用复合单元格组合日期 / 时间、已用 / 剩余等同一含义的信息，技术标识放详情而不是铺满主表；
- 图标按钮必须有可访问名称；信息卡编辑入口使用共享的小型编辑图标；
- 不把五个同权重按钮并排，不用颜色制造虚假优先级。

## 内容与文案

- 使用操作者能理解的自然业务语言；
- 页面不展示架构说明、数据库名、实现免责声明或测试术语，除非该页面本身就是技术管理工具；
- 空值、未知值和不可用状态必须明确，不能伪装为 0 或自动补值；
- 中英文混用以现有业务对象命名为准，不为视觉统一擅自重命名模型。
- 全局语言切换固定放在登录面板右上角和登录后的 Topbar 操作区，使用紧凑的“中 / EN”双选控件，不新增页面级语言入口。
- 中文是默认语言，并保留 Lead、Deal、Customer 等已经确立的业务对象名；英文翻译界面文案、日期和已知演示标签，但不翻译真实姓名、原始 ID、编码或用户输入。
- 切换语言只改变显示与 `html.lang`，不得修改业务 Store、权限范围、筛选条件或业务 LocalStorage。

## 新 UI 的决策方式

开始修改前：

1. 找到最接近的成熟 Lead、Deal、Customer 或 Member 页面。
2. 比较它的信息结构、任务流程、密度、共享组合和交互状态；不要复制 legacy library 的 DOM 或类名。
3. 复用 `components/ui/` primitive 与共享 CRM 组合；只有业务差异才允许新增模块组合。
4. 检查 Loading、Empty、Error、权限、Hover、Focus、Selected、内部滚动和窄桌面状态。
5. 若找不到本地先例，先提出最小扩展，不以外部产品截图直接定义 Kivisense。
6. 构建成功只证明代码可打包，不证明页面合格；每次视觉或表单修改必须进入真实详情、非默认 Tab、编辑 Sheet、长选项列表和中英文状态完成浏览器验收。

## 外部参考

外部产品只能作为 Interaction Reference，例如 Quick Create、record-first、抽屉使用时机或信息架构启发。不得写成“视觉应该像某产品”，不得用外部产品的间距、卡片、字体或色彩覆盖当前 CRM。

需要讨论外部参考时，只读取 [kivisense-admin-design/REFERENCES.md](../.agents/skills/kivisense-admin-design/REFERENCES.md)。默认不复制第三方源码；任何源码复用都必须另行核对精确文件与许可证。
