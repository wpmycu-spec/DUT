# GLM v003 校园模型

模型、角色造型、原始颜色图、描线、表情及八段骨骼动画出自
[Asakitan 的 Midolan Atelier](https://github.com/Asakitan/midolan-atelier-skills/tree/bb17ec519b8ba65817f1a81504ebd23a53aae639)。
Copyright (c) 2026 Asakitan · SPDX-License-Identifier: LicenseRef-MITNC-1.1。
[完整许可](../xiyu/ATELIER-LICENSE.txt)随项目和模型保留，GLB 的 `asset.extras` 还记录了来源、版本指纹和署名。

制作时以提供的 v002b 四视图、近脸和表情图核对造型，三维数据来自作者发布的
[v003 画室模型](https://github.com/Asakitan/midolan-atelier-skills/blob/bb17ec519b8ba65817f1a81504ebd23a53aae639/docs/assets/glm.glb.gz)。
两个版本的网格细节各有差异。这里保留 v003 的中性面、眼形、袖口、双铃、发丝、狐耳、原裙面与尾巴。
原版 Blender 制作工程及布料求解器没有随预览模型公开。游戏使用烘焙的次级运动，再由
[校园动作脚本](../../src/glm_motion.js)适配校园操作。

## 使用与重建

游戏已内嵌所需数据，运行时无须访问画室或启动 Blender。常规构建使用 Python 标准库。
从 DUT 根目录运行下面的命令，可从凌水湖畔直接进入 GLM 试衣页。

```sh
python -B tools/build.py --glm --out review/GLM-DUT.html
node tests/glm_resource.cjs
```

只在需要重建 `assets/glm.glb` 时准备下列环境。此版本使用 Python 3.12、NumPy、Node.js 24、
meshoptimizer 0.25.0 和 FFmpeg 7.1。FFmpeg 可放入 PATH，或由 Python 的 `imageio-ffmpeg` 提供。
将命令中的源文件替换为上述版本的本地文件位置。打包器接受原始 GLB 或作者的 gzip，校验解压后内容。

```powershell
python -m venv review/glm-env
review/glm-env/Scripts/python.exe -m pip install numpy imageio-ffmpeg
npm install --prefix review/glm-deps --ignore-scripts --no-fund --no-audit meshoptimizer@0.25.0
review/glm-env/Scripts/python.exe -B tools/glm/pack.py ../atelier/docs/assets/glm.glb.gz --meshopt review/glm-deps/node_modules/meshoptimizer --out review/glm-trial.glb
```

检查新 GLB 后再替换 `assets/glm.glb`。不带 `--out` 会直接更新该文件。选角卡另由
`tools/qinghe/cast_cards.py` 使用游戏内模型生成。发布包由 `tools/build.py` 将 GLB 压缩后嵌入，
避免再维护一份下载地址。

## 资源与距离

| 模型档位 | 三角形 | 单次颜色绘制 | 用途 |
| --- | ---: | ---: | --- |
| L0 | 317,944 | 12 | 保留全部原网格和反壳笔线 |
| L1 | 65,999 | 9 | 睫线、裙边、指尖和狐尾保留较多细节 |
| L2 | 19,277 | 9 | 保留长发轮廓、白袜边线及耳饰标记 |
| L3 | 7,758 | 9 | 远处同伴的轮廓与动作 |

- 按原始材质、单面或双面、表情目标分组合批。近景保留每一块原始三角面、原顶点位置和形态键。UV 与蒙皮权重以 16 位无符号归一化数存储，每个顶点的权重整数和为 65535。
- 远景只换索引，纹理和顶点流在不同距离间共享。各人独立持有 292 骨的调色板、表情权重和动作时刻。站在一起的同伴可以处于不同精度。
- 三张色图从 4096 缩至 2048，用 2×2 面积滤波及无损 PNG 编码。在应急模式或最低纹理档、浏览器支持 ImageBitmap 缩放时，解码为 1024。三张 RGBA8 色图含 mipmap 的理论显存分别约为 64 MiB 和 16 MiB，不含其他游戏资源。
- 原帽饰和耳尖高于头身量尺。GLM 发冠高 1.6167 m，眼线约 1.431677 m，耳尖约 1.649 m。进入统一 165 cm 制作坐标后，再应用玩家选定身高。

## 校验

在已检出的同版 Atelier 和游戏根目录下，依次运行以下两条命令。首条追加作者源文件，能一起核对近景骨骼。第二条需要 Atelier 的 Python 依赖。

```sh
node tests/glm_resource.cjs ../atelier/docs/assets/glm.glb.gz
python -B ../atelier/lowpoly-character/scripts/charbuild/delivery.py assets/glm.glb --out review/glm-readback.json --require-skin --require-morph --min-animations 8 --samples 13
```

测试覆盖异步加载、独立玩家的调色板、形态键、四档几何、释放重建、八段预览与 Three.js 混合器对照。
核对源文件时，按每秒 120 个时刻分别对两份 GLB 求世界变换，共 3,560 个时刻，每次比较 292 个关节原点。
此版前 24 个关节的原点吻合，最大偏差 0.34712 mm 出现在行进急停的第 889 个采样间隔末、裙骨 `Skirt.05.4`。
这一结果只衡量动画压缩引起的关节原点变化。校园中的骑车握把、落脚和坐姿由实时解算处理，需另在实机中检查。
