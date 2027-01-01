[English](README.md) · **简体中文**

<p align="center"><img src="docs/versions/v0.1/ReadyPhoto.svg" width="96" alt="ReadyPhoto"></p>
<h1 align="center">ReadyPhoto</h1>
<p align="center">通过 MCP 让 AI 助手在本机的 Adobe Photoshop Lightroom Classic 中完成可回退的照片编辑。</p>

[1.3 自适应精修](docs/versions/v1.3/PRODUCT.zh-CN.md) · [真机验收](docs/versions/v1.3/ACCEPTANCE.zh-CN.md)

[1.2 专业精修](docs/versions/v1.2/PRODUCT.zh-CN.md) · [真机验收](docs/versions/v1.2/ACCEPTANCE.zh-CN.md)

**图像模式默认自适应精修** · 在已长期授权的项目中开启图像模式，告诉 Codex「用专业队列按个人风格精修这些照片，允许为 AI 蒙版临时切换显影，逐张看原生预览，按需要创建多个蒙版并逐轮修正，确认后导出」。保持同一客户端会话运行。预览图、风格名称、说明与参数可能发送给客户端模型。项目不附带私人风格文件。

[1.1 自动队列](docs/versions/v1.1/PRODUCT.zh-CN.md) · [1.1 黑盒验收](docs/versions/v1.1/ACCEPTANCE.zh-CN.md)

**快速后台队列** · 长期授权后，在 Codex 中说「用 project_queue 的 `professional:false` 快速处理此项目内所有原片，创建虚拟副本，逐张调整明暗、导出 SDR JPEG，报告进度和失败项」。清单不设固定张数上限，内部每批最多 16 张。需保持 MCP 服务运行。重启后可按任务 ID 续修，安全失败项可单独重试。冷启动可能短暂激活一次。

[1.0 本地使用与隐私](docs/versions/v1.0/LOCAL.zh-CN.md) · [1.0 验收与发行条件](docs/versions/v1.0/LOCAL-ACCEPTANCE.zh-CN.md)

[下载 macOS 安装套件](https://github.com/whnnick/ReadyPhoto/releases/tag/v1.3.0) · [更新日志](CHANGELOG.zh-CN.md) · [MIT](LICENSE)

## 从这里开始

**v1.3.0 · Apple Silicon · Lightroom Classic 16.0 实测**。用 Codex 或其他 STDIO MCP 客户端创建虚拟副本、调整显影、比较原生预览并导出 JPEG。ReadyPhoto 在本机运行，无需单独的 AI API Key。Windows 尚未验收。

> 这是独立社区项目。安装包没有 Apple 开发者签名或公证，macOS 可能阻止安装。Adobe 地区授权、分发及 AI 使用条件仍待确认。请先阅读[使用限制](docs/versions/v1.0/LOCAL.zh-CN.md)，确认适用权限后再使用。

1. 从发布页下载 `ReadyPhoto-1.3.0-macOS-arm64.zip` 和 `SHA256SUMS`。在下载目录运行下方校验命令，确认显示 OK 后解压。
2. 退出 Lightroom Classic，首次安装打开 `ReadyPhoto-User.pkg`。保留整套文件用于维护。已安装旧版请先阅读下方升级说明。
3. 已安装 Codex CLI 的用户可运行 `connect-codex.command`。首次建议选 1 只读。选 3 会允许客户端及其模型接收预览图。重启 Codex。
4. 在 Lightroom「文件 → 增效工具管理器 → 添加」选择 `~/Library/Application Support/ReadyPhotoBeta/ReadyPhoto.lrplugin`。在隔离测试目录中单选一张 JPEG 副本，从「图库 → 增效工具额外信息」选择 `ReadyPhoto: read selected JPEG (30 min idle)`。
5. 在 Codex 输入「用 ReadyPhoto 查看当前选片和曝光参数，不要修改照片」。确认连接后再按下文开启编辑或项目模式。

```sh
grep '  ReadyPhoto-1.3.0-macOS-arm64.zip$' SHA256SUMS | shasum -a 256 -c -
```

### 从源码验证

使用 Node.js 24 或更高版本，在源码根目录运行以下命令。桌面安装套件已包含运行时。

```sh
npm ci --ignore-scripts
npm test
```

## macOS 专业修图

已实测五种镜头光斑。人物与风景细分选区仍需手工处理。源码审查和 PKG 分发分开进行，详见[验收记录](docs/versions/v1.0/LOCAL-ACCEPTANCE.zh-CN.md)。

可信项目的工作副本新增原生自动色调、自动白平衡、兼容 RAW 的 AI 降噪与镜头模糊。使用 `apply_native_develop` 前需明确同意临时切到显影模块，可能打断前台工作。只想后台处理时请跳过这些操作。XMP 仅交换已支持的参数。

可信项目可用 `apply_develop_panel` 调整白平衡、细节、颜色分级和构图，用 `personal_presets` 的 `capture` 保存指定参数，再应用到其他工作副本。

[专业修图指南](docs/versions/v0.5/PRODUCT.zh-CN.md) · [修图验收](docs/versions/v0.5/ACCEPTANCE.zh-CN.md)

指定副本派生、曲线、HSL、内置风格、蒙版曝光和 AI 选区、三版同点取样、目录筛选、批次续作、收藏夹及增益图 JPEG 双路径导出。

1. 配套使用 1.3.0 服务与插件。仅在编辑或图像模式为 MCP 服务设置环境变量 `READYPHOTO_PROJECT`，值为已批准、已有且可写的项目目录绝对路径，不带末尾斜线，与会话目录同卷。重启客户端。默认仍为手选模式。旧版连接脚本不会自动配置项目目录。
2. 在 Codex 指定项目根目录直接下属的在线 JPEG。macOS 可信项目也支持部分 RAW 和 HEIC。调用 `open_project_photo`，唯一参数 `path` 为照片绝对路径。单图和批量请求均可按需启动标准位置的 Lightroom Classic。先完成当前任务，普通临时授权需先结束。收到 `CONFIRM_IN_LIGHTROOM` 仅表示等待确认。
3. 仅在收到 `CONFIRM_IN_LIGHTROOM` 时，五分钟内在「图库 → 增效工具额外信息 → ReadyPhoto: confirm project JPEG」核对目录和文件。允许后原位导入缺失照片，切换到所有照片并选中母版。无需手动选片。导入会在当前目录留下记录，结束会话不会撤销导入。先用隔离目录及测试副本。
4. 用 `get_selected_photos` 核对 `projectPhoto: true`、文件名、母版与修订，再建副本。仅应要求导出，项目会话优先使用原图所在目录，忽略 `READYPHOTO_OUTPUT`。重名进入独立批次子目录。遇到筛选、授权或导入结果不明时先核对图库，不自动重试。
### 可选的长期授权

仅在本机明确授权一个项目和一个现有图库。将下面的变量设为实际绝对路径，在已安装程序目录运行。授权不会自动扫描目录。该账户下能访问服务及项目的客户端可请求现有和新增的直接子文件，预览和元数据可能传给模型。仅对可信客户端启用。

```sh
./readyphoto --trust-project "${READYPHOTO_PROJECT:?}" "${CATALOG:?}"
```

在图库模块按需调用单张或批量工具。`PROJECT_READY` 后核对选片与 `trustedProject`。`PROJECT_PENDING` 时检查启动或弹窗，不重复提交。文件夹或图库改变时停止。30 分钟空闲仅结束短期会话。下次请求可重新建立会话，不自动重放未完成的写入。在「图库 → 增效工具额外信息 → ReadyPhoto: revoke project trust」撤销，旧文件和导出不删除。


**手动分批。** 在 Codex 中明确列出 2–8 张照片，长期授权项目最多 16 张。客户端用 `open_project_batch` 传入有序的绝对路径列表 `paths`。未设长期授权时通过图库菜单确认整份清单。先核对当前文件及 `batch.index`，逐张建副本、调整、预览和按需导出。将当前选片的 `catalog` 值作为 `expected_scope` 调用 `next_project_photo`。向前切换后旧授权失效，不自动返回上一张。最后一张返回 `BATCH_COMPLETE`，用结束菜单关闭会话。空闲 30 分钟后，长期授权可重新请求剩余文件，其他情况需重新确认。
**中断恢复。** 若服务在两张照片之间断开，重连后先读当前文件、批次序号、副本和修订。确认仍在同一授权后，用原操作 ID 和相同参数核对导出回执，再继续下一张。授权失效或状态不明时先检查已生成的文件。不要直接重跑整批。


**渐变蒙版。** 用 `apply_gradient` 在工作副本上新增径向、线性或组合渐变，按 ID 调整局部曝光。按 ID 操作限本次授权新建的组。继承组的曝光调整另见专业修图指南。用 `get_selected_photos` 读取 `gradients`，再用原生预览检查位置与效果。暂不支持批量 AI 选区或任意修改已有蒙版。

**后台使用。** 保持图库模块。已连接的 macOS 安装版在授权成功后默认尝试一次最小化当前目录主窗口。续期、批量换片或重新连接不会重复收起窗口。需要 macOS 辅助功能权限，缺少权限、窗口不匹配或有阻塞弹窗时可能保持原样。仅在长期授权下由服务冷启动时，允许一次短暂激活匹配的图库窗口以加载插件，随后尝试切回原应用。若 18 秒后系统仍报告窗口列表为空，仅在该 Lightroom 进程持有授权图库、锁文件存在且请求未变化时尝试一次激活。宿主或系统弹窗可能打断该过程，已有进程不会被主动激活。通过 MCP 继续读片、建副本、调色、预览和导出。不要反复激活窗口或用模拟键鼠代替工具调用。遇到目录选择、授权或阻塞弹窗时再手动切回。升级前退出 Lightroom，升级后重新打开 Codex 会话，旧会话可能保留失效的工具连接。

## 项目状态

**macOS 实测范围**。已验证 Lightroom 重启后批次续作、同名成片保护及新 Codex 会话的 25 个工具注册（项目图像模式）。原片需在线且未裁切，可信工作副本可裁剪。RAW、HEIC 和 HDR 仅限 macOS 独立版可信项目。AI 蒙版需明确允许临时切换模块，窗口可能短暂显示。

[开源审查](docs/versions/v0.1/OPEN_SOURCE.zh-CN.md) · [发行材料与使用限制](docs/versions/v1.0/LOCAL.zh-CN.md)

先完成 macOS 首版。保留共享代码，Windows 专项开发和真机验收推迟到首个 macOS 版本上线后。

[验证记录](docs/versions/v0.1/FEASIBILITY.zh-CN.md) · [更新日志](CHANGELOG.zh-CN.md)

## 长时间修图与续编

成功读片、读取显影、建副本、调色和 Lightroom 原生渲染会重新计时。状态轮询、查询回执、失败请求和聊天不会续期。离开图库模块、切换目录或主动结束会撤销授权。

到期后，单选原工作副本，重新选择 `ReadyPhoto: allow JPEG copies, edits, previews and export (30 min idle)`。让客户端重新读取选片。只有 `workingCopy: true` 才能用新修订继续修改和导出。旧请求不能直接重放为新写入。Beta 2 及更早版本没有续编记录，可从原副本再派生一次。升级后重启客户端和 Lightroom，无需重复注册。

## 连接 Codex

安装后双击 [connect-codex.command](scripts/connect-codex.command)，使用本机 Codex CLI 注册。选择 1 只读、2 副本编辑与导出、3 同时允许预览图片回传给客户端及其模型。直接回车取消。脚本保留已有同名配置。重启 Codex，按下文第 3 步加载插件。移除本次注册可运行 `codex mcp remove readyphoto`。其他 MCP 客户端可直接使用下方 STDIO 参数。

## macOS 安装维护

只使用可信的本地 Apple Silicon 测试包，未发行签名或公证。退出 Lightroom 和 ReadyPhoto 后在工具包目录运行。首次安装后单独注册客户端并加载插件。

```sh
bash readyphotoctl setup .
bash readyphotoctl doctor .
```

升级时保留旧包目录，从新版目录运行 `bash readyphotoctl update . "${OLD_KIT:?}"`。卸载前先解除插件引用，退出宿主和服务，再运行 `bash readyphotoctl uninstall .`。保留客户端配置、项目授权及照片。

## 本地试用

1. 先用隔离目录和照片副本。保留独立程序、随附图像库和 `ReadyPhoto.lrplugin` 的目录结构。若从源码构建，使用 Node.js 24 或更高版本，运行 `npm ci --ignore-scripts` 和 `npm run build`。
2. 在客户端配置本地 STDIO 服务，命令选 `readyphoto` 可执行文件，参数按下表选一个。源码方式为 `node dist/main.js --session`，客户端配置中请使用程序或入口脚本的绝对路径。先启动服务。无参数仍进入 M0 隔离实验。
3. 通过 Lightroom「文件 → 增效工具管理器」加载插件。在图库单选一张 JPEG，打开「图库 → 增效工具额外信息」，选择 `ReadyPhoto: read selected JPEG (30 min idle)` 或 `ReadyPhoto: allow JPEG copies, edits, previews and export`。空闲 30 分钟后授权结束。用 `ReadyPhoto: end session` 提前结束。
4. 先调用 `get_status`，再读取选片。仅修改已验证的工作副本。导出默认写到 `~/.readyphoto/exports`。可在启动服务时将 `READYPHOTO_OUTPUT` 指向已存在、同卷、无符号链接的绝对目录。导出保留拍摄元数据。
5. 断线后先用原操作 ID 调用 `get_operation`。遇到 `UNKNOWN` 或核验失败时，先检查图库和输出目录，不要换 ID 自动重试。

| 启动参数 | 可用范围 |
|---|---|
| `--session` | 只读状态、选片与显影参数 |
| `--session-edit` | 增加建副本、显影、导出与回执查询，不向客户端回传图片 |
| `--session-images` | 再增加原生预览，客户端可能将图片发送给模型 |

示例请求：“以当前版本为起点建一个工作副本，曝光增加 0.3 EV，其他参数不动。先给我看前后预览，等我确认后再导出。”

## 许可与商标

[MIT](LICENSE) 仅覆盖贡献者有权授权的 ReadyPhoto 自有代码。第三方组件、Adobe 工具及品牌素材不在授权内。

ReadyPhoto 是独立项目，与 Adobe 或 OpenAI 无隶属关系，未获其背书。Adobe、Photoshop 和 Lightroom 是 Adobe 在美国和其他国家或地区的注册商标或商标。

## 历史版本文档

<p align="center"><a href="docs/versions/v0.1/PRODUCT.zh-CN.md">产品需求</a> · <a href="docs/versions/v0.1/ARCHITECTURE.zh-CN.md">技术方案</a> · <a href="docs/versions/v0.1/PLAN.zh-CN.md">开发计划</a> · <a href="docs/versions/v0.1/ACCEPTANCE.zh-CN.md">验收清单</a></p>

[安装与维护](docs/versions/v0.9/RELEASE.zh-CN.md) · [维护验收](docs/versions/v0.9/ACCEPTANCE.zh-CN.md)

[专业修图工作流](docs/versions/v0.9.1/PRODUCT.zh-CN.md) · [上版验收](docs/versions/v0.9.1/ACCEPTANCE.zh-CN.md)

按名称调整蒙版曝光、保存及导入个人明暗预设、对照不同照片的原生预览、按主体和光线分组、跨重启核对失败记录。

[格式、XMP 与质量检查](docs/versions/v0.9.2/PRODUCT.zh-CN.md) · [0.9.2 验收](docs/versions/v0.9.2/ACCEPTANCE.zh-CN.md)

macOS 可信项目直接使用可解码的 RAW 和 HEIC，支持增益图 HEIC 与 RAW 的 HDR 显影试验。扩展 XMP 全局参数和曲线导入，报告不支持项。原生预览增加明暗分布、局部细节和前后变化检查。

[相机验证与 XMP 预检](docs/versions/v0.9.3/PRODUCT.zh-CN.md) · [0.9.3 验收](docs/versions/v0.9.3/ACCEPTANCE.zh-CN.md)

[macOS 1.0 候选版](docs/versions/v1.0/PRODUCT.zh-CN.md) · [黑盒验收与发布阻塞项](docs/versions/v1.0/ACCEPTANCE.zh-CN.md)

[RC2 显影功能对照与用法](docs/versions/v1.0/RC2.zh-CN.md) · [RC2 黑盒验收](docs/versions/v1.0/RC2-ACCEPTANCE.zh-CN.md)

[RC3 原生显影与参数交换](docs/versions/v1.0/RC3.zh-CN.md) · [RC3 黑盒验收](docs/versions/v1.0/RC3-ACCEPTANCE.zh-CN.md)
