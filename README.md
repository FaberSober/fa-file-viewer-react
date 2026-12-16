# @fa/file-viewer

基于 React 和 PDF.js 的 PDF 阅读器。此仓库以 TypeScript 源码交付，宿主使用支持 TSX 和 CSS `?inline` 的 Vite 项目。宿主负责授权、加载和销毁 PDFDocumentProxy，以及提供同版本的 PDF.js worker、字体和字库。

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
