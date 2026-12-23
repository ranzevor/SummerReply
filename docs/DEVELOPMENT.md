# 开发指南

## 目录与职责

| 路径                                 | 职责                                                              |
| ------------------------------------ | ----------------------------------------------------------------- |
| `index.html`                         | 游戏唯一入口、脚本加载顺序                                        |
| `src/game/`                          | 交互、存档、预载、声音、即时聊天                                  |
| `src/content/`                       | 角色、剧情、语音索引、表情及配乐索引                              |
| `src/styles/`                        | 布局、响应式与夜话界面                                            |
| `art/`、`voices/`、`music/`、`type/` | 美术、原对白录音、音乐与字体素材                                  |
| `engine/`                            | 可选 WebLLM 构建及对应许可；[重建方法](../engine/WebLLM-build.md) |
| `feiyu/`、`audio-kit/`               | 配音映射、可选本地输出、公开音频制作资料                          |
| `src/local/`                         | 可选本机 HTTP 服务与语音适配器实现                                |
| `Radio.py`、`Feiyu.py`               | 本机服务与配音工具的启动入口                                      |
| `docs/`                              | 使用、开发、维护与发行的当前文档                                  |
| `governance/`                        | 规范采用和项目平台配置                                            |
| `checks/`、`.github/`                | 测试、构建、质量门禁及协作入口                                    |
| `FILE-MANIFEST.json`                 | 由发行构建生成，包含交付文件的字节身份                            |

浏览器端使用 ECMAScript 2023（包括 Array.prototype.findLastIndex）的普通脚本，不依赖 Node 模块；由 `index.html` 按明确顺序加载。游戏可在支持 IndexedDB、Web Audio 与本地文件加载的浏览器使用。Node 22 与 Python 3.12 为开发工具基线；测试依赖版本锁定于 `package-lock.json`。Python 静态服务与飞鱼适配器使用标准库，Kokoro 附加依赖固定在 `requirements-kokoro.txt`，不纳入基础运行时。

产品需求与检查入口见[需求规格](REQUIREMENTS.md)，模块之间的实际接口见[架构](ARCHITECTURE.md)。

## 本地开发

在仓库根目录运行：

```sh
npm ci --ignore-scripts
python -m pip install --require-hashes -r requirements-dev.txt
npm run format:check
npm test
python -X utf8 -B checks/check-feiyu.py
python -X utf8 -B checks/check-release.py
python -X utf8 -B checks/build-release.py
```

正常结果：路线检查确认 18 位角色、36 个个人结局及番外；发行检查验证清单、文件摘要、存档排除、重复构建及缺文件拒绝。发行 ZIP 生成于仓库上级目录。

浏览器回归使用锁定 Playwright 1.62.1 提供的 Chromium、Firefox、WebKit：

```sh
npx playwright install chromium firefox webkit
npm run test:browser -- --root . --zip ../SummerReply-v1.0.0.zip --report ../browser-report.json
npm run test:browser -- --engine firefox --root . --report ../browser-firefox.json
npm run test:browser -- --engine webkit --root . --report ../browser-webkit.json
```

浏览器测试核对网页整包下载、缺少文件与 HTML 兜底、桌面和移动视口的自动存档。实际设备和第三方在线服务应按所用环境另验。

## 代码风格

JavaScript、HTML、CSS 使用项目固定的 Prettier 配置。Python 使用 Ruff 0.11.13 和 UTF-8；命令为 `python -m ruff format --check Radio.py Feiyu.py src/local checks`、`python -m ruff check Radio.py Feiyu.py src/local checks`。第三方发行文件不参与格式改写。保存角色编号、剧情索引、存档键以及音轨路径的语义；变更接口时在版本记录中注明迁移方式。
