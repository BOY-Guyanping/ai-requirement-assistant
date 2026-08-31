# AI Requirement Assistant

一个使用 React、Express、DeepSeek 和 TypeScript 构建的需求技术方案助手。

## 本地配置

安装依赖并创建服务端环境文件：

```bash
npm install
cp .env.example .env
```

编辑 `.env`，填入真实的 DeepSeek API Key：

```ini
DEEPSEEK_API_KEY=your_deepseek_api_key
PORT=3001
```

`.env` 仅供服务端读取，并已被 Git 忽略。不要提交该文件，也不要把 Key 改成 `VITE_` 前缀的变量，否则它可能被打包进浏览器代码。

## 启动

同时启动 React 开发服务器和 Express API：

```bash
npm run dev
```

根据终端提示打开 Vite 地址。开发环境会把浏览器的 `/api` 请求代理到 `http://localhost:3001`。

也可以分别启动：

```bash
npm run dev:client
npm run dev:server
```

## 验证

```bash
npm test
npm run build
```

## API

`POST /api/generate` 接收非空的 `requirement`：

```bash
curl -X POST http://localhost:3001/api/generate \
  -H 'Content-Type: application/json' \
  --data '{"requirement":"设计一个支持单点登录的内部知识库系统"}'
```

成功响应：

```json
{
  "result": "DeepSeek 生成的中文技术方案"
}
```
