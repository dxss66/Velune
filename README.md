# Velune

Velune 是一款 Windows 桌面行情图表工具。安装后直接打开即可查看行情，不需要账号或 API Key。

## 功能

- 加密货币现货与合约：Binance、Gate、Bybit、OKX
- 多市场目录：股票、基金、ETF、期货、外汇、指数、债券、经济数据
- K 线图表：多周期、历史分页、技术指标、绘图工具、多窗格分屏
- 自选交易对：标题栏实时价格、拖拽排序、本地持久化
- 界面设置：主题、语言、字体大小、系统集成
- 截图：将当前图表保存为图片

## 目录结构

```text
src/
  main.mjs                    窗口、IPC、托盘、行情调度
  preload.mjs                 渲染层安全桥
  app-preferences.mjs         本地偏好读写
  market-indices.mjs          指数聚合
  market-wire-codec.mjs       行情传输编解码
  public-market-data.mjs      公开行情源
  public-market-indices.mjs   指数行情
  binance-public-market-service.mjs
  binance-public-request-coordinator.mjs
  binance-request-governor.mjs
  binance-response-body.mjs
  system-integration.mjs      系统集成
  system-proxy-fetch.mjs      代理请求
  trading-market-data-hub.mjs WebSocket 行情流
  trading-favorites-store.mjs 自选持久化
  trading-chart-capture.mjs   图表截图
  ...

renderer/
  index.html
  styles/app.css
  vendor/chart-engine.js     图表渲染引擎
  src/foundation.js          通用工具、状态、绘图配置
  src/chart-engine.js        图表引擎与绘图内核
  src/drawing-layer.js       绘图交互层
  src/chart-layout.js        图表布局与周期控件
  src/chart-page.js          图表页面与行情列表
  src/app-state.js           应用状态、设置、启动
  src/app-shell.js           标题栏、设置面板、窗口交互
  src/chart-shell.js         图表布局适配

scripts/
  verify-renderer.mjs        页面结构、截图与启动验证
  exercise-ui.mjs            批量交互与运行时错误回归
```

渲染层不使用框架，`index.html` 按固定顺序加载 `renderer/src` 下的脚本，不需要额外的构建目录。修改后直接启动即可：

```bash
npm start
```

## 开发

```bash
npm install
npm start
```

`npm start` 直接加载 `renderer/` 源码启动 Electron，不生成中间构建目录。

## 打包

```bash
npm run package
```

安装包在打包时生成到 `release/`，交付时复制到桌面，平时不保留构建产物。

## 运行环境

- Windows 10 / 11 x64
- Node.js 20 或更高版本
- npm 10 或更高版本

## 数据说明

行情来自各交易所与公开数据接口，可能受到限流、网络或上游调整影响。部分品种或周期在数据源不可用时会显示为空。
