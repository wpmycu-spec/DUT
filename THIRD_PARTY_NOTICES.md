# 《云游大工》素材与第三方声明

本作是独立校园游戏，与大连理工大学没有官方隶属或认证关系。地名、校名、公共设施和可辨识的店名用于描绘场景。校名、标识和商标的相关权利归各权利人。游戏内文书、学业成绩、身份和活动记录皆属虚构。

## 地图与地形数据

地图数据 © OpenStreetMap contributors。许可为 Open Database License 1.0（ODbL）。原始摘录按校园范围筛选，省略变更记录等字段。地物经过局部米制投影、道路拆分和补绘、楼层估算及高度校正。源代码包中的 campus/campus.osm 是筛选后的数据，assets/world.json 含地图衍生数据库。地图数据库按 ODbL 1.0 提供。游戏文件内的校园数据可在「设置与帮助」的存档页面独立导出，无需联网。署名和许可见下列网址。

https://www.openstreetmap.org/copyright
https://opendatacommons.org/licenses/odbl/1-0/

校园及周边山地使用 Ho, Yufeng 和 Hengl, Tomislav 的 Global Ensemble Digital Terrain Model 30m (GEDTM30)，OpenGeoHub / OpenLandMap，v1.2，Zenodo，CC BY 4.0。campus/gedtm30.npz 是高程和模型离散度的裁片，已转换为整数单位并压缩。游戏对原数据做了投影、加权平滑、插值、基准平移和局部地形拟合。源数据及相关署名和许可不受本项目原创内容的非商业条款限制。

https://doi.org/10.5281/zenodo.18887460
https://codeberg.org/openlandmap/GEDTM30
https://creativecommons.org/licenses/by/4.0/

主楼、东山及北辰路局部高差参考大连高新技术产业园区管理委员会 2026 年 11 月《大连理工大学校内高新区第三批历史建筑保护利用规划》公开征求意见稿的地形底图（DL-GX-121、DL-GX-122-01 至 05）。以局部标高和建筑转角校准模型，未打包原图。校园场地按游戏通行需要作了调整。

https://www.dlhitech.gov.cn/news/view_80163.html
https://www.dlhitech.gov.cn/resources/news/newsConstantImages/2026112515072574026.pdf

凌水湖和西山局部沿用 Mapzen Terrain Tiles 的 Terrarium 12/3430/1566 和 12/3430/1567 作为插值参考。道路、台阶、球场和桥面均经过局部拟合。游戏采样间距不能代表原始测量精度。Mapzen 全球数据来源包括下列机构。

Global ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration.
Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey.

https://registry.opendata.aws/terrain-tiles/
https://github.com/tilezen/joerd/blob/master/docs/attribution.md

## 观察资料与游戏内容

校方公开图文、校园全景、视频和校友照片用于核对地标形态、视线与行走关系。另参考 ruihong1109-ctrl/DUT-Modeling 的地理位置和空间量级。游戏建筑、道路及其他物件由本项目程序重建。校园建筑与道路没有使用外部照片、视频、Blender 工程、网格或贴图。具体出处见源码中的 campus 文档。

https://github.com/ruihong1109-ctrl/DUT-Modeling

明信片及项目展示图取自本游戏。云层贴图由本项目的体积采样工具 tools/clouds.cpp 离线生成。离线校园的图标由本项目绘制。界面使用系统字体。执勤人物对白用 Sound 生成的虚构声音演绎。游戏中的猫叫片段和凌水湖活动乐曲采用为本项目生成的音频。环境拟音和交互音效另由 Web Audio 合成。录音没有采用校园人员的真实声音。

《九月的回信》为本项目原创配乐，由 Web Audio 在本地演奏。新增的拆信、到校和「听见凌水」讲解词由本项目编写，采用 Kokoro v1.1-zh 通过 sherpa-onnx 离线合成。游戏只含合成音频，不含语音模型。

漫游配乐《凌水午后》（`assets/audio/walk.mp3`）使用 OpenAI Sound 为本项目生成，剪辑并交叉淡化为 84 秒循环。游戏在本地解码播放。

漫游配乐《玉兰窗下》和《桥边晚风》为本项目原创新作，曲谱与乐器合成见 `src/score.js`。游戏通过 Web Audio 在本地演奏，未使用外部采样。

https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh
https://github.com/k2-fsa/sherpa-onnx

## 校园角色与建模工具

游戏有九位校园学生和米多岚、发电机、日寄郁、GLM 四位特邀角色可选，另有十一套场景人物造型。建模、绘制纹理与制作选人卡片的脚本位于 `tools/qinghe`。制作时复用了 `tools/xiyu` 中的建模流程，调用 Asakitan 的 Midolan Atelier Skills 绘图与建模工具。运行时从内嵌的 `assets/campus.cast` 读取四档精度的角色模型、骨架、纹理和肖像。米多岚和 GLM 的四档模型与动作按需从各自内嵌的 GLB 解码。角色资源均可离线读取。

Midolan Atelier Skills · Copyright (c) 2026 Asakitan · SPDX-License-Identifier: LicenseRef-MITNC-1.1

- [工具版本和完整许可](https://github.com/Asakitan/midolan-atelier-skills/blob/9b42fa92c4f9b9d37085e1571093045f18bfaf44/LICENSE)
- 工具使用 MIT + No Capture License (MITNC-1.1)，许可全文保存在 `tools/xiyu/ATELIER-LICENSE.txt` 并随离线包附上。
- 校园路人的 16 套日常换装使用 [Midolan Atelier Skills 的低多边形角色工具](https://github.com/Asakitan/midolan-atelier-skills/tree/bb17ec519b8ba65817f1a81504ebd23a53aae639/lowpoly-character) 验证蒙皮、测量接缝并制作发束。造型参考图由 Image 生成。DUT 在原角色上另做衣片、发型、四档简化和动作适配，差异数据随 `assets/pedestrians.cast` 离线提供。
- 米多岚 v015 的角色设计、四视图、模型、纹理与原始七段动作均来自上述项目。DUT 做了网格合批、描边、三档远景简化和游戏动作适配，保留了近景造型。重建说明见 `tools/midolan`。独立设计的汐羽试验模型未装入游戏。
- GLM v003 的模型、纹理、绑定、八段动作及表情控制参考来自 [Asakitan · Midolan Atelier](https://github.com/Asakitan/midolan-atelier-skills/tree/bb17ec519b8ba65817f1a81504ebd23a53aae639)。Copyright (c) 2026 Asakitan · SPDX-License-Identifier: LicenseRef-MITNC-1.1。游戏端参照 v002b 的正侧背、面部和表情图校对，采用 v003 的三维数据。改动包括材质合并、远景简化、贴图采样、步态与地面接触、坐姿与车辆适配。参见 `tools/glm`、[上游许可](https://github.com/Asakitan/midolan-atelier-skills/blob/bb17ec519b8ba65817f1a81504ebd23a53aae639/LICENSE)及[画室声明](https://github.com/Asakitan/midolan-atelier-skills/blob/bb17ec519b8ba65817f1a81504ebd23a53aae639/docs/NOTICE.txt)。完整许可随游戏及 `assets/glm.glb` 保留。
- 不稳定发电机 / Gen · YF–05 与日寄郁 / Reen 的角色设计、图纸和原始建模程序来自 [Midolan Atelier 的 Gentian 和 Reen 示例](https://github.com/Asakitan/midolan-atelier-skills/tree/ef98b89217eb99556e544047e918d16b665309f6)。© 2026 Asakitan · Midolan Atelier · LicenseRef-MITNC-1.1，[上游许可](https://github.com/Asakitan/midolan-atelier-skills/blob/ef98b89217eb99556e544047e918d16b665309f6/LICENSE)与上述版本一致。DUT 按提供的角色参考图校对，重做了分级网格、贴图合并、蒙皮、眼睑、校园动作和选角卡，打包为 `assets/gentian.cast`、`assets/reen.cast` 及同名 WebP。
- `src/avatar.js` 和 `src/life.js` 中校园角色的步态参考了米多岚 v015 的 Walk 和 Run 动作。肩臂和躯干的摆动经过采样和拟合，脚部按游戏地形和角色骨架实时定位。

## meshoptimizer 0.24

角色网格通过 meshoptimizer 压缩。离线包内嵌 `assets/meshopt_decoder.js`，在设备上通过 WebAssembly 解码。该组件采用 MIT 许可，全文保存在 `tools/qinghe/MESHOPT-LICENSE.txt` 并随离线包附上。

Copyright (c) 2016-2025 Arseny Kapoulkine

https://github.com/zeux/meshoptimizer/tree/v0.24

## 旧版学生角色的头部和发型

旧版学生模型直接改编自 VRoid Beta 的 HairSample_Female.vrm 和 HairSample_Male.vrm。两份文件的 VRM 元数据均标为 CC0，作者字段为空。下列链接固定到使用的存档版本。

- [HairSample_Female](https://github.com/madjin/vrm-samples/blob/e16eb187100149a315ad92c3c9968f1d5baa6c7d/vroid/beta/HairSample_Female.vrm) 的 SHA-256 为 `adfd242317aaabc773f31f7fff7b013979fbb5baa47e97427a78913d9cb4e979`。
- [HairSample_Male](https://github.com/madjin/vrm-samples/blob/e16eb187100149a315ad92c3c9968f1d5baa6c7d/vroid/beta/HairSample_Male.vrm) 的 SHA-256 为 `7aeca142dabbc26ba0f5b9c998c8f3cb6df341287d67788427ac837223785a3f`。

旧版 `src/student_mesh.js` 使用了改编后的头面、耳廓、上颈及两款发型网格。近景保安和远景行人也曾沿用这些设计。当前离线游戏未装入这批网格。

另一款侧分短发取材于同一存档中标为 CC0 的 [Sakurada_Fumiriya](https://github.com/madjin/vrm-samples/blob/e16eb187100149a315ad92c3c9968f1d5baa6c7d/vroid/beta/Sakurada_Fumiriya.vrm) 发片中线。脸型设计另参考了 XNP-AnimeBase-CC0 v1.0.0 的 XNP-FACE-001_static-noeyes_R03.blend。其 CC0 范围以该版本文件清单和校验值为准。

https://github.com/XN-PHL/XNP-AnimeBase-CC0/blob/ad0bc38ee609e4d56fe603f21a6cdd1905c3c80d/ASSET-MANIFEST.json
https://creativecommons.org/publicdomain/zero/1.0/

## 西南门校名题字

江泽民于 1993 年为大连理工大学题写校名。西南门两块门牌上的六个校名字形取自学校官网的矢量标识，参照校方视觉识别系统 A-6 竖式标准字及门牌实景排列。相关标识权利归原权利人。

https://news.dlut.edu.cn/info/1022/80393.htm
https://www.dlut.edu.cn/images/logo.svg
https://www.dlut.edu.cn/xxgk/dxwh/xxVI.htm#a6

## 校园场景与纪念图片中的校徽

校园纪念图片、未来学习中心与知行书院的铭牌使用了大连理工大学校徽，相关标识权利归原权利人。矢量轮廓由 DuTeX 中的 DUTLOGO.pdf 转换，保留其许可声明。游戏不代表校方。

https://github.com/SN-WANG/DuTeX/blob/0dd3035021df3faec1d34c8b0001e561aa38e67e/figs/DUTLOGO.pdf

MIT License

Copyright (c) 2026 Shengning Wang (王晟宁)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## 云游大工 · 非商业使用许可

版权所有 © 2026 云游大工项目作者（wpmycu-spec）

本许可适用于本项目作者有权授权的原创代码、文档及游戏素材。

你可以为非商业目的免费运行、学习、复制、修改和分享本项目及其修改版。
分享时请保留本许可、作者署名和第三方声明，并标明所做的修改。

未经权利人另行书面授权，不得将上述原创内容或其修改版用于商业目的，
包括销售、收费运营、广告变现，或将其集成到商业产品和服务中。

第三方组件、数据、商标和其他第三方内容按各自的许可和权利声明处理。
本许可不限制第三方许可已授予的权利。详见 THIRD_PARTY_NOTICES.md。

项目按现状提供，不作任何明示或默示担保。
项目主页 https://github.com/wpmycu-spec/DUT

## Three.js r160

离线游戏和角色制作工具使用 Three.js 引擎、GLTFLoader 与 SkeletonUtils.clone。

https://github.com/mrdoob/three.js/tree/r160

The MIT License

Copyright © 2010-2023 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
