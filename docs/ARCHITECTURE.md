# 架构与接口

## 静态客户端

`index.html` 初始化界面与内容脚本。剧情片段由 `src/content/plot.js` 提供，`src/game/story-state.js` 提供初始状态和一步状态转移；`src/game/game.js` 负责输入分派、显示、保存、导出与导入。角色编号及音轨索引由 `src/content/` 维护，播放模块只消费相应资源。

保存数据使用浏览器本地存储，同时以 IndexedDB 提供进度镜像。当两份有效进度并存时，以保存时间选择较新对象。文件格式标识为 `summer-reply-save-v1`，外层包含 `format` 与 `progress`，进度包含当前剧情状态、历史及保存时间；手动槽、结局/相册、夜话与设置存在各自的持久数据键中，不在导出格式内。

## 自由夜话

`src/game/night.js` 管理独立的聊天上下文和模型连接，使用用户选择的 WebLLM、Ollama 或兼容 Chat Completions 接口。游戏固定剧情、结局及已有录音不依赖该连接。浏览器与可选服务的数据范围见[安全边界](SECURITY-ARCHITECTURE.md)。

## 本机服务

`Radio.py` 启动 `src/local/radio.py`；`Feiyu.py` 调用 `src/local/feiyu.py`。

| 路径                      | 行为                                           |
| ------------------------- | ---------------------------------------------- |
| GET /                     | 静态游戏；实际文件路径受资源白名单约束         |
| POST /radio/tts           | JSON 角色编号、文本；成功返回 WAV              |
| POST /v1/chat/completions | 转发所选模型及消息参数到本机 Ollama 的固定地址 |

仅监听回环地址，校验 Host 和写入请求的 Origin；语音或本机模型服务不可用时返回错误，由前端展示实际失败及可用的替代入口。
