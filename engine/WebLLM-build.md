# WebLLM 浏览器构建

- 上游：[MLC WebLLM](https://github.com/mlc-ai/web-llm)，npm `@mlc-ai/web-llm@0.2.89`。
- 输入：[npm 发行包](https://registry.npmjs.org/@mlc-ai/web-llm/-/web-llm-0.2.89.tgz)，SHA-256 `26cfeff1c687dbe3257a6e41db86a1ea454644e05a928e05c66f6fc7cafffd4a`。
- 以已由上游浏览器化的 `package/lib/index.js` 为输入，本项目不改该输入；浏览器全局名为 `RadioMLC`。使用 esbuild 0.27.2。
- `engine/webllm.js` SHA-256：`afe1dda1fa4642d257f2074fa96f558d2902f7ff5f168debc2023aa4a42b4303`。
- WebLLM 许可：[WebLLM.txt](WebLLM.txt)与 npm 发行包的 LICENSE 逐字节一致。
- 发行包的 `package/lib/index.js.map` 含 `loglevel/lib/loglevel.js` 和 `tslib/tslib.es6.js`。版本取自 [v0.2.89 锁文件](https://github.com/mlc-ai/web-llm/blob/v0.2.89/package-lock.json)，并用各自 npm 包中的源码核对 `sourcesContent`。用相同版本的 esbuild 重打包，生成脚本与随包脚本逐字节一致；重建的 sourcemap 仍包含上述两项。许可详见[材料清单](../THIRD_PARTY_NOTICES.md#随包组件)。

- 同一 sourcemap 列有 `@mlc-ai/web-runtime@0.28.0-dev2`、`@mlc-ai/web-xgrammar@0.1.27`、`@mlc-ai/web-tokenizers@0.1.6` 的脚本，与锁定 npm 包对照时有上游浏览器化的路径替换。Tokenizers 自带的 sourcemap 中还包含 `tslib.es6.mjs`，与 tslib 2.8.1 的 npm 源文件一致。

- XGrammar 和 Tokenizers 的网页脚本内嵌 WASM。前者的符号和网页绑定指向 picojson、DLPack；后者的源码路径指向 SentencePiece、Darts-clone 和一组能定位到版本的 Rust crate。可定位的版本与归档摘要见 [来源清单](licenses/tokenizers-wasm/CRATES-PROVENANCE.json)。

解开上游发行包后执行：

```sh
esbuild package/lib/index.js --bundle --minify --format=iife --global-name=RadioMLC --outfile=engine/webllm.js
```
