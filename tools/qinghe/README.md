# 校园角色制作与导出

`cast.py` 管理 9 位可选学生和 11 套场景造型（7 位校园工作人员、4 套典礼服装）。`concept.py` 绘制图纸和贴图，`sculpt.py` 在 Blender 中建模、绑定并导出。两者复用 [汐羽工具](../xiyu/README.md) 的部分模块。汐羽样例不进角色包。画廊另载入[四位特邀角色](../../docs/发电机.md)，共展示 24 套造型。

## 直接查看游戏中的人物

已提交精修后的离线角色包。普通游戏构建只需 Python 标准库。要从实机模型重拍 24 张卡片并生成可旋转、逐帧查看的单文件人物志，需要 Python、Pillow、Playwright 和 Chromium 或 Chrome。

```sh
python -B tools/qinghe/cast_cards.py --out review/cards --sheet
python -B tools/qinghe/gallery.py review/cards review/Characters.html
```

## 校园路人

[查看 25 套造型的等比例游戏实渲图](../../docs/images/campus-pedestrians.jpg)

室外学生池共 25 种造型。9 款沿用学生原装，另有 11 套场景人物便装和 5 套学生新装。场景人物只提供肖像和发型，服装与骨架取自日常衣版。原来的工作服、典礼服及专属头饰留在场景档案中。第五食堂、在水一方、第七食堂北侧各有一位穿原制服的工作人员，使用现有的单人步行位置。低密度下部分位置会隐藏。跑道教练保留原安排。

路人由路线种子决定。只有结伴的两个路人会互相错开脸型和衣版，玩家本地或联机选角都不参与筛选。13 个玩家槽位、存档和网络外观编码保持原样。

| 新装编号 | 肖像 | 衣版 | 日常造型 |
| --- | --- | --- | --- |
| guard / graduate | 程砚、男毕业生 | 林越 | 赤茶、深蓝运动衫与短裤 |
| coach / chef | 陆骁、何师傅 | 文屿 | 松绿、雾蓝拼色风衣与工装裤 |
| shirt / groom | 顾然、新郎 | 陈舟 | 焦糖、旷野绿双袋衬衫 |
| barista / baker | 秋苒、麦芮 | 桃桃 | 海蓝、莓紫星章夹克 |
| guardF / bride | 苏岚、闻樱 | 知夏 | 豆绿、丁香针织开衫与牛仔裤 |
| alumna | 书瑶 | 予宁 | 珊瑚碎花连衣裙 |
| coast / oat | 林越、陈舟 | 江叙、文屿 | 棕榈衬衫、燕麦色连帽卫衣 |
| mint / sun / daisy | 夏橙、晴禾、予宁 | 晴禾、夏橙、知夏 | 薄荷绿运动套装、向日葵罩衫、雏菊牛仔背带裤 |

`assets/pedestrians.cast` 只保存相对 `assets/campus.cast` 的差异，按首次可见的精度解码。日常构建用仓库中的两份包即可。改过主角色包时也要重做差异包，构建脚本会核对主包的 SHA-256。变更拓扑后先按新网格复核发束分界、裁片、颈圈和骨骼索引。

单独重做便装时，在仓库根目录运行以下命令。使用 Python 3.12、NumPy 2、Pillow、meshoptimizer 0.2.30a0 和 Node.js 24。这里使用的 [Midolan Atelier Skills](https://github.com/Asakitan/midolan-atelier-skills/tree/bb17ec519b8ba65817f1a81504ebd23a53aae639) 包含发束、表面和运动校验工具。旧版基础雕刻流程的版本号见下文。

```bash
mkdir -p review
git clone https://github.com/Asakitan/midolan-atelier-skills.git review/street-atelier
git -C review/street-atelier checkout --detach bb17ec519b8ba65817f1a81504ebd23a53aae639
ATELIER_HOME="$PWD/review/street-atelier" python3 -B tools/qinghe/street.py assets/pedestrians.cast
node tests/pedestrian_outfits.cjs
node tests/campus_life_motion.cjs
node tests/crowd_pose.cjs
node tests/people.cjs
python3 -B tools/build.py --try
```

`street.py` 中的 `CUTS` 和 `LOOKS` 管理肖像和版型的配对。`street_fit.py` 沿颈口向下颌投射射线，按实际交点调整接缝。男装、女装和发型的制作脚本分别以 `street_menswear`、`street_womenswear`、`street_hair` 开头。路人的摆臂节奏、持物、背包和停步由 `src/life.js` 驱动，手指、裙摆、头发和足底约束在 `src/campus_pose.js` 中解算。

陈舟的 `street-oat` 沿用文屿的关节布局。连帽卫衣的肩坡、袖笼和袖口单独裁剪，最远档保留肘部弯折。该款的颈部缩短约 12 毫米，点头转轴随下颌移动。走路时手腕只需绕开大腿，原版冲锋衣和工装裤仍保留侧袋所需的摆臂余量。

## 重新制作脸部和眼睛

[脸部拟合](fit_faces.py)以每人自己的眼球中心平面为零点。夏橙的眼眶、眼球、眉睫、鬓发、下颌和隐藏的颈圈共同调整。保持 UV 边界、关节权重、顶点数和索引不变。四档使用同一变形场，法向按局部导数的逆转置传递。[虹膜绘制](cast_eyes.cjs)在原有极角坐标中生成晶状高光和瞳孔，眼神运动使用 `src/campus_cast.js` 的对应球面采样。

下列操作在独立工作副本运行，需 Python 3.12、NumPy 2、Node.js 24、Playwright 和浏览器。以合入镜头改动的 `b891694` 为未精修基线。**不要对已精修的包重复变形。** 下面用 Node 的二进制写入导出旧包，避免命令行文本转码。

```sh
mkdir -p review/faces
node -e "const b=require('node:child_process').execFileSync('git',['show','b891694:assets/campus.cast'],{maxBuffer:40000000});require('node:fs').writeFileSync('review/base.cast',b)"
npm install --prefix review/authoring --no-save --ignore-scripts meshoptimizer@0.25.0 @napi-rs/canvas@1.2.1
export NODE_PATH="$PWD/review/authoring/node_modules"
node tools/qinghe/cast_codec.cjs unpack review/base.cast review/faces
python -B tools/qinghe/fit_faces.py review/faces
node tools/qinghe/cast_eyes.cjs review/faces
node tools/qinghe/cast_codec.cjs pack review/base.cast review/faces review/fitted.cast
python -B tools/qinghe/cast_cards.py --cast review/fitted.cast --out review/cards --sheet
node tools/qinghe/cast_codec.cjs pack review/base.cast review/faces review/final.cast review/cards
python -B tests/portrait_browser.py --cast review/final.cast --guest-cards review/cards --output review/portraits
```

核对正面、斜侧、侧面、眨眼和车辆姿势，再使用 `review/final.cast` 更新 `assets/campus.cast`。四位特邀人物的卡片分别取 `review/cards/<key>/card.webp`，写入 `assets/<key>.webp`。画廊和游戏使用同一组骨架。不同浏览器输出的卡片编码可能不同。

核验步态用 `node tests/campus_life_motion.cjs` 和 `node tests/avatar_locomotion_quality.cjs`。手指、衣物及颈圈用 `node tests/avatar_hand_clearance.cjs`、`node tests/campus_rig_quality.cjs` 和 `node tests/avatar_neck.cjs`。下文保留从原始建模脚本到基础包的制作步骤。

## 准备独立工作目录

从 DUT 根目录打开 Bash，按顺序执行以下各段。本次使用 Linux、Python 3.12、Blender 4.3.2、Node.js 24、Chromium 和中文字体（如 Noto CJK）。Inkscape 可选，用于把动作骨架 SVG 转成 PNG。Blender 使用自己的 Python 和临时 HOME。

```bash
set -euo pipefail
work=$(mktemp -d)
echo "$work"
mkdir "$work/project" "$work/home"
cp -R tools src assets LICENSE THIRD_PARTY_NOTICES.md "$work/project/"
cd "$work/project"
out="$work/models"
export PYTHONDONTWRITEBYTECODE=1 OPENBLAS_NUM_THREADS=1 NUMBA_CACHE_DIR="$work/cache"

rev=9b42fa92c4f9b9d37085e1571093045f18bfaf44
export ATELIER_HOME="$work/atelier"
git clone https://github.com/Asakitan/midolan-atelier-skills.git "$ATELIER_HOME"
git -C "$ATELIER_HOME" checkout --detach "$rev"
cmp "$ATELIER_HOME/LICENSE" tools/xiyu/ATELIER-LICENSE.txt

python3.12 -m venv "$work/env"
source "$work/env/bin/activate"
python -m pip install numpy==2.3.5 pillow==13.0.0 opencv-python-headless==5.1.0.95 \
  numba==0.68.1 fonttools==4.61.1 scipy==1.17.0 meshoptimizer==0.2.30a0 \
  playwright==1.62.0 PyMuPDF==1.26.6
command -v chromium >/dev/null || python -m playwright install chromium

atelier_blender() {
  HOME="$work/home" XDG_CACHE_HOME="$work/home/.cache" nice -n 10 \
    blender --factory-startup -b -t 1 --disable-autoexec --python-exit-code 1 -P "$@"
}
```

若已有该版本的干净源码，可省去克隆与检出，将 `ATELIER_HOME` 指向同时包含 `anime-character-drawing/`、`lowpoly-character/` 和 `LICENSE` 的根目录。只在新副本中生成，验收后再保存需要的产物。

## 全量导出、三视图与画廊

`concept.py` 不传角色名时会生成全部基础图纸和典礼所需的变体。`sculpt.py` 全量构建时需要传入完整名单。`pack.py` 会直接写入目标文件，`gallery.py` 从当前项目副本的 `assets/` 读取模型。

```bash
python tools/qinghe/concept.py "$out"
read -ra keys <<< "$(cd tools/qinghe && python -c 'from cast import CAST, STAFF; print(*CAST, *STAFF)')"
atelier_blender tools/qinghe/sculpt.py -- "$out" export "${keys[@]}"
python tools/qinghe/cards.py "$out" --all --panels --ruler --head --profiles --album
python tools/qinghe/pack.py "$out" "$work/project/assets/campus.cast"
git -C "$ATELIER_HOME" worktree add --detach "$work/street-atelier" bb17ec519b8ba65817f1a81504ebd23a53aae639
ATELIER_HOME="$work/street-atelier" python -B tools/qinghe/street.py "$work/project/assets/pedestrians.cast"
python tools/midolan/card.py "$out/midolan"
python tools/qinghe/gallery.py "$out" "$work/Characters.html"
python -B tools/build.py --campus-cast --out "$work/Play.html"
```

- `$out/<角色名>/` 内有可编辑的 `.blend`、带骨架蒙皮的中立姿势 `.glb`、三视图 `panel.jpg`、正交图 `axis*.png` 和选角图 `card.webp`。
- `$work/project/assets/campus.cast` 是 20 套校园造型的游戏包。米多岚复用仓库中的 `assets/midolan.glb`。如需重建，先按[米多岚说明](../midolan/README.md)在副本内操作。
- 互动人物志会额外加载 `assets/gentian.cast`、`assets/reen.cast` 和两张同名选角卡。两位的打包方法见[角色制作说明](../../docs/发电机.md)。横版图册仍以原有的 21 套图纸为准。
- 用支持 WebGL 2 与 `DecompressionStream` 的桌面浏览器打开 `$work/Characters.html`。如需横版图册，运行 `python tools/qinghe/album.py "$out" "$work/book"`，输出 `Characters.pdf` 和分图。

在压缩前，`pack.py` 用 `proportions.py` 对 20 套校园造型的各档网格和关节一起做调整。`FIT` 依次给出膝高、肘高、手腕下移量（毫米）和头部横向缩放系数。晴禾保持原有的 495 毫米膝高。髋、脚底、眼高与角色身高均保留。修改肢体或裙长后，运行 `node tools/qinghe/lap.cjs assets/campus.cast 角色键名` 校准坐姿，更新 `src/campus_pose.js` 中对应的 `campusLapFits`，再用 `node tests/avatar_fit.cjs` 检查座位和踏板接触。

`pack.py` 调用 `neckline.py`，从每套衣领原有的颈圈向头部网格下表面投射，在两者之间补出六圈带渐变权重的截面。中立姿势下头和肩的高度不变。原始 GLB 和导出图不包含这一步。检查下颌、耳后和领口时，请用刚生成的 `campus.cast` 重建画廊，再运行 `node tests/avatar_neck.cjs` 检查弯曲后的网格。

在人物志中选「慢走 · 跑步 · 急停」，角色会在平地上从慢走加速到跑步和冲刺，停下后再起步。镜头会跟随角色，脚下仍按实际位移计算着地。点倍速可降到 0.25 倍，空格暂停，句号键前进 1/30 秒。暂停后用左右键切换可选角色，可以在同一机位对照这段动作的同一时刻。

打开 `$work/Play.html` 可从湖边十三人选角进入独立试玩存档。选角顺序由 `src/campus_cast.js` 决定，存档和联机沿用原来的槽位号。改顺序时只改显示列表，保留角色槽位。

## 检查动作并导出带动画的 GLB

晴禾的关节定位在 `measurements/qinghe.json`，每单位为 2 毫米。第 3 版膝关节高度为 247.5 单位，即 49.5 厘米，髋和踝的位置保持不变。在已有全套模型的工作目录里，修改关节后可单独执行 `python tools/qinghe/concept.py "$out" qinghe` 和 `atelier_blender tools/qinghe/sculpt.py -- "$out" export qinghe`，再按上面的命令重新打包。运行 `node tools/qinghe/lap.cjs assets/campus.cast qinghe`，用输出更新 `src/campus_pose.js` 中 `campusLapFits` 的晴禾一行。用 `node tests/avatar_fit.cjs` 复核八档身高的坐姿和骑行。

步态参考米多岚 v015 的 Walk 第 38–66 帧和 Run 第 51–71 帧。校园角色用前两阶谐波近似肩臂和躯干的摆动，再按自身腿长和实际位移解算脚底接触。进入试玩后按住 Q 和方向键慢走，松开 Q 恢复常速，按住 Shift 冲刺。

以晴禾为例。第一条从打包模型采样，第二条用原始 GLB 采样，给烘焙和检查脚本使用。保留已激活的 Python 环境，`--plates` 会调用 `python` 生成动作图。

```bash
glb="$out/qinghe/qinghe.glb"
node tools/qinghe/motions.cjs assets/campus.cast "$work/packed" --key qinghe
node tools/qinghe/motions.cjs "$glb" "$work/motion" --frames lift,idle,wave,cheer,run --plates
samples="$work/motion/samples.json"
clip="$work/Qinghe-motion.glb"
python tools/qinghe/bake.py "$glb" "$samples" "$clip"
node tools/qinghe/verify.cjs "$clip" "$samples"
python tools/qinghe/board.py "$out/qinghe" "$work/board" --motion "$clip"
```

`verify.cjs` 重新加载带动画的 GLB，逐帧比对骨骼原点和世界变换矩阵。打开 `$work/board/Qinghe-proportions.html` 检查转面、比例和抬臂。带动画的 GLB 仅供审片，游戏仍按实时动作驱动原骨架。

若需快速检查衣物接触，可另做稀疏采样。`samples.contacts.json` 只覆盖脚本指定部位和采样帧。需要逐帧复核时，在采样命令末尾加 `--frames all`。目前衣物脚本支持晴禾、夏橙、桃桃、林越各自的检查项。

```bash
node tools/qinghe/motions.cjs "$glb" "$work/sparse"
atelier_blender tools/qinghe/check_cloth.py -- "$glb" "$work/sparse/samples.json"
```

完整的 11 段动作审片可对每位学生单独运行以下命令。米多岚使用上游独立骨架和 7 段原始动作，游戏里的持物与骑行适配见 `src/midolan_motion.js`。

```bash
key=qinghe
glb="$out/$key/$key.glb"
sample="$work/motion-$key"
node tools/qinghe/motions.cjs "$glb" "$sample" --frames all
python tools/qinghe/bake.py "$glb" "$sample/samples.json" "$sample/$key.glb" \
  --clips idle,lift,wave,cheer,walk,run,bike,sit,crouch,heart,photo
node tools/qinghe/verify.cjs "$sample/$key.glb" "$sample/samples.json"
```

## 许可

DUT 原创内容按[非商业许可](../../LICENSE)使用。分享时保留署名、许可、修改说明与[第三方声明](../../THIRD_PARTY_NOTICES.md)。[Midolan Atelier Skills](https://github.com/Asakitan/midolan-atelier-skills/tree/9b42fa92c4f9b9d37085e1571093045f18bfaf44) 采用带排除条款的 [MIT + No Capture](../xiyu/ATELIER-LICENSE.txt)（Copyright (c) 2026 Asakitan · `LicenseRef-MITNC-1.1`）。使用和分发前核对其第 1、2 节，保留完整许可、署名和 SPDX 标识。另见 [meshoptimizer 许可](MESHOPT-LICENSE.txt)。
