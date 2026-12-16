# @fa/file-viewer

基于 React 的多格式文件阅读器。此仓库以 TypeScript 源码交付，宿主使用支持 TSX 和 CSS `?inline` 的 Vite 项目。宿主负责授权、加载和销毁 PDFDocumentProxy，以及提供同版本的 PDF.js worker、字体和字库。

## 组件定位与共同维护

本仓库是跨项目复用的基础阅读器。任何接入项目都可以在自己的开发环境中修改组件，将通用改进和回归测试提交到本仓库，供其他宿主复用。

组件只处理文档展示与交互，不依赖特定业务接口、数据模型或权限规则。宿主通过属性传入通用数据，通过回调接收阅读事件。例如，宿主把业务引用转换为页码和文本传给 `location`，组件用 `onLocated` 返回匹配数量。引用所属的业务记录、访问权限及后续操作均由宿主处理。

新增需求时，先判断脱离当前项目后，其他宿主能否直接使用这项能力。通用能力在本仓库维护，项目专属逻辑留在宿主。各宿主独立验证并更新引用的组件提交。

## 源码目录

- `src/index.ts` 和 `src/FileViewer.tsx` 分别提供 PDF 入口和多格式按需加载入口。
- `src/core/` 存放阅读器容器和公共类型，`src/components/` 存放共享控件，`src/styles/` 存放公共样式。
- `src/readers/` 按 pdf、sheet、media、text、zip 分组。格式专用的组件、样式、工具与 Worker 放在对应目录，图片与音视频共用 media 目录。

宿主通过 `package.json` 的 `exports` 引用组件和样式。例如 `@fa/file-viewer/styles/style.css` 对应 `src/styles/controls.css`。调整内部目录时保留这些公开路径。

## 使用

在宿主中把本仓库作为 Git 子模块引入，用 workspace 或 file 依赖指向子模块根目录。更新时分别提交各宿主的子模块指针。宿主应避免加载多份 React、React DOM 和 PDF.js。

```tsx
import { FaPdfViewer } from '@fa/file-viewer'

<FaPdfViewer
  doc={doc}
  name="example.pdf"
  initialPage={1}
  location={selectedExcerpt}
  onPage={setPage}
  onLocated={setMatchCount}
/>
```

容器需要明确高度。location 为含 page 和 text 的对象，页码从 1 开始。选区变化时传入新对象，普通重渲染时保持引用稳定。唯一命中才高亮。嵌入模式通过 Shadow DOM 隔离样式，dark 控制主题。

独立阅读页面可从 `@fa/file-viewer/reader` 导入 Reader，按顺序加载 styles 下的 appearance.css、style.css、reader.css 和 pdf.css。页面可传入 themeControl、themeMenu 和 pageStyle。iframe 模式传入 contentVersion 后支持同源宿主的页码同步及引用定位。

## 开发

独立开发使用 Node.js 24 或更新版本，执行 `npm ci`、`npm run typecheck`、`npm test`。作为子模块时在宿主执行依赖安装。当前未发布 npm 包。

## 分格式接入

在 Vite 项目中按需导入。嵌入页面的父容器需要具有确定的高度，组件使用独立的 Shadow DOM。每个组件接受文件名 `name` 和可选的 `dark`、`pageStyle`、`themeControl`，PDF 保留原有属性。

| 子路径 | 内嵌组件 | 宿主提供 |
|---|---|---|
| `@fa/file-viewer/image` | `FaImageViewer` | `src`，可选分页对象 `pages={{count, initialPage, source: page => ...}}`，从 1 开始 |
| `@fa/file-viewer/media` | `FaMediaViewer` | `src`、`format="audio"` 或 `"video"`、`allowDownload` |
| `@fa/file-viewer/text` | `FaTextViewer` | `text`，根据文件扩展名选择纯文本、Markdown 或语法高亮 |
| `@fa/file-viewer/sheet` | `FaSheetViewer` | `data: ArrayBuffer`，支持 XLS、XLSX、CSV、TSV |

独立阅读页面可从相同子路径引入 `ImageReader`、`MediaReader`、`TextReader`、`SheetReader`，并由宿主加载 styles 下的 appearance、style、reader 及相应格式的 CSS（图片和音视频共用 media）。仅独占页面时启用 `documentShortcuts`。切换文件时传入新的缓冲区或 URL，若复用同一地址请使用文件版本作为 React key。

工作簿在 Worker 中解析，12 秒后终止。限制为 64 张表、每表 20000 行和 128 列、可见表累计 200000 格、单表 1000 个合并区域。宿主在发送前负责授权、格式识别、文件大小和解压规模检查。隐藏表不会显示，但文件原始字节已进入浏览器。

## 统一入口和压缩包

```tsx
import { FileViewer, type FileSource } from '@fa/file-viewer/viewer'

const source: FileSource = { kind: 'text', name: 'notes.md', text: '# Notes' }
<FileViewer source={source} dark={false} />
```

`source.kind` 支持 pdf、image、media、text、sheet、zip。每个分支使用对应 Reader 的输入，PDF 由宿主提供已加载的 doc 和 viewer 参数。省略 source 时显示加载状态，也可传入 status、message、retry 和 retryLabel。默认使用 Shadow DOM。独立页面可开启 standalone 并加载对应格式 CSS。

压缩包可单独从 `@fa/file-viewer/zip` 引入 ZipReader 或 FaZipViewer。提供 name、archiveId、entries 与 openEntry(index, signal)。entries 按原始顺序传入 path、size 和可选的禁用原因 reason。搜索不改变索引，打开时由宿主将索引映射到授权条目，返回 `{ content: ReactNode }` 或 `{ error: string }`。宿主应响应 AbortSignal，切换文件或目录版本时更新 archiveId。不要使用文件路径作为授权凭据。

### 加载回调

文件源可传可选的 `onLoadResult(loaded: boolean)`。PDF 在初始页绘制后、表格在解析后、图片在加载后、媒体在元数据可用后、文本及 ZIP 在内容挂载后通知宿主。加载错误传入 `false`。重绘或重新挂载可能再次触发，宿主可按需去重。组件不发送统计请求。
