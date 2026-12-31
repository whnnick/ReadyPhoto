# ReadyPhoto 1.0.0-rc.3 · macOS 原生显影与参数交换

[首页](../../../README.zh-CN.md) · [黑盒验收](RC3-ACCEPTANCE.zh-CN.md) · [RC2 功能基线](RC2.zh-CN.md) · [English](RC3.md)

本地候选版，未公开分发。适用于 Apple Silicon、Lightroom Classic 16.0、处理版本 15.4。对照本机 SDK 16 的 LrDevelopController、LrPhoto 和 LrApplication 参考。沿用 RC2 未被本页更新的限制。

## 原生控制

只对长期授权项目中已核验的工作副本调用 apply_native_develop。传当前 photo_id、expected_revision、全新 operation_id，明确允许临时切换模块时再传 allow_module_switch=true。每次传一个 action。调用前后核对选片、参数和原生预览。原生处理可能使窗口置前，严格后台任务跳过此工具。切换期间请勿手动换片。

| action | 作用及限制 |
|---|---|
| `{"type":"auto"}` | setAutoTone。允许六项明暗、鲜艳度和饱和度变化。显影期间可能省略四个非当前处理版本的旧字段。只接受返回图库时已知的默认值变化。 |
| `{"type":"wb"}` | setAutoWhiteBalance。检查 Auto、白平衡字段和自动版本。已有相同结果时无法证明新写入。 |
| `{"type":"denoise","amount":35}` | 仅兼容 RAW 或 DNG，强度 1–100。检查可用性、数值、滤镜记录及 AI 更新状态。允许常规颜色降噪归零。拒绝非空原有滤镜记录。 |
| `{"type":"blur","amount":35,"bokeh":"circle"}` | 仅在无原有模糊和深度设置时启用。等待深度计算，核对强度、光斑和深度数据。强度 1–100。另可请求 soapbubble、blade、ring、anamorphic，逐项真机效果尚未验证。 |

仅接受 SDR 和无需更新 AI 设置的副本。服务最多等待 45 秒。切换模块不是原子事务。宿主若仍在计算，超时或校验失败时禁止自动重试。用 get_operation 查操作，再读当前副本。无法确认则保留现场，另从母版派生。不会写入目录数据库。

## 精细蒙版

新建径向渐变时可选 feather（0–100）及 angle（−90 至 90 度）。apply_creative 的 adjustment 可指定 `{"type":"light","index":1,"highlights":-15,"shadows":12,"whites":-8,"blacks":5}`，绝对值范围 ±100，省略项保持不变。先核对当前修订与组序号，再检查 professional.groups 和实际渲染。几何蒙版需由客户端确定位置。SDK 列出的 people 和 landscape 在本轮样本上没有自动生成可读组，不提供无人值守的人脸部位或风景子区域定位。

## XMP 与批次恢复

- personal_presets 支持 inspect 和 import 直接指定项目根目录的 .xmp（最多 1 MiB）。支持多个顶层 RDF 描述、标量、布尔字段及点曲线。重复参数拒绝。先检查 unsupported，未经明确许可不丢弃未知项。指定 action=xmp 和 name 返回已保存白名单字段的 RDF/XML，不写相邻文件，不安装私人预设。文件名、预设名称、版权、配置文件、LUT、蒙版、AI 数据及未支持字段不会完整往返。SDK 的 applyDevelopPreset 使用预设对象，未验证任意外部 XMP 的无副作用原生导入。
- 每张完成后保存 SDR 导出的 operation_id。中断后提交原始有序 paths 和连续已完成的 completed，调用 resume_project_batch 核对授权、原图及成片摘要。顺序不符或文件变化时停下核对。恢复的剩余批次从索引 1 开始。完成回执以外的在途写入需单独检查。
