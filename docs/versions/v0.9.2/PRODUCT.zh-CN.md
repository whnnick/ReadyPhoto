# 0.9.2-beta.1 · macOS 格式和显影工作流

[相机验证与 XMP 预检](../v0.9.3/PRODUCT.zh-CN.md) · [本版验收与正式版缺口](../v0.9.3/ACCEPTANCE.zh-CN.md)

[首页](../../../README.zh-CN.md) · [安装与回退](../v0.9/RELEASE.zh-CN.md) · [上一版工作流](../v0.9.1/PRODUCT.zh-CN.md) · [本版验收](ACCEPTANCE.zh-CN.md) · [English](PRODUCT.md)

## 项目原片

在 macOS 独立版里，长期授权同时绑定项目目录和 Lightroom 图库。授权的客户端可请求该目录直接下属的 JPEG、HEIC/HEIF 和指定 RAW 文件。升级前若不希望扩大原授权的文件类型，请先撤销授权。手选和一次性确认仍限 JPEG。不要将无关照片置于授权目录。

- JPEG 上限 32 MiB，新增格式 64 MiB，解码上限 6400 万像素。新增 RAW 扩展名为 NEF、ARW、DNG、CR2、CR3、RAF、ORF、RW2，具体机型须同时通过系统解码与 Lightroom 验证。实际覆盖见验收表。
- 打开、分组、批次续作沿用原工具。按路径直接导入，原片不转码。macOS ImageIO 提供格式检查、方向、尺寸和分组缩略图。显影与成片使用 Lightroom 的原生渲染。仅处理在线、未裁切、受支持处理版本的照片。导入仍会添加图库记录，宿主可能读取原有同名 XMP 边车。
- 先使用 get_selected_photos 核对文件、raw、gainMap、workingCopy、availability 与 revision。首次读 RAW 会等候连续两次显影修订一致。遇到 STALE_REVISION 时重新读取，禁止自动重放写入。选定母版后先派生虚拟副本。
- RAW 表示可尝试 HDR 显影，不证明源图自带 HDR。增益图 JPEG 和 HEIC 需检测到增益图。显式应用 hdr 调整，核对 readback 后才用 export_photos 的 hdr=true 导出增益图 JPEG。默认输出 SDR JPEG，分别核验。输出保留主文件名及 _Final 或 _HDR_Final 后缀。遇到尺寸或元数据不符会停止交付。未支持任意 HDR 编码、裁切或原格式导出。

## XMP 支持范围

仅在明确要求时将预设副本命名为 *.readyphoto.xmp，放在可信目录根部，使用 personal_presets 的 preset.action=import，传入 file 和新 name。上限 1 MiB。使用单个 RDF Description，支持 Camera Raw 命名空间的数值属性、标量元素和点曲线序列。可导入基础明暗、纹理、清晰度、去朦胧、自然饱和度、饱和度、HSL、部分颜色分级、锐化、降噪、颗粒、暗角、校准和主曲线及 RGB 分通道曲线。精确字段及范围见 [参数清单](../../../src/preset.ts)。

只导入可验证的显影数字，忽略名称、版本等描述信息。未支持的设置默认返回 UNSUPPORTED_PRESET_FIELDS 且不保存。只有用户明确接受缺失项才传 allow_partial=true，保存前后均应检查清单。曲线每条 2–32 个点，横坐标严格递增。越界数值和无效曲线拒绝执行。不能完整复现相机配置文件、依赖外部资源的风格、局部蒙版、AI 选区或任意 XMP。不会安装预设或写入私人预设库。

应用时将所有受支持项作为一次有修订校验的工作副本写入。读回与源版本不匹配时停止。重新渲染以确认结果。失败时先核对工作副本及操作记录，不能假定更改已撤销。

## 智能质量检查

render_preview 的 quality 提供 SDR 亮度分位数、接近纯白和纯黑的比例、单通道饱和比例及九宫格细节提示。regions 从左上角第 1 行第 1 列计数，局部数值是百分比。用 compare_previews 按调整前、调整后顺序提交同源修订，检查 reviewAgainstFirst 中的高光、暗部、通道裁切增加和对比下降。结合实际场景和局部取样再决定是否修改。雪景、夜景和高调人像不能仅凭直方图自动纠正。指标不反映 RAW 传感器裁切或屏幕 HDR 峰值。
