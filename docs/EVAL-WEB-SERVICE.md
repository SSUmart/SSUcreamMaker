# 평가용 웹 서비스 운영 가이드 (systemd)

테스트 서버(SSU-DEV)에서 온글몰과 설치 가이드를 **8080 포트 하나**로 띄우고, 서버가 다시 켜져도 자동으로 살아나게 하는 방법입니다. 터미널을 닫아도 계속 돌고, 멈추면 3초 뒤 다시 켜집니다.

| 주소 | 내용 |
|---|---|
| `/mall/` | 가상 쇼핑몰 온글몰 (주문·결제까지). 첫 주소 `/`도 여기로 감 |
| `/guide/` | 사용자에게 주는 온글 설치·사용 가이드 (통합 zip 받기부터 ChatGPT 로그인까지, 설치 후 사용법, `eval/guide/`) |
| `/healthz` | 살아 있는지 확인용 (`ok`) |

평가용 쇼핑몰(`/shop/`) 페이지는 평가 도구 전용이라 이 서비스에서는 열리지 않습니다(404). 온글몰이 다시 쓰는 텀블러 그림(`/shop/images/`)만 내려줍니다. 평가용 쇼핑몰은 로컬에서 `npm run shop`으로 띄웁니다([TEST-PAGE.md](TEST-PAGE.md)).

한 포트만 쓰므로 nginx·Cloudflare 터널 같은 앞단(프록시)은 8080 하나만 넘겨주면 됩니다. SSU-DEV는 앞단이 다른 기기에 있고 `https://ssu.jaymong.me`로 연결됩니다.
## 1. 처음 설치

저장소가 `/opt/ssu/SSUcreamMaker`, 실행 계정이 `ssu`라고 가정합니다. 다르면 서비스 파일의 `User`, `Group`, `WorkingDirectory`를 고칩니다.

**① 예전에 nohup으로 띄운 서버를 끈다** (8080 포트를 비움)

```bash
cd /opt/ssu/SSUcreamMaker/eval
pkill -f shop/serve.mjs; rm -f mall.pid
pgrep -af "serve.mjs|server.mjs"   # 아무것도 안 나오면 됨
```

**② 최신 코드를 받는다**

```bash
git switch main && git pull
```

**③ node 경로를 확인한다**

```bash
command -v node   # 예: /usr/bin/node
```

`/usr/bin/node`가 아니면 서비스 파일의 `ExecStart=` 경로를 그 값으로 고칩니다. nvm처럼 홈 폴더(`/home/...`)에 설치한 node라면 서비스 파일의 `ProtectHome=true`를 `ProtectHome=read-only`로 바꿉니다.

**④ 설정 파일을 만든다**

```bash
sudo cp deploy/ongeul-eval-web.env.example /etc/ongeul-eval-web.env
sudo chmod 600 /etc/ongeul-eval-web.env && sudo chown root:root /etc/ongeul-eval-web.env
sudo vi /etc/ongeul-eval-web.env   # HOST 고치기
```

- `HOST`: 도메인을 넘겨주는 프록시·터널이 **어디에서 도는지**에 따라 정합니다. 모르면 `0.0.0.0`을 쓰세요.
  - 다른 기기(공유기, 다른 서버의 nginx, 다른 PC의 Cloudflare 터널 등)에 있거나, 다른 PC에서 `http://<서버 IP>:8080`으로 바로 열려면 **`0.0.0.0`** (기본값, SSU-DEV는 이 경우)
  - 이 서버 안에서 nginx·cloudflared가 넘겨줄 때만 `127.0.0.1` (밖에서 8080으로 바로 못 들어와 더 안전). 이때 프록시가 다른 기기에 있으면 연결이 거부되어 `502`가 납니다
  - 이 서버에서 프록시가 도는지는 `systemctl is-active nginx cloudflared`로 확인합니다(`inactive`면 다른 기기)

**⑤ 서비스를 등록하고 켠다**

```bash
sudo cp deploy/ongeul-eval-web.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now ongeul-eval-web
systemctl status ongeul-eval-web --no-pager
curl -s http://127.0.0.1:8080/healthz   # ok
```

## 2. 앞단 프록시 (nginx, Cloudflare 터널)

앞단이 사이트 전체(`/`)를 8080으로 넘기고 있다면 **고칠 것이 없습니다.** 앞단이 다른 기기에 있으면 넘길 곳은 `http://<SSU-DEV IP>:8080`(https 아님)이고, `HOST=0.0.0.0`이어야 합니다(1-④). 아래는 nginx 예입니다.

```nginx
location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $host;
}
```

- SELinux를 쓰는 서버에서 nginx가 8080에 연결하지 못하면(`502`, 로그에 `Permission denied`) `sudo setsebool -P httpd_can_network_connect 1`.

## 3. 자주 쓰는 명령

| 하려는 일 | 명령 |
|---|---|
| 상태 보기 | `systemctl status ongeul-eval-web --no-pager` |
| 로그 보기 (계속) | `journalctl -u ongeul-eval-web -f` |
| 최근 로그 100줄 | `journalctl -u ongeul-eval-web -n 100 --no-pager` |
| 끄기 / 켜기 | `sudo systemctl stop ongeul-eval-web` / `sudo systemctl start ongeul-eval-web` |
| 다시 켜기 | `sudo systemctl restart ongeul-eval-web` |
| 서버 부팅 때 자동 시작 끄기 | `sudo systemctl disable ongeul-eval-web` |
| 주소·포트 바꾼 뒤 | `/etc/ongeul-eval-web.env` 고치고 `sudo systemctl restart ongeul-eval-web` |
| 서비스 파일 고친 뒤 | `sudo cp deploy/ongeul-eval-web.service /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl restart ongeul-eval-web` |

## 4. 코드 바꾼 뒤 반영

```bash
cd /opt/ssu/SSUcreamMaker && git pull
sudo systemctl restart ongeul-eval-web
```

화면 파일(HTML·CSS·JS·이미지)만 바뀌었으면 다시 켜지 않아도 되고, 브라우저에서 강력 새로고침(`Ctrl+Shift+R`)만 하면 됩니다. 서버 코드(`web.mjs`, `shop/serve.mjs`)가 바뀌었으면 다시 켭니다.

## 5. 문제 해결

| 증상 | 확인 |
|---|---|
| `status`가 `failed`, 로그에 `EADDRINUSE` | 예전 nohup 서버가 8080을 쓰는 중. 1-① 다시 하고 `restart` |
| 로그에 `status=203/EXEC` | `ExecStart`의 node 경로가 틀림. `command -v node`로 확인 (1-③) |
| 도메인으로 열면 `502` (Cloudflare는 `error code: 502`), 서버 안 `curl http://127.0.0.1:8080/healthz`는 `ok` | 앞단이 서비스에 닿지 못함. `ss -ltnp \| grep 8080`이 `127.0.0.1:8080`이면 `HOST=0.0.0.0`으로 바꾸고 `restart` (1-④). 그래도 안 되면 방화벽 `sudo firewall-cmd --list-ports`에 `8080/tcp`가 있는지, 앞단이 `http://<서버 IP>:8080`을 가리키는지 확인 |
| 서비스 없이 잠깐 띄워 보기 | `cd eval && npm run web` (`Ctrl+C`로 끔) |
