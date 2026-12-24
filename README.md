# 重返校园

在浏览器里走回大学校园。用公开的地图、激光测高和航拍数据生成地形、道路、树和楼，再对照照片精做有记忆的建筑。

- 试点学校：University of Iowa；第二所：Northwestern University
- 当前是测试版：只做了地图和行走，滑板、滑雪、开车等玩法还没做

## 运行

需要 Node、`pnpm` 和 [`uv`](https://docs.astral.sh/uv/)。

```
pnpm install
pnpm school ui
pnpm dev --port 5199
```

打开 `http://localhost:5199/`。`ui`（University of Iowa）是能直接跑的范例，精做楼的代码都在 `schools/ui/`。

`pnpm school ui` 从 OpenStreetMap、USGS 和 NAIP 下载公开数据，在本机生成地图。只有第一次需要下载；中途断了，再运行一次会接着来。仓库里不放地图数据。

检查用 `pnpm check`，要先生成过 `ui` 的地图。换一所学校见 [ROLLOUT.md](docs/ROLLOUT.md)。

## 文档

- [整体设计](docs/DESIGN.md)、[换一所学校](docs/ROLLOUT.md)
- [做一栋楼](docs/BUILDING.md)、[做地面](docs/GROUND.md)、[打磨一个功能](docs/FEATURE.md)、[技法和教训](docs/DETAIL_PLAYBOOK.md)
- [自动打磨的进度](docs/LOOP.md)、[会话和临时文件](docs/SESSIONS.md)
- [照片怎么找](docs/PHOTOS.md)：仓库里没有照片，由你的 Claude 或 Codex 按清单里的网址自己找
- [素材来源和许可](data/SOURCES.md)

没有照片依据的部分在文档里标「推测」。
