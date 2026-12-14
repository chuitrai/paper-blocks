# Nhật ký bàn giao (WORKLOG)

> Mục MỚI NHẤT nằm trên cùng. Mỗi phiên làm việc thêm một mục; **không sửa mục của người khác**.
> Quy ước: "Đã chạy" chỉ ghi những gì có kết quả thật do người chạy báo lại. Mã viết ra mà chưa ai chạy phải nằm ở "Chưa chạy".

---

## 2026-12-15 — Antigravity — tinh chỉnh độ sáng dịu nhẹ và đa dạng hoá hiệu ứng riêng cho từng bụi cây / ô cửa

**Đã thay đổi (chỉ trong `app/web/world.js` và mục này của `docs/WORKLOG.md`):**
- [app/web/world.js](file:///C:/Users/ADMIN/Documents/project/ViettelProject/app/web/world.js):
  1. **Giảm mạnh độ chói để giữ chất thơ HD-2D ("chỉ hơi ánh lên thôi"):** Hạ `emissiveIntensity` của bụi cây từ `0.72` xuống `0.075` và `auraMat` xuống `0.08` (giữ nguyên màu lá xanh sẫm, không bị cháy sáng neon); hạ độ sáng phủ thêm của ô cửa từ `0.86` xuống `0.08–0.17` tông hổ phách trầm (`#d97706` / `#ea580c`) và nền phòng gỗ tối ấm (`#6e3b16`) để chấn song cửa sổ cùng nhân vật pixel rõ nét; giảm đàn đom đóm trỏ chuột còn 10 đom đóm nhỏ nhấp nháy nhịp thở dịu (`opacity ~0.42`).
  2. **4 kiểu phản ứng riêng biệt cho các bụi cây:**
     - **Bụi hoa hồng dại (`rose_petals`):** Ánh hồng dịu, 4 nụ hồng đỏ thẫm nở nhẹ và cánh hoa hồng bay tà tà theo gió xuống bãi cỏ.
     - **Bụi bướm đêm (`butterflies`):** Tán lá rung rinh làm 2–3 chú bướm vàng vỗ cánh bay xoắn ốc lên không trung.
     - **Bụi hoa chuông đêm (`moonbell_spores`):** Ánh xanh ngọc rất nhẹ, 3 bông hoa chuông tím-lam rủ xuống đung đưa và vài hạt sương xanh lơ lửng bay lên.
     - **Bụi chim sẻ cổ đỏ (`robin_leaves`):** Chú chim cổ đỏ pixel nhảy lên ngọn bụi cây vỗ cánh trong khi vài chiếc lá rời cành xoay rơi xuống đất.
  3. **Mỗi ô cửa sổ / cửa chính có một câu chuyện phản ứng khác nhau:**
     - **Nhà bên trái:** Cửa chính mở nửa chừng có cư dân bước ra vẫy chào; cửa gác mái có **mèo ngồi bệ cửa ngoắc đuôi**; cửa trái có bóng người ngồi đọc sách; cửa phải ánh lửa bếp bập bùng làm **ống khói trên mái nhả khói trắng**.
     - **Nhà ở giữa:** Cửa chính chỉ **hé mở một khe nhỏ có đôi mắt tò mò chớp nhìn**; cửa gác mái bay ra các **nốt nhạc vàng `♪`**; cửa trái có người bên trong ngại ngùng **kéo khép hai cánh cửa chớp lại**; cửa phải ánh nến lung linh nhẹ.
     - **Nhà bên phải:** Cửa sổ trái mở hai cánh cửa chớp có cư dân áo lam vẫy tay; cửa sổ gác mái ánh tím lam phòng thiên văn; cửa phải bập bùng bếp lửa nhả khói ống khói; cửa chính lấp lánh nhẹ ô kính trên.
  4. **Dòng suối:** Giữ hiệu ứng gợn sóng đồng tâm khi lia chuột và cá chép koi phóng lên bắn nước khi click.

**Đã chạy & kiểm chứng:**
- `Get-Content <file> -Raw | node --input-type=module --check` cho `api.js`, `world.js`, `intro.js`, `app.js` -> tất cả exit code `0`.
- Quét mẫu DOM/CSP nguy hiểm và từ khoá thương hiệu trên `app/web/` (trừ `vendor/`) -> `0` vi phạm.
- Kiểm thử tương tác tự động trên Microsoft Edge Headless CDP (`1440×900`, WebGL bật): `EXCEPTIONS: NONE`.

---

## 2026-12-15 — Antigravity — thêm Intro 3D Voxel Grass-Block rơi và hội tụ khối từ 4 phương 8 hướng

**Đã thay đổi (chỉ trong `app/web/` và mục này của `docs/WORKLOG.md`):**
- [app/web/intro.js](file:///C:/Users/ADMIN/Documents/project/ViettelProject/app/web/intro.js): module Three.js mới vẽ hoàn toàn bằng procedural pixel-art 16×16 (`NearestFilter`, không dùng tài sản/tên thương hiệu game) với 3 giai đoạn (~3.0s, tích luỹ `dt` có kẹp trần để không bị nhảy khung hình khi biên dịch shader nền):
  1. **Rơi & tiếp đất:** Khối cỏ 3D (mặt trên cỏ xanh, mặt bên cỏ rủ + đất, viền sáng `EdgesGeometry`) rơi từ trên xuống, nhún đàn hồi (squash-and-rebound) kèm sóng xung kích và 18 hạt voxel.
  2. **Xoay nhanh & hội tụ 360°:** Khối cỏ tăng tốc xoay tròn (9 -> 30 rad/s) trong khi **40 khối 3D đa chất liệu** (đá rêu, gỗ sồi, kệ sách, đèn lồng phát sáng, pha lê xanh, gạch nung, tán lá) bay xoắn ốc từ khắp mặt cầu Fibonacci 360° (4 phương 8 hướng) tụ vào tâm.
  3. **Nén & bung mở Portfolio:** Tâm sáng nén lại rồi bùng ra 44 hạt sáng vàng + vòng sóng cổng, kích hoạt hiệu ứng zoom-out/mờ dần để lộ cảnh làng HD-2D và trang Portfolio phía dưới, sau đó `dispose()` toàn bộ WebGLRenderer/geometry/texture của intro (0% tài nguyên GPU/RAM khi nghỉ). Hỗ trợ `prefers-reduced-motion: reduce`, nút `Skip ⏭` (`Esc` / `Space` / click) và chốt an toàn `8000ms`.
- [app/web/index.html](file:///C:/Users/ADMIN/Documents/project/ViettelProject/app/web/index.html), [app/web/style.css](file:///C:/Users/ADMIN/Documents/project/ViettelProject/app/web/style.css): thêm lớp phủ `#intro-overlay`, `#intro-canvas`, dòng trạng thái `ASSEMBLING PORTFOLIO WORLD`, nút `Skip ⏭`, và media query tắt ngay khi bật `prefers-reduced-motion: reduce`.
- [app/web/app.js](file:///C:/Users/ADMIN/Documents/project/ViettelProject/app/web/app.js): kích hoạt `triggerIntro()` ngay đầu `boot()` (nhường 1 frame trước khi khởi tạo shader làng HD-2D để intro hiển thị tức thì) và thêm lệnh `intro` vào DevSecOps Console để có thể xem lại bất cứ lúc nào.
- [app/web/Dockerfile](file:///C:/Users/ADMIN/Documents/project/ViettelProject/app/web/Dockerfile): bổ sung `intro.js` vào lệnh `COPY` sang `/usr/share/nginx/html/`.

**Đã chạy & kiểm chứng:**
- `Get-Content <file> -Raw | node --input-type=module --check` cho `api.js`, `world.js`, `intro.js`, `app.js` -> tất cả exit code `0`.
- Quét mẫu DOM/CSP nguy hiểm (`innerHTML|outerHTML|insertAdjacentHTML|document.write|eval(|new Function|onclick=|style="`) và từ khoá thương hiệu (`minecraft|steve|mc-shader`) trên toàn bộ `app/web/` (trừ `vendor/`) -> `0` vi phạm.
- Chạy máy chủ HTTP kèm header CSP chuẩn của `nginx.conf` + Microsoft Edge Headless CDP (`1440×900`, WebGL bật): xác nhận `EXCEPTIONS: NONE`, chụp ảnh trực tiếp giai đoạn khối cỏ 3D rơi/hội tụ và giai đoạn kết thúc (`#intro-overlay` chuyển sang `hidden: true`, `display: none`, hiển thị trọn vẹn Portfolio + làng HD-2D).
- `bash scripts/check-no-secrets.sh` -> mục 1 và 2 `[OK]`; mục 3 báo `[FAIL]` như trước do lịch sử git cũ từng chứa `run-local.bat`.

---

## 2026-12-07 — Antigravity — sửa lỗi màn hình đen và kiểm chứng render HD-2D

**Nguyên nhân lỗi trước đó:** `app/web/world.js` khai báo trùng biến `const postMat` (ở vật liệu cột đèn và shader hậu kỳ) gây `SyntaxError: Identifier 'postMat' has already been declared`, khiến module `app.js` không chạy nên `.reveal` giữ `opacity: 0` và canvas WebGL chưa render. Đồng thời `style.css` thiếu `[hidden] { display: none !important; }` nên `.btn`/`.who` (`display: inline-flex`) ghi đè thuộc tính `hidden`.

**Đã sửa:**
- [app/web/world.js](file:///c:/Users/ADMIN/Documents/pj/ViettelProject/app/web/world.js): đổi biến vật liệu cột đèn thành `lampPostMat`.
- [app/web/style.css](file:///c:/Users/ADMIN/Documents/pj/ViettelProject/app/web/style.css): thêm `[hidden] { display: none !important; }` và thêm `overflow-wrap: anywhere` cho `.s-link` để địa chỉ email không tràn khung.
- [app/web/index.html](file:///c:/Users/ADMIN/Documents/pj/ViettelProject/app/web/index.html): thêm `<link rel="icon" href="data:,">` tránh lỗi 404 `/favicon.ico`.

**Đã chạy & kiểm chứng:**
- `Get-Content <file> -Raw | node --input-type=module --check` cho `api.js`, `world.js`, `app.js` -> `MODULE_CHECK_OK` cả 3 file.
- Chạy server Go thật + Microsoft Edge Headless CDP (`http://localhost:18093/`): WebGL context hoạt động (`hasWebGLContext: true`), các nút `[hidden]` ẩn đúng (`display: none`), không còn lỗi JS/CSS; đã xem ảnh chụp màn hình xác nhận cả chế độ Portfolio lẫn chế độ `🌧️ Rain` + `🏡 Diorama` (cảnh làng HD-2D có mưa, phản chiếu đèn trên suối và nhân vật cầm ô hiển thị đầy đủ).

---

## 2026-12-02 — Antigravity — nền HD-2D Village Diorama (nhánh `experiment/portfolio-ui`, chưa commit)

**Đã thay đổi:** `app/web/world.js` viết lại bằng Three.js (vendored): làng diorama nguyên bản (3 nhà gỗ, tường đá, cầu đá, suối có shader phản chiếu đèn, đèn đường PointLight, cây cổ thụ, cỏ lay, nhân vật pixel tự vẽ cầm ô khi mưa), hậu kỳ một pass (bloom ấm + tilt-shift + vignette), 4 bầu không khí (Golden Sunset / Firefly Night / Cozy Rain / Crisp Morning). `index.html`, `style.css`: giao diện kính mờ tông đèn vàng; console và packet visualiser chuyển vào trong console. `app.js`: nút 🌅 đổi bầu không khí, 🌧️ Rain, 🏡 Diorama, ⚡ Eco, lệnh console `weather <sunset|night|rain|morning>`.

**Đã chạy:** `node --check` 3 file JS -> exit 0; quét `innerHTML|outerHTML|insertAdjacentHTML|document.write|eval(|new Function|onclick=|style="` và `minecraft|steve|mc-shader` trong `app/web/` (trừ vendor) -> 0 kết quả.

**Chưa chạy:** kiểm tra trực quan FPS/camera trên trình duyệt người dùng và `docker compose up --build` (cần mở Docker Desktop). Phong cách thiết kế dựa trên kỹ thuật HD-2D World Diorama (Tilt-Shift + Warm Lantern Bloom + Weather) từ video tham khảo, tự dựng mới 100% bằng procedural pixel-art và GLSL shader.

---

## 2026-11-23 — Antigravity (Gemini) — nâng cấp Red-Team Console Portfolio

**Nhánh/remote:** nhánh `experiment/portfolio-ui` (tách từ `clean-main` tại commit `361035b` sau khi đã xoá `run-local.bat`). Chưa commit các thay đổi của phiên này theo đúng yêu cầu bàn giao.

**Đã thay đổi (chỉ trong `app/web/` và mục này của `docs/WORKLOG.md`):**
- `app/web/Dockerfile`: thêm `COPY assets /usr/share/nginx/html/assets` và `COPY papers /usr/share/nginx/html/papers` để image Nginx trong cụm không bị 404 ảnh và PDF.
- `app/web/assets/`: xoá `mc-shader-bg.jpg`; loại bỏ toàn bộ từ khoá/tài sản liên quan đến Minecraft/Steve trên toàn bộ `app/web/`.
- `app/web/api.js`: thêm `apiProbe()` thu thập `status`, `X-Auth-Reason`, `Retry-After`, `X-Request-Id`, `durationMs` và phát sự kiện `api-packet` cho thanh hiển thị luồng gói tin mà không làm mất phiên thật khi chạy mô phỏng `attack no-token` / `attack forged-jwt`.
- `app/web/world.js`: viết mới hoàn toàn bằng Canvas 2D nguyên bản gồm **Level 1 (Procedural Cyber-Grid & Paper Knowledge Graph)** với kích thước node theo `views`, màu theo Clearance Level (`L1 < 10`, `L2 < 50`, `L3 >= 50`), cạnh nối theo `tag` chung, hover hiện mini-dossier, click mở hồ sơ; và **Level 2 (Procedural Voxel Cyber-Canyon)** mở qua `sudo`, `warp world` hoặc Konami code.
- `app/web/index.html`, `app/web/style.css`, `app/web/app.js`: thiết kế Cyber-AI & SecOps Dossier, sửa `"Go 1.24"` thành `"Go 1.26"` và `"OAuth 2.0 PKCE"` thành `"OAuth 2.0 with state cookie"`, bổ sung thanh **Request Packet Visualiser** (`Browser ──▶ Nginx ──▶ Go 1.26 API`), huy hiệu `"API offline — showing cached portfolio"`, nút `Low-Power mode`, hộp thoại `Password Login`, và **Docked Red-Team Console** (`Ctrl+\``, `Tab` autocomplete, `↑/↓` history, `▶ Run Demo Script`, 6 lệnh `attack ...` kèm hộp `[DEFENCE]`).

**Đã chạy và đạt:**
- `node --check app/web/api.js`, `node --check app/web/world.js`, `node --check app/web/app.js` -> tất cả exit code `0`.
- Quét mẫu DOM nguy hiểm (`innerHTML|outerHTML|insertAdjacentHTML|document.write|eval(|new Function|onclick=|style="`) và từ khoá thương hiệu (`minecraft|steve|mc-shader`) trong `app/web/` (trừ `vendor/`) -> `0` kết quả.
- `go -C app/api test -v ./...` -> `PASS` toàn bộ 23 test suite (`1.097s`).
- Khởi chạy binary thật `go -C app/api build` với `WEB_DIR=app/web` ở cổng `18089`:
  - Kiểm tra `GET` toàn bộ 12 đường dẫn (`/`, `/style.css`, `/app.js`, `/api.js`, `/world.js`, 5 ảnh trong `/assets/*`, 2 file PDF trong `/papers/*`) -> tất cả trả `HTTP 200`.
  - Chạy `bash scripts/check-matrix.sh http://localhost:18089` -> đạt đủ 34 mục (`MA TRẬN: ĐẠT`).
  - Chạy 5 probe tấn công HTTP thật:
    - `attack no-token` (`GET /api/v1/me`) -> `HTTP/1.1 403 Forbidden`, `X-Auth-Reason: no_token`.
    - `attack forged-jwt` (`GET /api/v1/me` với Bearer giả) -> `HTTP/1.1 403 Forbidden`, `X-Auth-Reason: bad_token`.
    - `attack privilege` (`POST /api/v1/papers` với JWT role `user`) -> `HTTP/1.1 403 Forbidden`, `X-Auth-Reason: role`.
    - `attack replay-view` (7× `POST /api/v1/papers/2/view`) -> 5 lần đầu `200 OK`, lần #6 và #7 trả `409 Conflict` kèm `Retry-After: 59`.
    - `attack flood` (12× `GET /api/v1/status`) -> sau ngưỡng 10 request/phút/IP trả `409 Conflict` kèm `Retry-After`.
- `bash scripts/check-no-secrets.sh` -> mục 1 (`[OK] không có file nhạy cảm theo tên`) và mục 2 (`[OK] không thấy mẫu secret quen thuộc`) đạt; mục 3 báo `[FAIL]` do lịch sử git cũ từng chứa `run-local.bat` ở các commit trước.

**Chưa chạy:**
- `docker compose up --build` ở cổng `8081`: Docker Desktop daemon trên máy host hiện đang tắt (`open //./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified`), nên chưa khởi chạy container Nginx + Go qua Docker Compose trong phiên này (đã kiểm chứng thay thế bằng server Go thật với `WEB_DIR=app/web`).
- Kiểm tra trực quan bằng Chrome DevTools CPU 4× slowdown trên giao diện trình duyệt thật (đã cài đặt và kiểm tra logic `prefers-reduced-motion`, `visibilitychange`, và nút `⚡ Low-Power` trong mã nguồn).

**Điểm cần xác minh thêm (`TODO(verify)`):**
- Không có thông tin CV nào tự bịa. Đã giữ nguyên Google Fonts (`Inter`, `Plus Jakarta Sans`, `Space Grotesk`, `JetBrains Mono`) khớp với CSP hiện tại trong `nginx.conf` và `<meta>` vì không tải thêm file `.woff2` từ mạng ngoài vào `app/web/fonts/`.

---

## 2026-11-13 — Claude (Cowork) — chụp lại hiện trạng repo

**Nhánh/remote:** nhánh `clean-main`, `origin` = `chuitrai/paper-blocks` (đã push, `origin/main` = `3c3fbb7`). `old-origin` = `chuitrai/viettel-devops-app` (lịch sử cũ có private key của VM, xem docs/04 Q3).

**Đã chạy và đạt (người dùng báo):**
- Phase 1: cluster 1 master + 1 worker, `verify.sh` đạt.
- Phase 2: `go test`, `check-matrix.sh` (cả mục mới: PATCH, reply, search, tags, stats, view), đăng nhập GitHub ra `gh:chuitrai` quyền admin, `docker compose up` ở cổng 8081.
- Phase 3: chặng A, B, C đạt. ArgoCD đã cài (có đăng nhập), `infra/k8s/versions.env` ghim chart `10.12.0`.

**Chưa chạy / chưa ai báo kết quả:**
- `go test ./...` sau khi thêm `extras_test.go` (tìm kiếm, tag, view, reply, nâng cấp DB cũ, seed 9 paper).
- `bench/baseline-build.sh` (chưa có `bench/results/`), nên chưa có số baseline cho Fast-Lane.
- Kết quả in ra của `04-install-argocd.sh` (dòng `CHẶNG D1`), và toàn bộ `05-bootstrap-app.sh`.
- `config/` **không có `.git`** nên repo `paper-blocks-config` chưa được khởi tạo/push từ thư mục này; `05` sẽ dừng ở bước kiểm tra nếu repo đó chưa có `values-prod.yaml`.
- Hiển thị PDF trong iframe trên Chrome thật; OAuth App thứ hai cho cụm (callback `http://192.168.56.11:30080/...`, `github.clientId` trong `values-prod.yaml` còn trống).

**Chưa commit trong working tree:** giao diện web được viết lại (`app/web/{app.js,index.html,style.css,world.js}`, +3525/-612, không phải do Claude viết ở các phiên trước), `evidence/phase1/*`, `infra/k8s/versions.env` (nên commit), `run-local.bat` (KHÔNG commit: chứa mật khẩu và JWT secret cứng).

**Điểm cần chú ý ở giao diện mới (Claude mới chỉ grep, chưa chạy):**
- CSP vẫn nguyên, không dùng `innerHTML`, `Dockerfile` của web vẫn khớp danh sách file; app.js vẫn gọi các endpoint mới.
- Tên và mô tả có nhắc "Steve" và "Minecraft" (comment trong `world.js`, tiêu đề trong `run-local.bat`). Quy ước dự án là nhân vật và tài sản **tự thiết kế**, không dùng tên/thương hiệu có sẵn; nên đổi trước khi repo công khai làm CV.

**Việc kế tiếp (theo thứ tự):**
1. Dọn working tree: quyết định tên gọi trong UI; không commit `run-local.bat`; `bash scripts/check-no-secrets.sh`; commit `versions.env` và UI; push.
2. Khởi tạo và push repo config (`cd config && git init -b main && ...`, lệnh đầy đủ trong docs/04 hoặc câu trả lời cùng phiên).
3. Chạy `go test ./...` và `bash infra/k8s/05-bootstrap-app.sh`, báo lại kết quả.
4. Đặt repo cũ `viettel-devops-app` về Private.
5. Chặng E (Jenkins), chặng F (`verify-phase3.sh`, `vagrant snapshot save phase3-ok`).
6. TRƯỚC khi tối ưu Fast-Lane: chạy `bash bench/baseline-build.sh` để có số "trước".

**Tài liệu còn cũ:** `docs/04` (dòng đầu và bảng tiến độ D1/D2), `docs/01` mục 2 và 3 (còn mô tả ứng dụng `items` cũ, thực tế là Paper Blocks + SQLite). Lý thuyết đã gộp thành một file `theory/00-LY-THUYET-TONG-HOP.md` (có Phase 1.2, OAuth, SQLite, Helm/GitOps/ArgoCD, Jenkins/Fast-Lane); chưa có Ingress/HAProxy/TLS, Ansible, ApplicationSet chi tiết.
