# 0.9.3-beta.1 · macOS 相机兼容与预设检查

[macOS 1.0 候选版](../v1.0/PRODUCT.zh-CN.md) · [黑盒验收与发布阻塞项](../v1.0/ACCEPTANCE.zh-CN.md)

[首页](../../../README.zh-CN.md) · [原片与 HDR 工作流](../v0.9.2/PRODUCT.zh-CN.md) · [验收及发布缺口](ACCEPTANCE.zh-CN.md) · [English](PRODUCT.md)

## 相机和手机原片

沿用可信项目、独立虚拟副本和原尺寸 JPEG 交付。CR2、CR3、RAF、ORF 和 RW2 需要同时通过系统解码、宿主渲染和交付检查。按机型和样本记录兼容性。遇到尺寸、修订或拍摄信息不符时停止，不能通过改扩展名、调整原片或跳过核验来交付。

手机 HEIC 先检查 gainMap。仅在明确要求 HDR 时为工作副本启用 HDR，读回后分别交付增益图 JPEG 和 SDR JPEG。SDR 预览不代表 HDR 显示器的高光亮度。

## XMP 导入前检查

将预设副本放在可信目录根部，先调用 personal_presets。

```json
{"preset":{"action":"inspect","file":"look.readyphoto.xmp"}}
```

INSPECTED 返回 settings、extra 和 unsupported，不创建预设。先核对缺失项，再用 import 指定新名称。未经用户接受不能传 allow_partial。非空 CameraModelRestriction 会被报告。新增参数曲线的三个分界点，要求一起提供且在 1–99 内严格递增。新增镜头暗角量、中点及裁剪后暗角样式。字段范围见[参数清单](../../../src/preset.ts)。不解析外部配置文件、LUT、AI 或局部蒙版。检查成功只代表语法和字段通过，写入后仍需核对读回及实际预览。

## 多场景复核

向 compare_previews 依次传入同一构图的调整前后修订。结合 reviewAgainstFirst 与九宫格 regions 查看局部高光或暗部风险。单格近白或近黑报告值增加至少 5 个百分点时提示 LOCAL_HIGHLIGHT_LOSS 或 LOCAL_SHADOW_LOSS，未达到报告门槛的格子按零计。复核实际像素及相邻区域，区分光源、深色背景、雪地与应保留纹理的主体。提示不自动触发写入。
