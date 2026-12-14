# VS Code 插件实践报告

Lab 1 Phase 2 · 第一部分 · [返回项目首页](../README.md)

[项目与分工](#team) · [安装与启动](#setup) · [A.1 文件标记](#a1) · [A.2 SVG 大纲](#a2) · [A.3 设计分析](#a3) · [验收清单](#checks) · [AI 协作记录](#ai)

**验收路线**　先按第 2 节启动扩展，再按第 3、4 节对照截图操作。要检查异常恢复，可在大纲示例中临时删除 `</svg>`，再撤销这次编辑。第 6 节列出每项要求对应的测试和实测证据。

<a id="team"></a>

## 1. 项目与分工

我们在同一个 TypeScript 扩展中实现了两项功能。A.1 让用户在打开文件前就能识别 SVG，A.2 让用户在编辑时从原生大纲定位到具体元素。两项功能分别向 VS Code 注册，使用同一个激活入口。

| 成员（GitHub） | 工作内容 | 提交记录 |
| --- | --- | --- |
| okyfh | 搭建扩展，开发 A.1，组织合并后的复验，补齐示例回归测试和 Phase 1 复用分析，整合报告 | [PR #1](https://github.com/okyfh/vscode-svg-tools/pull/1)、[PR #3](https://github.com/okyfh/vscode-svg-tools/pull/3) |
| Kerastaaa | 开发 A.2，实现嵌套大纲、源码定位与编辑更新，补充异常输入测试、示例工作区和截图 | [PR #2](https://github.com/okyfh/vscode-svg-tools/pull/2) |

[扩展源码](../src/)包含激活入口和两个提供者类。[调试配置](../.vscode/launch.json)指定演示目录和测试入口。[examples](../examples/) 保存演示文件，[test](../test/) 保存扩展宿主测试，本目录保存报告、[界面截图](images/)和[运行记录](verification.txt)。

<a id="setup"></a>

## 2. 安装与启动

1. 准备 Node.js 24、npm 和 VS Code 1.90 或以上版本。用 VS Code 打开包含 [package.json](../package.json) 的扩展根目录。
2. 在该目录的终端运行 `npm ci`。如需单独检查编译，运行 `npm run compile`。
3. 在「运行和调试」中选择第 3 节或第 4 节的配置，按 F5。[编译任务](../.vscode/tasks.json)会先生成 `out/extension.js`，再用临时配置启动扩展开发宿主。后续操作都在新窗口中完成。
4. 切换演示时，关闭开发宿主窗口，回到原窗口选择另一项配置，再按 F5。

<a id="a1"></a>

## 3. A.1 SVG 文件标记

### 操作与预期结果

选择 **Run SVG Tools**，查看[文件标记示例](../examples/file-badges/)。无需打开 SVG 文件。

| 操作 | 预期现象 |
| --- | --- |
| 对照 `example.svg` 和 `notes.txt` | 只有 `example.svg` 右侧显示 `[]`。 |
| 展开名称以 `.svg` 结尾的目录 `folder.svg` | 目录本身无标记，里面的 `nested.svg` 有标记。 |
| 打开 `example.svg` 查看文件名 | 文件名仍为 `example.svg`。标记只出现在资源管理器中。 |

![资源管理器中两个 SVG 文件有方括号标记，目录和文本文件无标记](images/vscode-svg-badge.jpg)

图 1　左侧两处 `[]` 由扩展提供。右侧图像由 VS Code 自带的 SVG 预览显示。标记未出现时，检查开发宿主的 `explorer.decorations.badges` 是否开启。

### 实现与边界

[SvgFileDecorationProvider](../src/SvgFileDecorationProvider.ts) 先忽略大小写检查 `.svg` 后缀，再用 `workspace.fs.stat` 确认条目类型包含 `FileType.File`。符合条件才返回 `new FileDecoration("[]", "SVG file")`。目录、文件已消失、查询失败或请求取消时返回 `undefined`。整个过程只查询文件元数据，不读取或改写 SVG 内容。

<a id="a2"></a>

## 4. A.2 SVG 大纲

### 操作与预期结果

选择 **Run SVG Outline**，在开发宿主中打开 [flowchart.svg](../examples/outline/flowchart.svg)。若显示图像预览，选择「重新打开编辑器的方式… → 文本编辑器」。若看不到大纲，使用「查看 → 打开视图… → 大纲」。

1. 展开原生大纲中的 `svg → g#flowchart` 和 `g#details`，对照下面的层级。无 ID 的 `text` 和 `path` 只显示标签名。
2. 点击 `rect#start`，编辑器应定位到第 **3 行第 6 列**，对应开标签的 `rect`。
3. 把 `id="start"` 改为 `id="updated"`。无需保存，大纲应刷新为 `rect#updated`。
4. 临时删除末尾的 `</svg>`。大纲应清空，扩展仍可运行。撤销删除后应重新出现 `rect#updated`，再撤销 ID 改动，确认恢复为 `rect#start`。

```text
svg
└── g#flowchart
    ├── rect#start
    ├── text
    └── g#details
        ├── circle#step
        └── path
```

![原生大纲展开两层分组，点击 rect#start 后定位到第 3 行的 rect 标签名](images/vscode-svg-outline.jpg)

图 2　VS Code 1.149.0 开发宿主中的大纲定位。左侧是原生大纲，右侧是可编辑源码。示例的[编辑器关联](../examples/outline/.vscode/settings.json)只在该示例工作区生效。

### 实现与异常恢复

[SvgDocumentSymbolProvider](../src/SvgDocumentSymbolProvider.ts) 读取当前编辑器中的 `TextDocument.getText()`。`saxes` 解析到开标签时创建 `DocumentSymbol`，将它加入父节点的 `children` 并压栈。遇到闭标签时弹栈并更新范围。节点按源码顺序排列，名称取 `标签名#id` 或标签名。

- `range` 覆盖整个元素，`selectionRange` 只覆盖起始标签名。解析器给出的 UTF-16 偏移通过 `TextDocument.positionAt` 转换为行列，测试覆盖 CRLF 和 emoji。
- 每次请求都解析当前文本。XML 不完整、根元素不符合 SVG 要求或请求取消时返回空数组。修复后下一次请求即可重建大纲，无须重启。
- 支持无命名空间和标准 SVG 命名空间的根元素，保留标签前缀。注释、CDATA 和 XML 声明不会生成伪节点。扩展不加载外部 DTD，不解析外部实体，也不进行完整的 SVG 规范校验。

<a id="a3"></a>

## 5. A.3 设计与分析

### 5.1 宿主与扩展的职责

| 环节 | VS Code | SVG Tools |
| --- | --- | --- |
| 启动与注册 | 读取扩展清单，加载入口，调用 `activate(context)` | 创建两个提供者，调用注册 API，把两个注册句柄放入 `context.subscriptions` |
| 文件标记 | 提供资源 URI，查询装饰并绘制标记 | 根据后缀和文件类型决定是否返回 `FileDecoration` |
| 大纲与跳转 | 提供当前文档，在编辑后重新请求符号，显示层级并执行跳转 | 解析内存文本，返回包含层级和源码范围的 `DocumentSymbol[]` |
| 生命周期 | 管理取消信号，在扩展停用时释放订阅 | 检查取消信号，避免返回已取消的查询结果 |

### 5.2 从注册到调用

[扩展清单](../package.json)声明 `onStartupFinished` 激活事件和编译后的入口。启动完成后，VS Code 调用 [activate()](../src/extension.ts)。两项注册完成后，宿主按各自的使用场景调用提供者，二者没有先后依赖。

```mermaid
sequenceDiagram
    participant V as VS Code
    participant E as 扩展入口
    participant F as SvgFileDecorationProvider
    participant D as SvgDocumentSymbolProvider
    V->>E: activate(context)
    E->>V: registerFileDecorationProvider(F)
    E->>V: registerDocumentSymbolProvider(selector, D)
    Note over E,V: 两个注册句柄交给 context.subscriptions
    opt 资源管理器请求文件标记
        V->>F: provideFileDecoration(uri, token)
        F-->>V: FileDecoration 或 undefined
    end
    opt 打开或编辑 SVG 文本
        V->>D: provideDocumentSymbols(document, token)
        D-->>V: DocumentSymbol 数组
        Note over V: 展示层级，点击节点时按 selectionRange 跳转
    end
```

例如，`example.svg` 还没打开时，资源管理器就可以查询它的标记。打开 SVG 文本后，选择器 `**/*.[sS][vV][gG]` 匹配到文件，大纲才会向文档符号提供者请求层级。大纲清空不会使文件标记失效。

### 5.3 文件装饰与 Decorator

经典 Decorator 中，被装饰对象和装饰器实现同一个组件接口。装饰器持有一个组件实例，调用时委托给它，再附加行为。多个装饰器可以逐层包裹。

本项目也能在保留原文件的同时增加可见信息。差异在于对象如何组合。`SvgFileDecorationProvider` 实现 [FileDecorationProvider](https://code.visualstudio.com/api/references/vscode-api#FileDecorationProvider)，接收 `Uri`，返回一份独立的 `FileDecoration`。它没有持有被包装的文件对象，也没有实现文件读写接口或转发读写请求。**组合文件条目与标记的是 VS Code 的资源管理器。** 因此这里体现了装饰的效果，代码结构采用宿主注册和回调机制。

### 5.4 文件装饰与 Adapter

从接口转换的角度，可以用 Adapter 的角色检查文件标记的调用关系。

| 经典角色 | 本项目中可对应的对象 | 具体作用 |
| --- | --- | --- |
| Client | VS Code 的文件装饰服务 | 按约定接口请求装饰 |
| Target | `FileDecorationProvider` | 定义 `provideFileDecoration(uri, token)` |
| Adapter | `SvgFileDecorationProvider` | 将文件类型与后缀判断转换为装饰结果 |
| Adaptee | 可类比为 `workspace.fs` 提供的文件系统能力 | `stat(uri)` 返回文件元数据，不直接提供标记 |

例如，`folder.svg` 的后缀匹配，`stat` 却表明它是目录，提供者把这个结果转换为 `undefined`。这种转换承担了适配职责。与典型的对象适配器相比，这个类直接调用宿主提供的文件系统 API，没有另外包装一个需要接入的旧组件。`FileDecoration` 是返回的数据，实际实现目标接口的是提供者。

### 5.5 Phase 1 代码复用评估

对照 Phase 1 CLI 的 `final` 版本，我们分别检查了解析、模型和遍历。A.1 只需要文件元数据。A.2 借鉴了树的组织方式，未直接引入 CLI 的运行代码。

| 模块 | 可复用的部分 | 本次选择及原因 |
| --- | --- | --- |
| 解析 · `src/infrastructure/SvgReader.ts`、`src/application/ShapeFactory.ts` | 识别 SVG 根元素、读取 XML 元素与属性的思路 | `SvgReader.parse()` 返回面向六种可编辑图形的 `ReadResult`，会规范化样式和变换、补齐缺失的 ID，并拒绝不支持的图形。大纲需要保留 `path`、无 ID 节点和原始位置，因此用 `saxes` 直接解析当前文本。 |
| 模型 · `src/domain/` 下的 `SvgDocument`、`Shape`、`Group` | 以父子关系组织容器与叶子 | CLI 模型维护画布、全局 ID 和编辑约束，缺少源码选中范围。`DocumentSymbol` 可以同时保存原始节点名称、子节点和定位范围。 |
| 遍历 · `src/cli/TreeFormatter.ts` | 按 `children` 顺序遍历容器和叶子 | `TreeFormatter.format()` 输出带树线的字符串。原生大纲需要可点击的节点，扩展用开闭标签事件维护栈，构造符号树，交给 VS Code 渲染。 |

示例中的 `path` 和无 ID 的 `text` 可以直接检验这项取舍。将来若两端需要共享解析代码，适合抽取保留原始标签、属性和源码范围的 XML 读取层，把补 ID 和图形校验留给 CLI。

<a id="tests"></a>

## 6. 测试与质量保证

### 6.1 运行方法

按[第 2 节](#setup)安装依赖后，选择 **Test SVG Tools (A.1 + A.2)** 并按 F5，在调试控制台查看结果。[测试入口](../test/run.cjs)依次执行 [A.1 测试](../test/file-decoration.cjs)和 [A.2 测试](../test/outline.cjs)。

也可在扩展根目录执行下列命令。需先将 `code` 加入 PATH。临时数据目录下的 `logs/` 保存运行日志。单独执行 A.2 时，将 `test/run.cjs` 改为 `test/outline.cjs`。

**macOS / Linux**

```bash
npm run compile
svg_tools_test_dir="$(mktemp -d)"
code --user-data-dir="$svg_tools_test_dir/data" \
  --extensions-dir="$svg_tools_test_dir/extensions" \
  --extensionDevelopmentPath="$PWD" \
  --extensionTestsPath="$PWD/test/run.cjs" \
  --skip-welcome --skip-release-notes --wait
```

**Windows PowerShell**

```powershell
npm run compile
$svgTestData = Join-Path $env:TEMP ('svg-tools-test-' + [guid]::NewGuid().ToString('N'))
code --user-data-dir "$svgTestData" --extensions-dir "$svgTestData/extensions" `
  --extensionDevelopmentPath "$PWD" --extensionTestsPath "$PWD/test/run.cjs" `
  --skip-welcome --skip-release-notes --wait
```

### 6.2 测试范围与结果

A.1 测试在临时目录创建文件和目录，直接调用提供者，检查大小写后缀、目录排除、文件消失、取消请求和源文件内容。界面上的标记由[图 1](#a1)验证。

A.2 同时检查提供者返回值和 VS Code 的 `vscode.executeDocumentSymbolProvider` 注册入口。除示例外，测试还覆盖注释、CDATA、实体、命名空间、属性里的 `>`、emoji 后的源码偏移、取消请求和磁盘内容保护。自动测试检查定位范围，实际点击由[图 2](#a2)和开发宿主复验确认。

| 日期 | 环境 | 结果 |
| --- | --- | --- |
| 2026-12-10 | Windows · VS Code 1.90.2 便携版 | 编译和两套自动测试通过。大纲截图另取自本机 1.149.0 开发宿主。 |
| 2026-12-13 | macOS · VS Code 1.115.0 | 两套测试通过，宿主退出码 0。点击仓库示例的 `rect#start`，定位到第 3 行第 6 列。 |
| 2026-12-14 | macOS · VS Code 1.115.0 | 整理报告时再次编译并运行两套自动测试，宿主退出码 0。 |

测试输出摘录、环境及异常恢复说明见[验证记录](verification.txt)。[TypeScript 配置](../tsconfig.json)启用 `strict` 和 `noEmitOnError`。由于 `saxes` 的声明文件在 TypeScript 7 下存在泛型约束错误，`skipLibCheck` 跳过声明文件检查，项目源码仍按严格模式编译。

<a id="checks"></a>

### 6.3 验收清单

| 要求 | 验证方法与证据 | 结果 |
| --- | --- | --- |
| SVG 显示 `[]`，目录和其他文件无标记 | [图 1](#a1)并排对照，自动测试另检查 `nested.SVG` | 通过 |
| 文件名和内容保持不变 | 对照资源管理器中的名称，测试读取原路径并逐字比较内容 | 通过 |
| 原生大纲显示根、嵌套分组及无 ID 元素 | [图 2](#a2)与自动测试中的树结构断言 | 通过 |
| 点击节点定位源码 | 实际点击 `rect#start`，测试另检查仓库示例的行列和选中文字 | 通过 |
| 编辑后自动更新 | 未保存修改 ID，界面和注册入口均返回新名称 | 通过 |
| 不完整 XML 不使扩展崩溃 | 删除结束标签后大纲清空，补回后恢复。测试另覆盖错配、缺引号、多根、未知实体和空文本，修复后可查到 `g#recovered` | 通过 |
| 安装、示例与 A.3 分析 | [启动说明](#setup)、[示例](../examples/)、[宿主调用、模式对比和复用评估](#a3) | 已提供 |

<a id="ai"></a>

## 7. AI 协作与迭代记录

### 7.1 A.1 开发回顾 · okyfh

**一个扩展能不能分两次做？** 开始时我不确定，是否必须等大纲也写完，才能向 VS Code 注册文件标记。我还担心分别注册会得到两个扩展。跟 Codex 对照注册接口后，我决定先完成 A.1，让队友能在同一个入口里接入 A.2。我要求按开发节点提交，先搭好能编译的骨架（`1d6522d`），再加文件标记和测试（`74fb2b8`），最后补运行说明和截图（`bfd3e89`）。

**用一个容易误判的目录检查规则。** Codex 在实现时发现，光看后缀会把 `folder.svg` 目录也标出来。我们把这个目录和里面的 SVG 文件一起放进示例。Codex 加入文件类型检查，在真实扩展宿主中跑测试，核对文件内容没有改变，再打开资源管理器确认目录和文件的显示差异。这也让验收时能在一个窗口里同时看到正例和反例。

**回头检查协作记录。** 功能完成后，我重新读了作业，发现原来的文字只讲了最后选用的方案，看不出谁检查过 AI 建议。我把原文中的要求发给 Codex，让它对照提交记录和实际测试补充过程（`f711400`）。这里把自动测试和界面操作的执行者写清楚，便于组员复核。

### 7.2 A.2 开发回顾 · Kerastaaa

**先厘清大纲由谁显示。** 我把原生 Outline 的要求和 A.1 的实现一起交给 Codex 检查。我们沿用了已有的激活入口，另注册文档符号提供者，让 VS Code 负责树的显示和跳转。为了检查解析方案，我要求核对嵌套关系、源码范围和未保存编辑，还加入了注释、CDATA、属性中的 `>` 和 emoji 等输入。

**遇到空结果时，先分清测的是哪一层。** 测试中，提供者对不完整 XML 返回空数组，但通过 VS Code 命令查询时也可能得到 `undefined`。我们保留了直接调用时的空数组断言，在集成测试中将命令的空结果统一后再检查，并且继续输入合法 XML，确认大纲能恢复。

**定位范围对了，为什么还看不到大纲？** 调试时，我看到“活动编辑器无法提供大纲信息”，点击元素又打开了图像预览。我把截图交给 Codex 排查。测试中标签范围是正确的，界面上打开的却是预览器。于是我们只在 A.2 的示例工作区把 SVG 关联到文本编辑器，让调试配置打开该目录（`d473293`）。随后在原生大纲里点选 `rect#start`，确认跳到第 3 行。这个调整没有改变其他工作区的编辑器偏好。

### 7.3 合并后的集成复验 · okyfh

**测试通过，老师照着说明操作也能复现吗？** 队友合并后，我要求 Codex 检查合并版本的完成度，并实际运行扩展。检查发现，自动测试自己构造了含矩形的 SVG，而仓库里供验收的 `flowchart.svg` 第 3 行却是空的。两套测试都能通过，照着截图操作的人却找不到 `rect#start`。

我要求按交付标准修正。Codex 把矩形补回示例，并让测试通过已注册的提供者直接打开这份文件，检查节点名称、行列和选中的 `rect`（`b8c1dc1`）。随后 Codex 在开发宿主中点击同一节点，确认状态栏显示第 3 行第 6 列，并对照 Phase 1 的 `final` 补齐复用评估（`f61ef0d`）。

最后我按老师验收的顺序重看仓库，发现文件标记和大纲的说明分散在两份文档里，设计分析也要来回找。我提出按 A.1、A.2、A.3 整合，保留两位成员各自的开发经历。Codex 据此整理报告，把截图放在操作步骤旁，并把每项验收要求对应到可以复查的证据。
