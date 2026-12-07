# SVG Tools for VS Code

Lab 1 Phase 2 · A.1 SVG 文件标记

VS Code 资源管理器会在 SVG 文件右侧显示 `[]`。扩展按文件名后缀识别 SVG，不区分大小写。普通文件和目录不加标记，原文件名和内容保持不变。

## 本地运行

使用 Node.js 24 和 VS Code 1.90 或以上版本。本次验证使用了 VS Code 1.115.0。

1. 在仓库根目录运行 `npm ci`。
2. 用 VS Code 打开仓库根目录，按 `F5`，或在「运行和调试」中选择 **Run SVG Tools**。VS Code 会先编译扩展，然后在临时配置文件的扩展开发宿主中打开示例目录。
3. 在开发窗口的资源管理器中查看 `example.svg` 和 `notes.txt`，再展开 `folder.svg`。`example.svg` 和 `nested.svg` 应出现 `[]`，`notes.txt` 和目录 `folder.svg` 应无标记。无需打开 SVG。如果没有显示标记，检查开发窗口的 `explorer.decorations.badges` 是否开启。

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
  --extensionTestsPath="$PWD/test/file-decoration.cjs"
```

测试在真实扩展宿主中运行，检查扩展激活、文件和目录的区分、大小写后缀、文件消失、请求取消以及源文件内容保持原样。成功记录为 `A.1 file decoration checks passed`，可在临时配置目录的 `data/logs/` 下找到。测试退出后可删除该临时目录。

## A.1 的设计与迭代

VS Code 启动完成后调用扩展的 `activate()`。扩展在这里注册 `SvgFileDecorationProvider`。VS Code 渲染资源条目时向提供者查询装饰数据，并负责显示标记。提供者根据 URI 和文件类型返回 `FileDecoration`，所以 SVG 还没在编辑器里打开时，资源管理器也能显示标记。

文件装饰和经典 Decorator 都在事物本身之外附加信息，但此处没有用同一接口包裹原文件对象，也没有逐层委托。提供者实现 VS Code 约定的接口，把 URI 和文件元数据转换成宿主认识的装饰数据，这体现了适配的职责，代码中没有额外套一层 GoF Adapter。

讨论中确认了标记和大纲可以在同一个扩展里分别注册，所以这次先实现并验证标记。实现时也检查了仅靠后缀判断的方案，它会把 `folder.svg` 误判为文件。因此在后缀匹配后再通过 `workspace.fs.stat` 确认类型，并把同名后缀目录和其中的 SVG 一起放进演示示例。
