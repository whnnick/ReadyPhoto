# macOS 专业修图 · v0.2–v0.5

[专业修图工作流](../v0.9.1/PRODUCT.zh-CN.md) · [本版黑盒验收](../v0.9.1/ACCEPTANCE.zh-CN.md)

[安装与维护](../v0.9/RELEASE.zh-CN.md) · [本版黑盒验收](../v0.9/ACCEPTANCE.zh-CN.md)

[首页](../../../README.zh-CN.md) · [原计划](../v0.1/PLAN.zh-CN.md) · [黑盒验收](ACCEPTANCE.zh-CN.md) · [English](PRODUCT.md)

四个阶段合并为 0.5.0-beta.1 本地测试包。沿用原有虚拟副本、修订校验和不覆盖规则。以下是本次开放的范围，完整目标仍以原计划为准。

## v0.2 精修与版本

- 在可信项目主片读取 `professional.variants`，最多返回宿主列表末尾 16 个版本。按明确的 ID 选择，将完整的 id、key 对象作为 `create_virtual_copy.from_version`。不按序号猜最新版本，不修改来源。写入前核对照片、工作副本身份及修订，每次使用独立操作 ID。
- `apply_creative` 每次选一类调整。curve 为输入 0、64、128、192、255 指定输出。hsl 指定八色中的一种及三项绝对值。preset 可选 portrait、landscape、soft，设置纹理、清晰度和自然饱和度，不访问用户预设。
- `professional.groups` 最多列出 64 组。用 mask 指定从 1 开始的组号和曝光，限当前工作副本中可核验的启用组，包括继承组。重新读取并检查其他组和预览。禁止对不明确的目标写入。
- 只有明确同意临时切换模块时才用 `create_ai_mask`，传 `allow_module_switch: true`，选择 subject、sky 或 background。可能短暂显示窗口。逐图检查边缘和误选，不能把创建成功当成精度保证。

## v0.3 预览

同一次授权和服务进程缓存最近三个修订的原生预览。用 `compare_previews` 按修订传入 1–3 张同源预览和 1–16 个左上角起算的归一化坐标。几何签名缺失、不一致或尺寸不同则拒绝。返回 sRGB 取样和任一通道触及 0 或 255 的像素数，两个计数可重叠。仅代表 SDR 预览，不能判断传感器或 HDR 高光是否溢出。

## v0.4 批次

用户明确要求列举可信目录时用 `list_project_photos`。每页检查 24 个直接下属 JPEG，按方向筛选，沿 nextOffset 翻页。排除隐藏文件、符号链接和 _Final 成片。只导入选中的照片。每次 2–8 张，记录原有序路径和每次 SDR 导出操作 ID。collection 动作将工作副本加入 ReadyPhoto 加指定 key 命名的收藏夹。

在照片间暂停。重启后用 `resume_project_batch` 提交原 paths 和已连续完成的前缀 completed。核对长期授权、源文件、导出回执及文件摘要后才跳过，剩余照片重新打开。遇到 RESUME_REVIEW_REQUIRED 或未完成的单张先人工核对，不自动重放。客户端负责保留列表与失败记录。

## v0.5 HDR

仅可信项目中的可解码增益图 JPEG。确认 gainMap 后在副本使用 hdr 调整，核对 readback 中的 HDR 模式和最新修订，再显影。导出显式指定 hdr 为 true 得到 _HDR_Final.jpg，默认导出 _Final.jpg 为 SDR。分别验证，不以 SDR 预览代替 HDR 显示验收。
