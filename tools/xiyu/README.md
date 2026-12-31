# 汐羽 · 星海观测社

在校园的「更换装扮 → 形象 → 汐羽 · 整套」选用。穿搭页仍可调节身高。「切回自定义」恢复保留的捏脸和服装。外观选择保存在本机，NPC 和联机数据格式沿用原来的规则。毕业照、礼服等指定服装的场景使用原有换装系统。

## 直接使用

- `assets/xiyu.glb` 是带蒙皮和贴图的中立姿势模型。可导入 Blender。动作来自游戏的关节求解器，GLB 内没有预录动画。
- `Xiyu.blend` 是可编辑工程。打开后在物体模式编辑各部件，选择 Xiyu 骨架后进入姿态模式摆姿。材质使用角点颜色 Tint 和内嵌贴图 Lagoon.png。按 F12 渲染横屏图像。
- `横屏图鉴.html` 支持拖动、滚轮、左右键、空格暂停和 Home 复位。浏览器需要 WebGL 2 与 gzip 解压支持。图鉴和校园在第一次选用时解压同一份 GLB。
- 浏览器支持的取景与色阶由 `src/xiyu.js` 和 `tools/xiyu/viewer.js` 控制。通用查看器会使用 GLB 的无光照基础材质，明暗可能不同。

从 DUT 仓库根目录执行 `python3 tools/build.py` 即可打包校园。单独生成横屏图鉴只需要 Python 标准库。

```sh
python3 tools/xiyu/viewer.py --out review/xiyu.html
```

## 从设计数据重建

重建测试使用 Blender 4.3.2、Python 3.12 和 [Midolan Atelier Skills 的固定版本](https://github.com/Asakitan/midolan-atelier-skills/tree/9b42fa92c4f9b9d37085e1571093045f18bfaf44)。解压仓库 ZIP 后让 `ATELIER_HOME` 指向包含两套技能的根目录。该目录应同时含有 `anime-character-drawing` 和 `lowpoly-character`。本项目使用其中的绘图、曲面构造和检查工具。角色设计、比例、材质以及衣饰的参数见此目录的代码。

```sh
export ATELIER_HOME=/path/to/midolan-atelier-skills-9b42fa92c4f9b9d37085e1571093045f18bfaf44
python3 -m venv .venv-model
.venv-model/bin/python -m pip install numpy Pillow opencv-python-headless numba
.venv-model/bin/python tools/xiyu/bake.py --render
```

默认输出到 `review/xiyu/`，包括三视角构图、图集、模型、Blender 工程、四张审图和几何检查报告。省略 `--render` 可跳过渲染。用 `--blender` 指定 Blender 可执行文件。添加 `--install-model` 会在校验通过后替换仓库里的 GLB。替换后重新构建图鉴与游戏。

| 文件 | 作用 |
| --- | --- |
| plan.py | 颅面截面、眼睑与虹膜的投影、三视角构图、脸部和眼球的图集 |
| face.py | 眼窝开口、独立球形眼、眉睫、鼻唇、耳廓和耳坠 |
| hair.py | 分层刘海、侧马尾、发带和弯月发夹 |
| dress.py、limbs.py | 领口、腰封、裙褶、四肢、手指和鞋袜 |
| binding.py | 手臂外展、手指、三段马尾及分区裙摆的骨架与权重 |
| model.py、exporter.py | Blender 材质与场景、坐标变换、几何合批前的 GLB 输出 |

图纸的一个单位等于 2 毫米。Blender 使用 Z 向上、−Y 向前，GLB 输出为 Y 向上、+Z 向前。每个顶点最多受四根骨骼影响。运行时仅对本人的整套外观创建这一份蒙皮网格，眼球沿用工程中的中立朝向。镜头照明和发梢跟随由游戏计算。通用导出编辑后若改变节点名、关节表或顶点布局，需要同步维护游戏里的专用读取器。

## 工具许可

Midolan Atelier Skills · Copyright (c) 2026 Asakitan · SPDX-License-Identifier: LicenseRef-MITNC-1.1。上游许可全文在 [ATELIER-LICENSE.txt](ATELIER-LICENSE.txt)。DUT 的使用条件和第三方资料见仓库根目录的 LICENSE 与 THIRD_PARTY_NOTICES.md。
