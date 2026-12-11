# blink-monitor

在浏览器里运行的眨眼监测工具。通过摄像头实时检测眨眼,统计眨眼频率并绘制曲线;长时间盯屏导致眨眼过少时提醒你多眨眼、看看远处。

人脸检测使用 [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker),**完全在本地浏览器中运行,摄像头画面不会离开你的设备**。

## 功能

- **实时眨眼检测**:478 点人脸网格 + Eye Aspect Ratio,约 15 次/秒检测
- **个人化阈值**:启动时自动校准你的睁眼基线,之后随坐姿、光线缓慢自适应;可随时"重新校准"
- **区分眨眼与闭眼**:超过 0.8 秒的闭眼单独计为"长闭眼",不算作眨眼
- **眨眼频率与提醒**:滚动统计最近 60 秒眨眼次数;持续低于 12 次/分钟时弹出提醒
- **暂停即关闭摄像头**:暂停时释放摄像头,指示灯熄灭
- **EAR 曲线**:最近 60 秒的 EAR 与当前闭眼阈值
- **多主题**:跟随系统 / light / dark / cupcake / cyberpunk

## 快速开始

需要 Node.js 20 以上和一个摄像头。

```bash
npm install
npm run dev
```

打开终端输出的地址(默认 `http://localhost:5173`),允许浏览器使用摄像头即可。前几秒为校准阶段,请自然地看着屏幕。

### 模型文件(可选)

人脸模型 `face_landmarker.task`(约 3.6 MB)不在仓库中。默认情况下,应用会先找 `public/models/face_landmarker.task`,找不到就从 Google 的模型存储下载(只下载模型文件,不会上传任何画面)。

如果希望完全自托管、离线可用,运行一次:

```bash
npm run models
```

MediaPipe 的 WASM 运行时直接来自 npm 包,由 Vite 打包进构建产物,不依赖 CDN。

### 常用命令

```bash
npm run dev       # 开发服务器
npm run build     # 生产构建,输出到 dist/
npm run preview   # 预览生产构建
npm test          # 单元测试 (Vitest)
npm run lint      # ESLint
npm run models    # 下载人脸模型到 public/models/
```

使用 Yarn 也可以(`yarn install`、`yarn dev` 等),仓库内同时保留了 `yarn.lock`。

## 使用提示

- **监测页面需要保持可见。** 浏览器会大幅降低后台标签页中定时器的频率,切到其他标签页后检测会几乎停止。建议把它放在一个单独的小窗口里。
- 换了坐姿、与屏幕的距离或光线明显变化后,点一下"重新校准"。
- 摄像头只在 HTTPS 或 `localhost` 下可用。

## 工作原理

### 眨眼判定

对每只眼睛取网格上的 6 个点 `p1…p6`,计算 **Eye Aspect Ratio**(Soukupova & Cech, 2016):

```
EAR = (‖p2 − p6‖ + ‖p3 − p5‖) / (2 · ‖p1 − p4‖)
```

睁眼时 EAR 约 0.3,闭眼时降到 0.1 以下。MediaPipe 返回的坐标在两个方向上分别归一化,因此先换算回像素再计算,否则 4:3 画面会让 EAR 偏差三分之一。

判定使用个人基线和滞回,而不是一个写死的全局阈值:

1. **校准**:取前 10 个样本的中位数作为睁眼基线(中位数不受校准期间偶尔眨眼影响)
2. **闭眼**:EAR 低于 `基线 × 0.7`
3. **重新睁眼**:EAR 回到 `基线 × 0.8` 以上。两个阈值之间的间隔避免了在阈值附近抖动时被数成多次
4. 闭眼持续不超过 0.8 秒记为一次眨眼,否则记为长闭眼
5. 只有明确睁眼的帧才会更新基线(指数滑动平均),眯眼不会把基线拉低
6. 检测不到人脸时,进行中的闭眼作废

### 架构

```
摄像头 <video> ──15 Hz──▶ faceEngine.detect() ──EAR──▶ BlinkSession ──5 Hz 快照──▶ React
                         (MediaPipe, 按需加载)         (纯 JS,无 React)       (useSyncExternalStore)
```

- `BlinkSession` 持有全部高频状态:TypedArray 环形缓冲(写入零分配)和眨眼状态机。检测循环每帧调用它,但不会触发 React 渲染;它每 200 ms 发布一次冻结快照,界面最多以 5 Hz 重渲染。
- 检测循环是自节流的 `setTimeout` 链:上一帧检测结束后才排下一帧,慢设备会自动降频而不是堆积任务。
- MediaPipe(约 140 KB JS + 4.3 MB gzip 后的 WASM)和 Chart.js 都按需加载,首屏 JS 约 75 KB(gzip)。

## 项目结构

```
blink-monitor/
├── public/
│   ├── favicon.svg
│   └── models/                # npm run models 下载的模型(git 忽略)
├── scripts/
│   └── download-models.mjs    # 模型下载脚本(跨平台)
└── src/
    ├── main.jsx
    ├── App.jsx                # 组装:会话、摄像头、引擎、提醒
    ├── index.css              # Tailwind v4 + daisyUI
    ├── detection/             # 纯 JS,不依赖 React,均有单元测试
    │   ├── BlinkSession.js    #   校准、状态机、节流发布
    │   ├── rings.js           #   TypedArray 环形缓冲
    │   ├── ear.js             #   EAR 计算与 MediaPipe 眼部索引
    │   └── faceEngine.js      #   MediaPipe 加载与检测
    ├── hooks/
    │   ├── useBlinkSession.js #   会话与快照订阅
    │   ├── useCamera.js       #   打开 / 释放摄像头
    │   └── useFaceEngine.js   #   加载引擎、失败重试
    └── components/
        ├── WebcamView.jsx     # 画面、眼部轮廓、检测循环
        ├── StatsPanel.jsx
        ├── BlinkChart.jsx
        ├── Controls.jsx
        └── ThemeSwitcher.jsx
```

## 许可证

[MIT](./LICENSE)。MediaPipe 及其模型以 Apache-2.0 许可发布。
