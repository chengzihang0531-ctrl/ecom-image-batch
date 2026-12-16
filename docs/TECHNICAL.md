# 电商图片批量处理 技术文档

## 架构
单文件前端 `ecom-image-batch.html`（批量处理/模板/10语言）+ Go 壳 `main.go`（内嵌 HTML 与 assets，127.0.0.1:17655 本地服务，COOP/COEP 启用 wasm 多线程）。AI 抠图本地 ONNX 推理，不上传图片。

## 目录结构
- `ecom-image-batch.html` 界面源码
- `main.go` Windows 壳（`//go:embed all:assets`，缺模型也能编译、退回快速去底）
- `assets/` ONNX Runtime Web 与模型（模型大文件不进仓库，见 assets/README.md 清单；成品 EXE 在 Releases）
- `licenses/` 模型与运行时许可证全文
- `tests/run-tests.js` 测试

## 构建
需 Go 1.24+，assets 放齐模型后：`GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags="-s -w -H windowsgui" -o 电商图片批量处理.exe .`

## 数据与隐私
图片只在本机内存处理，导出重绘默认清除 EXIF；设置存本机，不存图片。

## 依赖与许可证
本项目 MIT。U²-NetP Apache-2.0、BiRefNet-lite MIT、ONNX Runtime Web MIT（详见 README 与 licenses/）。

## 常见问题
- EXE 约118MB：内嵌 AI 模型，正常。
- SmartScreen：未购签名，更多信息→仍要运行。
- 高清抠图慢：512 输入本地推理，普通电脑单张数秒到几十秒；快速模式更快。
- 网页版 AI 不可用：需本地服务打开（模型加载限制），否则自动快速去底。

## 开发者联系
Cheng (Cay) · https://cillicay.eu.cc · chengzihang0531@gmail.com · QQ 1250852360

## English Summary
EcomImageBatch: local AI cutout/background replace, main-image templates, batch resize/watermark/rename/compress, 10 languages, no uploads. Full EXE in Releases; source builds with Go (models listed in assets/README.md). MIT licensed.
