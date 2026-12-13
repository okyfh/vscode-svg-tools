# A.2 SVG 大纲

## 运行与验收

1. 在仓库根目录运行 `npm ci` 和 `npm run compile`。
2. 用 VS Code 打开仓库，在「运行和调试」中选择 **Run SVG Outline**，按 F5。
3. 在扩展开发宿主的资源管理器中打开 `flowchart.svg`。A.2 示例工作区已把 `.svg` 默认编辑器关联为文本编辑器；若 VS Code 仍打开预览，通过「重新打开编辑器的方式…」选择文本编辑器。
4. 在资源管理器下方展开原生「大纲 / Outline」。若没有该视图，通过「查看 → 打开视图… → 大纲」打开。
5. 展开 `svg → g#flowchart` 及 `g#details`，可以看到所有容器和叶子，未设置 id 的元素显示为 `text`、`path`。点击 `rect#start` 应定位到源码第 3 行的 `rect` 标签名。
6. 将 `id="start"` 改成 `id="updated"`，无需保存，稍等大纲自动刷新为 `rect#updated`。
7. 暂时删除末尾的 `</svg>`，大纲清空；补回后层级恢复。扩展仍运行，A.1 文件标记仍可使用。

![原生大纲中的 rect#start 定位到源码第 3 行，并展示嵌套分组和无 id 元素](images/vscode-svg-outline.jpg)

截图来自实际扩展开发宿主；界面版本为 VS Code 1.149.0。截图右侧是 VS Code 的文本编辑器，左侧是 VS Code 原生大纲，节点由本扩展提供。

## 实现边界

- 通过 `registerDocumentSymbolProvider` 注册原生文档符号，不创建自定义树视图。文件选择器匹配大小写不敏感的 `.svg` 后缀，不依赖编辑器把 SVG 识别为 XML 还是其他语言。
- `SvgDocumentSymbolProvider` 使用 `saxes` 解析 XML，通过栈生成 `DocumentSymbol.children`。保留源码中的元素顺序，不限制标签种类，也不要求元素拥有 id。
- `range` 覆盖完整元素，包括结束标签；`selectionRange` 指向起始标签名，供原生大纲定位。使用 UTF-16 源码偏移和 `TextDocument.positionAt`，支持 CRLF、中文及 emoji。
- VS Code 在内容变化后重新请求符号；每次解析当前内存文本，不读取旧磁盘内容，不缓存旧树，不修改文件。注册返回的 Disposable 放入扩展订阅列表。
- XML 不完整或格式错误时整棵树返回空，修复后重新生成。注释、CDATA、XML 声明不生成节点。支持标准 XML 实体与命名空间前缀；不加载外部 DTD，不解析外部实体，不做完整 SVG 规范校验。根元素必须是 SVG（无命名空间或标准 SVG 命名空间）。
- 新增运行依赖 `saxes`。其发布的声明文件在当前 TypeScript 7 严格检查中有泛型约束错误，因此配置 `skipLibCheck` 跳过依赖声明文件检查；项目自身仍开启 `strict` 和 `noEmitOnError`。

## 自动测试

测试在真实 VS Code 扩展宿主中执行，`test/run.cjs` 先回归 A.1，再执行 A.2。`test/outline.cjs` 同时直接检查提供者结果，并通过 `vscode.executeDocumentSymbolProvider` 验证实际注册与编辑后的更新。

另外，自动测试通过已注册的提供者打开仓库随附的 `flowchart.svg`，确认 `rect#start` 的标签名确实位于第 3 行第 6 列。

Windows PowerShell（先确保 `code` 命令在 PATH）：

```powershell
npm run compile
$svgTestData = Join-Path $env:TEMP ('svg-tools-test-' + [guid]::NewGuid().ToString('N'))
code --user-data-dir "$svgTestData" --extensions-dir "$svgTestData/extensions" `
  --extensionDevelopmentPath "$PWD" --extensionTestsPath "$PWD/test/run.cjs" `
  --skip-welcome --skip-release-notes --wait
```

macOS / Linux：

```bash
npm run compile
svg_test_data="$(mktemp -d)"
code --user-data-dir="$svg_test_data" --extensions-dir="$svg_test_data/extensions" \
  --extensionDevelopmentPath="$PWD" --extensionTestsPath="$PWD/test/run.cjs" \
  --skip-welcome --skip-release-notes --wait
```

成功日志包含 `A.1 file decoration checks passed` 和 `A.2 outline checks passed`，可在临时数据目录的 `logs/` 中查看。单独执行 A.2 时，将入口改为 `test/outline.cjs`。

也可以在仓库的调试配置中选择 **Test SVG Tools (A.1 + A.2)** 后按 F5，在调试控制台检查成功日志。

2026-12-10 实测：`npm run compile` 通过，VS Code 1.90.2 独立扩展宿主中 A.1、A.2 测试全部通过。测试成功输出摘要见 [a2-verification.txt](a2-verification.txt)。本机 VS Code 的更新安装器当时占用独立启动锁，因此使用官方 1.90.2 便携版完成自动测试；实际界面截图来自本机 1.149.0 的开发宿主。

| 验证项 | 自动测试内容 |
|---|---|
| 嵌套与无 id | 根、两层分组、矩形、无 id 的 text/path 的完整层级 |
| 源码定位 | 标签名选择范围、完整元素范围、父子范围包含关系 |
| 编辑更新 | 修改未保存文档的 id，通过 VS Code 注册入口查询新名称 |
| 异常与恢复 | 缺失结束标签、错配、属性引号不完整、多根、未知实体、空文本；修复后重新查询 |
| XML 边界 | 注释和 CDATA 不产生伪节点；实体解码、命名空间、属性中的 `>` |
| 编码与文件保护 | CRLF、emoji 后的偏移、大小写 SVG 后缀、取消请求、不写回源文件 |

## 合并后的交付复验

2026-12-13，Codex 在本机 VS Code 1.115.0 扩展宿主中重新运行了 A.1 和 A.2 的测试，两套测试均通过，宿主以状态码 0 退出。使用 **Run SVG Outline** 打开仓库随附的示例，在原生大纲点击 `rect#start`，状态栏显示第 3 行第 6 列。测试覆盖不完整 XML 下的大纲空结果及恢复，详见 [验证记录](a2-verification.txt)。

## A.2 与 AI 的协作记录

**先对齐大纲要呈现的内容。** 我把作业要求中“使用 VS Code 原生 Outline”的要求和 A.1 已有实现一起交给 Codex 检查，确认 A.2 应扩展同一个插件：A.1 继续提供资源管理器标记，A.2 另外注册文档符号提供者。实现时保留根元素、嵌套容器和叶子；节点有 id 时显示 `标签名#id`，无 id 时只显示标签名。

**检查 XML 和源码定位的边界。** 我让 Codex 核对标签嵌套、源码范围和编辑更新。实现使用 XML 解析器处理文档，而不是用正则直接找标签；测试进一步覆盖了注释、CDATA、属性中的 `>`、命名空间、中文和 emoji 后的偏移，以及缺少结束标签等输入。自动测试检查大纲节点选中范围确实截取到起始标签名，并检查元素范围和父子范围的包含关系。测试过程中还发现，VS Code 的 `vscode.executeDocumentSymbolProvider` 命令在没有符号时会返回 `undefined`，而提供者自身返回空数组；据此修正了集成测试的断言，并重新跑通测试。

**根据界面现象区分插件和编辑器的问题。** 第一次调试 A.2 时，我看到大纲提示“活动编辑器无法提供大纲信息”；点击元素时，VS Code 又打开了 SVG 图像预览。我把截图交给 Codex 检查后，发现大纲节点的源码范围是正确的，问题在于 VS Code 把 `.svg` 关联到了图像预览器，预览器不提供文本大纲。于是我们只在 `examples/outline/.vscode/settings.json` 中把 A.2 示例的 SVG 默认编辑器设为文本编辑器，并调整 `Run SVG Outline` 配置，让开发宿主打开示例目录。这样设置局限在 A.2 示例，不改变 A.1 的文件标记，也不覆盖用户其他工作区的偏好。随后在实际开发宿主中观察到 `svg → g#flowchart → rect#start` 等层级，并确认选择 `rect#start` 后源码定位到第 3 行；证据见上方截图和验证记录。

**合并后按交付步骤复查。** 小组成员请 Codex 从合并后的版本实际运行扩展。Codex 发现，原自动测试使用独立构造的输入，因此测试通过时，仓库示例仍可能缺少截图里的矩形。小组成员随后要求补齐交付材料，Codex 把 `rect#start` 补回示例，并让测试直接加载仓库随附的文件。最终以自动测试和界面点击验证示例、说明和截图一致，同时对照 Phase 1 的 `final` 补上 [复用评估](../README.md#a3-phase-1-代码复用评估)。
