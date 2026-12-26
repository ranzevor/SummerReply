# 游玩指南

适用于《夏日回信》完整离线版 v1.0.1。

## 启动游戏

1. 下载并解压完整发行包。
2. 打开 `index.html` 并进入主菜单；开始新游戏或继续现有进度。
3. 在游戏设置中调整角色、音乐与音效音量。对白右上角可以重听；回忆相册的音乐盒可以导入、试听和还原曲目。

固定剧情、录音及 18 位角色的夜话开场可离线使用。

## 自由夜话

从主菜单「电台夜话」选人，或在剧情对白上点「夜话」。点模型名切换连接方式：

| 方式                  | 操作                                                                                            |
| --------------------- | ----------------------------------------------------------------------------------------------- |
| 浏览器本机模型        | 使用支持 WebGPU 的浏览器；首次使用联网下载所选 Qwen3 模型。                                     |
| Ollama                | 本机先运行 `ollama run qwen3:4b`，再从游戏目录执行 `python Radio.py`，在打开的页面选择 Ollama。 |
| OpenRouter 或兼容接口 | 在模型设置填写服务基础地址、模型 ID 和自己取得的密钥。                                          |

本机服务入口只监听 `127.0.0.1:9730`，Ollama 的目标为 `127.0.0.1:11434`。云端聊天会发送昵称、角色设定、当前场景及最近聊天；密钥留在当前页面。系统朗读可能由设备使用在线声音，可在夜话界面关闭。

退出本机服务时在终端按 Ctrl+C。

## 本地即兴配音

需要 64 位 Windows 或 Linux、Python 3.12，以及可选语音依赖。使用者可在独立虚拟环境安装：

```sh
python -m pip install --require-hashes -r requirements-kokoro.txt
```

从 [Kokoro 模型发行](https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models) 取得 `kokoro-int8-multi-lang-v1_1.tar.bz2`，解压至游戏目录，再运行：

```sh
python Radio.py --kokoro kokoro-int8-multi-lang-v1_1
```

即兴对白优先使用本地 Kokoro；固定剧情仍使用已有的 Qwen3-TTS 录音。语音运行依赖使用锁定的版本与 wheel 摘要，模型权重由使用者单独取得。

## 社区飞鱼配音

[FeiyuVoice 项目](https://github.com/Esmerubphire/astrbot_plugin_feiyu_voice) · [介绍视频](https://www.bilibili.com/video/BV1cbH56KER3/)

在游戏目录运行：

```sh
python Feiyu.py --dry-run --sample
```

出现夜话开场条目后，启动已有 FeiyuVoice 服务（`127.0.0.1:9880`）。运行 `python Feiyu.py --sample` 合成该条，或运行 `python Feiyu.py` 合成索引中的 DeepSeek 替换语音；密钥在终端隐藏输入。
执行 `python Feiyu.py --restore` 停用替换并保留本机音频。重新载入游戏后可观察更换效果。若要让 DeepSeek 的即兴对白使用该服务，运行 `python Radio.py --feiyu`，也可以与 `--kokoro` 合用。

## 存档迁移

双击文件、本机服务和不同网页的浏览器存档独立。打开游戏存档页导出 `SummerReply-save.json`，在新设备或新地址的游戏中从存档页导入并确认恢复。备份包含当前（主菜单时为自动存档）剧情进度及回看履历；8 个手动槽、相册、已收集结局、夜话记录和游戏设置仍存放在原浏览器内。保留原浏览器的站点数据和旧文件；导入失败时原进度保持不变。

清空夜话只影响当前角色和关系下的聊天，不删除剧情存档。

原画署名、许可与声线来源见 [第三方材料与署名](../THIRD_PARTY_NOTICES.md)。
