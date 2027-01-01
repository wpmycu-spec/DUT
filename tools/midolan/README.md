# 米多岚 v015

角色原作与脚本 [Asakitan · Midolan Atelier](https://github.com/Asakitan/midolan-atelier-skills/tree/9b42fa92c4f9b9d37085e1571093045f18bfaf44)。Copyright (c) 2026 Asakitan · SPDX-License-Identifier: LicenseRef-MITNC-1.1。完整许可见 [ATELIER-LICENSE.txt](../xiyu/ATELIER-LICENSE.txt)。请保留上游署名和许可。

在选角页点击「米多岚」即可预览。拖动旋转，点击「半身」查看脸部。原作包含待机、挥手、比耶、提步、走路、跑步和转身。比耶与提步只在米多岚的动作页展示。校园居民采用校园学生造型，婚礼和典礼服装独立加载。

## 打包校园

在 DUT 根目录运行。默认包使用原有存档和正常入口。米多岚试玩在首次打开时选中米多岚，进入湖畔选角页。两种湖畔试玩共用一份独立于正常入口的本地存档。

```sh
python3 -B tools/build.py
python3 -B tools/build.py --midolan --out review/Midolan-DUT.html
node tests/midolan.cjs
node tests/midolan_peers.cjs
```

一般构建只需 Python 标准库。模型、加载器、贴图与动画均内嵌，直接用支持 WebGL 2 和 DecompressionStream 的桌面浏览器打开。选用米多岚时才会解码这份模型。离线包不调用 Blender 或网络服务。

## 从作者的参数重建

本次使用 Blender 4.3.2、Python 3.12、FFmpeg、meshoptimizer 0.2.30a0、Playwright Chromium 和上方固定版本的两套技能目录。先在虚拟环境安装作者的 requirements.txt，并确保 blender 和 ffmpeg 在 PATH 上。ATELIER_HOME 指向同时包含两套技能和 LICENSE 的目录。全新重建请使用新的输出目录。

```sh
export ATELIER_HOME=/path/to/midolan-atelier-skills
python3 -B tools/midolan/produce.py --out review/cg/midolan
python3 -B tools/midolan/pack.py review/cg/midolan/model/midolan_v015.glb
python3 -B tools/midolan/card.py review/cg/midolan/portraits
cp review/cg/midolan/portraits/card.webp assets/midolan.webp
```

- produce.py 在工作副本中取 ruler_book15 的原始裁片，调用 sculpt、release 和 perform。Blender 4.3 使用旧版动作曲线 API 和 EEVEE Next 引擎。原仓库保持原样。输出目录中的 model 包含可编辑工程、材质、动作、骨骼和运动检查报告。
- 原版工程保留 21 个部件、175 根骨骼、四张 4096 × 4096 贴图以及四秒一段的七段动画。GLB 导出会合并金属度和粗糙度通道。原版 PBR 的外观取决于查看器的环境光，作者的动作台和游戏使用底色贴图和描边。
- pack.py 将部件合为一个蒙皮，眼球保持各自眼骨和原始旋转。删去各段中保持静止的绑定通道。近景保留 76,842 个三角面、脚底支撑的高频关键帧与衣发跟动。`distance.py` 额外生成 20,372、6,241 和 2,387 个三角面的三级远景，沿用同一套骨架。游戏版 GLB 使用无损 WebP 底色和额外的描边顶点属性，共用一次本体绘制和一次描边绘制。
- `src/midolan_motion.js` 在换装预览中播放完整动作。漫游按位移选择步态，循环原作走路或跑步中间的稳定步幅。冲刺时根据支撑期调整下肢采样和髋膝摆幅，保留手臂与头发的原有节奏。停下时按两脚离地高度决定收脚顺序，用脚跟、前掌和脚趾的接触点解算膝盖位置，带动对应裙片。收脚时再次起步会从当前姿势继续。
- 单独检查两段循环时，用 `node tests/midolan_peers.cjs` 对照 Three.js 的完整动作、检查同屏角色间的姿势独立性，并测量 1.45、5.6 和 9.4 米每秒时同一足底顶点连续接触地面的滑动。替换原作版本后，脚部接触点、待机时踝关节位置、循环起点和裙片骨骼都要重新核对。
- 座椅、蹲下、骑车按校内接触位置适配。拍照和比心借用比耶，欢呼借用挥手，跳跃借用提步。
- assets/three-gltf.min.js 只打包了 Three.js r160 的 GLTFLoader 与 SkeletonUtils.clone。选用其他 Three.js 版本前需检查兼容性。重建加载器的方法见 loader.mjs 文件开头。
