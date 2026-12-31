# ReadyPhoto 0.9.0-beta.1 · macOS 本地发行说明

[1.0 本地使用与隐私](../v1.0/LOCAL.zh-CN.md) · [1.0 验收与发行条件](../v1.0/LOCAL-ACCEPTANCE.zh-CN.md)

[RC3 原生显影与参数交换](../v1.0/RC3.zh-CN.md) · [RC3 黑盒验收](../v1.0/RC3-ACCEPTANCE.zh-CN.md)

[RC2 显影功能对照与用法](../v1.0/RC2.zh-CN.md) · [RC2 黑盒验收](../v1.0/RC2-ACCEPTANCE.zh-CN.md)

[macOS 1.0 候选版](../v1.0/PRODUCT.zh-CN.md) · [黑盒验收与发布阻塞项](../v1.0/ACCEPTANCE.zh-CN.md)

[相机验证与 XMP 预检](../v0.9.3/PRODUCT.zh-CN.md) · [本版验收与正式版缺口](../v0.9.3/ACCEPTANCE.zh-CN.md)

[格式、XMP 与质量检查](../v0.9.2/PRODUCT.zh-CN.md) · [本版黑盒验收](../v0.9.2/ACCEPTANCE.zh-CN.md)

[专业修图工作流](../v0.9.1/PRODUCT.zh-CN.md) · [本版黑盒验收](../v0.9.1/ACCEPTANCE.zh-CN.md)

[首页](../../../README.zh-CN.md) · [原计划](../v0.1/PLAN.zh-CN.md) · [修图能力](../v0.5/PRODUCT.zh-CN.md) · [验收与缺口](ACCEPTANCE.zh-CN.md) · [English](RELEASE.md)

## 使用范围

本地测试包面向 Apple Silicon 和 Lightroom Classic 16.0，沿用上一版 JPEG 修图范围。独立服务内含运行时和图像库，客户端另装。PKG 没有发行签名或公证。只用可信本地构建，随包摘要能发现文件变化，不能证明来源。保留安装时的整个工具包。

## 当前用户维护

在工具包目录执行，不使用 sudo。修改安装前退出 Lightroom 和所有 ReadyPhoto 服务进程。安装目标为当前账户的 `~/Library/Application Support/ReadyPhotoBeta`。命令调用系统 Installer，使用与手动安装相同的用户 PKG。图形安装不执行命令的旧包检查和失败回退。

| 操作 | 命令与行为 |
|---|---|
| 首装 | `bash readyphotoctl setup .`。已安装且一致时不重复写入。首次按首页指引单独连接 Codex 和加载插件 |
| 检查 | `bash readyphotoctl doctor .`。核对包摘要、独立程序签名、安装收据和内容。提示宿主位置、Codex 命令和授权文件状态。仍需在客户端用 get_status 验证实际连接 |
| 升级 | 设置 OLD_KIT 为已安装版本工具包目录。在新版目录运行 `bash readyphotoctl update . "${OLD_KIT:?}"`。两包和旧安装必须匹配。安装失败或读回不符时尝试重新安装旧包并核验。升级后重新打开客户端会话 |
| 卸载 | 如要撤销长期授权，先在图库插件菜单撤销。移除插件引用并退出后执行 `bash readyphotoctl uninstall .`。安装内容有异常时停止。客户端注册、授权记录、导出和个人资料保留。需要时单独移除自己的 Codex 注册 |

回退核验失败时保留两份工具包和异常文件，先排查收据和安装目录。不要清空图库或用户配置。确认可安全恢复后，用系统 Installer 安装旧版用户包并用对应目录复核。卸载或重装不会撤销已经导入的照片。

开发者可先运行 `npm test` 和 `node scripts/package-lab.mjs --mac-only`，将打印的构建目录设为 BUILD，经 `bash tests/verify-packages.sh "$BUILD" --mac-only` 验证，再用 `bash scripts/bundle-user.sh "$BUILD" "$OUT"` 生成新的工具包目录。已有目录不会覆盖。
