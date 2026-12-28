// Shows the built game at http://localhost:5290/ on a computer without git or Node. The game lies next to it as one zip cut into parts (tools/pc/make.sh); nothing is unpacked or installed.
package main

import (
	"archive/zip"
	"errors"
	"fmt"
	"hash/crc32"
	"io"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

const port = "5290"
const home = "http://localhost:" + port + "/"

var types = map[string]string{
	"html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8", "json": "application/json", "wasm": "application/wasm",
	"svg": "image/svg+xml", "png": "image/png", "jpg": "image/jpeg", "webp": "image/webp", "avif": "image/avif", "m4a": "audio/mp4", "glb": "model/gltf-binary",
	"woff2": "font/woff2", "txt": "text/plain; charset=utf-8",
}

// parts reads the cut zip as if it were one file.
type parts struct {
	files []*os.File
	ends  []int64
}

func (p *parts) size() int64 { return p.ends[len(p.ends)-1] }

func (p *parts) ReadAt(b []byte, at int64) (n int, err error) {
	for n < len(b) {
		i := sort.Search(len(p.ends), func(i int) bool { return p.ends[i] > at })
		if i == len(p.ends) {
			return n, io.EOF
		}
		start := int64(0)
		if i > 0 {
			start = p.ends[i-1]
		}
		want := min(int64(len(b)-n), p.ends[i]-at)
		m, err := p.files[i].ReadAt(b[n:n+int(want)], at-start)
		n, at = n+m, at+int64(m)
		if int64(m) < want {
			return n, err
		}
	}
	return n, nil
}

func open(dir string) (*parts, error) {
	names, _ := filepath.Glob(filepath.Join(dir, "game", "game.*"))
	sort.Strings(names)
	if len(names) == 0 {
		return nil, errors.New("the folder \"game\" is missing next to this program")
	}
	p, end := &parts{}, int64(0)
	for _, n := range names {
		f, err := os.Open(n)
		if err != nil {
			return nil, err
		}
		s, err := f.Stat()
		if err != nil {
			return nil, err
		}
		end += s.Size()
		p.files, p.ends = append(p.files, f), append(p.ends, end)
	}
	return p, nil
}

// check reads every file once: a part that was copied badly shows here and not in the middle of a mission.
func check(z *zip.Reader) error {
	jobs, bad := make(chan *zip.File), atomic.Pointer[string]{}
	var wait sync.WaitGroup
	for range min(4, runtime.NumCPU()) {
		wait.Go(func() {
			for f := range jobs {
				h := crc32.NewIEEE()
				r, err := f.OpenRaw()
				if err == nil {
					_, err = io.Copy(h, r)
				}
				if err != nil || h.Sum32() != f.CRC32 {
					bad.Store(&f.Name)
				}
			}
		})
	}
	for _, f := range z.File {
		jobs <- f
	}
	close(jobs)
	wait.Wait()
	if n := bad.Load(); n != nil {
		return fmt.Errorf("the copy is damaged (%s), copy the folder \"game\" again", *n)
	}
	return nil
}

func handler(z *zip.Reader) http.Handler {
	files := map[string]*zip.File{}
	for _, f := range z.File {
		files[f.Name] = f
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if h := r.Host; h != "localhost:"+port && h != "127.0.0.1:"+port {
			http.Error(w, "only for this computer", http.StatusForbidden)
			return
		}
		name := strings.TrimPrefix(r.URL.Path, "/")
		if name == "" {
			name = "index.html"
		}
		f := files[name]
		if f == nil {
			http.NotFound(w, r)
			return
		}
		raw, err := f.OpenRaw()
		body, ok := raw.(io.ReadSeeker)
		if err != nil || !ok {
			http.Error(w, "unreadable", http.StatusInternalServerError)
			return
		}
		kind := types[strings.TrimPrefix(filepath.Ext(name), ".")]
		if kind == "" {
			kind = "application/octet-stream"
		}
		w.Header().Set("Content-Type", kind)
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("ETag", fmt.Sprintf("\"%08x-%x\"", f.CRC32, f.UncompressedSize64))
		w.Header().Set("X-Bamyan", "1")
		http.ServeContent(w, r, "", time.Time{}, body)
	})
}

// show opens the page in Chrome, else Edge, else whatever the computer uses.
func show() {
	if os.Getenv("BAMYAN_QUIET") != "" {
		return
	}
	switch runtime.GOOS {
	case "windows":
		for _, n := range []string{`Google\Chrome\Application\chrome.exe`, `Microsoft\Edge\Application\msedge.exe`} {
			for _, d := range []string{"ProgramFiles", "ProgramFiles(x86)", "LocalAppData"} {
				p := filepath.Join(os.Getenv(d), n)
				if _, err := os.Stat(p); err == nil && exec.Command(p, home).Start() == nil {
					return
				}
			}
		}
		_ = exec.Command("rundll32", "url.dll,FileProtocolHandler", home).Start()
	case "darwin":
		if exec.Command("open", "-a", "Google Chrome", home).Run() != nil {
			_ = exec.Command("open", home).Start()
		}
	}
}

func running() bool {
	c := http.Client{Timeout: 2 * time.Second}
	r, err := c.Head(home)
	if err != nil {
		return false
	}
	r.Body.Close()
	return r.Header.Get("X-Bamyan") != ""
}

func run() error {
	if running() {
		fmt.Println("The game is running already. Opening it.")
		show()
		return nil
	}
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	p, err := open(filepath.Dir(exe))
	if err != nil {
		return err
	}
	z, err := zip.NewReader(p, p.size())
	if err != nil {
		return fmt.Errorf("the copy is not complete, copy the folder \"game\" again (%w)", err)
	}
	fmt.Println("Checking the game files ...")
	if err := check(z); err != nil {
		return err
	}
	/* only this computer can reach it, so no firewall asks */ four, err := net.Listen("tcp4", "127.0.0.1:"+port)
	if err != nil {
		return fmt.Errorf("another program uses the address %s", home)
	}
	s := &http.Server{Handler: handler(z)}
	if six, err := net.Listen("tcp6", "[::1]:"+port); err == nil {
		go func() { _ = s.Serve(six) }()
	}
	fmt.Printf("\nThe game is ready: %s\nKeep this window open while you play. Close it to stop.\n", home)
	show()
	return s.Serve(four)
}

func main() {
	if err := run(); err != nil {
		fmt.Println("\nIt did not start:", err)
		if os.Getenv("BAMYAN_QUIET") == "" {
			fmt.Println("Press Enter to close.")
			_, _ = fmt.Scanln()
		}
		os.Exit(1)
	}
}
