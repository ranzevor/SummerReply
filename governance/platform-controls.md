# GitHub 平台配置

| 对象       | 配置                                                                                                                                                                 |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 仓库       | `ranzevor/SummerReply`，Public，默认分支 `main`                                                                                                                      |
| 协作       | 开启 Issues、PR，维护者匀跃 Ranzevor；只允许 squash 合并                                                                                                             |
| 分支规则   | Active；匹配 `refs/heads/main`；必须 PR、解决审查会话、线性历史，禁止 force push 和删除，必需批准人数 0，要求目标分支同步（strict required status checks），不设绕过 |
| 必需检查   | `validate`（Ubuntu、Windows 消费矩阵汇总）、`verify`（制品及浏览器）、`governance-metadata`（提交与 PR 元数据）；三项检查均绑定实际 GitHub Actions 检查来源          |
| 工作流权限 | Contents 只读；可信元数据工作流额外 Pull requests 只读；checkout 不持久化凭据                                                                                        |
| 安全       | GitHub 私密漏洞报告、秘密扫描和推送保护；正式 Release 启用不可变发行，草稿附件完整后发布                                                                             |

外部贡献的 `pull_request` 只运行无秘密的检查；元数据任务在可信基线上运行，只读取 PR 的提交、文件及正文。验收从 GitHub 实际规则和检查运行结果读回；源码仅记录配置对象和对应入口。正式发行前核对三项必需检查与准确 GitHub 候选制品，源码与 ZIP 摘要由不可变 Release 绑定。

## 读取与维护

仓库设置：[General](https://github.com/ranzevor/SummerReply/settings)、[Rulesets](https://github.com/ranzevor/SummerReply/settings/rules)、[Actions](https://github.com/ranzevor/SummerReply/actions)、[Security](https://github.com/ranzevor/SummerReply/security)。

修改保护规则后核对目标分支、启用状态、实际检查、绕过和仓库合并方式；配置失败时先查目标已有状态，避免重复建立规则。合并后核对 main 上的 CI 结果，发行按[发行指南](../docs/RELEASE.md)。
