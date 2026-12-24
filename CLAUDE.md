# 重返校园

- 做或改任何一栋单独的楼之前，先读 `docs/BUILDING.md` 并按顺序做：问记忆、每一面找照片、列部件清单，然后才写模型
- 这个项目是一套 harness：流程入口在 `.claude/skills/`（`new-school` 加学校、`make-building` 做楼、`polish-campus` 打磨一轮、`campus-loop` 自动一轮接一轮），细节在 `docs/`，同一条规则只写一处
- 开工先跑 `pnpm harness <学校>`：它查环境和进度，给出下一步和要照做的 skill；做完一步再跑一次
- 改了命令或文件名，README、`AGENTS.md` 和 skill 一起改；`tools/harness.test.mjs` 会查
- 开工命令：`pnpm building <学校> <地标编号>`；公共零件在 `src/architecture/facade.ts`，先找再写；有照片先用 `pnpm photo:measure` 量，做完跑 `pnpm building:check <学校> <地标编号>`
- 做或改地面、道路、人行道之前，先读 `docs/GROUND.md`
- 做或改两栋楼之间的路、门和相对位置之前，先读 `docs/CONNECTIONS.md`；先跑 `pnpm outlines <学校>` 和 `pnpm links <学校> "<楼A>" "<楼B>"`
- 自动打磨按 `docs/LOOP.md`；问题清单和进度在 `schools/<学校>/PROGRESS.md`，每轮做完就更新
- 打磨任何一个功能都按 `docs/FEATURE.md` 走；每轮结束按里面的「收纳」表把可重复的经验、零件、脚本归位，再向用户汇报
- 长时间自动打磨时，会话、截图和临时文件按 `docs/SESSIONS.md` 管
- 检查一律用 `pnpm check`，不筛输出来判断是否通过
- 技法和失败的教训在 `docs/DETAIL_PLAYBOOK.md`，每轮做完要补
- 整体设计在 `docs/DESIGN.md`，铺开计划在 `docs/ROLLOUT.md`
- 个人记忆点只放本机的 `private/schools/<学校>/memories.json`，不写进 `places.json`、清单、文档和提交说明；`places.json` 只写公开地标
- 对话记录、照片、截图和照片衍生的贴图不提交（例外：README 展示用的游戏画面放 `docs/images/`，不带界面和个人信息），只提交网址和量出来的结果；怎么找见 `docs/PHOTOS.md`
- 没有照片依据的部分写「推测」，并在汇报时说出来
- 建筑名用英文
