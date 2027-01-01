const voiceMotion=(()=>{
  // Normalized speech levels from the recorded lines, in 50 ms
  // intervals. Sampling film time also works on a silent or paused seek.
  const speech={
    look:'00000476540005428788952787410000994387578777653000000',
    match:'000067528871337765000000002974498313537978984666664476664200000',
    stop:'00000013644774321000000000157397259940167755677620000000000175970376444322222000000000',
    paper:'0389620001187735788649423320000',
    welcome:'0035652000045526662544420000257504688769841000',
    reunion:'0000144462169534655543100000000000000078945533642467630000000',
    xi:'000000441147627988643110016640006720343531100000000000566781134313210101100000000',
    kitty:'00012352373125753313677631000000000000000000000001697644655277871243000000000',
    bell:'00006928982644420000000000001898565358300000000',
    main:'00002554116666931056797655763542034324222100000000585353244321043121012223430000000',
    case:'0006782449769820124797951000000000000000000217657743411586442100000000'
  };
  return function(line,time){
    const levels=speech[line];
    if(!levels||!Number.isFinite(time)||time<0||time*20>=levels.length-1)return 0;
    const i=Math.floor(time*20),v=time*20-i;
    return ((1-v)*levels[i]+v*levels[i+1])/9
  }
})();

// Gate attendants. Uniform details follow the university's 2025 welcome photos.
// Individual characters, gestures and patrols are fictional.
function buildGuards(B){
  const {sin,cos,abs,max,min,hypot,atan2,exp}=Math;
  // The attendants share the player's gait and footing. Only the local
  // duty cast uses these proportions, uniforms and hand signals.
  const tones=[0xc89170,0xdba888];
  function uniform({trunk,head,limbs,near,mid,style,loft,bar,orb,cushion,arc,sleeve,trouserLeg,panel}){
    const winter=style>1,second=style%2===1;
    const navy=winter?0x202e40:0x263950,cloth=winter?0x2b3b50:0x384c66;
    const black=0x1b2637,vest=winter?0x243447:0x1f293d,shine=0xb8d2de;
    const luminous=winter?0xc8d1d4:0xb1d162,skin=tones[style&1],red=0xb93b32,gold=0xcbab68;
    const hands=winter?0x1b2431:skin,label=winter?0xe4ebe9:0xc2dc83;
    if(near){
      // Higher at the badge, softer over the nape. The facing of each
      // stitched panel runs over the same rings as the crown below it.
      const cap=[
        [.088,.23,.243,black],[.098,.254,.269,black],[.111,.257,.272,navy],
        [.146,.257,.271,navy],[.149,.26,.274,black],[.155,.261,.276,cloth],
        [.167,.26,.275,navy],[.194,.265,.276,navy],[.22,.254,.26,navy],
        [.242,.224,.233,navy],[.259,.18,.188,navy],[.269,.128,.134,navy],
        [.276,.061,.062,navy],[.282,0,0,navy]
      ];
      function crown(u,j,r=0,shade){
        const [y,w,d,c]=cap[j],a=u*2*Math.PI;
        return [(w+r)*sin(a),y+cos(a)*(.011+.018*j/cap.length)*w/.26+(j>8?r:0),
          (d+r)*cos(a),shade??c];
      }
      panel(head,32,cap.length-1,crown,true,true);
      for(const seam of [3,8,13,19,24,29]){
        panel(head,2,8,(u,j)=>{
          const k=j+5;
          if(k===13)return [0,.2828,0,navy];
          return crown(seam/32+(u-.5)*.00077/cap[k][1],k,.0011,u===.5?0x3d536b:navy);
        },false,true);
      }
      // Curved stiffener. Upper and lower cloth meet at a bound seam.
      const bill=[
        [0,-.006,black],[.87,-.007,black],[1,-.004,black],[1,0,0x4e6177],
        [.97,.002,0x425469],[.938,.003,black],[.82,.004,black],[.793,.0047,0x526378],
        [.766,.004,black],[.46,.006,black],[0,.007,black]
      ];
      panel(head,32,bill.length-1,(u,j)=>{
        const [t,h,c]=bill[j],a=(u-.5)*2.35,x=sin(a),z=cos(a);
        const v=t*(1-(2*u-1)**2);
        return [.253*x*(1+.214*v),.12-.027*x*x-.039*v+.017*v*(1-v)+h,.257*z+.143*v,c];
      });
      // The braided cord is fastened with brass side pins.
      const cord=[0x684c37,0xd0a35a,0xffdf8a,0x946940];
      for(const side of [-1,1]){
        panel(head,16,3,(u,j)=>{
          const t=side===1?u:1-u,a=.074+1.008*t;
          const r=j===0||j===3?.0008:.0038;
          return [side*(.257+r)*sin(a),.144-.017*sin(Math.PI*t)-.006*t+j*.0027,
            (.272+r)*cos(a),cord[j]];
        });
        orb(head,gold,side*.229,.143,.13,.012,.011,.012,0,0,0,8,4);
        for(const z of [-.078,.036]){
          const x=side*(.265-1.77*z*z);
          orb(head,shine,x,.188,z,.004,.009,.01,0,0,0,7,4);
          orb(head,black,x+side*.004,.188,z,.003,.006,.007,0,0,0,7,4);
        }
      }
      // A bevel catches the light around a dark enamel shield.
      const crest=[[.036,.197],[.029,.205],[0,.212],[-.029,.205],[-.036,.197],
        [-.033,.173],[-.024,.154],[0,.137],[.024,.154],[.033,.173]];
      const inset=[[1,.269,0x866130],[1,.279,gold],[.873,.282,0xffdc81],
        [.758,.282,gold],[.723,.28,black],[.587,.281,navy],[0,.283,navy]];
      panel(head,10,inset.length-1,(u,j)=>{
        const [s,z,c]=inset[j],[x,y]=crest[Math.round(10*u)];
        return [s*x,.18+s*(y-.18),z-1.78*(s*x)**2,c];
      },true,true);
      panel(head,10,1,(u,j)=>{
        const a=2*Math.PI*u-Math.PI/10,r=j?0:Math.round(10*u)%2?.019:.0088;
        return [r*cos(a),.18+.85*r*sin(a),.284+j*.004,j?0xffefae:gold];
      },true,true);
      loft(trunk,navy,[[-.033,.159,.108],[.034,.186,.136],[.219,.192,.148]],20,.89,true,false);
      if(winter){
        loft(trunk,cloth,[[-.107,.203,.143],[-.095,.209,.148],[.043,.193,.144],[.084,.187,.137]],20);
        for(const s of [-1,1]){
          bar(trunk,black,[s*.062,.008,.145],[s*.151,.044,.105],.012);
          bar(trunk,cloth,[s*.062,.012,.153],[s*.151,.048,.113],.006);
        }
      }
      // Tailor the vest, shoulder yoke and raised collar on the same rings.
      // Let the fall of each seam follow the slope into the chest and back.
      const fold=winter?0x33455b:0x4b6580,edge=winter?0x42586e:0x7691a6;
      const field=winter?black:cloth,inside=winter?0x121e2d:0x243348;
      const neck=second?.91:1;
      const yoke=[
        [.052,.177,.135,vest],[.071,.194,.149,vest],[.12,.201,.154,vest],
        [.233,.202,.157,vest],[.321,.202,.156,vest],                   // 4
        [.375,.201,.151,vest,.012],[.411,.194,.14,vest,.027],
        [.43,.184,.127,vest,.032],[.444,.166,.114,vest,.037],
        [.451,.148,.105,vest,.036],[.455,.144,.103,black,.032],      // 10
        [.46,.135,.101,navy,.031],[.472,.113,.094,navy,.029],
        [.48,.095,.088,field,.027],[.493,.081,.081,field,.031,.01],
        [.514,.074*neck,.075,field,.042,.016],                       // 15
        [.524,.071*neck,.071,fold,.045,.02],
        [.528,.066*neck,.067,edge,.044,.019],
        [.526,.061*neck,.06,inside,.044,.018],
        [.505,.05*neck,.049,inside,.04,.008],
        [.489,.039,.04,inside,.038]
      ];
      if(winter)for(let j=12;j<19;j++){
        const k=min(1,(j-12)/4);
        yoke[j][0]+=.016*k;yoke[j][1]+=.009*k;yoke[j][2]+=.009*k;
        yoke[j][5]=(yoke[j][5]||0)-.009*k;
      }
      function shell(a,j,lift=0){
        const [h,w,d,tone,drop=0,rise=0]=yoke[j];
        const x=sin(a),z=cos(a),f=max(0,z),b=max(0,-z);
        const flat=j<10?.89:.977;
        const y=h-drop*f*f+.19*drop*b*b+rise*b*b;
        return [Math.sign(x)*abs(x)**flat*(w+lift),y+lift*(j>8?.67:.19),
          Math.sign(z)*abs(z)**flat*(d+lift),tone];
      }
      panel(trunk,32,yoke.length-1,(u,j)=>shell(u*Math.PI*2,j),true);
      // The folded shirt fronts and the inner shirt have an independent
      // edge but are projected onto the same stitches as the jacket.
      function follow(u,v,lift,tone){
        const j=Math.floor(v),t=v-j,a=shell(u,j,lift),b=shell(u,j+1,lift);
        return [a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2]),tone];
      }
      if(!winter){
        panel(trunk,10,10,(u,j)=>{
          const v=j/10;
          return follow((u-.5)*(.048+.868*v),6.1+10.6*v,.0017,0xc3d7e2);
        });
        const [x,h,z]=follow(0,12,.003);
        orb(trunk,shine,x,h,z,.005,.005,.004,0,0,0,7,4);
      }
      for(const s of [-1,1]){
        const shape=winter?[
          [.023,.028,6,.003],[.042,.131,6.6,.006],[.097,.228,7,.009],
          [.173,.371,8,.011],[.316,.592,10,.011],[.439,.825,12,.009],
          [.59,1.16,14,.006],[.71,1.64,16,.003],[.81,1.75,17,.001]
        ]:[
          [.342,.347,6.45,.002],[.329,.376,6.7,.008],[.312,.441,7.22,.013],
          [.278,.564,8,.014],[.263,.707,10,.015],[.282,.823,12,.012],
          [.348,.982,14,.008],[.437,1.23,16,.005],[.483,1.45,17,.001]
        ];
        panel(trunk,10,shape.length-1,(u,j)=>{
          const [a,b,v,h]=shape[j],hem=u===0||u===1;
          const p=max(0,min(1,(Math.round(u*10)-1)/8)),t=s>0?p:1-p;
          const lift=hem?-.0024:.00042+h*.331*sin(Math.PI*t)**.47;
          const tone=hem?inside:t===0||t===1?field:t===.125?edge:fold;
          return follow(s*(a+(b-a)*t),v,lift,tone);
        });
        // Carry the tape over the shoulder and down the back. Narrow the
        // metallic highlight into the fold at each end.
        const stripe=[[.574,4.25],[.581,5],[.619,6],[.693,7],[.816,8],[1.046,9],[1.36,9.2]];
        for(const back of [true,false])panel(trunk,6,stripe.length-1,(u,j)=>{
          const [a,v]=stripe[j],rim=u===0||u===1;
          const t=s*(back?Math.PI-a:a)+(u-.5)*(.181+.068*(j/6)**2);
          return follow(t,v,rim?-.0007:.0028,rim?navy:luminous);
        });
        panel(trunk,10,12,(u,j)=>{
          const t=j/12,a=s*Math.PI/2+(u-.5)*.636;
          const lift=.0058*(sin(Math.PI*u)*sin(Math.PI*t))**.385;
          const tone=u===0||u===1||j===0||j===12?black:j===4||j===7?shine:navy;
          return follow(a,7.24+t*4.84,lift-.0003,tone);
        });
        const [x,h,z]=follow(s*Math.PI/2,11.11,.0058);
        orb(trunk,gold,x,h,z,.009,.005,.008,0,0,0,8,4);
      }
    }else{
      // Soft peaked patrol cap, bound seam, eyelets, small gold shield.
      loft(head,navy,[[.102,.246,.241],[.126,.264,.251],[.201,.257,.241],[.221,.238,.222],
        [.227,.207,.194],[.233,.019,.018]],14);
      loft(head,black,[[.099,.247,.244],[.119,.262,.251],[.134,.264,.252]],14);
      orb(head,navy,0,.103,.231,.223,.017,.138,.114,0,0,11,6);
      if(mid){
        arc(head,cloth,[-.207,.096,.269],[0,.068,.439],[.207,.096,.269],.003,12);
        loft(head,gold,[[.118,.004,.003,.251],[.143,.031,.006,.252],[.168,.034,.006,.25],[.178,.013,.006,.248]]);
        orb(head,navy,0,.152,.258,.018,.019,.004);
        orb(head,gold,0,.154,.263,.008,.009,.003);
        for(const s of [-1,1]){
          orb(head,shine,.26*s,.157,.026,.004,.009,.009);
          orb(head,navy,.264*s,.157,.026,.004,.005,.005);
          orb(head,0x372d2b,s*.19,.069,.122,.043,.066,.051,0,0,.31*s);
        }
        if(second)orb(head,0x30212a,0,.01,-.21,.112,.106,.093);
      }
      // Extend into the skull so the raised jaw never exposes the neck cap.
      loft(trunk,skin,[[.44,.074,.068],[.489,.055,.053],[.54,.05,.049],[.581,.05,.049],
        [.615,.045,.044,.007]]);
      loft(trunk,navy,[[-.033,.159,.108],[.034,.186,.136],[.219,.192,.148],[.36,.201,.141],
        [.414,.178,.12],[.462,.112,.11],[.482,.076,.074]],12);
      loft(trunk,vest,[[.052,.177,.135],[.071,.194,.149],[.12,.201,.154],[.233,.202,.157],[.322,.201,.157],[.374,.19,.142],
        [.423,.124,.109]],12);
      // The January gate photograph has a dark padded jacket, a raised
      // collar and narrow silver tape. Leave the hips free for a full stride.
      if(winter){
        loft(trunk,cloth,[[-.107,.203,.143],[-.095,.209,.148],[.043,.193,.144],[.084,.187,.137]],12);
        loft(trunk,black,[[.382,.155,.12],[.43,.151,.126],[.48,.13,.111],[.515,.091,.086]],10);
        if(mid)for(const s of [-1,1]){
          bar(trunk,black,[s*.062,.008,.145],[s*.151,.044,.105],.012);
          bar(trunk,cloth,[s*.062,.012,.153],[s*.151,.048,.113],.006);
          bar(trunk,cloth,[s*.008,.392,.135],[s*.067,.461,.112],.017);
        }
      }else{
        loft(trunk,cloth,[[.428,.148,.114],[.458,.13,.11],[.505,.08,.074]],10);
        if(mid){
          loft(trunk,0xc3d7e2,[[.412,.007,.01,.126],[.477,.036,.012,.104],[.493,.033,.009,.09]],8);
          for(const s of [-1,1]){
            loft(trunk,0x526883,[[.406,.004,.005,.127,s*.068],[.449,.04,.013,.11,s*.074],
              [.485,.027,.01,.087,s*.058],[.505,.009,.005,.068,s*.052]],8,.66);
          }
        }
      }
    }
    for(const y of winter?[.12,.195]:[.106,.204]){
      const d=winter?.012:.018;
      loft(trunk,luminous,[[y-d,.204,.157],[y,.206,.16],[y+d,.204,.158]],near?32:12);
    }
    loft(trunk,black,[[.004,.178,.137],[.016,.19,.14],[.055,.19,.143],[.062,.176,.13]]);
    if(mid){
      // Belt, radio and coiled cord, chest clips and shoulder tabs.
      cushion(trunk,shine,0,.033,.143,.071,.041,.017);
      cushion(trunk,vest,0,.033,.152,.056,.028,.006);
      cushion(trunk,black,.175,.033,-.084,.087,.112,.065);
      cushion(trunk,black,-.167,.038,.076,.094,.103,.069);
      cushion(trunk,navy,0,.222,.163,.016,.308,.012);
      cushion(trunk,shine,0,.35,.174,.014,.024,.007);
      if(!near)for(const s of [-1,1]){
        // Fold reflective tape over the shoulder, from vest to back.
        arc(trunk,luminous,[s*.121,.349,.139],[s*.14,.458,.142],[s*.134,.439,-.042],.016,8);
        bar(trunk,black,[s*.087,.416,-.077],[s*.161,.413,-.038],.018);
        cushion(trunk,navy,s*.133,.444,.012,.106,.019,.078);
        orb(trunk,gold,s*.103,.454,.027,.009,.006,.009);
      }
      cushion(trunk,black,.092,.334,.151,.077,.125,.059);
      bar(trunk,black,[.112,.373,.165],[.128,.466,.178],.008);
      if(near){
        // Wound radio lead and rubber strain relief. Follow the outside
        // of the vest across the reflective strip, then tuck under the arm.
        panel(trunk,4,60,(u,i)=>{
          const t=i/60,phase=20*Math.PI*t,angle=2*Math.PI*u;
          const radius=.0031+.0042*sin(Math.PI*t);
          return [.086-.02*t+radius*cos(phase)+.0023*cos(angle),.281-.102*t,
            .17+.009*t+radius*sin(phase)+.0023*sin(angle),u<.5?black:cloth];
        },true);
        bar(trunk,black,[.086,.273,.17],[.086,.291,.17],.006);
        arc(trunk,black,[.067,.181,.18],[.113,.134,.151],[.176,.159,.074],.0042,9);
        bar(trunk,black,[.109,.382,.165],[.114,.409,.168],.012);
        bar(trunk,shine,[.112,.406,.169],[.113,.409,.169],.012);
        // Centre zip, turned webbing edge and a narrow loop pull.
        panel(trunk,3,42,(u,i)=>[(u-.5)*.009,.066+i*.00645,
          .169+.002*sin(Math.PI*u),u===0||u===1?black:(i%2?cloth:0x6b7880)]);
        for(const s of [-1,1]){
          bar(trunk,shine,[.005*s,.346,.18],[.006*s,.322,.182],.0016,5);
          bar(trunk,cloth,[.008*s,.073,.169],[.008*s,.328,.169],.0016,4);
          bar(trunk,black,[.063*s,.012,.141],[.063*s,.059,.14],.008,5);
        }
        bar(trunk,shine,[-.006,.322,.182],[.006,.322,.182],.0017,5);
      }else arc(trunk,black,[.07,.305,.171],[.039,.158,.204],[.169,.173,.067],.006);
      for(let i=0;i<4;i++)cushion(trunk,cloth,.093,.339-.012*i,.184,.051,.006,.006);
      orb(trunk,red,.07,.37,.184,.007,.006,.005);
      orb(trunk,luminous,.092,.37,.184,.007,.006,.005);
      cushion(trunk,black,-.095,.317,.145,.109,.061,.028);
      if(near){
        // Shaped shield over a woven patch, clear of the shoulder tape.
        const edge=[[-.138,.332],[-.12,.338],[-.102,.332],[-.104,.311],[-.12,.298],[-.136,.311],[-.138,.332]];
        for(let i=1;i<edge.length;i++)bar(trunk,gold,[...edge[i-1],.163],[...edge[i],.163],.0018,5);
        orb(trunk,gold,-.12,.32,.163,.006,.006,.002,0,0,0,7,4);
        for(let i=0;i<3;i++)panel(trunk,1,1,(u,j)=>[
          -.093+.041*u,.301+.014*i+j*.005,.162,i===2?luminous:shine]);
      }else for(let i=0;i<3;i++)cushion(trunk,i===1?shine:luminous,-.095,.333-i*.016,.161,.077,.006,.004);
      cushion(trunk,vest,0,.305,-.156,.309,.116,.027);
      if(near){
        // "大工保卫" is stitched from strokes in back view, not an image.
        const glyphs=[
          [[0,3,6,3],[3,0,3,2,2,5,0,7],[3,3,4,5,6,7]],
          [[0,1,6,1],[3,1,3,7],[0,7,6,7]],
          [[1,0,0,3],[1,2,1,7],[2,0,6,0,6,3,2,3,2,0],[4,3,4,7],[2,4,6,4],[4,4,2,7],[4,4,6,7]],
          [[0,1,6,1,6,5,5,5],[2,1,2,7],[0,7,6,7]]
        ];
        for(let i=0;i<glyphs.length;i++)for(const path of glyphs[i]){
          const p=j=>[.138-i*.074-path[j]*.009,.334-path[j+1]*.009,-.172];
          for(let j=2;j<path.length;j+=2)bar(trunk,label,p(j-2),p(j),.0034,5);
        }
      }else cushion(trunk,luminous,0,.303,-.174,.246,.022,.004);
    }
    for(const a of limbs){
      const s=a.s;
      const band=s===1?red:navy;
      if(near){
        // From cuff to shoulder in elbow space. Keep the reflective
        // tape and the rolled summer hem flush with the outer sleeve.
        const cuff=winter?[
          [-.218,.041,.041,0,0,black],[-.213,.047,.047,0,0,black],
          [-.184,.049,.05,0,0,black],[-.179,.054,.055],[-.166,.056,.058],
          [-.148,.055,.058],[-.144,.056,.059,0,0,luminous],[-.128,.058,.06,0,0,luminous],
          [-.124,.058,.06],[-.109,.058,.061,.002]
        ]:[
          [-.222,.019,.023,0,0,skin],[-.207,.028,.032,0,0,skin],[-.198,.029,.032,0,0,skin],
          [-.148,.032,.036,.001,0,skin],[-.104,.04,.043,.002,0,skin]
        ];
        const bend=winter?[
          [-.073,.062,.064,.002],[-.046,.059,.063,.002],[-.018,.06,.062],
          [0,.06,.062,-.002],[.018,.059,.061,-.001],[.044,.061,.064],[.067,.065,.066]
        ]:[
          [-.073,.043,.046,.002,0,skin],[-.046,.043,.045,.002,0,skin],
          [-.018,.039,.042,.001,0,skin],[0,.038,.04,-.002,0,skin],
          [.018,.04,.042,0,0,skin],[.036,.043,.046,0,0,skin],[.049,.047,.048,0,0,skin],
          [.052,.053,.055,0,0,black],[.053,.062,.063,0,0,black],[.061,.063,.064]
        ];
        const upper=[
          [.073,.066,.068],[.076,.068,.069,0,0,band],[.115,.071,.072,0,0,band],
          [.118,.071,.072,0,0,band],[.121,.069,.071],[.157,.07,.073],
          [.201,.067,.068,.001,-.004*s],[.226,.058,.059,0,-.009*s],
          [.244,.042,.043,0,-.014*s],[.252,.022,.024,0,-.019*s]
        ];
        sleeve(a,cloth,[...cuff,...bend,...upper],cuff.length);
        if(winter){
          cushion(a.upper,navy,s*.069,-.107,.006,.018,.068,.064);
          cushion(a.upper,shine,s*.079,-.103,.005,.006,.036,.039);
          cushion(a.upper,navy,s*.083,-.103,.005,.005,.025,.031);
        }
      }else{
        loft(a.upper,cloth,[[winter?-.214:-.152,.061,.065],[-.133,.069,.071,0,0,band],
          [-.087,.071,.073,0,0,band],[-.082,.071,.073],[.007,.067,.07],[.047,.031,.035,0,-s*.013]],8);
        if(!winter)loft(a.upper,skin,[[-.218,.039,.04],[-.124,.052,.054]],7);
        const w=winter?.058:.04;
        loft(a.lower,winter?cloth:skin,[[-.217,w*.74,w*.79],[-.072,w*1.11,w*1.16],[.015,w,w]],8);
        if(winter&&mid)loft(a.lower,luminous,[[-.146,.059,.061],[-.124,.061,.063]],8);
      }
      // The origin is at the palm centre. A single curved finger block
      // is enough for distant guards, with separate tips at close range.
      loft(a.palm,hands,[[-.062,.022,.027],[-.043,.026,.033],
        [-.009,.024,.039],[.018,.021,.038],[near?.028:.07,near?.017:.012,near?.035:.022]],near?10:6);
      if(mid)loft(a.palm,hands,[[-.042,.012,.016,.015,-s*.011],
        [-.013,.014,.019,.028,-s*.017],[.014,.011,.014,.038,-s*.019],[.025,.007,.009,.038,-s*.02]],7);
      if(near)for(let j=0;j<4;j++){
        const z=(j-1.5)*.018,reach=[.057,.071,.078,.072][j],curl=-s*(.019-.003*j);
        loft(a.palm,hands,[[.013,.012,.01,z],[.038,.01,.009,z,curl*.34],
          [reach-.006,.009,.008,z*1.023,curl],[reach,.005,.005,z*1.02,curl*1.14]],6);
      }
      if(near)trouserLeg(a,navy,false,false,false);
      else{
        loft(a.thigh,navy,[[-.278,.054,.057],[-.208,.067,.071],[-.068,.084,.093,-.006],[.026,.077,.078,-.006,-s*.01]],8);
        loft(a.shin,navy,[[-.26,.052,.058],[-.218,.059,.061],[-.118,.065,.073,-.006],[-.019,.058,.063],[.021,.052,.058]],8);
      }
      const heel=0x101925;
      loft(a.shoe,heel,[[-.0905,.056,.113,.03],[-.086,.065,.124,.03],[-.068,.065,.124,.03],
        [-.064,.063,.121,.03,0,cloth]],near?14:8,.62);
      loft(a.shoe,black,[[-.065,.064,.12,.03],[-.043,.063,.119,.031],[-.025,.061,.106,.022],
        [.012,.055,.078,.004],[.048,.051,.056,-.005],[.076,.053,.055,-.006,0,black]],near?14:8,.75);
      if(mid){
        cushion(a.thigh,cloth,.077*s,-.11,-.009,.03,.097,.094);
        cushion(a.thigh,navy,.09*s,-.085,-.009,.018,.033,.101);
        if(near){
          orb(a.thigh,0x66788e,s*.1,-.088,-.009,.003,.005,.006,0,0,0,6,4);
          for(let j=0;j<4;j++){
            const y=.035-j*.018,z=.054+j*.016;
            arc(a.shoe,0x47556b,[-.031,y,z-.005],[0,y+.013,z+.019],[.031,y,z-.005],.0034,4,4);
          }
        }
      }
    }
  }
  function gesture(person,side,time){
    const {duty,weight}=person;
    if(!duty||weight<.003)return null;
    const neutral=[.243,-.145,.04,.237,.118,0];
    let target=neutral;
    if(side<0&&duty==='salute')target=[.145,.693,.123,.35,.502,.163];
    if(side<0&&duty==='guide')target=[.681,.388+.025*sin(time*2.19),.178,.414,.365,.148];
    if(side<0&&duty==='wave')target=[.411+.062*sin(time*8),.743,.135,.369,.493,.126];
    if(side<0&&duty==='welcome'){
      // Pivot at the elbow from the brim to an open wave without lowering
      // the wrist between the two gestures.
      const a=person.openPalm;
      target=[.145+a*(.266+.062*sin(person.waveTime*8)),.693+.05*a,
        .123+.012*a,.35+.019*a,.502-.009*a,.163-.037*a];
    }
    if(side>0&&duty==='radio')target=[.099,.347,.213,.29,.181,.134];
    if(side>0&&duty==='guide')target=[.106,.089,.198,.277,.164,.046];
    if(target===neutral)return neutral;
    // Interpolate directions, then restore each segment's length. Pass
    // the wrist in front of the elbow as the palm turns up to the cap.
    const [x,y,z,ex,ey,ez]=neutral.map((v,i)=>v+(target[i]-v)*weight);
    const arc=sin(Math.PI*weight),ax=ex-.18+.09*arc,ay=ey-.384,az=ez+.049*arc;
    const bx=x-ex,by=y-ey,bz=z-ez+(duty==='guide'?.096:.24)*arc;
    const upper=.272/hypot(ax,ay,az),fore=.271/hypot(bx,by,bz);
    const u=.18+upper*ax,v=.384+upper*ay,w=upper*az;
    return [u+fore*bx,v+fore*by,w+fore*bz,u,v,w];
  }
  const actors=buildAvatars(B,{uniform,gesture,tones}),guards=[],posts=[];
  function post(gate,name,x,z,tx,tz,duty,patrol=null){
    const id=gate+'-'+(guards.filter(p=>p.gate===gate).length+1);
    const guard={id,name,gate,x,y:B.floor(x,z),z,yaw:atan2(tx-x,tz-z)};
    const s={guard,x,z,base:guard.yaw,task:duty,patrol,phase:guards.length*3.2,
      gait:0,dir:1,rest:0,greet:0,weight:0,duty:'',waiting:0};
    if(patrol){
      s.length=hypot(patrol[0]-x,patrol[1]-z);
      s.ux=(patrol[0]-x)/s.length;s.uz=(patrol[1]-z)/s.length;
      s.gait=s.length*.38;
      guard.x=x+s.gait*s.ux;guard.z=z+s.gait*s.uz;
      guard.y=B.floor(guard.x,guard.z);
      guard.yaw=atan2(s.ux,s.uz);
    }
    guard.hello=line=>{s.greet=3.25;s.line=line;s.spokenAt=null};
    guards.push(guard);posts.push(s);
  }
  // Stand within the apron, clear of the plaque and the first reader in the arrival shot.
  post('west','迎新引导员',-93.69,155.58,-107,165,'guide');
  post('west','西南门保安',-91.51,164.05,-103,163,'salute');
  // Stay inside the pedestrian strips, leaving the centreline clear
  // for a wheelbase as well as a walker. The patroller walks beside
  // the east rail of the west gate, on the other side from the sign.
  post('south','南门保安',331.3342,537.3804,333.4,550.4,'wave');
  post('south','南门巡逻员',329.5810,531.7607,333.4,550.4,'radio',[321.1518,518.7793]);
  post('south','会议中心保安',374.3931,541.4514,374.3,552,'guide');
  post('north','北门保安',250.2,-836,244,-840,'salute');
  post('north','北门巡逻员',236.9,-829.8,242,-831.8,'radio',[236,-821]);
  post('east','东门保安',440.87,154.8,444,149,'guide');
  post('east','东门巡逻员',430.02,142.3,437.5,148.5,'radio',[430.02,137]);
  B.dutyPosts=guards;
  const visible=[];
  B.tick((time,delta,ctx)=>{
    const dt=min(.124,max(0,delta));
    visible.length=0;
    for(const [i,s] of posts.entries()){
      const g=s.guard,dx=ctx.x-g.x,dz=ctx.z-g.z,d2=dx*dx+dz*dz;
      if(ctx.indoor||d2>127**2)continue;
      const onFilm=g.id==='west-1'&&Number.isFinite(ctx.welcomeTime),talking=ctx.speaker===g;
      g.listening=talking||onFilm&&ctx.welcomeTime>=-.35&&ctx.welcomeTime<3.68;
      if(s.spokenAt===null)s.spokenAt=time;
      g.speech=onFilm?voiceMotion(ctx.welcomeLine||'welcome',ctx.welcomeTime):
        talking||s.line==='bell'&&s.greet>0?voiceMotion(s.line,time-s.spokenAt):0;
      s.greet=onFilm?0:max(0,s.greet-dt);
      const greet=s.greet>0,near=d2<5.8**2&&abs(ctx.h-g.y)<2.7;
      const car=typeof ride!=='undefined'&&ride?.root.visible;
      let yaw=s.base,moving=false,duty='';
      if(s.patrol){
        s.rest=max(0,s.rest-dt);
        if(!greet&&!talking&&s.rest===0){
          const k=max(0,min(s.length,s.gait+dt*s.dir*1.05));
          const x=s.x+k*s.ux,z=s.z+k*s.uz;
          if((ctx.x-x)**2+(ctx.z-z)**2>.91**2&&B.free(x,z,.31)){
            s.gait=k;g.x=x;g.z=z;moving=true;
          }else s.rest=1.9;
          if(k===0||k===s.length){s.dir*=-1;s.rest=2.86}
        }
        yaw=s.rest>1.09?s.base:atan2(s.ux*s.dir,s.uz*s.dir);
        if(s.rest>0)duty='radio';
      }else{
        const phase=(time+s.phase)%9.7;
        if(s.task==='guide'&&(phase<6.4||near||car))duty='guide';
        if(s.task==='salute'&&(phase<3.1||near||car))duty='salute';
        if(s.task==='wave'&&(phase<4.25||near||car))duty='wave';
        if(!duty&&phase>7.1&&phase<9.02)duty='radio';
      }
      if(greet||near&&!moving)yaw=atan2(dx,dz);
      if(greet)duty=s.greet>1.72?'salute':'wave';
      if(talking){
        // Hold a conversation even after the greeting or the patrol's rest
        // expires. The first frame of the reverse shot faces the visitor.
        g.yaw=yaw=atan2(dx,dz);
        if(!greet)duty=''
      }
      if(onFilm){
        // Seekable blocking. A paused chapter may be the first tick here.
        const t=ctx.welcomeTime;
        const ease=(a,b)=>{
          const u=min(1,max(0,(t-a)/(b-a)));
          return u*u*(3-2*u)
        };
        const turn=ease(-1.12,-.14)*(1-ease(3.13,4.29));
        const angle=atan2(dx,dz)-s.base;
        g.yaw=s.base+atan2(sin(angle),cos(angle))*turn;
        g.openPalm=ease(1.23,1.87);g.waveTime=t-1.87;
        if(t<-.35){s.duty='guide';s.weight=1-ease(-.94,-.35)}
        else if(t<3.68){s.duty='welcome';s.weight=ease(-.35,.34)*(1-ease(2.97,3.68))}
        else{s.duty='guide';s.weight=ease(3.68,4.34)}
        s.started=true;
      }else{
        g.yaw+=atan2(sin(yaw-g.yaw),cos(yaw-g.yaw))*(1-exp(-dt*7.5));
        if(s.duty!==duty&&s.weight>.1)s.weight=max(0,s.weight-dt*4.3);
        else{s.duty=duty;s.weight=duty?min(1,s.weight+dt*3.7):0}
        if(!s.started){s.weight=duty?1:0;s.started=true}
      }
      g.y=B.floor(g.x,g.z);
      g.color=((ctx.season===3?2:0)+(i%2))*8;
      g.duty=s.duty;g.weight=s.weight;g.action=moving?'walk':'idle';
      if(d2>.32**2)visible.push(g);
    }
    actors.update(visible,time,dt);
  });
  return guards;
}
