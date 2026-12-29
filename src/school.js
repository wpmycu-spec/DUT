// Short, local courses. Each has a worked example, a classroom question and
// variations in the library or exam. Rewards are tied to the current term.
const syllabus=[
 ['材料力学','周一　08∶00','one','一张课桌能撑几本书？','把桌板看作等截面简支梁，忽略自重。跨中竖直向下的集中力 P 对称地分给两端，每个支座承受 P/2。最大弯矩在跨中，为 PL/4。只考虑线弹性小变形时，跨中挠度大小为 PL³/(48EI)。','力 × 长度　→　弯矩',[
  ['跨度 4 m 的简支梁只在跨中受 2 kN 竖直向下的集中力，最大弯矩为多少？',['2 kN·m','4 kN·m','8 kN·m'],0,'每端反力为 1 kN，乘 2 m 力臂就是 2 kN·m。'],
  ['等截面简支梁只受跨中竖直集中力。保持力的大小和弯曲刚度 EI 不变，跨度加倍时跨中挠度变为几倍？',['2 倍','4 倍','8 倍'],2,'挠度与跨度的三次方成正比，2³ = 8。'],
  ['简支梁自重不计，跨中放一个重 6 kN 的砝码，左支座反力是多少？',['1.5 kN','3 kN','6 kN'],1,'两端共同承担 6 kN，关于跨中对称，左支座承受一半。']]],
 ['理论力学','周二　10∶10','two','骑车上西山，为什么越骑越累？','忽略阻力，骑车匀速上坡时，驱动力要平衡重力沿坡向下的分量 mg sin θ。升高 h，重力势能增加 mgh。相同高度差下，缓坡更省力，路也更长。','重力势能的变化　ΔE = mgh',[
  ['单车和人总质量 70 kg，爬高 10 m。取 g = 10 m/s²，势能增加多少？',['700 J','7 000 J','70 000 J'],1,'70 × 10 × 10 = 7 000 J。你还得额外克服滚动阻力。'],
  ['从同一起点到同一终点，沿缓坡绕远，重力做功如何变化？',['不变','变大','变小'],0,'重力是保守力，功只由起终点的高度差决定。'],
  ['忽略阻力，坡角增大到 30°，匀速所需沿坡驱动力为多少？',['mg','0','0.5 mg'],2,'沿坡分力为 mg sin 30° = 0.5 mg。']]],
 ['高等数学','周三　13∶30','z1','一圈操场的距离','位移要算方向，路程只管走了多远。速度向量的模叫速率。把时间切成小段，累加“速率 × 时间”，就得到路程。对速率做定积分，就是这个极限。','路程　s = ∫ |v(t)| dt',[
  ['沿跑道回到起点，跑了 400 米。位移的大小是多少？',['400 m','200 m','0 m'],2,'回到了原点，位移为零。跑过的路程依然是 400 米。'],
  ['速率 v(t) = 2t m/s，t 从 0 到 3 秒，路程为多少？',['9 m','6 m','3 m'],0,'对 2t 积分得 t²，把上下限代入得到 9 m。'],
  ['跑完 400 m 用时 100 s，平均速率是多少？',['0 m/s','4 m/s','400 m/s'],1,'平均速率等于总路程除以总时间。']]],
 ['船舶静力学','周四　08∶00','z2','湖上的天鹅','完全静止的水中，物体受到的浮力等于它排开液体的重量。漂浮时浮力等于重力。海水密度比淡水大，同一艘船在海水里吃水更浅。','浮力　F = ρgV，V 为排水体积',[
  ['一艘船从淡水驶入密度更大的海水，载重不变时排水体积如何变化？',['减小','不变','增大'],0,'质量不变，排水的质量也不变。液体密度越大，所需体积越小。'],
  ['一只静静漂在湖面的 10 kg 天鹅排开多少淡水？',['1 kg','5 kg','10 kg'],2,'漂浮平衡时，排开的水和天鹅一样重。'],
  ['漂浮的船多装 200 kg 物品且仍安全漂浮，排水质量增加多少？',['100 kg','200 kg','取决于船长'],1,'多承受的重力须由新增浮力平衡。']]],
 ['摄影与光学','周五　10∶10','one','水面为什么有两座图书馆？','平静水面会产生镜面反射。入射角与反射角均从法线量起，大小相同。波纹改变局部法线，原本相邻的光线被分散，楼的倒影也就碎了。','镜面反射　入射角 = 反射角',[
  ['光线与水平水面成 30°，反射角是多少？',['30°','60°','90°'],1,'角度从法线量起，因此是 90° − 30° = 60°。'],
  ['湖面起风后，哪一项会直接使楼的倒影破碎？',['楼变矮了','光速变慢了','局部法线方向不同'],2,'每一小片水面仍遵循反射定律，方向却不再一致。'],
  ['入射角从 20° 增加到 35°，反射角增加了多少？',['15°','35°','55°'],0,'反射角始终与对应的入射角相等。']]],
 ['建筑与尺度','周五　15∶30','two','画一张手掌大的校区图','图纸比例尺用图上长度除以实际长度。同一比例下，面积按长度比例的平方变化。量图纸时，记得先把毫米、厘米和米换成同一种单位。','1∶100　→　图上 1 cm 对应实地 1 m',[
  ['在 1∶500 的图上，20 米长的路应画多长？',['40 cm','1 cm','4 cm'],2,'20 m = 2 000 cm，除以 500 得到 4 cm。'],
  ['模型长、宽都缩小为原来的 1/10，占地面积变为原来的多少？',['1/100','1/10','1/20'],0,'面积有两个长度量，因此是 (1/10)²。'],
  ['在 1∶100 的图上，30 毫米代表的真实高度为多少？',['30 m','3 m','0.3 m'],1,'30 × 100 毫米 = 3 米。']]]
];
// Stable core ids 0–5 keep older schedules and class credits valid.
syllabus.push(
 ['结构力学','周一　13∶30','grad','桥上的三角形在忙什么？','把小桁架看成直杆用理想铰连接，荷载只作用在节点，忽略杆重。每根杆两端只受沿杆轴的力。把节点单独画出来，让水平力和竖直力各自平衡，就能判断哪根受拉、哪根受压。','节点平衡　合力为零',[
  ['三角桁架顶点有 2 kN 向下的力。两根对称斜杆各与水平成 30°，每根斜杆受什么力？',['受拉 1 kN','受压 1 kN','受压 2 kN'],2,'两杆都要向上顶住节点。每根竖直分力为 1 kN，除以 sin 30° 得到 2 kN。'],
  ['平面内有四根直杆首尾相铰，围成一个矩形。怎样避免它剪切成平行四边形？',['加一根对角杆','把矩形涂红','给四角加质量'],0,'对角杆锁定一条对角线的长度，矩形分成两个几何不变的三角形。'],
  ['理想铰接桁架只在节点受力。单独取一根轴力不为零、忽略自重的直杆。平衡时两端力必然满足以下哪项？',['互相垂直','等大反向且共线','大小随杆长变化'],1,'取一端的力矩必须为零，另一端力的作用线就得通过它。再用力的平衡确定大小和方向。']]],
 ['振动力学','周三　10∶10','z1','弹簧上换一个砝码','把竖向弹簧和小砝码当作一个自由度的系统。在静平衡处量位移，忽略阻尼。刚度 k 越大，恢复力越强。质量 m 越大，改变速度就越困难。','周期　T = 2π √(m/k)',[
  ['砝码质量加到原来的 4 倍，弹簧不变。自由振动周期变为几倍？',['4 倍','2 倍','1/2 倍'],1,'周期与质量的平方根成正比，质量变成四倍，周期变成两倍。'],
  ['实验台在 5 秒内恰好振动 20 个完整周期，频率是多少？',['0.25 Hz','5 Hz','4 Hz'],2,'频率是每秒的周期数，20 ÷ 5 = 4 Hz。每个周期用 0.25 秒。'],
  ['同一砝码换成刚度更大的弹簧，系统的固有频率怎样变化？',['增大','减小','不变'],0,'周期随刚度增大而缩短，频率是周期的倒数，因此上升。']]],
 ['流体力学','周四　15∶30','z2','水管收窄的一段','一根管道里水流稳定，水的密度近似不变，也没有分流或渗漏。每秒流过不同截面的水体积相同。截面越小，截面平均流速越大。','体积流量　Q = A v',[
  ['一根不分流、不漏水的管道内水流稳定。在截面积减半的管段，截面平均流速变为几倍？',['2 倍','1/2 倍','4 倍'],0,'体积流量不变。面积减半，流速就必须加倍。'],
  ['水管直径减半，流量保持不变。截面平均流速变为几倍？',['2 倍','4 倍','8 倍'],1,'圆面积正比于直径的平方，直径减半后面积只有四分之一。'],
  ['渠道过水面积为 0.2 平方米，平均流速为 1.5 m/s。每秒流过多少水？',['0.13 立方米','3 立方米','0.30 立方米'],2,'体积流量等于面积乘平均流速，0.2 × 1.5 = 0.30 立方米每秒。']]]
);

// A change of setting, a quantitative problem and a few traps worth discussing.
// Questions are shared across the lesson, the library and the final.
const courseDrills=[
 [
  ['简支梁只受跨中竖直力。将 20 × 80 mm 的矩形截面转过 90°，竖直高度从 80 降到 20 mm。其他条件不变，只计线弹性弯曲，跨中挠度变为几倍？',['1/16 倍','4 倍','16 倍'],2,'惯性矩 I = 宽 × 高³ / 12。调换宽高后 I 变为 1/16，挠度变为 16 倍。'],
  ['在竖直面内弯曲的实心矩形梁，截面高度加倍，材料和宽度不变。弯曲刚度 EI 变为原来的几倍？',['8 倍','4 倍','2 倍'],0,'矩形截面的惯性矩与高度的三次方成正比。弹性模量不变，所以 EI 增至 8 倍。'],
  ['跨度 3.2 m 的简支梁只受一个 2 kN 的竖直向下集中力，作用点距左支座 0.8 m。右支座反力为多少？',['1.5 kN','0.5 kN','1.0 kN'],1,'对左支座取矩，右反力乘 3.2 等于 2 × 0.8，解得 0.5 kN。别把它和左反力弄反。'],
  ['一根等截面直杆承受 4 kN 轴向拉力，截面积 200 平方毫米。均匀正应力是多少？',['20 MPa','2 MPa','200 MPa'],0,'4 kN 等于 4 000 N。每平方毫米承受 20 N，也就是 20 MPa。'],
  ['简支梁在跨中受恒定竖直力。在线弹性范围内，只把弹性模量从 200 GPa 改为 100 GPa，跨中挠度如何变化？',['不变','减半','加倍'],2,'EI 减半，梁更容易弯。跨中挠度公式的分母里有 E，因此挠度加倍。']
 ],[
  ['上坡时把同样的 7 000 J 功从 70 秒缩短到 35 秒完成，平均功率是多少？',['100 W','200 W','245 W'],1,'平均功率等于功除以时间，7 000 ÷ 35 = 200 W。'],
  ['同一辆车在水平路面上把速度从 2 m/s 提到 4 m/s，平动动能变为原来的多少？',['2 倍','8 倍','4 倍'],2,'平动动能等于质量乘速度平方的一半。速度翻倍，动能变成四倍。'],
  ['推门时沿垂直门面的方向用力 10 N，手离门轴 0.8 m。对门轴的力矩大小是多少？',['8 N·m','12.5 N·m','80 N·m'],0,'作用线到门轴的垂直距离为 0.8 m。力矩大小为 10 × 0.8 = 8 N·m。'],
  ['匀速绕半径 20 m 的圆弯骑行，速率为 4 m/s。向心加速度多大？',['0','0.8 m/s²','5 m/s²'],1,'速率不变，速度方向仍在变化。向心加速度为速度平方除以半径，即 16 ÷ 20。'],
  ['质量 60 kg 的同学站在电梯里。电梯竖直向上加速，地板给人的支持力与重力相比如何？',['更小','相等','更大'],2,'人的合力向上，支持力减去重力等于质量乘向上的加速度。']
 ],[
  ['跑步前 4 秒速率从零线性增加到 6 m/s。速率图下三角形的面积是多少路程？',['24 m','12 m','6 m'],1,'三角形面积为 4 × 6 ÷ 2 = 12。秒乘米每秒，单位回到米。'],
  ['水瓶的进水流量恒为每秒 0.25 升。10 秒内进了多少水？',['2.5 升','25 升','0.025 升'],0,'恒定流量的积分是流量乘时间，0.25 × 10 = 2.5 升。'],
  ['沿直路的位置函数为 x(t) = 3t² 米，t 以秒计。第 2 秒末的瞬时速度是多少？',['6 m/s','3 m/s','12 m/s'],2,'对位置求导得 6t。代入 t = 2 得 12 m/s，此处不能直接用总位移除以总时间。'],
  ['沿直路先向东 80 m，再向西 30 m。规定向东为正，速度对时间的积分是多少？',['110 m','50 m','−50 m'],1,'带方向的速度积分给出位移。向东的 80 加上向西的 −30，结果为正 50 m。'],
  ['花坛半径从 2 m 稍微增大。在半径恰为 2 m 时，圆面积对半径的变化率是多少？',['4π m','2π m','π m'],0,'面积 πr² 对 r 求导得 2πr，再代入 r = 2 m。变化率的单位是平方米除以米。']
 ],[
  ['模型船在淡水中漂浮，排水体积为 0.012 立方米。淡水密度取每立方米 1 000 kg，船的总质量是多少？',['120 kg','12 kg','1.2 kg'],1,'漂浮平衡时总质量等于排水质量，1 000 × 0.012 = 12 kg。'],
  ['一个密闭刚性小球完全浸没在均匀静水中。把它再向下移动一米，浮力怎样变化？',['变大','变小','不变'],2,'球的排水体积和液体密度都不变。上下表面压强都增加，合浮力保持不变。'],
  ['一艘直壁方箱船的水线面积恒为 5 平方米。装上 100 kg 货物后仍保持平浮。淡水密度取 1 000 kg/m³，吃水增加多少？',['2 cm','20 cm','0.2 cm'],0,'增排 0.1 立方米淡水，除以水线面积 5 平方米得 0.02 m，即 2 cm。'],
  ['一块匀质木块在淡水中漂浮，自身体积有 60% 浸没。木块密度约为水密度的几倍？',['1.6 倍','0.6 倍','0.4 倍'],1,'木块质量等于排水质量。两边除以木块总体积，可得平均密度是水密度的 60%。'],
  ['湖上模型船漂浮不动，忽略风和系缆。要使它没有转动趋势，重力与浮力的作用线应怎样？',['互相垂直','横向相距最远','落在同一竖线上'],2,'只有两个力且整体静止，两力需要等大、反向、共线，否则会产生力偶。']
 ],[
  ['入射光线恰好垂直射向平静湖面，反射光线会怎样走？',['沿原路返回','沿着湖面走','向任意方向散开'],0,'沿法线入射时，入射角和反射角都是零。'],
  ['同学举着相机，镜头离平静水面 1.6 m。按平面镜模型，镜头的虚像离水面多远？',['0.8 m','1.6 m','3.2 m'],1,'物和虚像到平面镜的距离相等。3.2 m 是镜头和虚像间的距离。'],
  ['相机接收到水面镜面反射的光。入射角为 40°。从反射点看，通往光源和通往相机的两条射线夹角是多少？',['20°','40°','80°'],2,'法线处在两条光线之间，两边各 40°，合起来是 80°。'],
  ['在相同照度、光圈和感光度下，快门时间从 1/100 秒缩短到 1/200 秒，入射总光量如何变化？',['减半','翻倍','保持不变'],0,'光通量不变，累计光量与曝光时间成正比。运动物体留下的拖影也通常更短。'],
  ['用同一台定焦相机拍照，快门从 1/60 秒改成 1/240 秒。物体在画面中匀速运动，拖影长度约为原来的多少？',['1/2','1/4','4 倍'],1,'曝光时间变为四分之一，像面移动速度不变，移动距离也就变为四分之一。']
 ],[
  ['图上两楼相距 8 cm，实地水平距离 80 m。比例尺是多少？',['1∶10','1∶100','1∶1 000'],2,'80 米等于 8 000 厘米。8 比 8 000 约成 1 比 1 000。'],
  ['同一条路先按 1∶500，再按 1∶250 绘制。后一张图上的路有多长？',['原来的一半','原来的两倍','一样长'],1,'分母从 500 减到 250。同一实际长度对应的图上长度变成原来的两倍。'],
  ['一段坡道的水平投影长 20 m，升高 1 m。按高差与水平距离之比计算，坡度是多少？',['5%','20%','1%'],0,'1 ÷ 20 = 0.05，即 5%。这里用水平距离，坡面实际长度略大。'],
  ['一个模型在三个方向上都缩小到原来的 1/5。体积变为原来的多少？',['1/5','1/25','1/125'],2,'三个相互垂直的长度都变成 1/5，体积比例就是 1/5 的三次方。'],
  ['模型台阶连续 12 次升高，每次 15 cm，总高差是多少？',['1.8 m','0.18 m','18 m'],0,'累计高差 12 × 15 = 180 cm。最后记得把厘米换成米。']
 ],[
  ['一根两端铰接的水平直杆，只有两端沿轴线向外拉它，每端 3 kN。杆的轴力大小是多少？',['6 kN','3 kN','0 kN'],1,'从中间切开只看左半段，切口处用 3 kN 就能使左半段平衡。'],
  ['对称双斜杆顶点承受同样的竖向力。杆与水平面的夹角从 30° 增至 60°，每根斜杆的轴力大小如何变化？',['变小','不变','变大'],0,'两杆的竖直分力之和固定。角度加大后，相同轴力能贡献更大的竖直分力，所以需要的轴力变小。'],
  ['没有外荷载也没有支座的一个节点，只接了两根不共线的杆件。该工况下它们的轴力如何？',['都受压','一拉一压','都为零'],2,'两个非零且不共线的力无法独自平衡，这两根杆在此工况下均是零杆。'],
  ['跨度 6 m 的简支梁只受一个 3 kN 的竖直向下集中力，作用点距左支座 2 m。左支座反力是多少？',['2 kN','1 kN','3 kN'],0,'对右端取矩，左反力乘 6 等于 3 × 4，解得 2 kN。'],
  ['四根相同的细长杆组成两座小支架。如果某根杆受压，除材料强度外还尤其要留意什么？',['颜色深浅','整体屈曲','材料是否透明'],1,'细长压杆可能在材料屈服前就失去直线平衡状态。受压时要另外检查稳定性。']
 ],[
  ['弹簧振子做无阻尼自由振动。每次经过静平衡位置时，速度大小如何？',['最大','为零','等于振幅'],0,'此时相对平衡位置的势能最小，动能最大，所以速度大小也最大。'],
  ['周期为 0.5 秒的振子在 6 秒内能完成多少次振动？',['3 次','6 次','12 次'],2,'用总时间除以周期，6 ÷ 0.5 = 12。'],
  ['水平理想弹簧振子在平衡位置时弹簧恰为原长。把振幅减半，最大弹性势能变为原来的多少？',['1/2','1/4','2 倍'],1,'从平衡位置计，势能为 kx² / 2。在最大位移处把 x 减半，势能就只有四分之一。'],
  ['实验台上两根刚度相同的弹簧并联支撑同一砝码，两根伸长量相同，等效刚度是单根的多少？',['2 倍','1/2 倍','不变'],0,'同一位移下两根弹簧分担的力相加，等效刚度为 k + k。'],
  ['受到周期性外力的小阻尼系统，在哪种情况下更要警惕共振？',['频率远低于固有频率','频率远高于固有频率','频率接近固有频率'],2,'小阻尼时，驱动频率接近固有频率会使稳态振幅明显增加。']
 ],[
  ['水管每秒输送 0.01 立方米的水，内截面积为 0.005 平方米。平均流速是多少？',['0.5 m/s','2 m/s','5 m/s'],1,'平均流速为体积流量除以面积，0.01 ÷ 0.005 = 2 m/s。'],
  ['水箱 30 秒接到 90 升水，平均体积流量是多少？',['3 升/秒','30 升/秒','0.33 升/秒'],0,'单位时间流入的体积为 90 ÷ 30 = 3 升每秒。'],
  ['水平管中稳定流动的水经过一段收缩管，忽略能量损失。管径变小处的静压怎样变化？',['升高','不变','降低'],2,'连续性要求流速增加。沿同一流线用伯努利方程，动压增加时，静压就相应降低。'],
  ['一根水管分出两条支管，入口流量为 8 升每秒。一支分得 3 升每秒，另一支是多少？稳态且不漏水。',['11 升每秒','5 升每秒','24 升每秒'],1,'入口体积流量等于两个出口之和。8 − 3 = 5 升每秒。'],
  ['在静止淡水中向下潜 2 m。水密度取每立方米 1 000 kg，g 取 10 m/s²，压强增加多少？',['20 kPa','2 kPa','200 kPa'],0,'静压增量为密度、重力加速度和深度增加量的乘积。20 000 Pa 等于 20 kPa。']
 ]
];
courseDrills.forEach((items,i)=>syllabus[i][6].push(...items));

const readingPlaces=['read','lingread','future'],foodPlaces=['westfood','westfood2','five','five2','five3','canteen','seven','shuiyi'];
const dishes=[
 ['锅包肉','听见酥壳咔嚓那一声，写了一上午的程序突然通了。','甜酸'],
 ['鲅鱼水饺','蘸一点醋，窗外吹来的风里好像有了海味。','鲜香'],
 ['土豆炖豆角','土豆在汤里化开了。最后两口必须拌饭。','家常'],
 ['鸡排拌饭','阿姨举起勺子问了三次，你终于说出口了，多来点酱！','酥脆'],
 ['大连焖子','蒜水、麻酱和两面焦黄的焖子。先别急着吹，烫。','蒜香'],
 ['地三鲜','土豆、茄子和青椒，今天的三人小组全员到齐。','咸鲜'],
 ['铁板炒饭','听到铁板滋啦一响，隔壁桌都悄悄看你。','焦香'],
 ['酸菜肉丝面','面捞完了，你又端起碗把汤喝完了。','酸爽'],
 ['西红柿炒蛋','这份究竟该放糖还是盐？一场宿舍辩论即将开始。','家常'],
 ['冷面加蛋','咬一口冰凉的梨片，酷暑里的书阳路也没那么长了。','清凉'],
 ['麻辣烫','挑之前只想吃一点，秤上出现了一个受力分析大题。','麻辣'],
 ['饺子双拼','你和室友对半分，直到最后也没分出哪边是你的。','惊喜']
];
let planDraft=null,quizSession=null,lunch=null;
function sectionTop(label,title,action=''){return `<div class="spread page-heading"><div><small>${esc(label)}</small><h2>${esc(title)}</h2></div>${action}</div>`}
function schoolHeader(){
 const s=curriculumStatus();
 const label=s.ready&&!s.graduated?'去确认毕业':'培养方案';
 return `<div class="scoreboard"><div class="spread"><div><span>第 ${profile.term} 学期　·　${esc(profile.major||'自由选课')}</span><h3>${s.earned} <small>/ ${s.required} 学分</small></h3></div>${btn('page',label,'learn','gilded small','curriculum')}</div>
 ${textMeter(s.earned,s.required)}<div class="spread"><small>${esc(curriculumSummary(s))}</small><small>${profile.kp} 学识点</small></div></div>`
}
// The same drafting primitives serve the chalkboard and the laboratory.
// Fixed viewBoxes and ordinary SVG text avoid font icons or external media.
const schoolChalk='#f5efd9',schoolTeal='#84dbbd',schoolGold='#ffcf80';
function studyTrace(d,ink=schoolChalk,width=2,fill='none',dashed=false){
 return '<path d="'+d+'" stroke="'+ink+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round" fill="'+fill+'"'+(dashed?' stroke-dasharray="5 6"':'')+'/>';
}
function studyLabel(x,y,s,ink=schoolChalk,size=14,anchor='middle'){
 return '<text x="'+x+'" y="'+y+'" fill="'+ink+'" text-anchor="'+anchor+'" font-size="'+size+'">'+esc(s)+'</text>';
}
function studyArrow(x,y,u,v,color=schoolGold){
 const a=Math.atan2(v-y,u-x),dx=7*Math.cos(a),dy=7*Math.sin(a);
 return studyTrace('M'+x+' '+y+'L'+u+' '+v+'l'+(-dx+dy*.51)+' '+(-dy-dx*.51)+'M'+u+' '+v+'l'+(-dx-dy*.51)+' '+(-dy+dx*.51),color,2.3);
}
function studySVG(label,ink,w=304,h=136){
 return '<svg class="study-plot" role="img" aria-label="'+esc(label)+'" viewBox="0 0 '+w+' '+h+'">'+ink+'</svg>';
}
function classDrawing(i,variant=false){
 const path=studyTrace,arrow=studyArrow,label=studyLabel,g=schoolGold,m=schoolTeal,c=schoolChalk;
 const dot=(x,y,r=4,color=c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+color+'"/>';
 const support=(x,y,roller=false)=>path('M'+x+' '+y+'l-9 12h18zM'+(x-14)+' '+(y+(roller?19:14))+'h28',c,1.6)+
  (roller?dot(x-4,y+15.5,2.2)+dot(x+4,y+15.5,2.2):'');
 const v=!!variant;
 let s='',caption='',toggle='';
 switch(i){
 case 0:{
  const y=v?95:80,half=(65+y)/2,force=v?48:24;
  s=path('M38 63H266',c,4)+support(38,65)+support(266,65,true)+
   path('M38 65 C76 '+half+' 114 '+y+' 152 '+y+' S228 '+half+' 266 65',m,2.8)+
   arrow(152,56-force,152,56)+label(166,49-force*.44,v?'2 kN':'1 kN',g,15,'start')+
   arrow(21,69+force/2,21,69,m)+arrow(283,69+force/2,283,69,m)+
   label(46,118,v?'1.0 kN':'0.5 kN',m)+label(258,118,v?'1.0 kN':'0.5 kN',m)+label(152,118,'L = 3.20 m');
  caption='实验室同款梁，跨中挠度 '+(v?'8.0':'4.0')+' mm。变形示意放大。';
  toggle=v?'减到 1 kN':'加到 2 kN';break;
 }
 case 1:{
  const x=v?146:28,slope=72/(272-x),end=15+(v?112:56)/Math.hypot(1,slope);
  s=path('M28 106H272V34',m,1.5,'none',true)+path('M'+x+' 106L272 34',c,3)+
   label(251,86,'6 m',m)+label((272+x)/2,128,v?'坡长 30 m':'坡长 60 m')+
   arrow(x+15,97-15*slope,x+end,97-end*slope)+label(108,30,v?'140 N':'70 N',g,18)+
   path('M272 34h13V10l14 6-14 6',c,1.7);
  caption='人车共 70 kg，取 g = 10 m/s²。图中坡度放大，两条路克服重力做功均为 4200 J。';
  toggle=v?'走缓坡':'抄近道';break;
 }
 case 2:{
  const y=v?64:20;
  s=path('M42 107V'+(v?64:107)+'L254 '+y+'V107Z',m,1.4,'#84dbbd32')+
   path('M42 '+(v?64:107)+'L254 '+y,g,3)+arrow(42,107,285,107,c)+arrow(42,108,42,7,c)+
   label(54,15,'v (m/s)',c,13,'start')+label(25,y+4,v?'3':'6',g)+label(254,126,'3 s')+label(32,126,'0')+
   path('M42 '+y+'H254',m,1.1,'none',true)+label(168,91,'9 m',m,16);
  caption=v?'匀速跑三秒，矩形的面积仍是 9 m。':'从静止加速到 6 m/s，三角形的面积为 9 m。';
  toggle=v?'改成加速跑':'改成匀速跑';break;
 }
 case 3:{
  const y=v?60:52;
  s=path('M13 81H291V122H13Z','none',0,'#84dbbd20')+
   path('M48 '+y+'h208v45H48z',c,2.4,'#345c55')+
   path('M113 '+y+'v-20h74v20m-53-20v-12h32v12',c)+
   (v?path('M78 59V40h29v19M198 59V40h29v19',g,2,'#ffcf8020'):'')+
   path('M12 81H292',m,2.5)+arrow(38,v?49:59,38,79)+arrow(38,v?113:103,38,83,m)+
   label(152,127,v?'排水 18 kg':'排水 12 kg',m,15);
  caption='直壁模型船漂浮在淡水里，当前排水体积 '+(v?18:12)+' 升。';
  toggle=v?'卸下 6 kg':'多装 6 kg';break;
 }
 case 4:{
  const a=(v?60:30)*Math.PI/180,x=v?36:16,y=104-96*Math.cos(a);
  const dx=96*Math.sin(a),rx=28*Math.sin(a),ry=28*Math.cos(a);
  s=path('M15 104H289M70 113h67m37 0h52M30 124h60m107-1h78',m,2)+
   path('M152 9V104',c,1.6,'none',true)+label(160,15,'法线',c,12,'start')+
   arrow(152-dx,y,152,104)+arrow(152,104,152+dx,y)+
   path('M'+(152-rx)+' '+(104-ry)+' A28 28 0 0 1 '+(152+rx)+' '+(104-ry),g,1.4)+
   label(152-x,v?56:37,v?'60°':'30°',g,13)+label(152+x,v?56:37,v?'60°':'30°',g,13);
  caption='同一束光与水面夹角为 '+(v?30:60)+'°，与法线夹角为 '+(v?60:30)+'°。';
  toggle=v?'靠近法线':'远离法线';break;
 }
 case 5:{
  const w=v?102:204,h=v?46:92,x=152-w/2,y=57-h/2;
  s=path('M'+x+' '+y+'h'+w+'v'+h+'h-'+w+'z',m,1.5,'#84dbbd16')+
   path('M'+(x+w*.1)+' '+(y+h*.2)+'h'+w*.8+'v'+h*.6+'H'+(x+w*.1)+'Z',c)+
   path('M'+x+' 115h'+w+'M'+x+' 110v10M'+(x+w)+' 110v10',g)+
   label(152,62,v?'1∶1 000':'1∶500')+label(152,132,v?'3 cm':'6 cm',g);
  caption='同一块长 30 m 的场地。比例尺分母加倍，图上长度减半。';
  toggle=v?'改为 1∶500':'改为 1∶1 000';break;
 }
 case 6:{
  const x=v?96:55,y=44,angle=(v?45:30)*Math.PI/180;
  s=path('M'+x+' 100L152 '+y+'L'+(304-x)+' 100',g,3)+path('M'+x+' 100H'+(304-x),m,3)+
   support(x,102)+support(304-x,102,true)+dot(x,100)+dot(304-x,100)+dot(152,y)+
   arrow(152,7,152,36)+label(164,20,'2 kN',g,14,'start')+path('M'+(x+19)+' 100 A19 19 0 0 0 '+(x+19*Math.cos(angle))+' '+(100-19*Math.sin(angle)),c,1.6)+
   label(x+(v?34:46),91,v?'45°':'30°')+
   label(152,127,'底杆受拉',m)+label(49,55,'压',g)+label(255,55,'压',g);
  caption='两根斜杆与水平夹角均为 '+(v?45:30)+'°，各受压约 '+(v?'1.41':'2.00')+' kN。';
  toggle=v?'拉宽底边':'缩短底边';break;
 }
 case 7:{
  let d='';
  for(let j=0;j<=100;j++)d+=(j?'L':'M')+(28+j*2.49)+' '+(65-37*Math.cos(j*.02*Math.PI*(v?2:4))).toFixed(2);
  const x=v?152.5:90.25;
  s=arrow(28,110,28,7,c)+arrow(19,65,291,65,c)+path(d,m,2.5)+
   path('M28 117H'+x+'M28 112v10M'+x+' 112v10',g)+label((x+28)*.5,133,v?'1 s':'0.5 s',g,13)+
   label(272,86,'2 s')+label(38,15,'位移',c,13,'start');
  caption='刚度不变，砝码质量为初始值的 '+(v?4:1)+' 倍。两秒内振动 '+(v?2:4)+' 次。';
  toggle=v?'取下砝码':'质量变四倍';break;
 }
 case 8:{
  const y=v?50.5:43;
  s=path('M20 33H96L169 '+y+'H281V'+(136-y)+'H169L96 103H20Z','none',0,'#84dbbd20')+
   path('M20 33H96L169 '+y+'H281M20 103H96L169 '+(136-y)+'H281',m,2.5)+
   arrow(30,68,84,68)+arrow(172,68,v?280:247.6,68)+label(57,24,'1 m/s')+
   label(221,30,v?'2 m/s':'1.4 m/s',g,16)+label(57,124,'7 cm²',m)+label(220,124,v?'3.5 cm²':'5 cm²',m);
  caption='矩形管深度不变，每秒送水 0.7 升。图中标出截面平均流速。';
  toggle=v?'放宽出口':'收窄出口';break;
 }
 }
 return {svg:studySVG(caption,s),caption,toggle};
}

// Retain the old i*3+j numbers for all pre-existing question receipts.
const classSets=[['工力基础',[0,1,6]],['凌水漫步',[2,4,5]],['海洋工程',[3,7,8]]];
const courseCodes=syllabus.map((row,i)=>row[6].map((_,j)=>j<3?i*3+j:27+i*5+j-3));
const courseIndex=new Map(courseCodes.flatMap((ids,i)=>ids.map((n,j)=>[n,[i,j]])));
const classItem=n=>{const [i,j]=courseIndex.get(n);return syllabus[i][6][j]};
const markTest=r=>r.paper.reduce((sum,n,k)=>sum+(classItem(n)[2]===r.answers[k]?1:0),0);
// A term is passed as a whole. A missed class still needs a make-up visit.
// Keep only papers that contribute new credits (at most one per subject).
// The six most recent submissions in the grade book may expire independently.
function cleanPaper(r,term){
 if(!Number.isInteger(r?.term)||r.term<1||r.term>term||
    !Array.isArray(r.paper)||r.paper.length!==3||!r.paper.every(n=>courseIndex.has(n))||
    !Array.isArray(r.answers)||r.answers.length!==3||!r.answers.every(x=>Number.isInteger(x)&&x>=0&&x<3))return null;
 const ids=r.paper.map(n=>courseIndex.get(n)[0]);
 if(new Set(ids).size!==3||!Array.isArray(r.skip)||r.skip.length>3||!r.skip.every(i=>ids.includes(i)))return null;
 return {term:r.term,paper:r.paper.slice(),answers:r.answers.slice(),skip:ids.filter(i=>r.skip.includes(i))};
}
function subjectTerms(papers){
 const terms=syllabus.map(()=>0);
 for(const r of papers)for(const n of r.paper){
  const i=courseIndex.get(n)[0];
  if(!r.skip.includes(i)&&!terms[i])terms[i]=r.term;
 }
 return terms
}
function recordCredits(plan,r){
 if(r.term!==99&&plan.papers.some(p=>p.term===r.term))return [];
 const taken=subjectTerms(plan.papers);
 const ids=r.paper.map(n=>courseIndex.get(n)[0]).filter(i=>!taken[i]&&!r.skip.includes(i));
 if(ids.length)plan.papers.push(r);
 return ids
}
function readCurriculum(p,d){
 const raw=d.plan,old=!Object.hasOwn(d,'plan');
 // Preserve a recommendation earned by the previous rules, without ever
 // translating old knowledge points into fictitious course completions.
 const legacy=p.kp>=120&&(old||raw?.legacy===true);
 const plan={papers:[],date:'',legacy};
 const saved=Array.isArray(raw?.papers)?raw.papers.slice(0,syllabus.length):[];
 const recent=p.extras.school?.exams;
 if(Array.isArray(recent))saved.push(...recent.slice(0,6));
 const graded=saved.map(r=>cleanPaper(r,p.term))
  .filter(r=>r&&p.terms.includes(r.term)&&markTest(r)>=2).sort((a,b)=>a.term-b.term);
 for(const r of graded)recordCredits(plan,r);
 if(typeof raw?.date==='string'&&/^\d{4} 年 (?:[1-9]|1[0-2]) 月 (?:[1-9]|[12]\d|3[01]) 日$/.test(raw.date)&&subjectTerms(plan.papers).every(Boolean))
  plan.date=raw.date;
 return plan
}
function hasRecommendation(){return profile.plan.legacy||!!profile.plan.date}
function curriculumStatus(){
 const {date,legacy,papers}=profile.plan,terms=subjectTerms(papers);
 const courses=terms.map((term,id)=>({id,term,credits:2,selected:profile.subjects.includes(id),
  attended:profile.termDone.includes(id),skipped:profile.termSkip.includes(id)}));
 const total=courses.length,completed=terms.filter(Boolean).length;
 return {courses,total,completed,earned:2*completed,required:2*total,ready:completed===total,
  date,legacy,graduated:!!date,degree:hasRecommendation()}
}
function curriculumSummary(s=curriculumStatus()){
 if(s.graduated)return '已毕业 · 已获游戏保研资格';
 if(s.ready)return '学分已修满，去确认毕业';
 return '已修 '+s.completed+' / '+s.total+' 门'+(s.legacy?' · 原保研资格已保留':' · 还差 '+(s.required-s.earned)+' 学分')
}
function pendingSelection(first){
 const chosen=fixedCourses(),all=curriculumStatus().courses;
 const candidates=[first,...all.filter(c=>!c.term&&c.selected).map(c=>c.id),
  ...all.filter(c=>!c.term).map(c=>c.id),...profile.subjects];
 for(const i of candidates){
  if(chosen.length===3)break;
  if(Number.isInteger(i)&&syllabus[i]&&!chosen.includes(i))chosen.push(i)
 }
 return chosen
}
function finishCurriculum(){
 const s=curriculumStatus();
 if(panelKey!=='curriculum'||!s.ready||s.graduated)return;
 profile.plan.date=calendarDate();
 evaluateAwards();saveProgress();openPage('curriculum');
 toast(s.legacy?'毕业快乐！去主楼广场抛一次学士帽吧。':'毕业快乐！已获得游戏保研资格，可以保存纪念卡了。','learn',5500)
}
function creditResult(q){
 const s=curriculumStatus();
 if(!q.pass)return '';
 const earned=q.credited,missed=q.submission.skip.filter(i=>!s.courses[i].term);
 const text=earned.length?earned.map(i=>syllabus[i][0]).join('、')+'　+'+(2*earned.length)+' 学分':'这次没有新增学分。';
 const note=missed.length?'缺席的'+missed.map(i=>syllabus[i][0]).join('、')+'还需重修。':'';
 return '<section class="term-credit" role="status"><b>'+ico('check',17)+esc(text)+'</b><span>'+esc(note+curriculumSummary(s))+'</span></section>'
}
let courseOwner=null,schoolCache=null;
function schoolRecord(){
 if(!profile.extras||typeof profile.extras!=='object'||Array.isArray(profile.extras))profile.extras={};
 if(courseOwner===profile&&schoolCache===profile.extras.school)return schoolCache;
 const saved=profile.extras.school,raw=saved&&typeof saved==='object'&&!Array.isArray(saved)?saved:{};
 const only=(values,test,n)=>Array.isArray(values)?[...new Set(values.slice(0,144).filter(test))].slice(0,n):[];
 const valid=x=>Number.isInteger(x)&&courseIndex.has(x),done=only(raw.done,valid,72);
 const exams=Array.isArray(raw.exams)?raw.exams.slice(0,6).map(r=>cleanPaper(r,profile.term)).filter(Boolean):[];
 courseOwner=profile;
 schoolCache={done,missed:only(raw.missed,valid,72).filter(n=>!done.includes(n)),exams,
  tasks:only(raw.tasks,x=>Number.isInteger(x)&&x>=0&&x<3,3)};
 profile.extras.school=schoolCache;
 return schoolCache;
}
function showInSheet(selector){
 const page=dom('page'),item=page?.querySelector(selector);
 if(!item)return;
 const size=item.getBoundingClientRect(),box=page.getBoundingClientRect();
 const overflow=size.bottom-box.bottom+15;
 if(overflow>0)page.scrollTop+=min(overflow,max(0,size.top-box.top-9));
}
function courseDone(){return profile.subjects.every(i=>profile.termDone.includes(i)||profile.termSkip.includes(i))}
function scoreStrip(){
 const record=schoolRecord();
 return '<div class="study-strip">'+
  btn('courseNotes','练习册　'+record.done.length+' / '+courseIndex.size,'book','small')+
  btn('courseMissed','错题　'+record.missed.length,'restart','small','',!record.missed.length)+
  btn('gradeBook','成绩单','calendar','small')+'</div>';
}
function schoolPage(){
 const here=indoor==='class',reading=readingPlaces.includes(indoor),plan=curriculumStatus();
 let out=sectionTop(here?interiorName():'课表　/　成长记录',here?'今天上什么课':'我的学业',btn('elect','选课','calendar','hollow small'))+schoolHeader()+scoreStrip();
 const swap=plan.courses.some(c=>c.term&&c.selected&&!c.attended&&!c.skipped)&&plan.courses.some(c=>!c.term&&!c.selected);
 out+='<div class="spread wrap chapter"><h3>本学期课程</h3>'+
  (swap?btn('planElect','优先选未修','calendar','primary small'):'<small>'+(here?'可跨教学楼听课':'到任一教室即可上课')+'</small>')+'</div>';
 if(swap)out+='<p class="muted">上学期的课还在课表里。重听能加学识点，不能再拿学分。点名前可换课。</p>';
 for(const i of profile.subjects){
  const [name,when,spot,subject]=syllabus[i],done=profile.termDone.includes(i),skipped=profile.termSkip.includes(i);
  const repeat=!!plan.courses[i].term;
  out+='<article class="noteline spread term-line"><div><small>'+when+'　·　'+stop(spot).name+'</small><h4>'+name+
   (plan.courses[i].term?' <em>已修完</em>':'')+(done?' <em>已签到</em>':skipped?' <em class="missed">缺席</em>':'')+'</h4><p>'+subject+'</p></div><div class="row wrap end">'+
   (here&&!done&&!skipped?btn('skipLesson','逃课','','hollow small',i):'')+
   (here?btn('beginClass',done?'复习':repeat?'重听':skipped?'补课':'签到上课',done||repeat?'book':'learn',done||repeat?'minor small':'primary small',i):btn('enterSpot','去教室','door','minor small',spot))+
   '</div></article>';
 }
 const missed=profile.subjects.filter(i=>profile.termSkip.includes(i)).length;
 out+='<div class="spread wrap chapter"><p>'+(courseDone()?
  (missed?'有 '+missed+' 门缺席，缺席的课不计学分，考前可补课。':'三门课已签到。')+'期末答对两道即可过关。':
  '每门课签到加 6 点，每道课堂题本学期首次答对加 5 点。三门课签到或缺席后即可考试，缺席可以补课。')+'</p>'+
  btn('planExam',here?'期末考试':'去教室考试','calendar','primary small','',!courseDone())+'</div>'+
  '<div class="chapter"><h3>课外时间</h3></div><div class="columns">'+[
  ['clock','同桌自习','选座、约上好友，专心学习 25 分钟。','page','focus',net.social().study?.inbox?.length?'查看邀请':'选座位'],
  ['people','一起造桥','一至四人组队，给自己的桁架桥加载。','page','bridgegame','进工作台'],
  ['book','去自习','解开一道随堂题，巩固新知识。',reading?'selfStudy':'enterSpot','bo',reading?'开始自习':'伯川图书馆'],
  ['lab','给简支梁加载',profile.labCorrect?'换材料、挪砝码，解开三道设计题。':'做一份带数据的实验报告。',indoor==='lab'?'lab':'enterSpot','lab',indoor==='lab'?'去实验台':'工程力学楼']
 ].map(([icon,title,desc,a,val,b])=>'<article class="tile"><i>'+ico(icon,22)+'</i><h4>'+title+'</h4><p>'+desc+'</p>'+btn(a,b,'arrow','minor small',val)+'</article>').join('')+'</div>';
 if(profile.records.length)out+='<div class="chapter"><h3>学识记录</h3></div>'+profile.records.map(r=>'<div class="record spread"><span><small>第 '+r.term+' 学期</small>　'+esc(r.text)+'</span><strong>+ '+r.delta+'</strong></div>').join('');
 return out;
}
const fixedCourses=()=>profile.subjects.filter(x=>profile.termDone.includes(x)||profile.termSkip.includes(x));
function electionPage(){
 const fixed=fixedCourses(),plan=curriculumStatus();
 if(!planDraft)planDraft=[...profile.subjects];
 const chosen=planDraft.length,potential=planDraft.reduce((v,i)=>v+(plan.courses[i].term?0:plan.courses[i].credits),0);
 return sectionTop('第 '+profile.term+' 学期　/　九选三','选三门喜欢的课',btn('school','返回','back','hollow small'))+
 '<div class="study-desk"><div class="row wrap class-sets"><small>试试搭配</small>'+
 classSets.map(([label],n)=>btn('classSet',label,'','minor small',n,fixed.length===3)).join('')+
 (plan.ready?'':btn('planElect','优先选未修','tasks','minor small','',fixed.length===3))+
 '</div><p class="muted">已点名的课会保留。想换课，先点已选的课程腾出位置。上课时间为游戏设定。</p>'+
 '<div class="class-options">'+syllabus.map(([name,when,s,t],i)=>{
  const selected=planDraft.includes(i),lock=fixed.includes(i);
  return '<button class="course" aria-pressed="'+selected+'" data-act="toggleCourse" data-val="'+i+'" '+(lock?'disabled':'')+'>'+
    '<span class="course-date">'+when+ico(lock?'lock':selected?'check':'plus',17)+'</span>'+
    '<span class="course-name">'+name+(plan.courses[i].term?' <em>已修完</em>':'')+'</span><span class="course-title">'+t+'</span><small>'+stop(s).name+'</small></button>';
 }).join('')+'</div><div class="spread class-accept"><div><strong>已选 '+chosen+' / 3</strong>'+
  '<small>最多新增 '+potential+' 学分'+(potential<chosen*2?' · 重听不计学分':'')+'</small></div>'+btn('applyClasses','确认选课','check','primary small','',chosen!==3)+'</div></div>';
}
const lessonHead=(line,title)=>sectionTop(line,title,btn('school','课表','calendar','hollow small'));
function courseNotebook(missedOnly=false){
 const record=schoolRecord(),inHall=readingPlaces.includes(indoor);
 const list=record.missed.map(n=>{
  const [i,j]=courseIndex.get(n);
  return '<button data-act="correctItem" data-val="'+n+'" class="practice-row"><span><small>'+syllabus[i][0]+'　·　第 '+(j+1)+' 题</small>'+
   '<b>'+classItem(n)[0]+'</b></span>'+ico('arrow',17)+'</button>';
 }).join('');
 const selected=quizSession.subject;
 const shelf=selected===undefined?'':'<div class="question-shelf"><h3>'+syllabus[selected][0]+'</h3>'+
  courseCodes[selected].map((n,k)=>{
   const pass=record.done.includes(n),wrong=record.missed.includes(n);
   return '<button class="practice-row" data-act="practiceItem" data-val="'+n+'"><span><small>第 '+(k+1)+' 题　'+
   (pass?'已答对':wrong?'待订正':'尚未作答')+'</small><b>'+classItem(n)[0]+'</b></span>'+ico(pass?'check':wrong?'restart':'arrow',17)+'</button>';
  }).join('')+'</div>';
 return lessonHead('九门课　/　'+courseIndex.size+' 道题',missedOnly?'错题本':'随身练习册')+
 '<div class="study-desk">'+(missedOnly?'':'<div class="spread wrap"><b>已答对 '+record.done.length+' 道</b>'+
  btn('courseMissed','错题本　'+record.missed.length,'restart','minor small','',!record.missed.length)+'</div>')+
 '<p class="muted">'+(missedOnly?'重新作答即可订正。答对的题会移出错题本。':'选一门课再挑题。练习和订正只更新进度。课堂答题和阅览室自习能获得学识点。')+'</p>'+
 (missedOnly?(list||'<div class="empty">没有待订正的题。下次考试前，来练习册热热身吧。</div>')+
   '<div class="row wrap chapter">'+btn('courseNotes','回练习册','book','minor small')+
   (indoor==='class'&&courseDone()?btn('finalExam','去考试','learn','primary small'):'')+'</div>':
  '<div class="study-topics">'+syllabus.map(([name],i)=>{
   const ids=courseCodes[i],success=ids.filter(n=>record.done.includes(n)).length;
   return '<button data-act="courseFilter" data-val="'+i+'" aria-pressed="'+(selected===i)+'"><b>'+name+'</b><span>'+success+' / '+ids.length+'</span>'+
    '<i>'+ids.map(n=>'<i class="'+(record.done.includes(n)?'done':record.missed.includes(n)?'wrong':'')+'"></i>').join('')+'</i></button>';
  }).join('')+'</div>'+shelf+
  '<div class="chapter spread wrap"><small>在阅览室答题也能攒学识点。</small>'+btn(inHall?'selfStudy':'enterSpot',inHall?'再读一篇':'去伯川','door','minor small','bo')+'</div>')+'</div>';
}
function examDetail(r,expanded=false){
 const score=markTest(r);
 const rows=r.paper.map((n,k)=>{
  const [i]=courseIndex.get(n),[ask,opts,answer,reason]=classItem(n),ok=answer===r.answers[k];
  return '<details class="exam-row" '+(expanded&&!ok?'open':'')+'><summary><span class="'+(ok?'ok':'miss')+'">'+ico(ok?'check':'x',16)+'</span><b>'+
   syllabus[i][0]+'</b><small>'+(r.skip.includes(i)?'缺席　':'')+(ok?'答对':'待复习')+'</small>'+ico('down',15)+'</summary><div>'+
   '<b>'+ask+'</b><p>你的选择　'+opts[r.answers[k]]+'</p>'+(!ok?'<p>正确答案　'+opts[answer]+'</p>':'')+'<p>'+reason+'</p></div></details>';
 }).join('');
 return '<article class="exam-receipt"><div class="spread"><strong>第 '+r.term+' 学期</strong><small>'+(score>=2?'通过':'未通过')+'　'+score+' / 3</small></div>'+rows+'</article>';
}
function gradeBook(){
 const record=schoolRecord(),papers=record.exams;
 return lessonHead('课堂与实验　/　游戏记录','学期成绩单')+
  '<div class="study-desk"><div class="study-stats">'+
   [[profile.attended,'课堂签到'],[profile.examPass,'期末通过'],[profile.selfStudy,'自习次数'],[record.tasks.length+' / 3','进阶实验']].map(([n,t])=>'<div><strong>'+n+'</strong><small>'+t+'</small></div>').join('')+'</div>'+
   '<p class="muted">保留最近六次交卷。展开课程可以对照当时的答案和解析。</p>'+
   (papers.length?papers.map(r=>examDetail(r)).join(''):'<div class="empty">完成一次期末考，就能在这里看到各科答卷。</div>')+
   '<div class="row wrap chapter">'+btn('courseNotes','翻练习册','book','primary small')+btn('courseMissed','订正错题','restart','minor small','',!record.missed.length)+'</div></div>';
}

function startQuestions(kind,subject){
 if(kind==='read'?!readingPlaces.includes(indoor):indoor!=='class')return;
 let list=[];
 if(kind==='exam'){
  if(!courseDone())return;
  const last=schoolRecord().exams.find(r=>r.term===profile.term);
  const first=last?courseIndex.get(last.paper[0])[1]+1:profile.term*2;
  list=profile.subjects.map((i,k)=>[i,(first+k)%8]);
 }else if(kind==='read'){
  const n=profile.studyCount;list=[[n%syllabus.length,(floor(n/syllabus.length)+1)%8]];
 }else{
  if(!profile.subjects.includes(subject))return;
  const done=profile.termDone.includes(subject);
  list=[[subject,((profile.term-1)*2+(done?1:0))%8]];
  if(!done){
   profile.termSkip=profile.termSkip.filter(x=>x!==subject);
   collect('termDone',subject);count('attended');points(6,syllabus[subject][0]+'签到')
  }
 }
 quizSession={kind,list,term:profile.term,num:0,score:0,answer:-1,answers:[],bonus:0,ended:false};
 openPage('lesson')
}
function practiceQuestion(id,correction){
 if(!courseIndex.has(id)||correction&&!schoolRecord().missed.includes(id))return;
 const backToClass=correction&&(quizSession?.kind==='class'||quizSession?.backToClass===true);
 quizSession={kind:correction?'correct':'practice',backToClass,list:[courseIndex.get(id)],term:profile.term,num:0,score:0,answer:-1,answers:[],bonus:0,ended:false};
 openPage('lesson');
}
function classBoard(i,variant=false){
 const [,,,title,explain,formula]=syllabus[i],d=classDrawing(i,variant);
 return '<div class="lesson-board"><section><small>'+title+'</small><p>'+explain+'</p><strong>'+formula+'</strong></section><figure>'+
  d.svg+'<figcaption>'+d.caption+'</figcaption>'+btn('classDiagram',d.toggle,'restart','quiet small')+'</figure></div>';
}
function lessonPage(){
 const q=quizSession;if(!q)return schoolPage();
 if(q.kind==='notes'||q.kind==='missed')return courseNotebook(q.kind==='missed');
 if(q.kind==='grades')return gradeBook();
 const exam=q.kind==='exam',read=q.kind==='read',redo=q.kind==='correct',practice=q.kind==='practice';
 const kind=exam?'期末考试':read?'阅览室自习':redo?'错题订正':practice?'随身练习册':'课堂练习';
 const header=lessonHead(kind+'　/　第 '+q.term+' 学期',q.ended?(q.pass?'顺利过关':'再复习一下'):syllabus[q.list[q.num][0]][0]);
 if(q.ended){
  const plan=curriculumStatus(),next=q.pass&&q.term<99;
  return header+'<div class="study-desk"><div class="test-grade"><div><small>期末成绩</small><b>'+q.score+' / 3</b></div><p>'+
    (q.pass?(q.bonus?'本次获得 '+q.bonus+' 学识点。':'本学期已记分。')+(plan.ready&&!plan.graduated?'已满足毕业条件。':next?'第 '+profile.term+' 学期开课了，可以重新选课。':'本期课程已结束。'):
     '答对两道即可通过。可以先订正，再来挑战另一组题。')+'</p></div>'+
    creditResult(q)+'<div class="row wrap chapter">'+
    btn('page',plan.ready&&!plan.graduated?'去确认毕业':'培养方案','tasks',plan.ready&&!plan.graduated?'primary small':'minor small','curriculum')+
    (next&&!plan.ready?btn('planElect','选下学期的课','learn','primary small'):!q.pass?btn('finalExam','重新考试','restart','primary small'):'')+
    (schoolRecord().missed.length?btn('courseMissed','订正错题','book','minor small'):'')+btn('close','下课','','hollow small')+'</div>'+
    examDetail(q.submission,true)+'</div>';
 }
 const [i,j]=q.list[q.num],[question,opts,correct,reason]=syllabus[i][6][j],answered=q.answer>=0,ok=q.answer===correct;
 const tag=exam?'第 '+(q.num+1)+' 题 / 3':read?'合上书试一试':redo?'再做一次':'随堂一问';
 const title=ok?(redo?'订正完成':'答对了'):(exam?'本题答错':'已放入错题本');
 const actions=exam?btn('nextQuestion',q.num===2?'交卷':'下一题','arrow','primary small'):
  read?btn('selfStudy','再学一篇','book','primary small'):
  redo&&q.backToClass?btn('school','回课表','calendar','primary small'):
  redo?btn('courseMissed','回错题本','book','primary small'):
  practice?btn('courseFilter','回本课题单','book','primary small',i):btn('school','下一门课','calendar','primary small');
 return header+'<div class="study-desk">'+(!exam?classBoard(i,q.variant):
  '<div class="test-track" aria-hidden="true">'+q.list.map((item,k)=>'<i class="'+(k<q.num?'done':k===q.num?'now':'')+'"></i>').join('')+'</div>')+
  '<article class="question lesson-test"><small>'+tag+'</small><h3>'+question+'</h3><div class="lesson-choices">'+
   opts.map((v,k)=>btn('answer','ABC'[k]+'　'+v,answered?correct===k?'check':q.answer===k?'x':'':'','option '+(answered?correct===k?'correct':q.answer===k?'wrong':'':''),k,answered)).join('')+'</div>'+
  (answered?'<div class="study-feedback"><div class="reason '+(ok?'':'try-again')+'" role="status"><h4>'+title+
    (q.bonus?'　+'+q.bonus+' 学识点':'')+'</h4><p>'+reason+'</p>'+(!exam&&(!ok||redo)?'<p>订正只更新错题本，不额外加学识点。</p>':'')+'</div>'+
    '<div class="row wrap">'+(q.gate?modulesUI.gate.link():'')+actions+(read||q.kind==='class'||q.backToClass?modulesUI.day.followUp(read?3:1):'')+
    (q.kind==='class'?btn('page','培养方案','tasks','minor small','curriculum'):'')+(!exam?(!ok?btn('correctItem',redo?'再试一次':'去订正','restart','minor small',courseCodes[i][j]):'')+btn('close',read?'结束自习':'下课','','hollow small'):'')+
    '</div></div>':'')+'</article></div>';
}
function answerLesson(n){
 const q=quizSession;if(!q?.list||q.answer>=0||q.ended||q.term!==profile.term||!Number.isInteger(n)||n<0||n>2)return;
 q.answer=n;q.answers.push(n);q.bonus=0;
 const [i,j]=q.list[q.num],id=courseCodes[i][j],correct=syllabus[i][6][j][2]===n,r=schoolRecord();
 const seen=r.done.includes(id);
 r.done=r.done.filter(k=>k!==id);r.missed=r.missed.filter(k=>k!==id);
 if(correct){
  r.done.push(id);q.score++;
  if(!seen||!['practice','correct'].includes(q.kind))count('answers');
 }else{r.missed.unshift(id);soundCue('tick')}
 if(q.kind==='read'){
  profile.studyCount++;count('selfStudy');q.bonus=correct?5:1;
  points(q.bonus,correct?'自习答对一道题':'完成一篇自习笔记');
 }else if(q.kind==='class'&&correct&&collect('questions',id)){
  q.bonus=5;points(q.bonus,'课堂答题');
 }
 if(q.kind==='class'||q.kind==='read'){
  q.gate=modulesUI.gate?.record(q.kind);
  modulesUI.day.event(q.kind,i)
 }
 saveProgress();openPage('lesson',{keep:true});showInSheet('.study-feedback')
}
function nextQuestion(){
 const q=quizSession;
 if(!q||q.kind!=='exam'||q.ended||q.answer<0||q.term!==profile.term)return;
 if(q.num<2){q.num++;q.answer=-1}
 else{
  const r=schoolRecord();
  q.ended=true;q.pass=q.score>=2;
  q.submission={term:q.term,paper:q.list.map(([i,j])=>courseCodes[i][j]),answers:q.answers.slice(),skip:fixedCourses().filter(i=>profile.termSkip.includes(i))};
  r.exams.unshift(q.submission);r.exams.length=min(6,r.exams.length);
  q.credited=q.pass?recordCredits(profile.plan,q.submission):[];
  if(q.pass&&!profile.terms.includes(profile.term)){
   profile.examPass++;
   profile.terms.push(profile.term);
   q.bonus=q.score===3?24:18;points(q.bonus,'第 '+q.term+' 学期期末考');
  }
  // An older save can already contain a receipt for this term. A passing
  // paper must still advance it without a second grant of points.
  if(q.pass){
   if(profile.term<99){profile.term++;profile.questions=[]}
   profile.termDone=[];profile.termSkip=[];planDraft=null
  }
  saveProgress()
 }
 openPage('lesson')
}

// The 3D rig always uses the dimensions engraved on the lab board. The
// separate notebook changes a *calculation*, never the displayed specimen.
const rigDefault={P:2,L:3.2,r:.5,h:80,E:200};
const rigOptions=[
 ['P','载荷 (kN)',[.5,1,1.5,2]],
 ['r','施力位置',[.25,.5,.75],['左 1/4','跨中','右 1/4']],
 ['L','跨度 (m)',[2.4,3.2,4]],
 ['h','截面高 (mm)',[80,100,120]],
 ['E','材料 (GPa)',[200,70],['钢 200','铝 70']]
];
function beamValues({P,L,r,h,E}){
 // P in kN, L in metres, I in mm^4, E in GPa. The load is at x = rL.
 // The deflection at midspan can differ from that under an eccentric load.
 const I=20*h**3/12,left=P*(1-r),right=P*r,M=P*L*r*(1-r);
 const factor=(1000*P)*(1000*L)**3/(6*1000*E*I);
 const mm=t=>{
  const x=t<=r?t:1-t,c=t<=r?1-r:r;
  return factor*c*x*(1-c*c-x*x);
 };
 return {I,left,right,M,mm,mid:mm(.5),under:mm(r),stress:1e6*M*h/(2*I)};
}
const rigTasks=[
 {name:'偏心加载',params:['r'],plot:2,
  brief:'把 2 kN 的砝码挪到合适位置，让左支座承担右支座的 3 倍。',
  ok:(p,v)=>v.left===3*v.right,
  hint:'把砝码往左挪。它到左支座的距离变小，右支座的反力也会变小。',
  why:'右反力乘 3.20 m 等于 2 kN 乘 0.80 m。左、右支座分别承担 1.50 和 0.50 kN。'},
 {name:'轻一点的梁',params:['h'],plot:0,
  brief:'宽度保持 20 mm。让跨中挠度不超过 4.20 mm，在合格钢梁中选最轻的一根。',
  ok:(p,v)=>v.mid<=4.2&&p.h===100,
  hint:'先看挠度达标没有。同一种材料、相同跨度和宽度，高度越小就越轻。',
  why:'100 mm 高时挠度约 4.10 mm，80 mm 时超限。120 mm 也达标，但比 100 mm 这根重 20%。'},
 {name:'铝梁跨多远',params:['L','h'],plot:0,setup:{E:70,L:2.4,h:80},
  brief:'改用铝梁，其他参数沿用跨中 2 kN。让跨中挠度不超过 8.00 mm，找出能跨得最远的一组。',
  ok:(p,v)=>v.mid<=8&&p.L===3.2,
  hint:'增加高度可以抵消跨度变长的影响。先试最高的截面，再逐档增加跨度。',
  why:'高度 120 mm、跨度 3.20 m 时挠度约 6.77 mm。跨到 4.00 m 时约 13.23 mm，超过限值。'}
];
function beamDiagram(p,d,plot){
 const path=studyTrace,label=studyLabel,arrow=studyArrow,g=schoolGold,t=schoolTeal,c=schoolChalk;
 const left=32,right=312,x=left+280*p.r;
 const reaction=n=>n.toFixed(Number.isInteger(n*100)?2:3);
 const triangle=u=>path('M'+u+' 46l-8 12h16z',c,1.5);
 let line=path('M32 43H312',c,4)+triangle(left)+triangle(right)+
  path('M18 61H46M298 65H326',c,1.5)+
  '<g stroke="'+c+'" fill="none"><circle cx="308" cy="61.5" r="2.5"/><circle cx="316" cy="61.5" r="2.5"/></g>'+
  arrow(x,7,x,37)+label(x+10,20,p.P+' kN',g,13,'start')+
  arrow(15,61,15,24,t)+arrow(329,61,329,24,t)+
  label(8,15,reaction(d.left),t,13,'start')+label(336,15,reaction(d.right),t,13,'end')+
  path('M32 87V76M312 87V76M32 82H112M231 82H312',c,1.3)+label(172,86,p.L.toFixed(2)+' m')+
  path('M'+x+' 46V178',t,1,'none',true);
 let note;
 if(plot===2){
  const base=138,a=base-24*d.left,b=base+24*d.right;
  line+=path('M32 '+base+'V'+a+'H'+x+'V'+b+'H312V'+base,g,2.3,'#f3bc6623')+
   path('M24 138H320',c,1.2)+label((left+x)/2,a-7,'+'+reaction(d.left),g,13)+label((right+x)/2,b+15,'−'+reaction(d.right),g,13);
  note='剪力图 (kN) · 左侧为正，砝码处向下跳 '+p.P+' kN。';
 }else if(plot===1){
  const y=171-d.M*28;
  line+=path('M32 171H312',c,1.3)+path('M32 171L'+x+' '+y+'L312 171',g,2.6,'#f3bc6623')+
   label(x,y-8,d.M.toFixed(2),g,14);
  note='弯矩图 (kN·m) · 下缘受拉取正，荷载处弯矩最大。';
 }else{
  // Reduce the display scale for especially flexible beams. Labels stay in mm.
  const gain=min(4.4,48/d.mid),y=112+d.mid*gain;
  let curve='M32 112';
  for(let i=1;i<=56;i++)curve+='L'+(left+5*i)+' '+(112+d.mm(i/56)*gain).toFixed(2);
  line+=path('M32 112H312',c,1.3,'none',true)+path(curve,g,2.5,'#f3bc6623')+
   path('M172 112V'+y,c,1.4)+'<circle cx="172" cy="'+y+'" r="3" fill="'+g+'"/>'+
   label(172,y+18,d.mid.toFixed(2)+' mm',g,14);
  note='挠曲线示意 · 变形放大显示，标记的是跨中挠度。';
 }
 return '<figure>'+studySVG('左、右支座反力为 '+d.left.toFixed(3)+' 和 '+d.right.toFixed(3)+' 千牛。'+note,line,344,196)+
  '<figcaption>'+note+'</figcaption></figure>';
}
function beamStudy(m){
 const w=m.work,p=w.p,d=beamValues(p),compare=w.pin&&beamValues(w.pin),task=rigTasks[w.step];
 const tabs=['自由试算',...rigTasks.map(a=>a.name)],completed=schoolRecord().tasks;
 const options=rigOptions.map(([code,name,values,display])=>{
  const locked=task&&!task.params.includes(code);
  return '<div class="beam-param"><span>'+name+'</span><div>'+
   values.map((v,i)=>'<button data-act="rigParam" data-val="'+code+'/'+i+'" aria-pressed="'+(p[code]===v)+'" '+(locked?'disabled':'')+'>'+
      (display?display[i]:code==='L'?v.toFixed(2):v)+'</button>').join('')+'</div></div>';
 }).join('');
 const delta=compare?d.mid-compare.mid:0;
 const target=task?'<div class="beam-target"><p>'+task.brief+'</p>'+btn('rigJudge','检验方案','check','gilded small')+'</div>':'';
 return '<section class="beam-pad"><header class="spread"><div><small>工程力学实验室　/　02</small><h3>简支梁试算</h3></div>'+
  btn('rigBack','回实验台','back','quiet small')+'</header>'+
  '<div class="beam-tabs">'+tabs.map((t,i)=>'<button data-act="rigStep" data-val="'+(i-1)+'" aria-pressed="'+(i-1===w.step)+'">'+
    (completed.includes(i-1)?ico('check',13):'')+t+'</button>').join('')+'</div>'+
  '<div class="beam-lab"><div class="beam-left">'+
   '<div class="beam-plot-tabs">'+['挠度','弯矩','剪力'].map((t,i)=>'<button data-act="rigPlot" data-val="'+i+'" aria-pressed="'+(i===w.plot)+'">'+t+'</button>').join('')+'</div>'+
    beamDiagram(p,d,w.plot)+
    '<div class="beam-results">'+[['左反力',Number(d.left.toFixed(3)),'kN'],['右反力',Number(d.right.toFixed(3)),'kN'],['最大弯矩',d.M.toFixed(2),'kN·m'],['跨中挠度',d.mid.toFixed(2),'mm']].map(([title,n,u])=>
     '<div><small>'+title+'</small><b>'+n+' <span>'+u+'</span></b></div>').join('')+'</div>'+
   '</div><div class="beam-right">'+options+
   (task?target:'<div class="beam-target"><p>固定截面宽 20 mm。记录一组读数再改参数，看看跨中挠度变了多少。</p>'+btn('rigPin',compare?'更新对照':'记录对照','pin','gilded small')+'</div>')+
   '<div class="beam-verdict" role="status">'+
     (task&&w.result?'<strong>'+(w.result===1?'方案通过，首次加 3 点':w.result===2?'方案通过':'再试一次')+'</strong>　'+(w.result>0?task.why:task.hint):
      task?'只需调节亮起的参数。每题首次通过可得 3 学识点。':
      compare?'对照值 '+compare.mid.toFixed(2)+' mm。当前 '+d.mid.toFixed(2)+' mm，变化 '+(delta>0?'+':'')+delta.toFixed(2)+' mm。':
      '调节参数试算，三维实验台上的原试件保持不变。')+'</div>'+
   '</div></div>'+
   '<details class="beam-steps"><summary>看计算过程和采用的假设</summary>'+
    '<p>以左支座 A 为原点，砝码距 A 为 a = '+(p.r*p.L).toFixed(2)+' m，距右支座 B 为 b = '+((1-p.r)*p.L).toFixed(2)+' m。取 A 点力矩，右反力为 Pa / L，左反力为 Pb / L。最大弯矩为 Pab / L。</p>'+
    '<p>矩形宽 20 mm，截面惯性矩 I = 20 × '+p.h+'³ / 12，约 '+Math.round(d.I)+' mm⁴。最外缘弯曲正应力大小按 M h / (2 I) 计算，约 '+d.stress.toFixed(2)+' MPa。</p>'+
    '<p>取 c 为 a 和 b 中较短的一段。跨中挠度大小为 P c (3L² − 4c²) / (48EI)。荷载处的挠度为 Pa²b² / (3EIL)，约 '+d.under.toFixed(2)+' mm。计算时长度用毫米、力用牛顿、E 用 MPa。</p>'+
    '<p>假设等截面细长梁、线弹性和小变形，只考虑一个静力集中荷载。忽略自重、剪切变形与局部压痕。结果用于教学，不作工程设计依据。</p>'+
   '</details></section>';
}
function startLab(){
 if(indoor!=='lab'){enterRoom('lab','lab',true);return}
 closePage();startActivity({kind:'lab',load:0,turn:0,tilt:0,report:false,answer:-1,dwell:0,work:null});
 rooms.lab.load(0);collect('loadTests',0);drawActivity()
}
function rigAction(key,value){
 const m=mode;
 if(m?.kind!=='lab'||!profile.labCorrect)return;
 let w=m.work,previous=dom('activity').querySelector('.beam-pad')?.scrollTop||0;
 const stepsOpen=!!dom('activity').querySelector('.beam-steps[open]');
 if(key==='rigStep'){
  const step=+value,task=rigTasks[step];
  if(!Number.isInteger(step)||step< -1||step>=rigTasks.length)return;
  m.work={p:{...rigDefault,...task?.setup},step,result:0,plot:task?.plot||0,pin:null};previous=0;
 }else if(!w)return;
 else if(key==='rigBack')m.work=null;
 else if(key==='rigPlot'&&[0,1,2].includes(+value))w.plot=+value;
 else if(key==='rigParam'){
  const [code,index]=String(value).split('/'),option=rigOptions.find(a=>a[0]===code),task=rigTasks[w.step];
  if(!option||!Number.isInteger(+index)||option[2][+index]===undefined||task&&!task.params.includes(code))return;
  w.p[code]=option[2][+index];w.result=0;
 }else if(key==='rigPin'&&w.step===-1)w.pin={...w.p};
 else if(key==='rigJudge'){
  const task=rigTasks[w.step];if(!task)return;
  if(task.ok(w.p,beamValues(w.p))){
   const completed=schoolRecord().tasks;
   if(!completed.includes(w.step)){
    completed.push(w.step);points(3,'简支梁试算 · '+task.name);w.result=1;
   }else w.result=2;
  }else{w.result=-1;soundCue('tick')}
 }else return;
 drawActivity();
 const pad=dom('activity').querySelector('.beam-pad');
 if(pad){
  if(stepsOpen&&key!=='rigStep')pad.querySelector('.beam-steps').open=true;
  pad.scrollTop=previous;
  if(key==='rigJudge'||key==='rigPin')pad.querySelector('.beam-verdict').scrollIntoView({block:'nearest'});
 }
}
function labAction(key,v){
 const m=mode;if(m?.kind!=='lab'||m.work)return;
 if(key==='loadBeam'){
  if(![0,1,2].includes(+v))return;
  m.load=rooms.lab.load(+v);m.dwell=0;m.report=false;m.answer=-1;soundCue('stamp')
 }else if(key==='reportBeam'&&profile.loadTests.length===3){
  m.report=true;m.answer=-1
 }else if(key==='answerBeam'&&m.answer!==1&&m.report&&[0,1,2].includes(+v)){
  m.answer=+v;
  if(m.answer===1){
   const first=!profile.labCorrect;
   profile.labCorrect=true;count('experiments');m.newReport=first;modulesUI.day.event('lab');
   if(first)points(17,'简支梁实验报告');else toast('报告已复核，读数一致','lab')
  }else soundCue('tick')
 }
 drawActivity()
}
function labControls(){
 const m=mode;
 if(m.work)return beamStudy(m);
 const measured=profile.loadTests,ready=measured.length===3;
 const buttons=[0,1,2].map(i=>{
  const logged=measured.includes(i);
  return '<button data-act="loadBeam" data-val="'+i+'" aria-pressed="'+(m.load===i)+'"><strong>'+i+' kN</strong><span>'+
   (logged?rooms.lab.mm(i).toFixed(1)+' mm':m.load===i?'记录中':'待测')+'</span></button>';
 }).join('');
 const extra=profile.labCorrect?btn('rigStep','进阶试算','lab','quiet small',-1):'';
 if(!m.report)return '<div class="scope-title"><small>工程力学实验室　/　01</small><strong>简支梁加载</strong></div>'+
  '<div class="field-pane beam-main"><div class="spread"><b>跨中载荷</b><small>已测 '+measured.length+' / 3</small></div>'+
  '<div class="beam-readings">'+buttons+'</div><div class="spread beam-submit"><p>'+(
    ready?'三档读数已记录。画面变形放大 20 倍。':'点按砝码，等读数稳定。画面变形放大 20 倍。')+'</p>'+
    '<div class="row">'+extra+btn('reportBeam','交报告','book','gilded small','',!ready)+'</div></div></div>';
 const pass=m.answer===1;
 return '<div class="field-pane wide beam-sheet"><small>实验报告　/　跨度 3.20 m　钢梁 20 × 80 mm</small>'+
  '<h4>跨中加载 1 kN 时挠度为 4.0 mm。载荷翻倍，挠度是多少？</h4>'+
  '<div class="row wrap">'+['4.0 mm','8.0 mm','16.0 mm'].map((s,i)=>btn('answerBeam',s,m.answer===i?pass?'check':'x':'',m.answer===i?'gilded small':'quiet small',i,pass)).join('')+'</div>'+
  '<p role="status">'+(pass?(m.newReport?'实验通过，获得 17 学识点。':'复核通过。')+'跨中挠度与载荷成正比。下一步试试把砝码移向支座。':
   m.answer===-1?'忽略自重，按线弹性小变形计算。跨中挠度为 PL³ / (48EI)。':m.answer===0?'刚度没有变，载荷增加时挠度也会增加。再想想载荷在公式中是几次方。':'保持材料、截面与跨度不变，挠度与 P 的一次方成正比。')+'</p>'+
  '<div class="row wrap">'+(pass?btn('rigStep','进阶试算','lab','gilded small',-1):'')+
    btn(pass?'done':'loadBeam',pass?'收好报告':'再做一次',pass?'check':'restart','quiet small',0)+'</div></div>';
}

function mealTime(){
 // A lunch mission stays lunch even when the sky is set manually.
 const day=profile.extras?.day?.run;
 if(day&&!day.paused&&day.lunch==null&&day.selected===2)return '午饭';
 return campusWeather.period!==0?'晚饭':campusWeather.sunSlot===1?'早饭':'午饭'
}
function lunchPage(){
 const five=fifthDining(indoor),dish=dishes[lunch?.n],when=mealTime();
 return sectionTop(roomNames[indoor]||'凌水生活',when==='午饭'?'今天中午吃什么':when==='晚饭'?'今晚吃什么':'早上吃什么',btn('close','回餐厅','back','hollow small'))+
 `<div class="food-ticket"><span class="serial">凌 水 校 园　·　${five?'05':when}</span>
 <div class="dish-plate">${ico('food',44)}</div>
 <small>${dish?dish[2]+'　/　第 '+(profile.meals+(lunch.tasted?0:1))+' 份':'本轮还没开饭'}</small>
 <h2>${dish?dish[0]:when+'盲盒'}</h2><p>${dish?lunch.tasted?dish[1]:'这份'+when+'合胃口吗？':five?'听说每个人都能在五史堂抽到一份答辩。你抽到的也许是锅包肉。':'先抽一份，再决定吃不吃。'}</p></div>
 <div class="row center wrap">${btn('drawMeal',dish?'再抽一次':'抽取'+when,'restart',dish?'hollow':'primary')}
 ${dish?btn('taste',lunch.tasted?'已经尝过了':five?'替五史堂试菜':'开吃','food','primary','',lunch.tasted):''}
 ${lunch?.gate?modulesUI.gate.link():''}${lunch?.tasted?modulesUI.day.followUp(2):''}</div>
 <div class="chapter spread"><h3>饭卡足迹</h3><small>已尝 ${profile.dishes.length} / ${dishes.length}　·　五史堂 ${profile.dojo} 次</small></div>
 <div class="chips">${dishes.map(([d])=>`<span class="${profile.dishes.includes(d)?'chosen':''}">${profile.dishes.includes(d)?d:'未尝'}</span>`).join('')}</div><p class="muted">菜单和试菜故事为游戏创作。</p>`
}
function schoolClick(cmd,v){
 if(cmd==='enterSpot'){if(doorDest[v])enterRoom(doorDest[v],v,true)}
 else if(cmd==='elect'){planDraft=null;openPage('elect')}
 else if(cmd==='planElect'){
  if(fixedCourses().length===3)return true;
  planDraft=pendingSelection(v===''?null:+v);openPage('elect');
 }else if(cmd==='planClass'){
  if(panelKey!=='curriculum'||v===''||!profile.subjects.includes(+v))return true;
  const room=syllabus[+v][2];
  if(indoor!=='class'||roomOrigin!==room)enterRoom('class',room,true);
  startQuestions('class',+v)
 }else if(cmd==='planExam'){
  if(!courseDone())return true;
  if(indoor!=='class')enterRoom('class',syllabus[profile.subjects[0]][2],true);
  startQuestions('exam')
 }else if(cmd==='graduatePlan')finishCurriculum();
 else if(cmd==='planCeremony'){
  if(profile.plan.date&&panelKey==='curriculum')modulesUI.events.commencement()
 }
 else if(cmd==='classSet'){
  const pack=classSets[+v];if(!pack||panelKey!=='elect')return true;
  const draft=fixedCourses();
  for(const i of pack[1])if(draft.length<3&&!draft.includes(i))draft.push(i);
  planDraft=draft;openPage('elect',{keep:true})
 }else if(cmd==='courseNotes'||cmd==='courseMissed'||cmd==='gradeBook'){
  quizSession={kind:cmd==='gradeBook'?'grades':cmd==='courseMissed'?'missed':'notes'};
  openPage('lesson')
 }else if(cmd==='courseFilter'){
  if(!Number.isInteger(+v)||!syllabus[+v])return true;
  quizSession={kind:'notes',subject:+v};openPage('lesson');
  showInSheet('.question-shelf h3')
 }else if(cmd==='practiceItem'||cmd==='correctItem'){
  practiceQuestion(+v,cmd==='correctItem')
 }else if(cmd==='classDiagram'){
  if(panelKey==='lesson'&&quizSession?.list&&quizSession.kind!=='exam'){
   quizSession.variant=!quizSession.variant;openPage('lesson',{keep:true})
  }
 }else if(cmd==='toggleCourse'){
  let i=+v;
  if(!planDraft||!Number.isInteger(i)||!syllabus[i]||fixedCourses().includes(i))return true;
  if(planDraft.includes(i))planDraft.splice(planDraft.indexOf(i),1);
  else if(planDraft.length<3)planDraft.push(i);
  else{toast('已经选满三门，先取消一门吧','calendar');return true}
  openPage('elect',{keep:true})
 }else if(cmd==='applyClasses'){
  if(panelKey==='elect'&&planDraft?.length===3&&fixedCourses().every(i=>planDraft.includes(i))){profile.subjects=[...planDraft].sort((a,b)=>a-b);saveProgress();soundCue('stamp');openPage('school')}
 }else if(cmd==='beginClass')startQuestions('class',+v);
 else if(cmd==='skipLesson'){
  if(indoor==='class'&&profile.subjects.includes(+v)&&!profile.termDone.includes(+v)&&collect('termSkip',+v)){
   count('skipped');toast('下课再回去，老师已经点完名了。可以回来补课。','clock');exitRoom();
  }
 }else if(cmd==='selfStudy')startQuestions('read');
 else if(cmd==='finalExam')startQuestions('exam');
 else if(cmd==='answer')answerLesson(+v);
 else if(cmd==='nextQuestion')nextQuestion();
 else if(cmd==='degree')exportCard();
 else if(cmd==='lab')startLab();
 else if(['loadBeam','reportBeam','answerBeam'].includes(cmd))labAction(cmd,v);
 else if(['rigStep','rigBack','rigPlot','rigPin','rigJudge','rigParam'].includes(cmd))rigAction(cmd,v);
 else if(cmd==='lunch'){lunch=null;openPage('lunch')}
 else if(cmd==='drawMeal'&&foodPlaces.includes(indoor)){
  const n=lunch?(lunch.n+1+floor(Math.random()*(dishes.length-1)))%dishes.length:floor(Math.random()*dishes.length);
  lunch={n,tasted:false};soundCue('pop');openPage('lunch',{keep:true})
 }else if(cmd==='taste'&&foodPlaces.includes(indoor)){
  if(lunch&&!lunch.tasted){
   lunch.tasted=true;count('meals');collect('dishes',dishes[lunch.n][0]);
   if(fifthDining(indoor))count('dojo');
   lunch.gate=modulesUI.gate?.record('taste');modulesUI.day.event('taste',lunch.n);soundCue('stamp');openPage('lunch',{keep:true})
  }
 }else return false;
 return true;
}
