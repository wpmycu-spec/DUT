// Offscreen GLB portrait studio. All three crops use the same posed skin.
const capture = (() => {
  const T = THREE, rad = T.MathUtils.degToRad;
  const renderer = new T.WebGLRenderer({antialias: true, alpha: true});
  const scene = new T.Scene(), camera = new T.OrthographicCamera(-1, 1, 1, -1, .01, 20);
  const loader = new MidolanThree.GLTFLoader();
  const unit = {value: 1}, chin = {value: 0};
  // Keep untextured materials alive to reuse the driver programs between GLBs.
  const cloth = new Map(), ink = new Map();
  const output = document.createElement('canvas'), ctx = output.getContext('2d');
  renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    throw Error([gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex),
      gl.getShaderInfoLog(fragment)].join('\n'));
  };

  function pose(model) {
    const joints = {};
    model.traverse(o => { if (o.isBone) joints[o.name] = o; });
    for (const sign of [1, -1]) {
      const joint = name => joints[name + (sign > 0 ? 'L' : 'R')].rotation;
      // Earlier studies used outstretched arms. The cap rig already rests at the sides.
      if (!joints.CapL) {
        joint('Upper').set(.119, 0, -.138 * sign);
        joint('Lower').set(-.199, -.042 * sign, -.027 * sign);
        joint('Hand').y = -.139 * sign;
      }
      joint('Knuckles').z = -.12 * sign;
      joint('Digits').z = -.17 * sign;
      joint('Thigh').z = -.038 * sign;
      joint('Shoe').set(0, .084 * sign, .033 * sign);
    }
    joints.Tail.rotation.x = -.054;
    joints.Lengths.rotation.x = -.041;
    return joints;
  }

  function surface(part, kind) {
    const mat = new T.MeshBasicMaterial({map: part.material.map, side: T.DoubleSide, vertexColors: true});
    mat.customProgramCacheKey = () => kind;
    mat.onBeforeCompile = shader => {
      const varying = 'varying vec3 nV;\n';
      shader.vertexShader = varying + shader.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        #ifdef USE_SKINNING
          nV = transformedNormal;
        #else
          nV = normalMatrix * normal;
        #endif
      `);
      shader.fragmentShader = varying + shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec3 N = normalize(nV) * (gl_FrontFacing ? 1. : -1.);
        float L = dot(normalize(vec3(-.33,.68,.68)),N);
        vec3 shade = mix(vec3(.73,.687,.825),vec3(.88,.865,.926),smoothstep(-.04,.17,L));
        shade = mix(shade,vec3(1.),smoothstep(.18,.68,L));
        float r = 1. - smoothstep(.015,.26,abs(N.z));
        shade *= 1. - r*.095;
        shade += .054*r*smoothstep(.2,.8,N.y);
        ${kind === 'face' ? 'shade=mix(vec3(.948,.888,.920),vec3(1.),smoothstep(-.27,.47,L))*(1.-r*.04);' : ''}
        ${kind === 'eyes' ? 'shade=vec3(1.);' : ''}
        ${kind === 'hair' ? 'shade+=.031*pow(1.-abs(N.z),3.)*max(N.y,0.);' : ''}
        outgoingLight *= shade;
        #include <opaque_fragment>
      `);
    };
    return mat;
  }

  function outlineMaterial(part, kind) {
    const face = kind === 'face', hair = kind === 'hair';
    const tone = new T.Color(face || part.name === 'Auricle' ? 0x935a59 : hair ? 0x413038 : 0x54485e);
    return new T.ShaderMaterial({
      side: T.BackSide, uniforms: {unit, chin, tone: {value: tone}},
      vertexShader: `
        uniform float unit, chin;
        #include <skinning_pars_vertex>
        void main() {
          vec3 objectNormal=normal;
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          #include <begin_vertex>
          #include <skinning_vertex>
          vec3 n = normalize(normalMatrix*objectNormal);
          vec4 pos = modelViewMatrix*vec4(transformed,1.);
          float w = min(.00088,unit*${face ? '1.19' : hair ? '.87' : '.78'})*(1.-.18*n.y);
          ${face ? 'w*=1.-smoothstep(.032,.075,position.z)*smoothstep(.0,.008,abs(position.x))*smoothstep(.05,.082,position.y-chin)*(1.-smoothstep(.13,.16,position.y-chin));' : ''}
          pos.xy += n.xy*w;
          pos.z += min(n.z,0.)*w-.00013;
          gl_Position = projectionMatrix*pos;
        }`,
      fragmentShader: `
        uniform vec3 tone;
        void main() {
          gl_FragColor=vec4(tone,1.);
          #include <colorspace_fragment>
        }`
    });
  }

  function outline(part, kind) {
    const key = part.name === 'Auricle' ? 'ear' : kind;
    if (!ink.has(key)) ink.set(key, outlineMaterial(part, kind));
    const edge = ink.get(key);
    const rim = part.isSkinnedMesh ? new T.SkinnedMesh(part.geometry, edge) : new T.Mesh(part.geometry, edge);
    if (part.isSkinnedMesh) rim.bind(part.skeleton, part.bindMatrix);
    rim.frustumCulled = false;
    rim.renderOrder = 1;
    part.add(rim);
  }

  function dress(model) {
    const parts = [];
    model.traverse(o => { if (o.isMesh) parts.push(o); });
    for (const part of parts) {
      // A glove or shorts can move entirely away from its bind-pose
      // sphere in tightly cropped animation plates. Keep the fill and
      // its ink shell together in the studio.
      if (part.isSkinnedMesh) part.frustumCulled = false;
      const name = part.name;
      const kind = name === 'Head' ? 'face' : /^(Eye|Lids|Optical)/.test(name) ? 'eyes'
        : /hair|ponytail|fringe|braid/i.test(name) || part.userData.part === 'tail' ? 'hair' : 'cloth';
      const original = part.material;
      if (!original.map && !cloth.has(kind)) cloth.set(kind, surface(part, kind));
      part.material = original.map ? surface(part, kind) : cloth.get(kind);
      original.dispose();
      if (kind !== 'eyes' && !name.includes('tape')) outline(part, kind);
    }
  }

  // Supersample cards, retaining transparent antialiased edges. Larger review
  // panels are captured directly at their intended size.
  function photograph(model, width, height, span, focus, angles, format, sideX = 0) {
    const card = format === 'webp', alpha = format !== 'jpeg', scale = card ? 2 : 1;
    output.width = width * angles.length;
    output.height = height;
    ctx.imageSmoothingQuality = 'high';
    renderer.setSize(width * scale, height * scale, false);
    renderer.setClearColor(alpha ? 0 : 0xfaf8f6, alpha ? 0 : 1);
    camera.top = span * .5;
    camera.bottom = -camera.top;
    camera.right = camera.top * width / height;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    unit.value = span / height;
    angles.forEach((yaw, i) => {
      model.rotation.y = rad(yaw);
      camera.position.set(yaw === -90 ? sideX : 0, focus, 4);
      renderer.render(scene, camera);
      ctx.drawImage(renderer.domElement, i * width, 0, width, height);
    });
    return output.toDataURL('image/' + format, card ? .955 : .946).split(',')[1];
  }

  return async (key, options) => {
    const {scene: model, animations} = options.buffer ? await loader.parseAsync(options.buffer,'') :
      await loader.loadAsync('/' + key + '.glb');
    const images = {};
    scene.add(model);
    const joints = pose(model);
    if (options.ruler) {
      // Standing sheets use the measured neutral leg and foot axes.
      for (const side of ['L', 'R']) {
        joints['Thigh'+side].rotation.set(0,0,0);
        joints['Shoe'+side].rotation.set(0,0,0);
      }
    }
    model.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(model, true);
    const top = box.max.y, size = top - box.min.y;
    // Use the actual chin and hair bounds. Hats, tied hair, and changes in
    // neck length then leave the same clearance at the top of every card.
    chin.value = new T.Box3().setFromObject(model.getObjectByName('Head'), true).min.y;
    dress(model);
    if (options.inspect) return options.inspect({renderer,scene,camera,unit,model,T,animations});
    if (options.ruler) {
      // Two samples per 2 mm unit, exact orthographic ground y=860.
      for (const a of [0, -90, 180, 90]) {
        // The wedding train projects beyond the standard 37 cm half sheet.
        const width = key === 'bride' ? 1300 : 740;
        images['axis'+a+'.png'] = photograph(model, width, 1750, 1.75, .845, [a], 'png', 0);
      }
    }
    if (options.panels) {
      const span = Math.max(size, (box.max.z - box.min.z) * 1024 / 576) * 1.074;
      images['panel.jpg'] = photograph(model, 576, 1024, span,
        (box.min.y + top) * .5, [0, -90, 180], 'jpeg', -(box.min.z + box.max.z) / 2);
    }
    if (options.head) {
      const span = top - chin.value + .127;
      images['head.jpg'] = photograph(model, 840, 672, span, top + .014 - span / 2, [12], 'jpeg');
    }
    if (options.profiles) {
      const span = Math.max(.325, top - chin.value + .086);
      images['profiles.jpg'] = photograph(model, 590, 570, span, chin.value + span / 2 - .061,
        [0, -40, -90, 157], 'jpeg');
    }
    if (options.album) {
      const span = Math.max(.582, top - chin.value + .305);
      images['bust.webp'] = photograph(model, 672, 736, span, top + .027 - span / 2, [-24], 'webp');
    }
    if (options.card) {
      joints.Skull.rotation.y = rad(-8);
      joints.Skull.rotation.z = rad(-2);
      const span = Math.max(.525, top - chin.value + .243);
      images['card.webp'] = photograph(model, 288, 336, span, top + .019 - span / 2, [15], 'webp');
    }
    scene.remove(model);
    const resources = new Set();
    model.traverse(o => {
      if (!o.isMesh) return;
      resources.add(o.geometry);
      if (o.skeleton) resources.add(o.skeleton);
      if (o.material.map) resources.add(o.material).add(o.material.map);
    });
    resources.forEach(r => { r.dispose(); r.image?.close?.(); });
    return images;
  };
})();
