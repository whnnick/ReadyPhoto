# ReadyPhoto 1.0.0-rc.2 · macOS 显影功能对照

[首页](../../../README.zh-CN.md) · [黑盒验收](RC2-ACCEPTANCE.zh-CN.md) · [RC1 基线](PRODUCT.zh-CN.md) · [English](RC2.md)

本地候选版，未发布。按 [Adobe 显影模块指南](https://helpx.adobe.com/lightroom-classic/help/develop-module-options.html)、SDK 16 的 LrDevelopController、LrPhoto、LrCatalog 参考及隔离图库读回核对。下表说明接口覆盖，具体实测项目见验收。SDK 的显影设置读写接口标为实验性，键名及联动行为可能变化。当前验证范围限 Apple Silicon、Lightroom Classic 16.0、处理版本 15.4。

## 操作约定

1. 在可信项目打开原片，核对文件名和版本，创建工作副本。读取 get_selected_photos 的 professional.panel、hsl、curve、groups。字段随照片而变，缺失值不能按零处理。
2. apply_develop_panel 传入 photo_id、expected_revision、新的 operation_id 和绝对值 values，例如 `{"Texture":12,"Dehaze":4}`。RAW 用 Temperature（2000–50000）与 Tint（±150），渲染图用 IncrementalTemperature 与 IncrementalTint（±100）。两类不能混用。裁剪需同时提交 CropLeft、CropTop、CropRight、CropBottom（0–1，每边至少保留 5%），仅支持未裁切母版派生的可信工作副本。具体白名单与精度见 [参数校验](../../../src/preset.ts)。
3. personal_presets 的 preset 对象可用 action=capture、name、photo_id、expected_revision、fields（如 `["Texture","Dehaze"]`）保存所选数值、HSL 或主点曲线。先存目标旧值，再用 apply 应用参考值。恢复也需新的操作 ID 和当前修订。不会恢复自动模式、历史、蒙版或未保存的字段。XMP 的 Custom 白平衡要求成对数值。先 inspect，未知项默认阻止导入。
4. apply_creative 可传 adjustment 为 `{"type":"detail","index":1,"texture":-20,"clarity":5,"saturation":10,"contrast":8}`。按当前修订的活动组序号定位，未传的值保持不变。用原生预览检查区域。读回失败先查 get_operation 并重读副本，不能假设已撤销或直接重试。
5. 可信项目一次 2–16 张，临时授权 2–8 张。按顺序核对每张的文件、索引和修订。可信普通请求和渲染类请求分别最多 20 和 45 秒，保留到期、签名和重放检查。继续沿用冷启动一次短暂激活策略。切模块和弹窗可能影响焦点。

## 显影模块逐项对照

| 项目 | ReadyPhoto 覆盖与边界 |
|---|---|
| 基本与配置文件 | 成对白平衡、六项明暗、纹理、清晰度、去朦胧、鲜艳度、饱和度、黑白。未接入自动色调、自动白平衡、吸管、配置文件及强度。 |
| 曲线 | 参数曲线、三分界点、主曲线、RGB 单通道、饱和度微调。选择性捕获仅含主点曲线及可读数值。 |
| 混色器与颜色分级 | 八色 HSL、黑白混合数值、阴影、中间调、高光、全局分级、混合与平衡。点颜色取样未接入。 |
| 细节与增强 | 常规锐化、半径、细节、蒙版、明度及颜色降噪。AI 降噪、RAW 细节、超级分辨率未接入。 |
| 镜头校正 | 自动去色差、紫绿去边、手动畸变和暗角。未自动匹配镜头配置文件。 |
| 裁剪与变换 | 矩形、角度、水平与垂直透视、旋转、比例、长宽比、偏移。未接入 Upright、引导线、翻转、重塑和自动约束。 |
| 效果与校准 | 裁剪后暗角、颗粒、辉光、阴影色调与三原色色相和饱和度。未切换处理版本。 |
| 蒙版 | 径向、线性、固定组合、主体、天空、背景、命名、曝光和四项局部调节。未开放任意布尔组合、画笔、范围、人物部位、对象、风景子区域或像素级选区承诺。 |
| 移除和镜头模糊 | 未接入修复、仿制、生成式移除、红眼、反射、路人或景深编辑。 |
| HDR、校样和导出 | 部分增益图与 RAW 可启用 HDR，支持受限 HDR 和 SDR 输出。预览为 sRGB。未覆盖 HDR 屏幕亮度、完整 SDR 映射、软打样或全部输出格式。 |
| 预设与版本 | 项目预设、部分 XMP、虚拟副本、对照和顺序批量。未迁移私人库、LUT、复杂蒙版，未接入原生历史回退、快照、实时同步或任意重置。 |

## SDK 与实现界限

LrDevelopController 有 setAutoTone、setAutoWhiteBalance、addPointColorSwatch、setLensBlurBokeh 和 createNewMask 等入口，依赖显影上下文或当前目标。setSelectedSpotParams 还依赖已选修复点。setEnhance 涉及异步任务。未验证后台目标锁定、完成判定和副作用保护，当前不调用这些入口。AI 蒙版需明确允许切换模块。已查文档没有给出按眼睛、牙齿等部位直接定位的稳定参数。LrPhoto 有快照接口，但选择性参数恢复只使用项目数据。未接入项不代表 Adobe 禁止或 SDK 永远无法实现。
