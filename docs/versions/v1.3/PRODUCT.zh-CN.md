# ReadyPhoto 1.3.0 · 自适应专业精修

[English](PRODUCT.md) · [验收](ACCEPTANCE.zh-CN.md) · [安装与授权](../../../README.zh-CN.md)

> 按我的风格逐张看图，保留构图。允许为 AI 蒙版临时切换显影模块。按画面需要调整局部，复检每轮原生预览，确认后导出 SDR JPEG。没把握的留给我看。

## 谁负责看图

长期授权项目的图像模式默认启用专业队列。需保持同一支持视觉的 MCP 客户端在线。客户端根据预览和[可选的本机风格](../v1.2/PRODUCT.zh-CN.md)决定调整区域、强度及停止时机。预览、文件名和风格内容可能发给客户端模型。插件执行并核验写入。仅需自动明暗调整可传 `professional:false`。非图像连接默认快速模式。续修沿用原任务模式。

## 操作与保护

1. 用户明确要求编辑导出后，调用 `project_queue`，任务传 `action:"start"` 和绝对路径列表 `paths`。仅获同意后传 `allow_module_switch:true`。冷启动和 AI 选区可能短暂显示窗口。
2. 用任务 ID 调用 `refine_photo`。每次答复带当前票据。首帧用 `edit`，可指定从 1 开始的风格编号 `look`、绝对显影值 `values` 或 `masks`。后续用 `correct` 调整参数、追加蒙版或按本次创建的索引修改曝光。无需局部调整时省略蒙版。
3. 逐轮比较主体、色偏、高光和边缘，观察 `checks`。满意则 `accept`，无改善或选区可疑则 `skip` 留待复核。每轮票据仅可使用一次，每帧等待 10 分钟。重复预览、读回异常或连接中断不得自动确认导出。部分写入可能保留在虚拟副本上。

`masks` 数组可混用以下项目。局部曝光是 SDK 数值，范围 −2 到 2，步长 0.01。新增时使用非零值。

- `{"kind":"subject","exposure":0.08}`，也可用 sky、background。
- `{"gradient":"radial","points":[20,10,70,80],"localExposure":0.05}`。坐标为 0–100 的整数，径向为左上和右下，线性用 linear 表示满强度点和零点，combined 依次填两组。
- `{"index":1,"exposure":0.04}`，只使用本帧返回的自建蒙版索引。单个 AI 蒙版仍可用旧字段 maskExposure。

没有固定创作配额或修正轮数。当前协议最多核验 64 组，包含继承组。超出范围的新增计划会被拒绝。选区精度须看实际预览，数量不代表质量。

每轮设置白平衡时，RAW 同时发送 `Temperature` 和 `Tint`，JPEG 同时发送 `IncrementalTemperature` 和 `IncrementalTint`。若返回 `INVALID_DECISION`，本次计划未执行，可在票据仍有效时修正请求。遇到 `STALE_FRAME` 请重新获取当前帧。
