[首页](../../../README.zh-CN.md) · [English](OPEN_SOURCE.md) · [开发计划](PLAN.zh-CN.md) · [黑盒验收](ACCEPTANCE.zh-CN.md)

[1.0.0 本地验收与最新包检查](../v1.0/LOCAL-ACCEPTANCE.zh-CN.md) · [数据、撤销与删除](../v1.0/LOCAL.zh-CN.md)

# ReadyPhoto v0.1 开源审查

**0.1.0-rc.3 · 仅本地准备。源码公开和 PKG 分发均暂停。** 本记录区分工程检查和权利确认。未获得 Adobe 对本项目的授权结论。首选目标仍是 macOS v0.1.0 源码版。按现有计划，v1.0 需双端核心场景实测，Windows 尚未验收。

**候选版复核。** 官方入口仍指向 2024-06-18 条款。咨询目前只有自动回复，地区、推理及分发权限未确认。锁文件清单一致。用户包包含 Node 许可，第三方声明与 libvips 对应源码、替换验证仍不完整。下方历史计数是早期快照。内部库仍有 39 个带个人身份的提交，不得直接推送。候选源码单独导出并审查，不能据此推断获准发布。

## 代码与品牌

[MIT](../../../LICENSE) 仅覆盖贡献者有权授权的 ReadyPhoto 自有代码。保留版权与许可声明。Adobe 工具、第三方组件、品牌、图标和照片不在此授权内。公开前逐项确认非代码文件的展示与再分发权。

两份首页首次完整写出 Adobe Photoshop Lightroom Classic，仅描述兼容性。使用独立的山景对勾图标，不使用 Adobe 标志或认证徽章，不暗示官方关系。对照 [Adobe 商标指南](https://www.adobe.com/cc-shared/assets/pdf/legal/documents/adobe-trademark-guidelines.pdf)、[产品命名指引](https://developer.adobe.com/lightroom/lightroom-api-docs/getting-started/branding-guidelines/)及开发者条款 §8，仍需确认批准条件和纯文字插件菜单的功能图标要求。未完成 ReadyPhoto 名称的商标查重。

## 向 Adobe 确认后再继续

检查了 [Classic SDK](https://developer.adobe.com/lightroom-classic) 16.0 构建 202611041403-7ac14c66。压缩包未见单独命名的许可或 EULA 文件，示例含 Adobe 版权声明。未发现可据以豁免下列要求的专用条款。[官方入口](https://www.adobe.com/go/developer-terms)返回的[开发者条款](https://wwwimages2.adobe.com/content/dam/cc/en/legal/servicetou/Developer-Terms-en_US-20240618.pdf)与本地留存副本一致，SHA-256 为 `acfa1ab173c25eb490c531c144ff0c2c5a62ca578a00c788162069b82add13a7`。发布前重核适用协议及更新。

1. **地区与渠道。** §3.1、§6.17 涉及开发者账户、在中国大陆等受限地区使用开发工具，以及让当地用户使用开发者软件。后两项需要 Adobe 特别授权。登录、接受条款、下载成功均不能证明这一点。暂停相关 SDK 使用和公开分发。向 [Adobe 开发者支持](https://developer.adobe.com/developer-support/)书面确认授权范围，以及 §5.1–5.2 是否要求 GitHub 源码、用户自行构建和 PKG 分别审批或限制渠道。
2. **材料边界。** 按 §4.1、§4.5–4.6、§6.3、§6.6、§6.8 排除 SDK、文档、示例、资源和 Adobe 二进制文件。不得把项目或依赖许可强加给 Adobe 工具。只公开自写代码仍需确认软件分发条件。
3. **AI 与数据。** §6.16 限制使用 Adobe 软件及衍生信息创建、训练、测试或改进 AI，以及用于自然人身份识别。需确认既有模型推理场景和下游数据政策。只读模式也会把选片与参数交给客户端，模式 3 可交付预览像素，客户端可能转发给模型。避免把输出送入训练或评测流程。另核对 §6.11 禁止重新识别的要求。
4. **用户责任。** 本地会话可能含目录和源文件路径，操作回执和工作副本记录可能在授权结束后保留，导出保留拍摄元数据。30 分钟空闲过期只结束授权。按 §6.10、§6.13、§6.15，发布前落实分发页与产品内可访问的隐私说明、第三方共享和删除流程、支持渠道与相容的最终用户协议。不能把 MIT 当作上述事项已完成的证据。

## 依赖与安装包

[依赖清单](DEPENDENCIES.tsv)列出锁文件的 83 个非根条目，含 37 个运行时及可选目标、46 个开发条目。在仓库根目录运行以下命令核对清单。

```sh
node scripts/dependency-inventory.mjs | cmp - docs/versions/v0.1/DEPENDENCIES.tsv
```

- Apple Silicon 离线干净安装 32 项，其中 11 项运行时。版本和声明许可与锁文件一致。其他平台的可选包仅核对锁文件。清单不代表实际打包内容。
- MCP core/server 2.6.0 标注 Apache-2.0，[随包许可的过渡说明](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/LICENSE)保留部分 MIT 贡献。sharp 0.35.6 和原生绑定为 Apache-2.0，exifr 7.1.3、zod 4.6.7 为 MIT。需按实际打包结果保留 MIT、ISC 等声明，并核对 [Apache §4](https://www.apache.org/licenses/LICENSE-2.0) 的许可全文、变更和适用 NOTICE，覆盖内嵌代码。
- 解包本地 Beta 4 用户 PKG，载荷与暂存一致，含独立程序、20 个 Lua 文件、sharp 绑定、libvips 和与 Node 26.15.1 一致的许可。发现的构建主目录字串也存在于上游 Node 和 libvips 二进制中，未匹配本机用户名。未见完整的其他第三方声明包。
- `@img/sharp-libvips-darwin-arm64` 1.3.5 标注 LGPL-3.0-or-later。版本表含 libvips 8.18.8 等 28 项，README 另列 libnsgif。逐项核对实际构建、混合许可及专利条款。分发前补齐适用的 [LGPLv3](https://www.gnu.org/licenses/lgpl-3.0.html) 与 [GPLv3](https://www.gnu.org/licenses/gpl-3.0.html) 文本、对应源码获取途径，验证库替换或重新链接与安装要求。动态链接本身不足以确认合规。重新验收公开下载包在无开发环境系统的安装、回退及卸载。

## 历史与复现

审查起点为单一本地分支，无标签或远程。全库检查覆盖 40 个提交、183 个树、447 个文件对象（含 4 个悬空对象）。39 个提交的身份字段含个人信息。保留内部历史，禁止直接推送。按文件名、模式、内容、提交消息与引用筛查凭据、个人路径、协作材料、照片、目录及预设。未发现其他明确敏感项。与 SDK 文件按完整摘要及 Lua 连续 8 行去空白、去整行注释窗口比对，未命中。规则扫描无法排除改写片段或未知敏感信息。

仅从已审提交用 `git archive` 导出到新目录，独立初始化，用项目身份建立单一根提交。不得复制旧 Git 元数据。比对两边的 Git 树，复查全部对象、身份、引用、无远程及 `git fsck --full`。更新后重复检查。另在干净目录用 `npm ci --offline --ignore-scripts --no-audit --no-fund`（需预热缓存）及 `npm test` 验证。33 项通过，仅为本机构建和自动化证据。未重测宿主、独立机器或 Windows。完成上述阻塞项并获发布授权后才可公开。
