# 做一栋楼：开工流程

来自 `Old Capitol`（金顶）和 `Jessup Hall` 转角。每栋精做的楼从第 1 步开始，不许跳步。技法和教训在 [DETAIL_PLAYBOOK.md](DETAIL_PLAYBOOK.md)，量尺寸的命令在 [DESIGN.md](DESIGN.md) 4.4。

## 开工命令

```
pnpm building ui stanley
```

有一张能看到两面墙的照片，就先量再写，不要目测：在 `schools/<学校>/references/<编号>_photo.json` 里写 5 个以上已知位置的点（塔角、屋檐角）和它们在照片里的像素，再写要量的点在哪个平面上，然后运行

```
pnpm photo:measure schools/ui/references/pappajohn_photo.json
```

它反算相机位置，并列出每个点差多少像素；差得特别大的点就是标错了。先看相机离地是不是一个人的高度，对了再信量出来的尺寸。照片本身不提交。

只有一面墙、照片来自街景时，用 `pnpm photo:wall`：给它墙的两端坐标和一两个已知高度，它把每个像素换成「离墙左端几米、多高」。不带参数运行会列出两种写法。加上 `road=<相机处路面高度>`（用 `pnpm scan:slice` 读），它会核对反算出的相机是不是比路高 1.9 到 3.2 米；对不上时尺寸会整体差几个百分点，先改两端坐标或已知高度。量长墙要注意：

- 先核对墙的两端。拿激光读墙顶的边界，不要用我们模型里的角；角错 4 米，整排窗都跟着错
- 从两端各量一遍，在中间碰头。碰不上就是墙长错了，不要两边各让一半
- 砖缝、柱子这种等距的东西是最好的尺子：间距量出来不一致，先怀疑墙长

### 街景量尺寸的默认办法

每张街景都用 `pnpm photo:camera <json>` 量，一面墙也一样：先用三个以上激光量过的墙角反算街景车真正站在哪里，再把每面墙上的像素换成「离墙左端几米、多高」。文件放在项目外面，写法：

```json
{
  "pin": [-196.1, -269.2],
  "views": { "南院": [332, 6, 45], "镜面": [45, 12, 80] },
  "known": [{ "view": "南院", "pixel": [328, 376], "at": [-223.7, -9.4, -284.9] }],
  "walls": [{ "name": "南墙", "view": "南院", "left": [-212.6, -289], "right": [-195, -299.2], "pixels": [[756, 430], [838, 500]] }]
}
```

- 长椅、花坛、铺地的角用 `"ground": [{ "name": "长椅", "view": "南院", "level": -9.4, "pixels": [[690, 432]] }]`：`level` 是那里的地面高度，读出来直接是地图坐标。机位要先算准，地面高度错 0.5 米位置就能差几米
- `pin` 是谷歌网址里的机位换成地图坐标；`views` 是朝向、俯仰、视角，截图按 1512×781
- 已知点要拉开：墙的左右两端都要有，墙顶和墙脚（激光读的地面）也都要有。只给一个墙角时窗距会差 8–20%，连着两轮栽在这里；工具报「SCALE NOT FIXED」就是缺了一头
- 真的只看得到一个墙角：先数窗，再按左右对称和层高校正，见 DETAIL_PLAYBOOK「用对称和层高校正街景」
- 同一个机位换几个朝向拍，角点可以分散在各张里，一起算更稳
- 它列出每个角差多少像素，差得多的就是标错了；机位离 `pin` 超过 4 米也要先查角点
- 读出来的数不讲理（几十米高、负的长度），说明这面墙不是你以为的那一面：换成和它垂直的墙再读一次

### 街景也能量：边线对照

正面街景能看清、模型却总是「差一点」的地方（入口、门廊、柱子、灯），用 `pnpm sightlines`，不要凭眼睛比：

1. 打开街景，`pitch=0`、`fov=30`，正对那面墙，截图。记下网址里的真实机位、角度和拍摄年月
2. **反算相机位置**。谷歌给的位置能差 2 米，直接用会让尺寸整体缩放。拿两个激光测过的东西（塔心、墙角）和一个激光高度算出来；再用它反推一处没用过的尺寸（路面高度、另一扇窗）验算
3. 横着、竖着各选几条线，把照片上每条边的像素写进 `schools/<学校>/golden/sightlines.json`：`row` 是横线，`column` 是竖线
4. 改模型之前先跑 `pnpm sightlines <学校> <地标>`，它在同一机位画我们的模型，逐条报差几米；超过 0.35 米算没过
5. 立在墙前面的东西（灯墩、柱子、牌子），一张照片量不出远近：到旁边另找一个机位，两条视线交会

做完以后查：

```
pnpm building:check ui                                  # 所有精做楼，约 3 秒
pnpm building:check ui pappajohn                        # 一栋，附清单里没做完的部件
pnpm building:check ui pappajohn --shots <项目外的文件夹>   # 再拍四面和每个入口
```

它从模型外面朝墙里打射线，不看清单怎么写：

| 查什么 | 报什么 |
|---|---|
| 公开地图上的车道通到墙 | `flat`：只是贴了一块板；`too narrow`、`too low`：车进不去；`nothing built`：那里没有墙 |
| 公开地图标的门、通到墙的步道 | `no door`，并写出打到的材质 |
| 门牌 | `SIGN INSIDE A WALL` 牌子在模型的墙里。有没有牌子、有没有依据，由 `pnpm signs <学校>` 查 |
| 比例 | `pnpm proportions <学校> <地标>`：球场大小和两侧空隙、有球场的地方缺的灯杆和看台出入口、激光里没有的窄缝、整块缺失或多出的部分、还在靠猜的面 |
| 清单 | 简化、推测、没做各几条；点名一栋时，没做完就不通过 |

`NOT CHECKED` 是模型没有 `build…` 函数，或者零件不在这栋楼附近，要人去看。新楼有车道通到墙的，把它加进 `schools/<学校>/landmarks/driveways.test.ts`。

### 做完必须过的检查：`pnpm inspect`

地图标了入口、但街景每个角度都看不到门：不画，在 `school.json` 的 `unseenDoors` 写位置和 `reason`（哪一年的街景、被什么挡住）。检查会把它单独列成 not seen，不算做好。只要有一张照片看得到，就不许这样写。

`building:check` 只查地图上标了的门。漏做的平台、悬空的坡道、和照片对不上的地方，用这一条：

```
pnpm inspect ui stanley <项目外的文件夹>          # 一个地标
pnpm inspect ui -220,-262,45 <项目外的文件夹>    # 任意一处：x,z,半径
```

先开着 `pnpm dev --port 5199`。约 20 秒，任何一项没过就返回失败：

| 查什么 | 怎么查 | 没过怎么办 |
|---|---|---|
| 漏做、多做、整体偏了 | 把网页里真正画出来的场景从正上方量成高度图，和激光逐格比，结果标在 `scan.jpg` | 改模型。确实是激光过时（新盖的楼、脚手架），在 `school.json` 的 `scanExceptions` 写范围和 `reason` |
| 悬空、地面戳穿、树和灯长在墙里 | 坡道和桥的两头往外走一步，看有没有东西接着 | 改模型 |
| 缺门、比例、穿模、材质 | 每张照片和同一机位的画面并排成 `pairs.jpg`，八个固定问题逐条回答 | 答案写进 `references/<编号>_views.json` 的 `answers`，以 `ok`、`guess` 或 `fault` 开头；写 `fault` 就算没过 |
| 没有照片的面 | 列出谷歌街景链接，已对准那一面 | 先找公开照片，再自己用 Chrome 扩展打开链接看；看不到才请用户截图，存到它写的位置再跑一次 |

- 第一次跑会自动写好东南西北四个机位，按照片实际拍摄的位置改；公开照片把网址写进 `photo`
- 同方向的几处偏差一起出现，多半是坐标整体偏了，不是每处都错
- 改完模型，答过的问题要对着新画面重看一遍，不能沿用旧答案

自动量好四面的长度、两端地面高差、露出几层、屋顶分段，生成 `schools/ui/references/stanley.md`，照着往里填。换学校只换第一个词。已有的清单不会被覆盖。

## 现成的零件（`src/architecture/facade.ts`，所有学校共用）

| 要做的东西 | 用 |
|---|---|
| 一段楼的四面墙 | `frameOf`、`addBox`；能走过去的地方用 `ringOf` 单独报碰撞范围 |
| 车库入口：真的门洞、进深、矮梁、限高牌；墙上留洞用 `addBayWall` 的 `gateways` | `src/architecture/garageEntrance.ts` `addGarageEntrance` |
| 成排的格子窗 | `centersOf`、`addPanedWindow` |
| 带竖百叶的窗、竖纹板 | `addLouveredWindow`、`addFluting` |
| 玻璃幕墙、玻璃门 | `addCurtain`、`addGlassDoors` |
| 凹进去的大门洞：斜墙、悬着的二层玻璃、玻璃门 | `addRecessedEntrance`、`recessOutline` |
| 一层层弯曲挑出的板、檐底筒灯、弯曲玻璃带、圆柱 | `curvedBands.ts`：`smoothOutline`、`addBand`、`addDownlights`、`addGlassRibbon`、`addRoundColumns` |
| 十字相交的山墙大厅：屋顶、斜顶玻璃墙、砖墩、菱形格板 | `crossGableHall.ts`：`addCrossGableRoof`、`addGableWall`、`addPier`、`addDiamondScreen` |
| 双坡大棚（训练馆、仓库），带屋脊天窗 | `gabledShed.ts`：`addGabledShed`、`shedCorners` |
| 石框包着的成组窗 | `framedWindow.ts`：`addFramedWindow` |
| 露在外面的空间钢架（方格上弦加斜腿） | `spaceFrame.ts`：`addSpaceFrame`、`turnedGrid`；材质 `rustSteel` |
| 玻璃砖、槽形玻璃 | 材质 `glassBlock`、`channelGlass` |
| 量一栋楼：激光阴影图、高度图和航拍图，同比例带坐标 | `pnpm building:scan <学校> <地标> <文件夹>`，约 2 秒 |
| 读一块激光的数：每格高度、屋顶边界在哪 | `pnpm scan:slice <学校> <西,北,东,南> <低,高> [格子米数]`，约 1 秒；只看落在两个高度之间的点 |
| 墙面上的斜撑、桁架腹杆 | `strut.ts`：`addStrut`，给两个端点 |
| 顺着台阶往下的扶手 | `src/architecture/stepRail.ts` 的 `addStepRail` |
| 混凝土柱梁框起来的砖墙，每跨一条窗带 | `src/architecture/framedWall.ts` 的 `addFramedWall`，`isBlank` 是没有窗的端墙 |
| 看台：台阶、过道、出入口缺口、场边软垫 | `grandstand.ts`：`addSeating` 的 `openings`、`aisles`、`face` |
| 窗台和线脚下面的黑色流痕 | `sillStain.ts` `addSillStain`，只用在石墙材质上 |
| 核对墙面颜色和斑块 | `pnpm photo:surface <照片> <框> <我们的图> <框>` |
| 高杆灯、铁栅栏、圆盘灯柱 | `lightMast.ts`、`ironFence.ts`、`discLamp.ts` |
| 老石头楼：带窗石墙、托檐石、四坡顶和人字顶、山墙、半圆窗、大拱门、圆楼、尖帽 | `romanesque.ts`：`addStoneWall`、`addDentilCornice`、`addRidgeRoof`、`addGablePeak`、`addHalfRoundWindow`、`addArchedPortal`、`addRoundTower`、`addCone`；材质 `buffStone`、`buffTrim`、`copper` |
| 傍晚亮灯的玻璃 | 材质的 `name` 写 `WINDOW_GLASS`（窗帘写 `WINDOW_BLIND`），`windowLights.ts` 会自动接上，不用另外写 |
| 看台：一级级座位、长凳、过道、端墙 | `addSeating`，折线形的看台先用 `decksAlong` 分块（`grandstand.ts`） |
| 一面墙上开几个拱门 | `archedWall`（`romanesque.ts`） |
| 牌匾、横幅上的字 | `createSign`（`lettering.ts`） |
| 过街连廊 | 类型 `skywalk`：`factory/skywalks.py` 认出来并排柱子，`src/world/buildings/raised.ts` 画 |
| 平顶雨棚（落客区、加油站） | 类型 `canopy`，同样由 `raised.ts` 画，棚底灯用 `LAMP_UV` |
| 墙顶折成 V 字的混凝土楼：斜顶墙、V 字墙、带玻璃的 V 字墙、白色折面屋顶 | `foldedWall.ts`：`addRakedWall`、`addFold`、`addGlazedRake`、`addFoldCover`；材质 `boardConcrete` |
| 普通校舍的门：正门一个、侧门几个 | 自动：`factory/doors.py` 找位置，`src/world/buildings/sideDoors.ts` 开门；照片或文字查实的门写进学校配置的 `knownDoors` |
| 一排拱：透空、封死或装玻璃 | `src/architecture/arcade.ts` `addArcade` |
| 陶土或金属花格 | `src/architecture/piercedScreen.ts` `addPiercedScreen` |
| 平屋顶方块，带女儿墙和压顶石 | `src/architecture/parapetBlock.ts` `addParapetBlock` |
| 宽窄相间的开间墙：窗、壁柱、横线脚 | `src/architecture/bayWall.ts` `baysAlong`、`addBayWall` |
| 叠两层石板的塔顶 | `src/architecture/slabCrown.ts` `addSlabCrown` |
| 三角楣门廊，柱子位置可配 | `src/architecture/templeFront.ts` `addTempleFront` |
| 窗玻璃：映天空，晚霞时会亮灯 | `src/architecture/windowGlass.ts` `createWindowGlass` |
| 任意轮廓的平顶砖楼：每面自动排窗、石窗框、女儿墙；也能只画一面带窗的墙 | `src/architecture/windowedBlock.ts` `addWindowedBlock`、`addWindowedWall`、`gridOf` |
| 挑出的混凝土厚屋顶，下面一层窄缝窗，任意轮廓 | `src/architecture/slabRoof.ts` `addSlabRoof`、`slitsAlong`、`edgesOf` |
| 深色铁斑砖，平铺和凸点两种（梅花丁砌法）；傍晚透暖光的磨砂玻璃 | 材质名 `ironspotBrick`、`studdedBrick`、`frostedGlass`；`stoneTextures.ts` `createIronspotTextures` |
| 古典石件：转角石块、圆窗、三角或弧形山花、叶形柱头圆柱 | `src/architecture/classicalParts.ts` `addQuoins`、`addRoundWindow`、`addPediment`、`addLeafColumn` |
| 一排托檐石的石檐口 | `src/architecture/classicalParts.ts` `addModillionCornice` |
| 窗旁和上下带竖片的墙 | `src/architecture/finWindow.ts` `addFinWall` |
| 鳞片一样一层压一层的斜玻璃，顶边可以倾斜 | `src/architecture/shingledGlass.ts` `addShingledGlass` |
| 白色竖纹陶板；透明玻璃后面会在傍晚亮的室内 | 材质名 `terracottaPanel`；`interior`、`litInterior`、`crimsonGlow`（材质名写 `ROOM_SURFACE` 就自动接上） |
| 每层轮廓都不一样、层层错开的楼：挑出的底面、露台、玻璃栏板、弧形采光井都自动算 | `src/architecture/shiftedLevels.ts` `addShiftedLevels`；每层只填一圈墙的转角和材质 |
| 穿孔不锈钢板、锌板、浅色槽形玻璃；穿孔板后面傍晚才亮的窗 | 材质名 `perforatedSteel`、`zincPanel`、`paleChannelGlass`、`veiledWindow` |
| 通高窄窗、整片玻璃凹在墙洞里；等距排开 | `src/architecture/glazedWall.ts` `addGlazedWall`、`evenly`、`setBack` |
| 米色长条板、深灰长条板（都有深浅和凹凸） | 材质名 `sandPanel`、`slatePanel`；要别的颜色或行高，在 `stoneTextures.ts` 加一份 `MetalPanel` |
| 窗上的横条遮阳屏，平贴或下端外翘 | `src/architecture/sunScreens.ts` `addSunScreen`（`flare` 是外翘多少米）、`mirrored`（从另一头量的窗换过来） |
| 深灰陶板、浅灰清水混凝土、浅褐色砖 | 材质名 `charcoalTile`、`formedConcrete`、`buffBrick` |
| 一圈轮廓里有两栋楼、指示牌要写另一个名字 | `school.json` 的 `signs` 里加 `title` 和 `address` |
| 楼和正南正北有夹角 | `src/architecture/turnedSite.ts` `createTurnedSite`：按横平竖直建，最后 `place` 整栋转过去；碰撞用 `ringAt`，字母用 `matrix` |
| 一条实墙一条玻璃带的塔楼，带遮阳板 | `src/architecture/ribbonTower.ts` `addRibbonTower` |
| 几种颜色混拼的墙板 | `stoneTextures.ts` 的 `MetalPanel` 加 `palette`，例子 `TEAL_PANEL` |
| 米色石板、花岗岩板、青绿混色板、灰褐板 | 材质名 `limestonePanel`、`graniteSlab`、`tealPanel`、`taupePanel` |
| 往外（或往里）斜的墙、斜玻璃，墙上再开窗、贴字 | `src/architecture/leaningWall.ts`：`addLeaningBand`、`addLeaningGlass`；`leaningFrame` 给出贴着斜面的坐标，窗和字照常摆 |
| 玻璃带塔楼，轮廓不是正长方形 | `ribbonTower.ts` 的 `addRibbonWalls`，给轮廓和要做的边 |
| 石墙上成排方窗，每扇带遮阳板 | `src/architecture/shadedWindows.ts` `addShadedWindows` |
| 氧化铜板、朝地面的斜玻璃 | 材质名 `patinaPanel`、`groundFacingGlass` |
| 整块翘起的斜屋顶，玻璃一直顶到斜屋顶下面 | `src/architecture/tiltedRoof.ts`：`planeThrough` 用三个激光点定斜面，`addTiltedSlab` 做屋顶板，`addGlassUnderRoof` 做玻璃 |
| 从墙上凸出来的斗窗、盒子，侧面轮廓随意 | `src/architecture/projectingBox.ts` `addProjectingBox`，给侧面轮廓就行 |
| 封闭天桥：上下实板、中间玻璃，竖梃可以斜 | `src/architecture/enclosedBridge.ts` `addEnclosedBridge` |
| 一栋楼带着连廊、天桥 | `places.json` 的 `madeOf` 列出全部编号，模型分文件写，例子 `medicalEducationWalks.ts` |
| 两头对称的楼 | 只写一头，用 `ENDS` 把平面镜像到另一头，例子 `ecksteinPlan.ts` |
| 贴近地面的横条窗发白 | `addRibbonWalls` 的 `lowestGlass: "groundFacingGlass"` |
| 屋顶上的四分之一圆拱 | `addProjectingBox`，侧面轮廓用圆弧，例子 `eckstein.ts` `addVault` |
| 浅色墙、横条窗、窗下一条异色砖线 | `src/architecture/stripedRibbonWalls.ts` `addStripedRibbonWalls` |
| 四根砖墩加玻璃金字塔顶的门亭 | `src/architecture/pyramidPavilion.ts` `cornerPiers`、`addPiers`、`addCover`、`addGlassPyramid` |
| 台阶形或带山花的独立大门 | `src/architecture/steppedGate.ts` `addSteppedGate`，给天际线几个点就行 |
| 坡屋顶、尖顶，石板一排排顺着屋檐 | `src/architecture/pitchedRoof.ts` `addPitchedRoof`、`addPointedRoof`；材质 `slateRoof` |
| 老虎窗、屋顶小气窗 | `pitchedRoof.ts` `addDormer`，给位置和朝向 |
| 带石框的低拱窗、低拱门洞 | `src/architecture/lowArch.ts` `addLowArchWall` |
| 砖山墙 | `romanesque.ts` `addGablePeak`，`wall` 选墙的材质 |
| 大小不一的碎石墙 | 精做楼用材质 `rubbleStone`；普通房子在学校配置里写 `"wall": "rubble"`；贴图在 `src/architecture/rubble.ts` |
| 露木筋的山墙、贴在墙面的木框窗 | `src/architecture/halfTimber.ts` `addTimberedGable`、`addSurfaceWindow`；材质 `darkTimber`、`stucco` |
| 木瓦屋顶 | 材质 `woodShingle`，配 `addPitchedRoof` |
| 小楼的矮指示牌 | `school.json` 的 `signs` 加 `"scale": 0.52` |
| 普通楼上下两种砖色 | 学校配置 `looks` 里写 `"lowerWall": { "tint", "meters", "isGrooved" }`；`src/world/buildings/lowerWall.ts` |
| 小房子照片选项：墙高、坡度、屋脊方向、挑檐 | `looks` 里写 `roofShape`；例子见 `school.json` 的 `Law, Health Policy and Disability Center` |
| 山墙窗、封口山墙；只在某几面起山墙 | `looks` 里写 `gableEnd`、`gables.facing` |
| 平顶门廊：锥形柱砖墩、封闭成房间 | `looks` 里写 `"porch": "tapered"` 或 `"enclosed"`，加 `porchEnds`、`doorAt`、`porchTint`；`src/world/buildings/flatPorch.ts` |
| 门廊高度、去掉门廊栏杆、檐下托架、窗距 | `looks` 里写 `porchMeters`、`"hasPorchRailing": false`、`brackets`、`bayMeters` |
| 后院小屋借用了前楼的名字 | `school.json` 的 `unnamed` 写它的中心点和依据 |
| 照片里的烟囱 | `looks` 里写 `chimney`（位置从激光高度图读） |
| 石墩门廊（圆柱成组、带栏杆） | `looks` 里写 `"porch": "piers"`；`src/world/buildings/pieredPorch.ts` |
| 普通小房子的烟囱 | 自动加，有照片外观的楼不加；`src/world/buildings/chimneys.ts` |
| 地图上门牌号错了 | 学校配置 `addressFixes` |
| 四面斜上去、顶上是平台的屋顶 | `pitchedRoof.ts` `addHippedRoof`，给下圈和上圈的角 |
| 灰绿木瓦 | 材质 `greenShingle` |
| 正门台阶比地图画的宽 | 学校配置 `stepWidths`，给台阶旁一个点和宽度，不另外做台阶 |
| 斜切街角的楼 | 街角单独一块用 `createTurnedSite` 建，插进两翼，例子 `currierPavilion.ts` |
| 半圆拱、尖拱，装玻璃或空着能看进去 | `lowArch.ts` 的 `crown: "round"`、`"point"`，`isOpen: true` |
| 拱廊顶上的露台：砖墩、压顶、铁栏杆 | 例子 `bedell.ts` `addPorchWall`、`addIronRail` |
| L 形屋顶 | 两个 `addHippedRoof`，屋脊在转角处相接，坡度相同就能对齐 |
| 学院哥特式石件：带铜绿洋葱顶的八角塔、斜角凸窗、逐层收进的托座、盾徽 | `src/architecture/collegiateGothic.ts` `addDomedTurret`、`cantedOutline`、`addSteppedCorbel`、`addShield`；任意上下轮廓的石块用 `addLoft` |
| 普通楼上只精做一面墙 | 例子 `medicalLaboratories.ts`：立面放在原墙外约 0.6 米，楼不标成精做，门、碰撞和其他面照旧；台阶和花坛单独报碰撞 |
| 砖壁柱配石柱头柱础、深挑檐、带涡卷和圆花的石门框 | `src/architecture/brickOrder.ts` `addBrickPilaster`、`addDeepCornice`、`addStoneDoorcase`；例子 `trowbridgeHall.ts` |
| 小教堂的方尖塔（拱形百叶、收腰尖顶、尖饰）；打开的拱形窗扇 | `src/architecture/steeple.ts` `addLouveredSteeple`、`addOpenShutters`；例子 `danforthChapel.ts` |
| 殖民复兴式老宅：带凹槽的爱奥尼柱、放射形石过梁、石瓮、白木栏杆 | `src/architecture/georgian.ts` `addIonicColumn`、`addSplayedLintel`、`addUrn`、`addWoodRailing`；例子 `presidentsResidence.ts` |
| 斜的扶手、斜杆 | `balustrade.ts` `addSlopedBar`，给两头的点 |
| 深浅拼色的红板 | 材质 `redPanel` |
| 屋顶一端翘起、玻璃顶到斜屋顶下、斜切出露台 | `tiltedRoof.ts`，例子 `beckwithBoathouse.ts` |
| 模型自己画了屋顶 | 编号加进 `landmarks/index.ts` 的 `LANDMARKS_WITH_OWN_ROOF`，不然地图里那张航拍屋顶会飘在低层上方；`pnpm proportions` 报「ours stands where there is nothing」时先查这个 |
| 能走上去的码头、坡道 | 模型文件导出 `Deck` 列表，加进 `landmarks/index.ts` 的 `landmarkDecks` |
| 哥特塔：带山尖的退阶扶壁、假窗格、卷叶角塔 | `src/architecture/gothicTower.ts` |
| 零件变成网格并决定投影 | `src/architecture/partMeshes.ts` 的 `createParts` |
| 全部配套材质 | `facadeMaterials` |
| 石头的柱子、檐口、栏杆 | `parts.ts`、`balustrade.ts` |

新楼需要的零件先在这里找，没有再写；第二栋楼也用得上的，搬进公共部分。单栋楼的文件里只留尺寸和这栋独有的东西。

## 一栋楼怎么拆：六层

和地面用同一套思路（见 [GROUND.md](GROUND.md)）：**事实 → 配方 → 零件 → 随机 → 核对**。从上往下做，上一层没对，不做下一层。

| 层 | 做什么 | 事实从哪来 | 没有事实时 |
|---|---|---|---|
| 1. 体块 | 分几段、各多高、哪里悬空、哪里能穿过 | 轮廓和激光点云；悬空只能看照片 | 不推测，先找照片 |
| 2. 分格 | 层高、开间、柱距 | 街景反推，已知楼高校准 | 按类型的默认值，标「推测」 |
| 3. 洞口 | 门、窗、门洞、装卸口的位置和进深 | 街景、楼层平面图 | 照同一栋楼的同款 |
| 4. 部件 | 窗框、柱、檐口、雨棚、招牌 | 先查公共零件表 | 新写一个，放进公共部分 |
| 5. 材质 | 砖、石、金属、玻璃，颜色分受光面和阴影面 | 同一张照片取色 | 类型默认值 |
| 6. 墙根和旧 | 墙根铺地、水渍、色差、玻璃里的东西 | 街景 | 随机，种子固定 |

三档楼走同一套六层，只是事实多少不同：

| 档 | 1 体块 | 2 到 5 层 | 数量 |
|---|---|---|---|
| 精做 | 照片核对 | 逐面照片 | 地标 |
| 逐栋配方 | 实测 | 至少一张照片 | 有名字的校舍 |
| 类型配方 | 实测 | 全用默认值 | 其余 |

## 顺序

1. **问记忆**：先问用户记得哪一面、从哪个门进、里面是什么。用户记得的那一面最先做。答案只写进本机的 `private/schools/<学校>/memories.json`，清单里只写从公开资料核实到的部件
2. **每一面都找到照片**：开工命令生成的清单里有四面的谷歌街景链接，先用 Chrome 扩展自己逐张打开看，看不到的再发给用户请用户截图。街景只对照、只量尺寸，不批量抓取，也不放进游戏；项目要公开发布前，先核对谷歌对街景用途的条款。其他来源也要找：东南西北各至少一张，记下拍摄年份。建筑师官网、学校设施页、校报往往比维基图库全。哪一面没有照片，先找楼层平面图和同一栋楼的同款部件；还没有就写「推测」，再继续
3. **先看整体，数清重复的东西**：跑 `pnpm building:scan`，先看 `relief.png`（激光阴影图，凹口、走道、女儿墙一眼可见），再看谷歌卫星图和四面街景；有院子、场地的，里面的街景也要看。把出入口、灯杆、旗、窗组各有几个数清楚写进清单。每张照片都核对年月：楼翻修过，翻修前的照片和街景不能用
4. **列部件清单**：先跑开工命令，再填 `schools/<学校>/references/<地标编号>.md`，每面从上到下一行一个部件，写明依据哪张照片。清单没写完，不写模型代码
5. **量**：一张街景截图就够反推尺寸：用墙角、屋顶线这些已知的点求出相机位置，再读出每扇窗、每根柱的位置，至少留两个点核对。分段和高度用激光点云；窗宽、层高、门的位置从正对墙面的照片按比例量，用已知的楼高校准
6. **先体块，后部件**：先对上几段、几层、哪里悬空、哪里能走过去；再做窗、门、线脚；最后才是颜色
7. **同角度对照**：站到照片的位置截图，和照片并排，逐行更新清单
8. **走一遍**：从用户记忆里的路线走到门口，不卡、不穿、地面不冒草
9. **补教训**：试过的办法写进 DETAIL_PLAYBOOK，然后才向用户汇报。汇报时先说清单里哪些是推测

## 做完的标准

一栋楼只有这四条都过，才算做完，才能说「做好了」：

| 命令 | 过的标准 |
|---|---|
| `pnpm building:check <学校> <地标>` | `PASSED`。清单里有「没做」，或者门、窗、入口、通道只是「简化」「推测」，都不过 |
| `pnpm proportions <学校> <地标>` | `PASSED` |
| `pnpm inspect <学校> <地标> <文件夹>` | `PASSED`，四面都有和照片同机位的并排图，八个问题逐条答过 |
| `pnpm check` | 退出码 0 |

不点名跑 `pnpm building:check <学校>`，会列出所有还没做完的楼（`UNFINISHED`）。看不到、确实没法做的部件写「推测」并在「还差什么」里写清原因，不许写成「已做」。整件东西都没放就写「没做」，不能写「简化」：`src/checklists.test.ts` 会查。

## 会拦下来的情况

`src/checklists.test.ts` 对所有学校检查：标成 `crafted` 的楼必须有清单，四面都要写到，每一行都要有依据和状态。规则之前做的五栋在 `places.json` 里标了 `madeBeforeChecklists`，只许减少，不许增加。没做完的楼数也有上限（`MOST_UNFINISHED`），做完一栋就减一。

## 反例：`Seamans Center`（2026-12-23）

跳过了第 1～3 步，只看了四张照片就动手，正门那一面凭空猜，做完就标成精做。结果大门开错了方向，悬空的楼做成了一整条实墙，一眼就看出不像。建筑师拍的正面照片其实搜一次就能找到；使用者的记忆也能补上，只是没有先问。
