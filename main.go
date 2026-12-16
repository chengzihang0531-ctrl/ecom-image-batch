// 电商图片批量处理 EcomImageBatch — Windows EXE 版
// 双击运行后以独立软件窗口打开界面；所有图片只在本机处理（含本地 AI 抠图模型），不联网上传。
package main

import (
	"embed"
	"fmt"
	"io/fs"
	"mime"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path"
	"runtime"
	"strings"
	"time"
)

//go:embed ecom-image-batch.html
var indexHTML []byte

// AI 抠图模型与 ONNX Runtime Web 运行时，全部内嵌，离线可用。
// 用 all:assets 而不是逐个列文件：源码仓库不放上百 MB 的 .onnx/.wasm，
// 缺模型时也能编译运行（AI 抠图自动退回快速去底）；把模型文件放进
// assets/ 再构建，得到的就是带完整 AI 抠图的成品 EXE。
//
//go:embed all:assets
var assetsFS embed.FS

const addr = "127.0.0.1:17655"

// openAppWindow 以独立软件窗口打开界面（无地址栏、无标签页），
// 借用系统已有的 Chrome/Edge 内核渲染，不用另外打包一个浏览器。
func openAppWindow(url string) {
	if runtime.GOOS == "windows" && os.Getenv("ECOMIMG_BROWSER") == "" {
		candidates := []string{
			os.Getenv("ProgramFiles") + `\Google\Chrome\Application\chrome.exe`,
			os.Getenv("ProgramFiles(x86)") + `\Google\Chrome\Application\chrome.exe`,
			os.Getenv("LOCALAPPDATA") + `\Google\Chrome\Application\chrome.exe`,
			os.Getenv("ProgramFiles(x86)") + `\Microsoft\Edge\Application\msedge.exe`,
			os.Getenv("ProgramFiles") + `\Microsoft\Edge\Application\msedge.exe`,
			os.Getenv("LOCALAPPDATA") + `\Microsoft\Edge\Application\msedge.exe`,
		}
		for _, exe := range candidates {
			if exe == "" {
				continue
			}
			if _, err := os.Stat(exe); err == nil {
				cmd := exec.Command(exe, "--app="+url, "--window-size=1280,900", "--no-first-run")
				if cmd.Start() == nil {
					return
				}
			}
		}
	}
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	case "darwin":
		cmd = exec.Command("open", url)
	default:
		cmd = exec.Command("xdg-open", url)
	}
	_ = cmd.Start()
}

// COOP/COEP 头让页面进入 crossOriginIsolated，wasm 才能多线程加速 AI 推理；
// 单线程环境下 onnxruntime-web 也能跑，只是慢一些。
func withIsolationHeaders(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cross-Origin-Opener-Policy", "same-origin")
		w.Header().Set("Cross-Origin-Embedder-Policy", "require-corp")
		w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
		next(w, r)
	}
}

func serveAsset(w http.ResponseWriter, r *http.Request) {
	name := strings.TrimPrefix(r.URL.Path, "/")
	data, err := fs.ReadFile(assetsFS, name)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	ctype := mime.TypeByExtension(path.Ext(name))
	switch path.Ext(name) {
	case ".wasm":
		ctype = "application/wasm"
	case ".mjs", ".js":
		ctype = "text/javascript; charset=utf-8"
	case ".onnx":
		ctype = "application/octet-stream"
	}
	w.Header().Set("Content-Type", ctype)
	w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	_, _ = w.Write(data)
}

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("/", withIsolationHeaders(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		_, _ = w.Write(indexHTML)
	}))
	mux.HandleFunc("/assets/", withIsolationHeaders(serveAsset))
	mux.HandleFunc("/api/exit", withIsolationHeaders(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusNoContent)
		go func() {
			time.Sleep(200 * time.Millisecond)
			os.Exit(0)
		}()
	}))

	url := "http://" + addr + "/"
	ln, err := net.Listen("tcp", addr)
	if err != nil {
		// 已经在运行了：直接打开界面即可，避免开两个
		openAppWindow(url)
		return
	}
	fmt.Println("电商图片批量处理 EcomImageBatch 正在运行：" + url)
	fmt.Println("所有图片只在本机处理（含本地 AI 抠图），不上传。")
	go func() {
		time.Sleep(300 * time.Millisecond)
		openAppWindow(url)
	}()
	_ = http.Serve(ln, mux)
}
