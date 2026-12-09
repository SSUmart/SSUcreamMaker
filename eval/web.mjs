// 테스트 서버에서 한 포트(기본 8080)로 평가용 웹 페이지를 띄운다. systemd 서비스로 띄울 때 쓴다 (docs/EVAL-WEB-SERVICE.md).
//   /mall/   가상 쇼핑몰 온글몰 (주문·결제까지)
//   (평가용 쇼핑몰 /shop/ 페이지는 평가 도구 전용이라 여기서는 내려주지 않는다. 온글몰이 다시 쓰는 /shop/images/만 내려준다)
//   /guide/  온글 설치 가이드 (ChatGPT 계정 연결까지, 사용자에게 주는 페이지)
//
// 실행 (eval 폴더에서): npm run web
//   PORT(기본 8080), HOST(기본 127.0.0.1, 다른 PC·nginx에서 열려면 0.0.0.0), START(/ 로 들어오면 갈 곳, 기본 /mall/)
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { serveShop } from './shop/serve.mjs';

export function createWebServer({ start = '/mall/' } = {}) {
  return http.createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (pathname === '/') {
      res.writeHead(302, { location: start });
      return res.end();
    }
    // 끝의 / 없이 들어오면 붙여 준다 (가이드의 그림 주소가 상대 경로라서)
    if (pathname === '/guide') {
      res.writeHead(301, { location: `${pathname}/` });
      return res.end();
    }
    if (pathname === '/healthz') {
      res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end('ok');
    }
    // 평가용 쇼핑몰(/shop/) 페이지는 테스트 서버에 띄우지 않는다. 온글몰이 텀블러 사진·상세 이미지를 /shop/images/에서 가져가므로 그림만 내려준다
    if (pathname.startsWith('/shop/') && !pathname.startsWith('/shop/images/')) {
      res.writeHead(404);
      return res.end();
    }
    if (!serveShop(req, res)) {
      res.writeHead(404);
      res.end();
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 8080;
  const host = process.env.HOST || '127.0.0.1';
  const server = createWebServer({ start: process.env.START || '/mall/' });
  server.listen(port, host, () => {
    console.log(`가상 쇼핑몰(온글몰): http://${host}:${port}/mall/`);
    console.log(`설치 가이드: http://${host}:${port}/guide/`);
  });
  // systemd가 멈출 때(SIGTERM) 받던 요청을 마무리하고 끝낸다
  for (const signal of ['SIGTERM', 'SIGINT']) {
    process.on(signal, () => {
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 3000).unref();
    });
  }
}
