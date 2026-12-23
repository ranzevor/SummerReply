# Standards 采用记录

采用者：匀跃 Ranzevor。本项目采用 [Standards v0.4.1](https://github.com/ranzevor/Standards/releases/tag/v0.4.1) 对《夏日回信》适用的仓库治理、工程和公开发行条款。标准源包 SHA-256 见 [project.json](../project.json)。

- [adoption.json](adoption.json)：准确规范身份、条款、适用事实、检查入口与依赖。
- [条件依赖判定](dependency-review.json)及[组件清单](components.json)。
- [README 合同](readme-contract.json)：双语入口、封面及徽章来源。
- [平台控制](platform-controls.md)：GitHub 集成、协作、安全和权限配置。
- [仓库结构预检输入](../checks/repository-preflight.json)：供正式发行前的结构检查；正式发行状态与身份以 [Releases](https://github.com/ranzevor/SummerReply/releases) 为准。
- [发行及验收](../docs/RELEASE.md)：构建、实际发布与恢复。

执行 `python -X utf8 -B checks/check-standards.py --standards <Standards source 目录>` 核对本项目所用的官方检查器和锁定规范身份。
