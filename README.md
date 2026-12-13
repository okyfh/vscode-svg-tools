# SVG Tools for VS Code

Lab 1 Phase 2 · A.1 SVG 文件标记与 A.2 SVG 大纲

VS Code 资源管理器会在 SVG 文件右侧显示 `[]`。扩展按文件名后缀识别 SVG，不区分大小写。普通文件和目录不加标记，原文件名和内容保持不变。

打开 SVG 源码时，原生「大纲 / Outline」展示元素的嵌套层级，点击元素可以定位到相应标签。A.2 的使用、测试与验证记录见 [docs/a2-outline.md](docs/a2-outline.md)。

## 本地运行

使用 Node.js 24 和 VS Code 1.90 或以上版本。本次验证使用了 VS Code 1.115.0。

1. 在仓库根目录运行 `npm ci`，并用 VS Code 打开仓库根目录。
2. 在「运行和调试」里选一种演示配置，再按 `F5`。配置会先编译扩展，再在临时配置文件的扩展开发宿主中打开对应的示例目录。
   - **Run SVG Tools（A.1）** 打开文件标记示例。查看 `example.svg` 和 `notes.txt`，再展开 `folder.svg`。`example.svg` 和 `nested.svg` 应出现 `[]`，`notes.txt` 和目录 `folder.svg` 应无标记。无需打开 SVG。如果没有显示标记，检查开发窗口的 `explorer.decorations.badges` 是否开启。
   - **Run SVG Outline（A.2）** 打开大纲示例。在开发窗口打开 [flowchart.svg](examples/outline/flowchart.svg)，展开「大纲」，点击 `rect#start`。光标应跳到第 3 行第 6 列。编辑刷新和不完整 XML 的操作步骤见 [A.2 运行与验收](docs/a2-outline.md#运行与验收)。

![VS Code 扩展开发宿主中，example.svg 和 nested.svg 有方括号标记，folder.svg 和 notes.txt 没有](docs/images/vscode-svg-badge.jpg)

右侧图像由 VS Code 自带的 SVG 预览显示。左侧两处 `[]` 是本扩展提供的文件标记。

## 自动验证

在 macOS / Linux 上，从仓库根目录运行以下命令。需要先将 VS Code 的 `code` 命令加入 PATH。

```bash
npm run compile
svg_tools_test_dir="$(mktemp -d)"
code --user-data-dir="$svg_tools_test_dir/data" \
  --extensions-dir="$svg_tools_test_dir/extensions" \
  --extensionDevelopmentPath="$PWD" \
  --extensionTestsPath="$PWD/test/run.cjs" \
  --skip-welcome --skip-release-notes --wait
```

测试在真实扩展宿主里先验证 A.1，再验证 A.2。A.1 检查文件标记、目录和普通文件的排除以及源文件内容不变。A.2 检查嵌套、无 ID 元素、点击定位所用的源码范围、未保存编辑、不完整 XML 和恢复，并检查仓库示例里有文档所指的 `rect#start`。成功日志包含 `A.1 file decoration checks passed` 和 `A.2 outline checks passed`，可在临时配置目录的 `data/logs/` 下查看。Windows 命令和详细用例见 [A.2 自动测试](docs/a2-outline.md#自动测试)。

## A.1 的实现与设计

VS Code 启动完成后调用扩展的 `activate()`。扩展在这里注册 `SvgFileDecorationProvider`。VS Code 渲染资源条目时向提供者查询装饰数据，并负责显示标记。提供者根据 URI 和文件类型返回 `FileDecoration`，所以 SVG 还没在编辑器里打开时，资源管理器也能显示标记。

文件装饰和经典 Decorator 都在事物本身之外附加信息，但此处没有用同一接口包裹原文件对象，也没有逐层委托。提供者实现 VS Code 约定的接口，把 URI 和文件元数据转换成宿主认识的装饰数据，这体现了适配的职责，代码中没有额外套一层 GoF Adapter。

扩展源码使用 TypeScript，并在 [tsconfig.json](tsconfig.json) 中开启严格类型检查。[SvgFileDecorationProvider](src/SvgFileDecorationProvider.ts) 单独成类，实现 VS Code 的 `FileDecorationProvider` 接口，并把标记规则封装在类里。[activate()](src/extension.ts) 是 VS Code 调用的入口函数，负责创建、注册提供者并把注册对象交给宿主管理。文件类型判断和标记生成由提供者完成。

## A.3 Phase 1 代码复用评估

对照 Phase 1 CLI 的 `final` 标签，分别检查了读取器、图形模型和结构树遍历。

| Phase 1 模块 | 可复用的内容 | 本次扩展采用的做法 |
| --- | --- | --- |
| 解析：`src/infrastructure/SvgReader.ts`、`ShapeFactory` | 识别 SVG 根元素、读取 XML 元素与属性的思路。以后若有保留源码范围的通用 XML 层，也可评估共享这一层。 | `SvgReader.parse()` 输出的是面向六种可编辑图形的 `ReadResult`，会规范化样式和变换、给缺 ID 的元素补 ID，也会拒绝不支持的图形。大纲要如实显示 `path` 等原始标签和无 ID 元素，并跟踪未保存文本里的源码范围。因此大纲用 `saxes` 解析当前文档，直接生成位置和层级。 |
| 模型：`src/domain/SvgDocument.ts`、`Shape`、`Group` | 父子层级的组织思路。 | CLI 的模型负责画布、全局 ID、几何编辑和状态约束，本身不保存标签在源码中的选中范围。大纲直接用 VS Code 的 `DocumentSymbol`，在节点上保留原始标签、可选 ID、子节点和源码范围。 |
| 遍历：`src/cli/TreeFormatter.ts` | 沿 `children` 按源码顺序访问容器和叶子的思路。 | `TreeFormatter.format()` 面向 CLI 的图形模型，输出带树线的字符串。扩展按 XML 的开标签和闭标签事件维护栈，构造 `DocumentSymbol.children`，由 VS Code 负责渲染和跳转。 |

A.1 只读文件名和条目类型，无需经过 SVG 解析或 CLI 图形模型。[A.2 实现与宿主交互](docs/a2-outline.md#实现边界)

## A.1 与 AI 的协作记录

**先确认怎么分步交付。** 开发前，我问 Codex，扩展是不是得等标记和大纲都做完才能注册，以及分别注册后还是不是同一个扩展。Codex 对照 VS Code 官方接口，说明同一个扩展可以分别注册这两项功能。随后我要求先做 A.1，并分阶段提交。实际提交先搭建可编译的扩展骨架（`1d6522d`），再接入文件标记和测试（`74fb2b8`），最后补运行说明和截图（`bfd3e89`）。[VS Code 扩展 API](https://code.visualstudio.com/api/references/vscode-api#FileDecorationProvider)

**检查按后缀判断是否足够。** Codex 在实现时检查了一个容易漏掉的情况：文件和目录都可能以 `.svg` 结尾，而作业要求目录无标记。为此，提供者先检查后缀，再调用 `workspace.fs.stat` 确认条目是文件。Codex 用真实扩展宿主运行了[自动测试](test/file-decoration.cjs)，检查 `folder.svg` 目录无标记、其中的 `nested.SVG` 仍获得 `[]`，并读取源文件确认内容未变。随后 Codex 打开 VS Code 示例目录，确认界面上的标记与预期一致，保存了[实测截图](docs/images/vscode-svg-badge.jpg)。

**检查文档能否体现分工。** A.1 提交后，我引用作业原文，指出现有交付可能还没满足 AI 协作记录的要求。Codex 回查了两个阶段的要求、已有提交和验收材料，发现原文只简述了两处取舍，于是补记了谁提出问题、怎么修正方案和用什么证据验证。上面的自动测试与界面检查由 Codex 执行，供我和组员复核。
