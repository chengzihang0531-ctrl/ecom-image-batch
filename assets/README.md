# assets/

仓库里只放 ONNX Runtime Web 的 JS 运行时。AI 模型和 wasm 体积太大，不进仓库：

| 文件 | 大小 | 说明 |
|---|---|---|
| `ort-wasm-simd-threaded.wasm` | 约 11 MB | ONNX Runtime Web 1.20.1（MIT） |
| `u2netp.onnx` | 约 4.6 MB | U²-NetP AI 抠图快速模型（Apache-2.0） |
| `birefnet-lite-512-fp16.onnx` | 约 100 MB | BiRefNet-lite AI 高清抠图模型（MIT） |

把这三个文件放进本目录再 `go build`，得到带完整 AI 抠图的 EXE；
不放也能编译运行，只是 AI 抠图自动退回快速去底。
不想自己构建的话，直接去 Releases 下载成品 EXE。
许可证见 `../licenses/`。
