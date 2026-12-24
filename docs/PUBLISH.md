# 把学校放到网上

网站是纯静态文件，用 Cloudflare Workers 静态托管。地图不在代码仓库里，所以从本机打包上传，不用 GitHub 自动部署。

## 第一次

1. 用户自己注册 Cloudflare，免费版就够
2. 用户登录，只给上传网站要的权限：

   ```
   npx wrangler login --scopes account:read user:read workers:write workers_scripts:write
   ```

   提示「logged in with an API Token」，说明环境变量里已有 `CLOUDFLARE_API_TOKEN`。不要改用户的配置，在命令前加 `env -u CLOUDFLARE_API_TOKEN`，登录和上传都要加

## 每次更新

```
pnpm site ui            # 只打包和检查，结果在 dist
pnpm site ui preview    # 上传到预览网址
pnpm site ui live       # 上传到正式网址
```

- 预览和正式是两个网站。预览网址拿到链接就能打开，不是保密的
- 先预览，用户看过说可以，再更新正式的。每次上传都要先得到用户同意
- 打包只留白名单里的文件（`tools/siteFiles.mjs`）：样板、照片、别的学校都不带
- 上传前会找私人记忆点、邮箱和本机文件夹，找到就停。`places.json` 里已经公开的介绍不算
- 单个文件不能超过 25 MB；两个高度文件压成 `.gz`，在浏览器里解开
