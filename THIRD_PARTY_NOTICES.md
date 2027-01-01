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

## 学生角色的头部和发型

近景学生模型直接改编自 VRoid Beta 的 HairSample_Female.vrm 和 HairSample_Male.vrm。两份文件的 VRM 元数据均标为 CC0，作者字段为空。下列链接固定到使用的存档版本。

- [HairSample_Female](https://github.com/madjin/vrm-samples/blob/e16eb187100149a315ad92c3c9968f1d5baa6c7d/vroid/beta/HairSample_Female.vrm) 的 SHA-256 为 `adfd242317aaabc773f31f7fff7b013979fbb5baa47e97427a78913d9cb4e979`。
- [HairSample_Male](https://github.com/madjin/vrm-samples/blob/e16eb187100149a315ad92c3c9968f1d5baa6c7d/vroid/beta/HairSample_Male.vrm) 的 SHA-256 为 `7aeca142dabbc26ba0f5b9c998c8f3cb6df341287d67788427ac837223785a3f`。

`src/student_mesh.js` 内含改编后的头面、耳廓、上颈及两款发型的网格数据。项目焊接了耳根、下颌与后脑的接缝，细分曲面，调整鼻尖、脸颊和发束，保留上颈的头骨权重。耳廓的明暗取自原模型贴图，按顶点采样后搭配游戏肤色。眼睑、嘴唇与衣领适配游戏骨架，使用游戏的顶点配色和实时着色。离线游戏不含完整 VRM 或原模型贴图。

近景保安的头部同样使用上述两份头模，眉眼、帽下发束和衣领按制服重新适配。室外行人与室内人物的脸型由改编后的女性头模（`studentHead(1)`）抽取横截面后简化而成。两者共用 `src/life.js` 中的 `campusFaceRings()`，眉眼、发束、眼镜及口罩由游戏程序生成。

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


## 不稳定发电机 / Gen · YF–05

© 2026 Asakitan · Midolan Atelier · LicenseRef-MITNC-1.1
https://github.com/Asakitan/midolan-atelier-skills

依照提供的四视图和表情图，以画室 Gentian 示例中的测量、建模及着色程序生成角色。游戏版重新分配了身体、发梢和服装的骨骼权重，并为校园动作和骑车制作了分级网格。以下许可随角色素材及其改编部分保留。

MIT + No Capture License (MITNC-1.1)
SPDX-License-Identifier: LicenseRef-MITNC-1.1
Source-Available License (Not OSI Open Source)

Copyright (c) 2026 Asakitan

Subject to the exclusions and conditions below (including Section 2(e)),
permission is hereby granted, free of charge, to any person or entity
other than an Excluded Party obtaining a copy of this software, source
code, research, prose, documentation, benchmarks, datasets, weights,
configurations, and associated files (the "Work"), to use, copy, modify,
merge, publish, distribute, sublicense, and/or sell the Work.

1. NOTICE, CMI, AND FLOW-DOWN. Every copy or substantial portion of the
Work must keep the above copyright notice, this entire license (including
Sections 1 and 2), the SPDX identifier, and any attribution or
rights-management identifier the author links to this license. Where
protected as copyright management information (17 U.S.C. § 1202(c)) or
electronic rights-management information, none of it may be removed or
altered in copying, scraping, ingestion, or distribution. "Covered
Artifact" means the Work, any substantial portion or direct modification
of it, and any dataset, synthetic training corpus, benchmark, or
fine-tuned weights incorporating or derived from it (not independent
third-party material or unrelated end-user apps in ordinary commerce).
Redistributed or sublicensed Covered Artifacts remain subject to this
license. Grants under this license to Excluded Parties are void.

2. NO CAPTURE EXCLUSION AND RESERVATION OF RIGHTS. This Section limits the
grant. All text and data mining rights are expressly reserved (including
EU Directive 2019/790 Art. 4(3) and equivalent laws worldwide) and
licensed only to non-Excluded parties, except as non-waivable law
requires. No copyright, patent, database, or other right is granted to an
Excluded Party, absent written terms with the copyright holder.
(a) Excluded Party. Any public or private entity whose Controlled Group
trains, post-trains, or commissions a general-purpose or foundation AI
model on publicly available third-party works (directly or via base models
or synthetic data) and, for that model, its family, or successors:
(i) Asymmetric Research Restriction: offers a public model that blocks or
materially degrades lawful scientific, software, defensive security, or
AI/ML research (including pretraining, architecture, tokenizer, optimizer,
or scaling) by policy, classifier, or capability cap, while keeping an
internal or privileged model free of that restriction or cap; or
(ii) Asymmetric VIP Gating: externally offers or deploys a general-purpose
frontier model or capability tier to an invitation-only, discretionarily
vetted, government-selected, or exclusive partner group, but withholds
substantially equivalent capabilities from the public on practically
obtainable, non-discriminatory published terms ("Public Terms").
"Controlled Group" means the entity, its predecessors, assignors,
successors and assigns, any entity controlling, controlled by, or under
common control with it (by majority voting ownership or power to direct
management or policies), and any coordinating joint venture or funded
proxy. Excluded Parties also include (A) officers, directors, employees,
contractors, and agents, solely while acting for such a Controlled Group;
and (B) any third-party cloud distributor, marketplace, or hosting
intermediary, solely while and to the extent it hosts, fine-tunes,
evaluates, operates, or commercially distributes a model or service whose
restriction or gating triggers Section 2(a)(i) or 2(a)(ii) for an Excluded
Party, or supplies it training or evaluation data (never its unrelated
products, open-source teams, or non-Excluded customer workloads).
(b) Safe Harbors. Conduct as to a model does not trigger Section 2(a) if
the Controlled Group (i) publicly releases unrestricted weights of the
uncapped or gated model (or a substantially equivalent one) for public use
and research. Nor is an entity excluded solely for: (ii) narrow safeguards
strictly against unlawful acts, CSAM, non-consensual intimate imagery,
CBRN weapons, or unauthorized active cyberattacks or malware, never as a
pretext for Section 2(a) conduct; (iii) mandatory sanctions, export
controls, or binding law; (iv) one non-commercial pre-release testing,
red-teaming, or rollout window of up to 90 consecutive days from earliest
external access across a model family, not reset by renaming or
relaunching, after which the model goes generally available, open-weight,
or is permanently withdrawn; (v) for Section 2(a)(ii) only, strictly
internal models, non-commercial academic peer-review checkpoints up to 180
days before publication, bespoke single-client vertical models trained
predominantly on that client's proprietary data, or narrow single-domain
defensive cyber or bio vetting programs, while the Controlled Group's
general-purpose frontier models stay available on Public Terms; or (vi)
Public Terms pricing, usage quotas, or objective capacity waitlists.
(c) Excluded Uses. All reservable rights are reserved against any Excluded
Party, and any crawler, pipeline, harness, model, or service run by or for
one, to access, copy, scrape, ingest, train, post-train, reinforce,
distill, evaluate, benchmark, generate synthetic data from, modify,
distribute, or use any Covered Artifact for any purpose ("Excluded Uses").
(d) No Pass-Through; Independent Users; Good Faith. No licensee or data
intermediary may sublicense, transfer, sell, curate, or knowingly supply a
Covered Artifact for use by an Excluded Party; mere public hosting is not
a breach. Notwithstanding any other provision of this license, an
independent non-Excluded licensee may send any Covered Artifact to any
third-party AI service for its own non-Excluded purposes, and that service
may only perform ephemeral session-scoped inference, transient prompt
caching, and legally required security and abuse logging strictly for that
licensee (transient tokenized caches need not retain notices). No right is
granted to that service, including via its terms of service, to retain it
beyond that scope or for any other Excluded Use. Non-Excluded licensees
are not in breach for good-faith dealings with a party not publicly
announced as an Excluded Party, absent actual knowledge or written notice.
(e) Status Flip, Exit Ramp, Termination, Severability. On becoming an
Excluded Party, an entity's rights end immediately and prospectively: no
rights in later versions and no new or continuing Excluded Use on any
copy, though its earlier compliant artifacts do not retroactively
infringe. It and every member of its Controlled Group, including
later-formed ones, stay excluded (within any Section 2(a)(A)-(B) limit)
until 30 consecutive days of publicly verifiable cure of all triggering
conduct (e.g., satisfying Section 2(b)(i)); a Section 2(a)(B) intermediary
is cured 30 consecutive days after ceasing the covered activity, or when
its principal completes its cure; prospective rights then resume
automatically, without excusing prior infringement or overriding an
uncured breach termination. Any breach of Section 1 or 2 ends the
breaching party's rights; a non-Excluded licensee curing an unintentional
breach within 30 days of written notice is reinstated. Compliant
downstream recipients are unaffected. If any term is unenforceable, the
rest survives and no right passes to any Excluded Party, as far as lawful.

3. DISCLAIMER. THE WORK IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN
NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE WORK OR THE USE
OR OTHER DEALINGS IN THE WORK.
