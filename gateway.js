const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');

const app = express();
const PORT = 3000;

const onProxyReq = (proxyReq, req, res) => {
    proxyReq.setHeader('Bypass-Tunnel-Reminder', 'true');
    proxyReq.setHeader('ngrok-skip-browser-warning', 'true');
};

app.use('/api/users', createProxyMiddleware({
    target: 'http://localhost:3001',
    changeOrigin: true,
    pathRewrite: (path) => '/api/users' + path,
    onProxyReq
}));

app.use('/api/lobby', createProxyMiddleware({
    target: 'http://localhost:3002',
    changeOrigin: true,
    pathRewrite: (path) => '/api/lobby' + path,
    onProxyReq
}));

app.use('/api/wallet', createProxyMiddleware({
    target: 'http://localhost:3004',
    changeOrigin: true,
    pathRewrite: (path) => '/api/wallet' + path,
    onProxyReq
}));

app.use('/', createProxyMiddleware({
    target: 'http://localhost:3003',
    changeOrigin: true,
    ws: true,
    onProxyReq
}));

app.listen(PORT, () => {
    console.log(`API Gateway running on http://localhost:${PORT}`);
    console.log('Routes:');
    console.log(`  /api/users/*  -> localhost:3001`);
    console.log(`  /api/lobby/*  -> localhost:3002`);
    console.log(`  /api/wallet/* -> localhost:3004`);
    console.log(`  /*            -> localhost:3003 (game/socket)`);
});
