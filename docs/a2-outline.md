# A.2 SVG 大纲

## 运行与验收

1. 在仓库根目录运行 `npm ci` 和 `npm run compile`。
2. 用 VS Code 打开仓库，在「运行和调试」中选择 **Run SVG Outline**，按 F5。
3. 在扩展开发宿主中，以文本编辑器打开 `flowchart.svg`。若打开的是预览，通过「重新打开编辑器的方式…」选择文本编辑器。
4. 在资源管理器下方展开原生「大纲 / Outline」。若没有该视图，通过「查看 → 打开视图… → 大纲」打开。
5. 展开 `svg → g#flowchart` 及 `g#details`，可以看到所有容器和叶子，未设置 id 的元素显示为 `text`、`path`。点击 `rect#start` 应定位到源码第 3 行的 `rect` 标签名。
6. 将 `id="start"` 改成 `id="updated"`，无需保存，稍等大纲自动刷新为 `rect#updated`。
7. 暂时删除末尾的 `</svg>`，大纲清空；补回后层级恢复。扩展仍运行，A.1 文件标记仍可使用。

![原生大纲中的 rect#start 定位到源码第 3 行，并展示嵌套分组和无 id 元素](images/vscode-svg-outline.jpg)

截图来自实际扩展开发宿主；界面版本为 VS Code 1.149.0。截图中的 SVG 预览能力由 VS Code 提供，大纲由本扩展提供。

## 实现边界

- 通过 `registerDocumentSymbolProvider` 注册原生文档符号，不创建自定义树视图。文件选择器匹配大小写不敏感的 `.svg` 后缀，不依赖编辑器把 SVG 识别为 XML 还是其他语言。
- `SvgDocumentSymbolProvider` 使用 `saxes` 解析 XML，通过栈生成 `DocumentSymbol.children`。保留源码中的元素顺序，不限制标签种类，也不要求元素拥有 id。
- `range` 覆盖完整元素，包括结束标签；`selectionRange` 指向起始标签名，供原生大纲定位。使用 UTF-16 源码偏移和 `TextDocument.positionAt`，支持 CRLF、中文及 emoji。
- VS Code 在内容变化后重新请求符号；每次解析当前内存文本，不读取旧磁盘内容，不缓存旧树，不修改文件。注册返回的 Disposable 放入扩展订阅列表。
- XML 不完整或格式错误时整棵树返回空，修复后重新生成。注释、CDATA、XML 声明不生成节点。支持标准 XML 实体与命名空间前缀；不加载外部 DTD，不解析外部实体，不做完整 SVG 规范校验。根元素必须是 SVG（无命名空间或标准 SVG 命名空间）。
- 新增运行依赖 `saxes`。其发布的声明文件在当前 TypeScript 7 严格检查中有泛型约束错误，因此配置 `skipLibCheck` 跳过依赖声明文件检查；项目自身仍开启 `strict` 和 `noEmitOnError`。

## 自动测试

测试在真实 VS Code 扩展宿主中执行，`test/run.cjs` 先回归 A.1，再执行 A.2。`test/outline.cjs` 同时直接检查提供者结果，并通过 `vscode.executeDocumentSymbolProvider` 验证实际注册与编辑后的更新。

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

## AI 协作检查记录

- 实现前对照 A.2，确认必须接入原生 Outline，并保留根、容器、叶子，不能仅列有 id 的图形。
- 选择 XML 解析库代替正则匹配标签，通过注释、CDATA、属性中的 `>` 和不完整输入测试检查解析边界。
- 分别设置完整元素范围和标签名选择范围，用源文本截取断言检查偏移，避免仅凭树节点名称判断定位正确。
- 真实宿主测试发现：当提供者返回空数组时，VS Code 的查询命令可能返回 `undefined`。据此修正集成测试的空结果断言，提供者自身仍断言返回空数组。测试随后全部通过。
- 观察原生大纲时确认：SVG 图像预览不提供文档大纲；切换到文本编辑器后出现层级，选择节点定位至第 3 行。因此在运行步骤中特别说明必须打开 SVG 源码。
