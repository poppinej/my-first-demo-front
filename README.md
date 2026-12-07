# my-first-demo-front

前端子仓库：Next.js（App Router）+ React + TypeScript（strict）+ Tailwind CSS。

首页是 Server Component，在服务端直接请求后端 `/api/health` 并渲染状态；后端不可达时渲染可读错误态，点击「重新检查」通过 Server Action 触发 `revalidatePath('/')` 重新取数。

## 环境变量

| 变量          | 默认值                  | 说明                             |
| ------------- | ----------------------- | -------------------------------- |
| `BACKEND_URL` | `http://localhost:8081` | 后端地址，只在 `lib/api.ts` 读取 |

复制 `.env.example` 为 `.env.local` 后按需覆盖。业务代码不得出现后端地址字面量。

## 常用命令

```powershell
npm install          # 安装依赖
npm run dev          # 开发服务器，端口 5173
npm run build        # 生产构建
npm run start        # 启动生产构建，端口 5173
npm run lint         # ESLint
npm run typecheck    # tsc --noEmit
npm run test:unit    # Vitest 单元测试
npm run format:check # Prettier 检查
npm run api:types    # 从契约快照生成 lib/api-schema.d.ts（需在 AIWorkSpace 顶层执行）
```

本地联调需先启动后端（默认 8081），再访问 <http://localhost:5173>。

## 接口类型是派生物

`lib/api-schema.d.ts` 由顶层 `docs/api/openapi.json` 生成，**不要手改**：它被 eslint 与 prettier 忽略，也是唯一出现后端字段名的地方。业务代码只用 `lib/api.ts` 里的别名（如 `OpsCard = Payload<'OpsCardDTO'>`）。

后端形状变化后的顺序：在 AIWorkSpace 顶层执行 `node .harness/scripts/sync-api-contract.mjs`，再执行 `npm --prefix frontend run api:types`，最后修被类型检查拦下的前端代码。

单独克隆本仓库时， `api:types` 会因读不到 `../docs/api/openapi.json` 而失败；这是已知限制，已提交的 `.d.ts` 不依赖生成步骤，构建与类型检查不受影响。

## 目录

```
app/          路由与页面（layout / page / error / actions）
components/   客户端交互组件
lib/          数据访问与错误归一化
   api-schema.d.ts  后端契约派生类型（生成物，勿手改）
```
