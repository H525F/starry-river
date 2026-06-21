// 简单服务器：静态文件 + POST保存接口
const http = require('http');
const fs = require('fs');
const path = require('path');
const PORT = 3000;
const ROOT = __dirname;

const MIME = {
    '.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json',
    '.jpg':'image/jpeg','.png':'image/png','.txt':'text/plain','.ico':'image/x-icon'
};

const server = http.createServer((req, res) => {
    // GET /proxy — 服务端代理抓取（绕过CORS）
    if (req.method === 'GET' && req.url.startsWith('/proxy?')) {
        const urlParams = new URLSearchParams(req.url.split('?')[1]);
        const targetUrl = urlParams.get('url');
        if (!targetUrl) { res.writeHead(400); res.end('Missing url'); return; }
        const proto = targetUrl.startsWith('https') ? require('https') : require('http');
        proto.get(targetUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } }, proxyRes => {
            let data = '';
            proxyRes.on('data', chunk => data += chunk);
            proxyRes.on('end', () => {
                res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end(data);
            });
        }).on('error', e => { res.writeHead(500); res.end('Proxy error: ' + e.message); });
        return;
    }

    // POST /save — 保存抓取内容
    if (req.method === 'POST' && req.url === '/save') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try {
                const data = JSON.parse(body);
                const filename = (data.filename || 'fetched.txt').replace(/[^a-zA-Z0-9_.-]/g, '_');
                const filepath = path.join(ROOT, filename);
                fs.writeFileSync(filepath, data.content, 'utf8');
                console.log('Saved:', filename, '(' + data.content.length + ' bytes)');
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ ok: true, file: filename, size: data.content.length }));
            } catch (e) {
                res.writeHead(500);
                res.end(JSON.stringify({ error: e.message }));
            }
        });
        return;
    }

    // 静态文件服务
    let urlPath = req.url.split('?')[0];
    if (urlPath === '/') urlPath = '/index.html';
    // 规范化路径，去掉前导斜杠
    const safePath = path.normalize(urlPath).replace(/^[\\/]/, '');
    const filePath = path.join(ROOT, safePath);

    // 安全检查：不允许访问上级目录
    if (filePath.indexOf(path.normalize(ROOT)) !== 0) {
        res.writeHead(403); res.end('Forbidden'); return;
    }

    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(404); res.end('Not found: ' + safePath); return;
        }
        const ext = path.extname(filePath);
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'text/plain' });
        res.end(data);
    });
});

server.listen(PORT, () => {
    console.log('Server running at http://localhost:' + PORT);
    console.log('Open http://localhost:' + PORT + '/fetch.html to use the fetcher');
});
