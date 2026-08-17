# DSH Desktop

## 项目介绍

DSH Desktop 是一个简单的 Electron 桌面外壳，用来把 DeepSeek Harness 的网页界面封装成桌面应用。

程序带有独立标题栏、深浅色主题、窗口圆角以及最小化、最大化和退出确认功能。

## 如何使用

### 使用前准备

无论是下载成品还是自己运行项目，电脑都需要提前安装 Node.js 和 DSH（deepseek harness）。

在终端中执行下面的命令，确认 DSH 能够正常启动：

```bash
dsh web
```

确认可以启动后，按 `Ctrl + C` 关闭测试服务。

### 1.普通用户：下载成品

1. 打开项目的 GitHub **Releases** 页面。
2. 下载与自己操作系统对应的安装包。
3. 安装并启动 DSH Desktop。

普通用户不需要执行 `npm install` 或任何打包命令。

### 2.开发者：运行源代码

第一次运行项目时，先安装依赖：

```bash
npm install
```

然后启动程序：

```bash
npm start
```

以后再次运行时，通常只需要执行 `npm start`。

### 3.开发者：打包程序

第一次打包前先执行一次 `npm install`。然后根据自己的操作系统，从下面三个命令中选择一个执行。

> **只执行当前操作系统对应的一个命令，不要把三个命令全部执行。**

| 使用的系统 | 选择这个命令 | 生成结果 |
| --- | --- | --- |
| Windows | `npm run dist:win` | `.exe` 安装程序 |
| macOS | `npm run dist:mac` | `.dmg` 安装程序 |
| Linux | `npm run dist:linux` | `.AppImage` 程序 |

打包完成后，到 `dist` 文件夹中查找生成的程序。

程序关闭时，会同时关闭由它启动的 DSH 服务。如果 `127.0.0.1:3080` 已经存在服务，程序会直接使用该服务。

## 项目原理

```text
启动 Electron
    ↓
检查 127.0.0.1:3080
    ↓ 没有服务
执行 dsh web
    ↓
等待 DSH 启动完成
    ↓
把 127.0.0.1:3080 嵌入 Electron 窗口
```

如果 `dsh web` 启动失败，桌面窗口会直接显示错误信息。
