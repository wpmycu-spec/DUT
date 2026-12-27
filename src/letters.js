// An optional story told at the five existing handwritten notes. The order
// follows the story, independent of the collection order in the handbook.
// Only the chapter and the final choice go into the private save.
const deskLetters=[
 {
  id:'book',title:'那枚红书签',prompt:'找红书签',place:'伯川',where:'一楼阅览室的圆桌',
  directions:'从中央过道往里走，绿罩台灯尽头有一张圆桌。靠近摊开的书，翻开「红色书签」。',
  invitation:'我把红书签落在伯川了。是张旧信封剪的，上面刚好留了五个字。你要是路过，能帮我找找吗？',
  thanks:'原来是「凌工路二号」。那年暑假，家里人每天都在门口等这封信。多亏你还认得它。',
  journal:'在伯川帮小凌找回了那枚旧信封剪成的红书签，正好留着「凌工路二号」。'
 },
 {
  id:'beam',title:'水杯下面的数字',prompt:'找林间石桌',place:'林间石桌',where:'木拱东南边的石桌',
  directions:'穿过木拱，沿木栈道再走约 20 米。靠右下车，走到放着水杯的石桌前，翻开「树影下的笔记」。',
  invitation:'把书签夹回讲义时，我才发现少了一页草图。水杯底下压着的那张！你去木拱那边时，能帮我看看箭头旁写的数吗？',
  question:'小凌在箭头旁标了多大的力？',options:['1 kN','2 kN','4 kN'],answer:1,
  retry:'再看一眼上面那行字，数字就在「算完」后面。',
  thanks:'对，2 kN。那天下午，我在树底下坐到自动路灯都亮了，回去才发现左右两个支座还没算。',
  journal:'去木拱旁的石桌看了小凌落下的草图。抬头的时候，风刚好从树梢过去。'
 },
 {
  id:'moment',title:'楼梯尽头的半页纸',prompt:'上二楼找手记',place:'令希',where:'二楼的力学荐读墙',
  directions:'从门口往右后方绕过矮书架，上「力学荐读」旁的直梯。上楼靠左，沿书架走到底，在梁图左上角找「跨中弯矩」。',
  invitation:'后来我在令希把那道题算完了。你还记得那 2 kN 吗？帮我对一下荐读墙旁的答案，晚上就能一起改模型了。',
  question:'这页上写着，左右支座各承担多少？',options:['1 kN','1.60 kN','2 kN'],answer:0,
  retry:'两边一起托住 2 kN。手记里还有一个弯矩数值，注意单位。',
  thanks:'一边一半。咱俩也这么分吧，你画草图，我来粘桥。胶水得晾到明早，今晚先去吃饭。',
  journal:'在令希二楼对完了简支梁的答案。我和小凌说好一起搭一座小桥。'
 },
 {
  id:'arch',title:'熄灯前的小桥',prompt:'找拱桥模型',place:'校史馆',where:'沙盘后面的「结构之美」',
  directions:'沿沙盘右侧的金线往里走，过了沙盘左转，低头看看「结构之美」拱桥前的红边纸，翻开「拱桥模型」。',
  invitation:'昨晚寝室四个人轮流守着小桥吹，谁都舍不得先睡。试完重量，我把成绩抄在校史馆那张纸上了。猜猜多扛了几瓶水？',
  question:'这座桥比老师要求的多扛了多少？',options:['一瓶水','三瓶水','两瓶水'],answer:2,
  retry:'看看手记最后一句。四个人轮流吹胶水，扛重量的是桥。',
  thanks:'加第二瓶的时候大家都没敢出声。等了一会儿，桥没塌，隔壁寝室倒是来敲门了。明天轮到我们上台讲了。',
  journal:'在校史馆看见一座小拱桥，想起寝室四个人屏住呼吸放上最后一瓶水。'
 },
 {
  id:'letter',title:'从最后一排到讲台',prompt:'去 602 讲台',place:'海宇楼',where:'602 会议室的讲台后',
  directions:'沿中间过道走到红屏前，左转绕到讲台后。回身看电脑右边的红边纸，翻开「给未来的我」。',
  invitation:'今天咱俩上去讲吧。我怕上台就忘词，想先去海宇楼 602 试一遍。到了讲台后，给以后的我们留一句话，好吗？',
  question:'如果以后再来一次，你想和小凌说什么？',
  options:['我坐第一排，忘词就看我。','毕业前，一起再搭一座桥。','散场别急着走，拍张合影吧。'],
  replies:[
   '那我就认准第一排的你。讲完这页换你上来，我给你翻下一张。',
   '好。这次先把桌子拼起来，让桥能从我那头一直架到你那头。',
   '相机放在最后一排，定时十秒。快跑，靠中间给你留了个位置。'
  ],
  journal:'在海宇楼 602 的讲台后，我给以后的我们留了句话。'
 }
].map(letter=>({...letter,note:studentNotes.find(n=>n[0]===letter.id)}));
