# blink-monitor

基于浏览器的眨眼监测应用。通过调用摄像头并利用 [face-api.js](https://github.com/justadudewhohacks/face-api.js) 进行实时人脸与眼部关键点检测,统计用户的眨眼频率,并以图表形式可视化数据,帮助提醒用户注意用眼健康、缓解视疲劳。

## 功能特性

- **实时眨眼检测**:基于 `face-api.js` 的 Tiny Face Detector 与 68 点人脸关键点模型,在本地浏览器中完成眼部定位与眨眼判断,无需上传任何视频数据。
- **数据可视化**:通过 `chart.js` / `react-chartjs-2` 绘制眨眼频率变化曲线等图表。
- **多主题 UI**:基于 Tailwind CSS v4 与 daisyUI,内置 `light` / `dark` / `cupcake` / `cyberpunk` 四套主题。
- **即时通知**:集成 `react-toastify` 用于状态提示与提醒。
- **隐私优先**:所有人脸识别推理均在浏览器端运行,图像数据不会离开本机。

## 技术栈

| 分类       | 依赖                                                   |
| ---------- | ------------------------------------------------------ |
| 前端框架   | React 19 + Vite 7                                      |
| 人脸检测   | face-api.js                                            |
| 摄像头采集 | react-webcam                                           |
| 图表       | chart.js, react-chartjs-2                              |
| 样式       | Tailwind CSS v4, daisyUI                               |
| 通知       | react-toastify                                         |
| 代码质量   | ESLint 9, eslint-plugin-react-hooks, react-refresh     |

## 环境要求

- Node.js ≥ 18
- 支持 `getUserMedia` 的现代浏览器(Chrome / Edge / Firefox / Safari 等)
- 一个可用的摄像头设备

## 快速开始

### 1. 安装依赖

```bash
yarn install
# 或
npm install
```

### 2. 下载 face-api.js 模型权重

应用运行时需要加载以下预训练模型(默认从 `public/models/` 读取):

- `tiny_face_detector_model`
- `face_landmark_68_model`
- `face_recognition_model`

**Windows (PowerShell)**:仓库根目录提供了 `download_models.ps1` 脚本,编辑其中的 `$dest` 路径为你本地的 `public/models` 目录后运行:

```powershell
./download_models.ps1
```

**其他平台 / 手动下载**:从 [face-api.js weights](https://github.com/justadudewhohacks/face-api.js/tree/master/weights) 下载以下文件并放入 `public/models/`:

```
tiny_face_detector_model-weights_manifest.json
tiny_face_detector_model-shard1
face_landmark_68_model-weights_manifest.json
face_landmark_68_model-shard1
face_recognition_model-weights_manifest.json
face_recognition_model-shard1
face_recognition_model-shard2
```

### 3. 启动开发服务器

```bash
yarn dev
```

打开浏览器访问终端输出的本地地址(默认 `http://localhost:5173`),并在弹窗中允许使用摄像头。

### 4. 构建与预览

```bash
yarn build      # 生产环境构建,输出到 dist/
yarn preview    # 本地预览构建结果
yarn lint       # 运行 ESLint 检查
```

## 项目结构

```
blink-monitor/
├── public/
│   └── models/              # face-api.js 预训练模型(需自行下载)
├── src/
│   ├── main.jsx             # React 入口
│   ├── App.jsx              # 应用根组件(布局、主题、提醒)
│   ├── index.css            # Tailwind v4 + daisyUI 入口样式
│   ├── detection/           # 纯 JS 领域层,不依赖 React
│   │   ├── BlinkSession.js  #   会话对象:状态机 + 节流发布
│   │   └── rings.js         #   典型环形缓冲(TypedArray)
│   ├── components/
│   │   ├── WebcamView.jsx   # 摄像头 + 15Hz 检测循环 + 关键点叠加
│   │   ├── StatsPanel.jsx   # 纯展示:眨眼数 / BPM / EAR / 时长
│   │   ├── BlinkChart.jsx   # 最近 60s EAR 曲线
│   │   ├── Controls.jsx     # 开始 / 暂停 / 重置
│   │   └── ThemeSwitcher.jsx# daisyUI 主题切换
│   ├── hooks/
│   │   ├── useFaceApiModels.js  # 一次性加载 face-api.js 模型
│   │   └── useBlinkSession.js   # useSyncExternalStore 绑定会话
│   └── utils/
│       └── ear.js           # Eye Aspect Ratio 工具函数
├── index.html               # Vite 入口
├── vite.config.js           # Vite 配置
├── tailwind.config.js       # Tailwind 提示(v4 使用 CSS-first 配置)
├── postcss.config.js        # PostCSS / @tailwindcss/postcss
├── eslint.config.js         # ESLint 规则
└── download_models.ps1      # 模型下载脚本 (Windows)
```

## 工作原理

blink-monitor 的眨眼检测基于经典的 **Eye Aspect Ratio (EAR)** 算法
(Soukupova & Cech, 2016)。对 face-api.js 返回的 68 点人脸关键点中
每只眼睛的 6 个点 `p1…p6` 计算:

```
EAR = (||p2 - p6|| + ||p3 - p5||) / (2 * ||p1 - p4||)
```

睁眼时 EAR 约 0.30,闭眼时迅速跌至 0.15 以下。当 EAR 连续多帧
低于阈值(默认 0.22)后重新回升,就记一次眨眼。应用还会滚动统计
最近 60 秒内的眨眼次数(BPM),并在用户持续低于健康阈值时通过
toast 提醒多眨眼。

## 开发说明

- 项目使用 Vite 的 React 插件(基于 Babel)提供 Fast Refresh 热更新。
- ESLint 已启用 `react-hooks` 与 `react-refresh` 规则,如需更严格的类型检查可考虑迁移到 TypeScript 模板。
- 若使用 Yarn,首次安装时会解析 `optionalDependencies` 中的 Windows 专用二进制包(`@rollup/rollup-win32-x64-msvc`、`lightningcss-win32-x64-msvc`);在非 Windows 平台它们会被自动跳过。

## 许可证

本项目基于 [MIT License](./LICENSE) 开源发布。
