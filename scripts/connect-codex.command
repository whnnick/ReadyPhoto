#!/bin/bash
# Register the installed user package only when explicitly launched.
set -eu
export PATH="$PATH:$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin"
root="$HOME/Library/Application Support/ReadyPhotoBeta"
if [[ ! -x "$root/readyphoto" || ! -d "$root/ReadyPhoto.lrplugin" ]]; then
  echo '请先安装 ReadyPhoto。Install ReadyPhoto first.'
  exit 1
fi
command -v codex >/dev/null || { echo '需要 Codex CLI。Codex CLI required.'; exit 1; }
if result=$(codex mcp get readyphoto 2>&1); then
  echo '已存在 readyphoto 配置，保留原设置。Existing entry preserved.'
  exit 0
fi
case "$result" in
  *"No MCP server named 'readyphoto' found."*) ;;
  *) echo '无法确认配置，已停止。Could not verify configuration.'; exit 1 ;;
esac
echo '选择 Codex 权限 / Choose Codex permissions'
echo '1 只读 / Read only'
echo '2 副本编辑和导出，不回传图片 / Edit copies and export without image returns'
echo '3 同时允许预览图片传给客户端及其模型 / Also allow preview pixels to reach the client and its model'
read -r -p '1 / 2 / 3 (Enter = cancel) > ' choice
case "$choice" in
  1) mode=--session ;;
  2) mode=--session-edit ;;
  3) mode=--session-images ;;
  *) exit 0 ;;
esac
codex mcp add readyphoto -- "$root/readyphoto" "$mode"
echo '重启 Codex，在 Lightroom 增效工具管理器中添加 ReadyPhoto.lrplugin。'
echo 'Restart Codex and add ReadyPhoto.lrplugin in Lightroom Plug-in Manager.'
open -R "$root/ReadyPhoto.lrplugin"
