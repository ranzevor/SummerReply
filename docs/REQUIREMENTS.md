# 需求与验收追溯

版本：v1.0.0。范围：完整离线视觉小说及其可选夜话和语音服务。

| ID       | 用户可观察要求                                             | 实现                                                                       | 复验入口                                              |
| -------- | ---------------------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------- |
| PLAY-01  | 从解压目录打开游戏，进入海风电台菜单和剧情                 | `index.html`、`src/game/game.js`                                           | `checks/check-browser.cjs`：真实 ZIP 解压             |
| PLAY-02  | 18 位角色，各有友情和恋爱结局，包含一篇番外                | `src/content/letters.js`、`src/content/plot.js`、`src/game/story-state.js` | `checks/check-routes.cjs`：36 个目标和番外            |
| SAVE-01  | 推进剧情被自动保存，刷新后从同一句继续                     | `src/game/game.js`、`src/game/save-store.js`                               | `checks/check-browser.cjs`：桌面及移动视口            |
| SAVE-02  | 导出与导入备份；损坏格式不覆盖已有有效存档                 | `src/game/game.js`                                                         | 存档界面导入、导出及异常路径                          |
| AUDIO-01 | 固定对白及配乐使用随包资源，无需模型连接                   | `src/game/sound.js`、`src/game/studio.js`、`voices/`、`music/`             | 语音索引和离线剧情检查                                |
| CHAT-01  | 固定夜话开场离线可读，自由对话使用所选本机或兼容接口       | `src/game/night.js`、`src/local/radio.py`                                  | 本机请求与响应隔离检查；实际模型由使用者选择          |
| TTS-01   | 选择 FeiyuVoice 可替换索引内语音，恢复后回到原录音         | `src/local/feiyu.py`、`feiyu/`                                             | `checks/check-feiyu.py`：正常、预览、恢复             |
| TTS-02   | 使用锁定依赖可构建 Kokoro 本机语音配置                     | `src/local/radio.py`、`requirements-kokoro.txt`                            | `checks/check-kokoro.py`：实际依赖与构造入口          |
| SEC-01   | 本机服务拒绝其他 Host、Origin 与非公开文件，不传浏览器密钥 | `src/local/radio.py`                                                       | `checks/check-radio.py`：实际回环 HTTP                |
| REL-01   | 发行包只包含声明文件，下载后字节一致；缺包时入口不显示     | `checks/build-release.py`、`src/game/game.js`                              | `checks/check-release.py`、`checks/check-browser.cjs` |

新增或改动需求时同步关联系统实现、兼容影响和对应测试；源数据、浏览器行为与真实外部模型调用分别检验。
