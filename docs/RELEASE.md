# 维护与发行

公开发行使用 v主版本.次版本.修订版本 标识，具体制品由标签、源码提交及 SHA-256 共同确定。游戏入口、保存数据格式和可选服务命令为兼容对象。维护与贡献入口见 [CONTRIBUTING](../CONTRIBUTING.md)。

## 消费环境

基础剧情和固定对白无需联网。普通浏览器离线打开 `index.html`；桌面及移动视口的网页消费以 [验收入口](../governance/RELEASE-READINESS.md) 为准。开发与本机语音依赖锁定 Node 22、CPython 3.12、`package-lock.json`、`requirements-dev.txt`、`requirements-kokoro.txt`，Windows 和 Linux 的原生消费分别执行检查。

本机 WebLLM 推理需要 WebGPU 及使用者取得的模型权重；Ollama、Kokoro、FeiyuVoice 和远程兼容接口依赖实际安装的模型或服务。发行检查验证实际语音配置 API 和本机测试，真实模型推理结果由所选环境决定。

## 构建与安装

从准确提交执行 `python -X utf8 -B checks/build-release.py`。构建读取 `checks/release-files.txt`，生成 ZIP 以及随包的 `FILE-MANIFEST.json`，清单中的文件摘要对应原始字节，清单自身不重复记录。缺文件时构建失败；不从工作目录自动收集存档、缓存和临时文件。

用户使用 GitHub Release 的 ZIP 和 SHA-256，在解压目录打开 `index.html`。发行前检查干净解压、剧情和下载。GitHub 的 `verify` 工作流保存经过浏览器验证的 ZIP、摘要与构建报告，正式 Release 以该次准确 main 提交的制品为准并启用不可变发行；上传全部附件后公开。发行后读回标签、提交、制品长度与摘要。

## 静态网页版

将解压后的 `SummerReply/` 内容部署为静态站点。若提供离线下载，将 Release 的 ZIP 放在站点的 `index.html` 同目录，以 ZIP MIME 类型提供。页面只在 ZIP 可取得时显示下载入口。

## 升级与恢复

导出当前剧情进度和回看履历后再更换游戏目录或切换地址；手动槽、相册、结局、夜话与设置保留在原浏览器的站点数据中，详见[存档迁移](USER-GUIDE.md#存档迁移)。迁移时将目标游戏包独立解压，确认能够导入备份。失败时保留原目录及存档，在原游戏环境中恢复。

发行故障和兼容反馈通过 [Issues](https://github.com/ranzevor/SummerReply/issues) 提交。发行内容及用户可观察变化见[版本记录](../CHANGELOG.md)。正式版本与摘要以 [Releases](https://github.com/ranzevor/SummerReply/releases) 为准。
