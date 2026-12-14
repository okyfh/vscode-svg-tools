# SVG Tools for VS Code

Lab 1 Phase 2 · 第一部分「VS Code 插件实践」

一个扩展提供两项功能。资源管理器用 `[]` 标出 SVG 文件，原生大纲展示 SVG 的元素层级，点击节点即可跳转到对应源码。

**[查看完整实验报告](docs/README.md)** · [A.1 文件标记](docs/README.md#a1) · [A.2 大纲定位](docs/README.md#a2) · [A.3 设计分析](docs/README.md#a3) · [验收清单](docs/README.md#checks)

## 快速启动

准备 Node.js 24 和 VS Code 1.90 或以上版本。用 VS Code 打开本仓库根目录，在终端运行 `npm ci`。进入「运行和调试」，选择下列配置之一，按 F5。VS Code 会先编译扩展，再打开开发宿主窗口。

| 调试配置 | 在新窗口中检查 |
| --- | --- |
| **Run SVG Tools** | 展开 `folder.svg`。`example.svg` 和 `nested.svg` 右侧有 `[]`，目录和 `notes.txt` 无标记。 |
| **Run SVG Outline** | 打开 `flowchart.svg`，在「大纲」中点击 `rect#start`，光标跳到第 3 行第 6 列。 |
| **Test SVG Tools (A.1 + A.2)** | 在调试控制台检查两套测试的结果。参见[测试方法](docs/README.md#tests)和[实测记录](docs/verification.txt)。 |
