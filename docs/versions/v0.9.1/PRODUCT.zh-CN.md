# macOS 0.9.1-beta.1 · 专业修图

[格式、XMP 与质量检查](../v0.9.2/PRODUCT.zh-CN.md) · [本版黑盒验收](../v0.9.2/ACCEPTANCE.zh-CN.md)

[首页](../../../README.zh-CN.md) · [安装维护](../v0.9/RELEASE.zh-CN.md) · [验收](ACCEPTANCE.zh-CN.md) · [English](PRODUCT.md)

沿用 [JPEG 副本工作流](../v0.5/PRODUCT.zh-CN.md)。服务与插件需配套升级。所有写入仍需核对选片和修订。只在用户明确要求时导入预设、分析指定照片或更改已有蒙版。新增项目工具需要匹配的长期授权。

## 命名蒙版

在已验证的工作副本上读取 `professional.groups`。用 `apply_creative` 的 rename 按从 1 开始的组号设置唯一名称，例如 `{"type":"rename","index":1,"name":"雪地高光"}`。再读最新修订，用 `{"type":"named","name":"雪地高光","exposure":-0.45}` 设置绝对曝光。上限 64 组，写入名称最多 18 个 UTF-8 字节，精确匹配，重名、未启用或找不到时停止。已有名称超过 36 字节时显示 null。改名或修改曝光后重新读回组信息，不依赖旧的渐变 ID。原版或已有副本应先派生。

## 个人预设

`personal_presets` 的 preset 参数支持 save、import、list 和 apply。save 传名称及 settings，可取自当前 develop 的全部或部分。apply 传名称、照片 ID、预期修订和新操作 ID。只设置指定项，不能覆盖同名预设。存储在本机服务目录，按授权隔离。撤销后重新授权不会自动迁移。

- import 仅接受项目根目录中用户指定的 `*.readyphoto.json` 或 `*.readyphoto.xmp` 文件名。JSON 示例为 `{"exposure":0.3,"shadows":11}`。
- macOS 独立版从单个 RDF Description 的 Camera Raw 属性导入 Exposure2012、Contrast2012、Highlights2012、Shadows2012、Whites2012、Blacks2012，忽略其余项。无可用参数时拒绝。不会访问私人预设库，不会还原 XMP 全部风格。应用前检查返回值，应用后检查预览。

## 多图工作流

1. 用 `group_project_photos` 提交 2–24 个明确指定的直接下属 JPEG 文件名。按 SDR 缩略图亮度、红蓝通道差和主体分组。macOS 独立版使用本地 Vision 建议标签，低于 0.5 不采用。可传 subject 覆盖，未识别时仅按光线分组。源码运行时需自行提供主体。此步骤不会导入或显影。
2. 选择组内代表照片先试调，再逐张核对。图像模式下用同一 MCP 进程逐张 `render_preview`，仅缓存最近三个修订。用 `compare_project_previews` 传 2–3 张不同照片的 revision 和各自的 points。每张 1–16 个左上角起算的归一化坐标，数量及语义顺序一致。按请求顺序返回预览、sRGB 和通道边界计数。会复核授权和原文件摘要。不同构图需要自行指定对应点，不自动对齐。
3. 单图或批次打开失败、工作副本写入或渲染失败时检查 failureId。用 `project_failures` 分页查看本地记录，每页 20 条。记录含文件名、时间、步骤、状态和可用的操作 ID。先查 get_operation 和现有成片，确认安全后按需重新打开或用 resume_project_batch 续作。处理完再传 dismiss 和记录 ID 移除该记录。不会自动重放、删除照片或修改回执。预检、失去授权及服务崩溃不保证留有记录。
