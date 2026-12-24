# John W Eckstein Medical Research Building：照片对照清单

流程见 `docs/BUILDING.md`。没填完不写模型。

照片（每一面至少一张，写明年份、作者、许可）：
- 北面（西北长面和东北头）：P1 学校楼宇目录照片 `data/raw/facades/ui/0401.jpg`
- 西面（西南头）、屋顶：P2 学校 2023-07-05 无人机照片 <https://medicine.uiowa.edu/node/86>；P3 同页 2022-10-04 无人机照片
- 东面（天桥一头）：P4 同页 2024-10-24 步道照片
- 南面（内院）：没有照片
- L1 激光点云；A1 航拍。照片只用来对照。地址 431 Newton Road，1988 年：<https://facilities.uiowa.edu/named-building/eckstein-medical-research-building>

楼斜了 46.5 度，在转正的坐标里量和建，左右对称。主楼 29.2 米，两头塔 36 米，设备层 34 米，矮层 16.2 和 20.7 米，柱廊 12.1 米。

谷歌街景（请使用者打开看、截图；只用来对照和量尺寸，不下载，不放进游戏）：
- 东面：<https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=41.661962,-91.545158&heading=270&pitch=8> <https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=41.661772,-91.545158&heading=270&pitch=8> <https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=41.661582,-91.545158&heading=270&pitch=8>
- 南面：<https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=41.661329,-91.545987&heading=0&pitch=8> <https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=41.661329,-91.545739&heading=0&pitch=8> <https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=41.661329,-91.545491&heading=0&pitch=8>
- 西面：<https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=41.661962,-91.546321&heading=90&pitch=8> <https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=41.661772,-91.546321&heading=90&pitch=8> <https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=41.661582,-91.546321&heading=90&pitch=8>
- 北面：<https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=41.662215,-91.545987&heading=180&pitch=8> <https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=41.662215,-91.545739&heading=180&pitch=8> <https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=41.662215,-91.545491&heading=180&pitch=8>

地址：未知；建成年份：未知；屋顶 28.7 米

激光测到的分段（看不出悬空和门洞）：
- 底段到 16.2 米
- 16.2 到 20.2 米
- 20.2 到 28.8 米
- 28.8 到 34.0 米

## 东面

实测：长 70.5 米；北端地面 6.6，南端地面 5.9，两端相差 0.7 米；露出约 6 层和 6 层

| 部件（从上到下） | 依据 | 状态 | 还差什么 |
|---|---|---|---|
| 和西头对称 | P1、P4、L1 | 已做 |  |
| 矮层墙和天桥相接 | P4 | 已做 |  |

## 南面

实测：长 68.6 米；西端地面 7.2，东端地面 5.9，两端相差 1.3 米；露出约 6 层和 6 层

| 部件（从上到下） | 依据 | 状态 | 还差什么 |
|---|---|---|---|
| 主楼背面和内院 | L1 | 推测 | 照北面做 |
| 照片里旁边屋顶上的红色设备间 | P2 | 已做 | 属于 `College of Medicine Administration Building`，不是这栋的 |

## 西面

实测：长 70.5 米；北端地面 7.1，南端地面 7.2，两端相差 0.1 米；露出约 6 层和 6 层

| 部件（从上到下） | 依据 | 状态 | 还差什么 |
|---|---|---|---|
| 玻璃尖锥门厅 | P2、P3 | 已做 | 门的位置照东头推测 |
| 端头凸出的一段和红色拱顶 | P2、P3、L1 | 已做 |  |
| 砖框白格子的台阶墙 | P2、P3 | 简化 | 两级做成一高一低 |
| 矮层两排窗，顶上一条红砖线 | P2 | 已做 |  |
| 砖亭外面带山花的大门 | P2 | 已做 | 写在 `medicineAdministration.ts` |

## 北面

实测：长 68.6 米；西端地面 7.1，东端地面 6.7，两端相差 0.4 米；露出约 6 层和 6 层

| 部件（从上到下） | 依据 | 状态 | 还差什么 |
|---|---|---|---|
| 浅灰砌块墙，每层一条窗、窗下一条红砖线 | P1、P2 | 已做 |  |
| 两头的灰色塔 | P1、P2、L1 | 已做 |  |
| 设备层前的红色拱顶 | P1、P2、L1 | 已做 |  |
| 砖柱廊，顶上有采光板 | P1、P2 | 已做 | 柱距按平均排 |
| 两头的砖亭，玻璃金字塔顶，白字楼名 | P1、P2 | 已做 |  |
