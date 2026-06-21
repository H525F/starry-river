/**
 * 千古星河 · 历史名人星云
 * 帝王将相、文人墨客、科学巨匠 → 星辰
 * 每个朝代 = 独立星系（螺旋/椭圆/棒旋/环状/不规则/三叶）
 * 宇宙之眼 · 10层分层渲染 · 同星系内微丝光线引导关系
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

// ============================================
// 全局状态
// ============================================
const state = {
    activeFilters:    { dynasties: new Set(), fields: new Set() },
    highlightedStar:  null, selectedStar: null,
    flyTarget: null, flyLookAt: null, isFlying: false,
    connectionLines: [],
    starMeshes:       new Map(),
    galaxyCores:      [],       // 每个星系的"宇宙之眼"
    galaxyDust:       [],       // 每个星系的粒子尘埃臂
    bgStars:          null,
    nebulae:          [],
    dustParticles:    null, dustVelocities: null,
    pulseDots:        [],
    clickBursts:      [],    // 点击流光爆发特效
    cosmicDragon:     null,  // 宇宙龙腾粒子
    cosmicChars:      [],    // 宇宙巨字
    time:             0,
    charTimer:        0,
    charIndex:        0,
    ambientShowTimer: 0,     // 虚空随机弹窗计时
    ambientFigureId:  null,
    keys:            { w: false, a: false, s: false, d: false }, // WASD移动
};

// ============================================
// Three.js 初始化
// ============================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x010108);
scene.fog = new THREE.FogExp2(0x010108, 0.0000025);

const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
container.appendChild(renderer.domElement);

// 后处理：泛光特效
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth/2, window.innerHeight/2), 0.8, 0.4, 0.85);
bloomPass.threshold = 0.15;
bloomPass.strength = 1.0;
bloomPass.radius = 0.5;
composer.addPass(bloomPass);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.5, 3500);
camera.position.set(0, 60, 180);
camera.lookAt(0, 0, -30);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.12;
controls.minDistance = 20; controls.maxDistance = 3200;
controls.maxPolarAngle = Math.PI * 0.82; controls.target.set(0, 0, 0);
controls.rotateSpeed = 0.3; controls.zoomSpeed = 0.6; controls.panSpeed = 0.4;
controls.autoRotate = true; controls.autoRotateSpeed = 0.06;
controls.update();

scene.add(new THREE.AmbientLight(0x060618, 0.7));

// ============================================
// 工具：纹理
// ============================================
function makeGlowTex(innerHex, size = 256) {
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const cx = size / 2, cy = size / 2;
    const r = parseInt(innerHex.slice(1,3),16), g = parseInt(innerHex.slice(3,5),16), b = parseInt(innerHex.slice(5,7),16);
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, size / 2);
    grad.addColorStop(0, `rgba(${Math.min(255,r+40)},${Math.min(255,g+40)},${Math.min(255,b+40)},0.9)`);
    grad.addColorStop(0.05, `rgba(${r},${g},${b},0.7)`);
    grad.addColorStop(0.2, `rgba(${r},${g},${b},0.3)`);
    grad.addColorStop(0.45, `rgba(${r},${g},${b},0.04)`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c); tex.needsUpdate = true;
    return tex;
}
const glowTexCache = {};
function cachedGlowTex(hex) { if (!glowTexCache[hex]) glowTexCache[hex] = makeGlowTex(hex); return glowTexCache[hex]; }

// 光点纹理
function makePointTex(hex, size = 64) {
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const cx = size / 2, cy = size / 2;
    const r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, size / 2);
    grad.addColorStop(0,      `rgba(255,255,255,1)`);
    grad.addColorStop(0.02,   `rgba(${Math.min(255,r+100)},${Math.min(255,g+100)},${Math.min(255,b+100)},1)`);
    grad.addColorStop(0.08,   `rgba(${r},${g},${b},0.9)`);
    grad.addColorStop(0.25,   `rgba(${r},${g},${b},0.35)`);
    grad.addColorStop(0.5,    `rgba(${r},${g},${b},0.05)`);
    grad.addColorStop(1,      'rgba(0,0,0,0)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c); tex.needsUpdate = true;
    return tex;
}

// 十字衍射星芒纹理
function makeSpikeTex(hex, size = 256) {
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const cx = size/2, cy = size/2;
    const r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);

    // 十字光芒
    for (let arm = 0; arm < 4; arm++) {
        const angle = (arm / 4) * Math.PI;
        const grad = ctx.createLinearGradient(
            cx - Math.cos(angle) * size*0.02, cy - Math.sin(angle) * size*0.02,
            cx + Math.cos(angle) * size*0.48, cy + Math.sin(angle) * size*0.48
        );
        grad.addColorStop(0, `rgba(${Math.min(255,r+100)},${Math.min(255,g+100)},${Math.min(255,b+100)},1)`);
        grad.addColorStop(0.02, `rgba(${r},${g},${b},0.8)`);
        grad.addColorStop(0.15, `rgba(${r},${g},${b},0.3)`);
        grad.addColorStop(0.4, `rgba(${r},${g},${b},0.05)`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.save();
        ctx.translate(cx, cy); ctx.rotate(angle);
        ctx.fillRect(-size*0.02, -size*0.01, size*0.5, size*0.02);
        ctx.restore();
    }
    // 更细的次级光芒
    for (let arm = 0; arm < 4; arm++) {
        const angle = (arm / 4) * Math.PI + Math.PI/4;
        const grad = ctx.createLinearGradient(cx, cy, cx+Math.cos(angle)*size*0.35, cy+Math.sin(angle)*size*0.35);
        grad.addColorStop(0, `rgba(${Math.min(255,r+80)},${Math.min(255,g+80)},${Math.min(255,b+80)},0.6)`);
        grad.addColorStop(0.3, `rgba(${r},${g},${b},0.1)`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
        ctx.fillRect(-size*0.005, -size*0.003, size*0.38, size*0.006);
        ctx.restore();
    }
    // 中心亮点
    const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, size*0.04);
    cg.addColorStop(0, 'white'); cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg; ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(c); tex.needsUpdate = true;
    return tex;
}

// 瞳孔渐变纹理 — 纯白核心 → 深暗边缘（解决过曝）
function makePupilGradTex(innerColor, outerColor, size = 512) {
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const cx = size / 2, cy = size / 2;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, size / 2);
    grad.addColorStop(0,      innerColor);
    grad.addColorStop(0.03,   innerColor);
    grad.addColorStop(0.12,   outerColor);
    grad.addColorStop(0.35,   'rgba(20,15,10,0.3)');
    grad.addColorStop(0.6,    'rgba(10,8,5,0.08)');
    grad.addColorStop(0.85,   'rgba(5,4,2,0.01)');
    grad.addColorStop(1,      'rgba(0,0,0,0)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c); tex.needsUpdate = true;
    return tex;
}

// ============================================
// 1. 科幻壮阔深空背景
// ============================================
function createBackgroundStars() {
    // === 第1层：远景极密星场 (20000颗，5层深度) ===
    const bgCount = 15000;
    const bgPos = new Float32Array(bgCount * 3), bgCol = new Float32Array(bgCount * 3), bgSiz = new Float32Array(bgCount);
    const spectra = [
        [0.45,0.5,1.0],[0.55,0.65,1.0],[0.7,0.75,1.0],[0.88,0.9,1.0],
        [1.0,0.94,0.7],[1.0,0.88,0.6],[1.0,0.72,0.4],[1.0,0.55,0.25],[1.0,0.35,0.15],
        [0.3,0.65,0.85],[0.4,0.55,0.9],[0.5,0.7,0.8],
    ];
    function wSpec(){return spectra[Math.floor(Math.random()*spectra.length)];}
    for(let i=0;i<bgCount;i++){
        const th=Math.random()*Math.PI*2,ph=Math.acos(2*Math.random()-1);
        const layer=Math.floor(Math.random()*5);
        const radii=[14,28,48,70,100];
        const r=radii[layer]+(Math.random()-0.5)*16;
        bgPos[i*3]=r*Math.sin(ph)*Math.cos(th);bgPos[i*3+1]=r*Math.sin(ph)*Math.sin(th);bgPos[i*3+2]=r*Math.cos(ph);
        const sp=wSpec();const br=0.12+Math.random()*0.5;
        bgCol[i*3]=sp[0]*br;bgCol[i*3+1]=sp[1]*br;bgCol[i*3+2]=sp[2]*br;
        bgSiz[i]=[0.05,0.03,0.018,0.01,0.005][layer]*(0.3+Math.random()*1.7);
    }
    const bgG=new THREE.BufferGeometry();
    bgG.setAttribute('position',new THREE.BufferAttribute(bgPos,3));
    bgG.setAttribute('color',new THREE.BufferAttribute(bgCol,3));
    bgG.setAttribute('size',new THREE.BufferAttribute(bgSiz,1));
    const bgM=new THREE.ShaderMaterial({
        uniforms:{uTime:{value:0}},
        vertexShader:`attribute float size;varying vec3 vC;varying float vS;
            void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=size*(160.0/-mv.z);gl_Position=projectionMatrix*mv;vC=color;vS=size;}`,
        fragmentShader:`varying vec3 vC;varying float vS;uniform float uTime;
            void main(){float d=length(gl_PointCoord-0.5)*2.0;float a=1.0-smoothstep(0.0,1.0,d);a=pow(a,1.15);
            float tw=0.68+0.32*sin(uTime*1.3+vS*45.0);gl_FragColor=vec4(vC*tw,a*0.58);}`,
        transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexColors:true,
    });
    state.bgStars=new THREE.Points(bgG,bgM);state.bgStars.name='bgStars';scene.add(state.bgStars);
// 第二层：随机细碎繁星25000颗
var s2C=12000,s2P=new Float32Array(s2C*3),s2L=new Float32Array(s2C*3);
for(var i=0;i<s2C;i++){var th=Math.random()*Math.PI*2,ph=Math.acos(2*Math.random()-1),r=10+Math.random()*80;
s2P[i*3]=r*Math.sin(ph)*Math.cos(th);s2P[i*3+1]=r*Math.sin(ph)*Math.sin(th);s2P[i*3+2]=r*Math.cos(ph);
var b=0.1+Math.random()*0.35;s2L[i*3]=0.6*b;s2L[i*3+1]=0.7*b;s2L[i*3+2]=1*b;}
var s2G=new THREE.BufferGeometry();s2G.setAttribute('position',new THREE.BufferAttribute(s2P,3));s2G.setAttribute('color',new THREE.BufferAttribute(s2L,3));
var s2M=new THREE.Points(s2G,new THREE.PointsMaterial({size:0.07,sizeAttenuation:true,vertexColors:true,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:0.5}));
s2M.name='secondaryStars';scene.add(s2M);
// 第三层：远景微弱星云15000颗
var s3C=8000,s3P=new Float32Array(s3C*3),s3L=new Float32Array(s3C*3);
for(var i=0;i<s3C;i++){var th=Math.random()*Math.PI*2,ph=Math.acos(2*Math.random()-1),r=40+Math.random()*90;
s3P[i*3]=r*Math.sin(ph)*Math.cos(th);s3P[i*3+1]=r*Math.sin(ph)*Math.sin(th);s3P[i*3+2]=r*Math.cos(ph);
var t=Math.random();s3L[i*3]=t<0.4?0.2:(t<0.7?0.15:0.08);s3L[i*3+1]=t<0.4?0.12:(t<0.7?0.25:0.1);s3L[i*3+2]=t<0.4?0.35:(t<0.7?0.3:0.08);}
var s3G=new THREE.BufferGeometry();s3G.setAttribute('position',new THREE.BufferAttribute(s3P,3));s3G.setAttribute('color',new THREE.BufferAttribute(s3L,3));
var s3M=new THREE.Points(s3G,new THREE.PointsMaterial({size:0.18,sizeAttenuation:true,vertexColors:true,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:0.2}));
s3M.name='farNebula';scene.add(s3M);
// 第四层：辅助填充小星体30000颗
var s4C=10000,s4P=new Float32Array(s4C*3),s4L=new Float32Array(s4C*3);
for(var i=0;i<s4C;i++){var th=Math.random()*Math.PI*2,ph=Math.acos(2*Math.random()-1),r=3+Math.random()*55;
s4P[i*3]=r*Math.sin(ph)*Math.cos(th);s4P[i*3+1]=r*Math.sin(ph)*Math.sin(th)*0.08;s4P[i*3+2]=r*Math.cos(ph);
var b=0.08+Math.random()*0.25;s4L[i*3]=0.5*b;s4L[i*3+1]=0.6*b;s4L[i*3+2]=0.9*b;}
var s4G=new THREE.BufferGeometry();s4G.setAttribute('position',new THREE.BufferAttribute(s4P,3));s4G.setAttribute('color',new THREE.BufferAttribute(s4L,3));
var s4M=new THREE.Points(s4G,new THREE.PointsMaterial({size:0.06,sizeAttenuation:true,vertexColors:true,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:0.45}));
s4M.name='fillStars';scene.add(s4M);

    // === 第2层：壮丽银河带 (8000颗，沿盘面蜿蜒) ===
    const mwCount=4000;
    const mwPos=new Float32Array(mwCount*3),mwCol=new Float32Array(mwCount*3),mwSiz=new Float32Array(mwCount);
    for(let i=0;i<mwCount;i++){
        const a=Math.random()*Math.PI*2;
        const r=16+Math.random()*75;
        // 银河带波纹扭曲
        const wave=Math.sin(a*3+r*0.08)*1.5+Math.cos(a*5)*0.8;
        const y=(Math.random()-0.5)*2.2*(1-Math.min(r/75,1)*0.55)+wave;
        mwPos[i*3]=Math.cos(a)*r;mwPos[i*3+1]=y;mwPos[i*3+2]=Math.sin(a)*r;
        const distFromPlane=Math.abs(y)/(2.5+wave*0.5);
        const br=(0.05+Math.random()*0.18)*(1-distFromPlane*0.7);
        // 银河带颜色：蓝白→暖白渐变
        const warm=r/75;
        mwCol[i*3]=(0.4+warm*0.35)*br;mwCol[i*3+1]=(0.45+warm*0.3)*br;mwCol[i*3+2]=(0.65-warm*0.2)*br;
        mwSiz[i]=0.008+Math.random()*0.04*(1-distFromPlane*0.6);
    }
    const mwG=new THREE.BufferGeometry();
    mwG.setAttribute('position',new THREE.BufferAttribute(mwPos,3));
    mwG.setAttribute('color',new THREE.BufferAttribute(mwCol,3));
    mwG.setAttribute('size',new THREE.BufferAttribute(mwSiz,1));
    const mwPts=new THREE.Points(mwG,new THREE.PointsMaterial({
        size:0.022,vertexColors:true,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:0.38,
    }));
    mwPts.name='milkyWay';scene.add(mwPts);

    // === 第3层：亮星团 (带星芒的亮星) ===
    const bsCount=150;
    for(let i=0;i<bsCount;i++){
        const th=Math.random()*Math.PI*2,ph=Math.acos(2*Math.random()-1),r=20+Math.random()*65;
        const sp=wSpec();
        const hex='#'+[sp[0],sp[1],sp[2]].map(v=>Math.floor(v*255).toString(16).padStart(2,'0')).join('');
        // 大亮星加星芒
        const tex=makePointTex(hex,64);
        const dot=new THREE.Sprite(new THREE.SpriteMaterial({
            map:tex,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:0.5+Math.random()*0.5,
        }));
        const ss=0.12+Math.random()*0.5;
        dot.scale.set(ss,ss,1);
        dot.position.set(r*Math.sin(ph)*Math.cos(th),r*Math.sin(ph)*Math.sin(th),r*Math.cos(ph));
        dot.userData={type:'brightStar',phase:Math.random()*Math.PI*2,speed:0.2+Math.random()*1.2};
        scene.add(dot);
        if(!state._brightStars)state._brightStars=[];
        state._brightStars.push(dot);
    }
}

// ============================================
// 2. 壮丽星云系统 (大规模彩色气体云 + 暗尘埃带)
// ============================================
function createNebulaCloud(center, spread, palette, count=2500, flattenY=0.35) {
    const pos=new Float32Array(count*3),col=new Float32Array(count*3),siz=new Float32Array(count);
    for(let i=0;i<count;i++){
        const th=Math.random()*Math.PI*2,ph=Math.acos(2*Math.random()-1);
        const r=Math.pow(Math.random(),0.48)*spread;
        pos[i*3]=center.x+r*Math.sin(ph)*Math.cos(th)*(0.5+Math.random()*1.5);
        pos[i*3+1]=center.y+r*Math.sin(ph)*Math.sin(th)*flattenY;
        pos[i*3+2]=center.z+r*Math.cos(ph)*(0.5+Math.random()*1.5);
        const pi=Math.floor(Math.random()*palette.length);
        const b=0.04+Math.random()*0.2;
        col[i*3]=palette[pi][0]*b;col[i*3+1]=palette[pi][1]*b;col[i*3+2]=palette[pi][2]*b;
        siz[i]=0.06+Math.random()*0.55;
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.BufferAttribute(col,3));
    g.setAttribute('size',new THREE.BufferAttribute(siz,1));
    const m=new THREE.ShaderMaterial({
        uniforms:{uTime:{value:0}},
        vertexShader:`attribute float size;varying vec3 vC;varying float vA;
            void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=size*(110.0/-mv.z);gl_Position=projectionMatrix*mv;vC=color;vA=size;}`,
        fragmentShader:`varying vec3 vC;varying float vA;
            void main(){float d=length(gl_PointCoord-0.5)*2.0;float a=1.0-smoothstep(0.0,1.0,d);a=pow(a,2.4)*0.38;gl_FragColor=vec4(vC,a);}`,
        transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexColors:true,
    });
    const neb=new THREE.Points(g,m);neb.userData={rotSpeed:0.005+Math.random()*0.02};
    scene.add(neb);state.nebulae.push(neb);
}

function createAllNebulae() {
    // 深紫蓝星云 — 左上
    // 深紫红 — 左侧大片
    createNebulaCloud(new THREE.Vector3(-32,12,-40),38,[[0.5,0.04,0.4],[0.4,0.02,0.35],[0.55,0.06,0.45],[0.35,0.01,0.3],[0.45,0.08,0.5]],1800,0.25);
    // 青蓝 — 右侧
    createNebulaCloud(new THREE.Vector3(30,-6,-38),32,[[0.04,0.5,0.65],[0.02,0.45,0.6],[0.06,0.55,0.7],[0.03,0.42,0.55]],1800,0.25);
    // 品红 — 中心偏下
    createNebulaCloud(new THREE.Vector3(-2,-6,-50),42,[[0.5,0.05,0.3],[0.45,0.03,0.25],[0.55,0.08,0.35],[0.4,0.02,0.2]],2000,0.2);
    // 紫罗兰 — 左上远处
    createNebulaCloud(new THREE.Vector3(-28,18,-44),30,[[0.35,0.08,0.55],[0.3,0.05,0.5],[0.4,0.12,0.6],[0.25,0.04,0.45]],1500,0.25);
    // 青绿 — 右上
    createNebulaCloud(new THREE.Vector3(24,12,-38),28,[[0.03,0.5,0.45],[0.01,0.45,0.4],[0.06,0.55,0.5],[0.02,0.48,0.48]],1500,0.25);
    // 暗红褐 — 下方
    createNebulaCloud(new THREE.Vector3(0,-16,-42),34,[[0.3,0.04,0.02],[0.25,0.02,0.01],[0.35,0.06,0.03]],1600,0.16);
    // 亮蓝白 — 正后方深处
    createNebulaCloud(new THREE.Vector3(0,3,-58),40,[[0.35,0.5,0.75],[0.3,0.45,0.7],[0.4,0.55,0.8],[0.25,0.4,0.65]],2000,0.22);

    // === 暗尘埃带 (深暗粒子，非AdditiveBlending → 用低亮度模拟吸收) ===
    const darkCount=2000;
    const dp=new Float32Array(darkCount*3),dc=new Float32Array(darkCount*3);
    for(let i=0;i<darkCount;i++){
        const a=Math.random()*Math.PI*2,r=20+Math.random()*55;
        const y=(Math.random()-0.5)*1.8;
        dp[i*3]=Math.cos(a)*r;dp[i*3+1]=y;dp[i*3+2]=Math.sin(a)*r;
        dc[i*3]=0.02;dc[i*3+1]=0.015;dc[i*3+2]=0.03;
    }
    const dg=new THREE.BufferGeometry();
    dg.setAttribute('position',new THREE.BufferAttribute(dp,3));
    dg.setAttribute('color',new THREE.BufferAttribute(dc,3));
    const darkDust=new THREE.Points(dg,new THREE.PointsMaterial({
        size:0.08,vertexColors:true,blending:THREE.NormalBlending,depthWrite:false,transparent:true,opacity:0.25,
    }));
    darkDust.name='darkDust';scene.add(darkDust);
}

// ============================================
// 3. 各朝代的"宇宙之眼"星系
// ============================================
function createCentralEye() {
    // 宇宙之眼 — 10层严格分层叠加，纯白核心→深暗边缘，解决过曝
    const group = new THREE.Group();
    const Ex = 300; // 椭圆X半轴（狭长眼形，水平拉伸）
    const Ey = 120; // 椭圆Y半轴（压扁 → 杏仁眼/神之凝视）

    // 辅助：创建椭圆缩放数组
    function ellipseScale(rx, ry) { return { x: rx * 2, y: ry * 2 }; }

    // ================================================================
    // 第0层：瞳孔纯白核心（极亮极小，AdditiveBlending）
    // ================================================================
    const pupilTex = makePupilGradTex('rgba(255,255,255,1)', 'rgba(255,250,240,0.7)', 512);
    const pupil = new THREE.Sprite(new THREE.SpriteMaterial({
        map: pupilTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.88,
    }));
    const p0 = ellipseScale(Ex * 0.06, Ey * 0.06); // ~14×11
    pupil.scale.set(p0.x, p0.y, 1);
    pupil.name = 'L0_pupil';
    pupil.renderOrder = 0;
    group.add(pupil);

    // ================================================================
    // 第1层：内层红膜/虹膜（微白过渡 → 暖白，AdditiveBlending）
    // ================================================================
    const iris1Tex = makePupilGradTex('rgba(255,252,248,1)', 'rgba(240,220,180,0.6)', 512);
    const iris1 = new THREE.Sprite(new THREE.SpriteMaterial({
        map: iris1Tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.42,
    }));
    const p1 = ellipseScale(Ex * 0.07, Ey * 0.055);
    iris1.scale.set(p1.x, p1.y, 1);
    iris1.name = 'L1_innerIris';
    iris1.renderOrder = 1;
    group.add(iris1);

    // ================================================================
    // 第2层：外层红膜（深暗渐变 → 暖棕暗色，AdditiveBlending 低透明度）
    // ================================================================
    const iris2Tex = makePupilGradTex('rgba(220,180,140,0.8)', 'rgba(60,35,15,0.15)', 512);
    const iris2 = new THREE.Sprite(new THREE.SpriteMaterial({
        map: iris2Tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.25,
    }));
    const p2 = ellipseScale(Ex * 0.09, Ey * 0.07);
    iris2.scale.set(p2.x, p2.y, 1);
    iris2.name = 'L2_outerIris';
    iris2.renderOrder = 2;
    group.add(iris2);

    // ================================================================
    // 第3层：光学镜头薄膜（极淡暖色→暗，模拟镜头镀膜反射）
    // ================================================================
    const filmTex = makePupilGradTex('rgba(180,150,120,0.4)', 'rgba(25,15,8,0.05)', 512);
    const film = new THREE.Sprite(new THREE.SpriteMaterial({
        map: filmTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.12,
    }));
    const p3 = ellipseScale(Ex * 0.12, Ey * 0.09);
    film.scale.set(p3.x, p3.y, 1);
    film.name = 'L3_lensFilm';
    film.renderOrder = 3;
    group.add(film);

    // ================================================================
    // 第4层：第一层内光晕（暖白 → 消散）
    // ================================================================
    const glow1Tex = makePupilGradTex('rgba(200,170,130,0.5)', 'rgba(30,20,10,0.06)', 512);
    const glow1 = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glow1Tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.16,
    }));
    const p4 = ellipseScale(Ex * 0.18, Ey * 0.13);
    glow1.scale.set(p4.x, p4.y, 1);
    glow1.name = 'L4_innerGlow';
    glow1.renderOrder = 4;
    group.add(glow1);

    // ================================================================
    // 第5层：第二层镜头光晕（更宽、更淡、深暗边缘）
    // ================================================================
    const glow2Tex = makePupilGradTex('rgba(140,110,80,0.35)', 'rgba(12,8,4,0.03)', 1024);
    const glow2 = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glow2Tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.1,
    }));
    const p5 = ellipseScale(Ex * 0.3, Ey * 0.22);
    glow2.scale.set(p5.x, p5.y, 1);
    glow2.name = 'L5_outerGlow';
    glow2.renderOrder = 5;
    group.add(glow2);

    // ================================================================
    // 第6层：椭圆轮廓环（粒子环，眼睛外边界）
    // ================================================================
    const ringCount = 1000;
    const rp = new Float32Array(ringCount * 3), rc = new Float32Array(ringCount * 3);
    const oRx = Ex * 0.5, oRy = Ey * 0.5; // 轮廓半径 = 瞳孔基准的50%
    for (let i = 0; i < ringCount; i++) {
        const a = (i / ringCount) * Math.PI * 2;
        const r = (oRx * oRy) / Math.sqrt((oRy * Math.cos(a)) ** 2 + (oRx * Math.sin(a)) ** 2);
        const h = (Math.random() - 0.5) * 1.2;
        const dr = (Math.random() - 0.5) * 2.5;
        rp[i*3]=Math.cos(a)*(r+dr); rp[i*3+1]=h; rp[i*3+2]=Math.sin(a)*(r+dr);
        const br=0.15+Math.random()*0.3;
        rc[i*3]=1*br; rc[i*3+1]=0.85*br; rc[i*3+2]=0.5*br;
    }
    const rg=new THREE.BufferGeometry();
    rg.setAttribute('position',new THREE.BufferAttribute(rp,3));
    rg.setAttribute('color',new THREE.BufferAttribute(rc,3));
    const outlineRing = new THREE.Points(rg, new THREE.PointsMaterial({
        size:0.8, vertexColors:true, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, opacity:0.28,
    }));
    outlineRing.name = 'L6_outline';
    outlineRing.renderOrder = 6;
    group.add(outlineRing);

    // ================================================================
    // 第7层：上下瞳孔垂直弧边（眼睑弧线）
    // ================================================================
    function createEyelid(name, angleRange, renderOrder) {
        const count = 500;
        const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
        const lRx = Ex * 0.55, lRy = Ey * 0.5;
        for (let i = 0; i < count; i++) {
            const t = i / count;
            const a = angleRange[0] + t * (angleRange[1] - angleRange[0]);
            const r = (lRx * lRy) / Math.sqrt((lRy * Math.cos(a)) ** 2 + (lRx * Math.sin(a)) ** 2);
            const sr = r + (Math.random()-0.5)*3;
            const sh = (Math.random()-0.5)*1.2;
            pos[i*3]=Math.cos(a)*sr; pos[i*3+1]=Math.sin(a)*sr+sh; pos[i*3+2]=Math.sin(Math.random()*Math.PI*2)*0.8;
            const br=0.2+Math.random()*0.35;
            col[i*3]=1*br; col[i*3+1]=0.85*br; col[i*3+2]=0.45*br;
        }
        const g=new THREE.BufferGeometry();
        g.setAttribute('position',new THREE.BufferAttribute(pos,3));
        g.setAttribute('color',new THREE.BufferAttribute(col,3));
        const pts = new THREE.Points(g, new THREE.PointsMaterial({
            size:0.9, vertexColors:true, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, opacity:0.35,
        }));
        pts.name = name; pts.renderOrder = renderOrder;
        return pts;
    }
    const upperLid = createEyelid('L7_upperLid', [Math.PI * 0.08, Math.PI * 0.92], 7);
    group.add(upperLid);
    const lowerLid = createEyelid('L7_lowerLid', [-Math.PI * 0.92, -Math.PI * 0.08], 7);
    group.add(lowerLid);

    // ================================================================
    // 第8层：狭长眼尾光翼 — 神圣科幻放射星芒（左右各3层递进）
    // ================================================================
    function createWingRays(side, count, lengthMult, ySpread, opacity, size) {
        const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
        const baseAngle = side > 0 ? 0 : Math.PI;
        for (let i = 0; i < count; i++) {
            // 狭长锥形分布：角度范围窄，距离远
            const spreadAngle = (Math.random() - 0.5) * 0.22; // 极窄角 → 狭长光束
            const r = Ex * 0.3 + Math.random() * Ex * lengthMult;
            const angle = baseAngle + spreadAngle;
            // 沿眼尾方向略微弯曲
            const curveY = (r / (Ex * lengthMult)) * ySpread * (Math.random() - 0.3);
            pos[i*3]=Math.cos(angle)*r;
            pos[i*3+1]=curveY + (Math.random()-0.5)*1.2;
            pos[i*3+2]=Math.sin(angle)*r;
            const distFalloff = 1 - (r / (Ex * lengthMult)) * 0.7;
            const angleFalloff = 1 - Math.abs(spreadAngle) / 0.25;
            const br = (0.04 + Math.random() * 0.3) * distFalloff * angleFalloff;
            col[i*3]=1*br; col[i*3+1]=0.82*br; col[i*3+2]=0.5*br;
        }
        const g=new THREE.BufferGeometry();
        g.setAttribute('position',new THREE.BufferAttribute(pos,3));
        g.setAttribute('color',new THREE.BufferAttribute(col,3));
        const pts = new THREE.Points(g, new THREE.PointsMaterial({
            size, vertexColors:true, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, opacity,
        }));
        return pts;
    }
    // 右眼尾 — 3层递进光翼（内→外：密→疏、亮→淡、窄→宽）
    const r1 = createWingRays(1, 200, 1.8, 2.5, 0.38, 0.8);  // 内层：最密最亮
    r1.name = 'L8_wingR1'; r1.renderOrder = 8; group.add(r1);
    const r2 = createWingRays(1, 150, 2.5, 4.0, 0.22, 0.55); // 中层
    r2.name = 'L8_wingR2'; r2.renderOrder = 8; group.add(r2);
    const r3 = createWingRays(1, 100, 3.5, 6.0, 0.1, 0.35);  // 外层：最疏最淡最长
    r3.name = 'L8_wingR3'; r3.renderOrder = 8; group.add(r3);

    // 左眼尾
    const l1 = createWingRays(-1, 200, 1.8, 2.5, 0.38, 0.8);
    l1.name = 'L8_wingL1'; l1.renderOrder = 8; group.add(l1);
    const l2 = createWingRays(-1, 150, 2.5, 4.0, 0.22, 0.55);
    l2.name = 'L8_wingL2'; l2.renderOrder = 8; group.add(l2);
    const l3 = createWingRays(-1, 100, 3.5, 6.0, 0.1, 0.35);
    l3.name = 'L8_wingL3'; l3.renderOrder = 8; group.add(l3);

    // === 神圣垂直光柱（上下各一束，模拟教堂光窗） ===
    function createVerticalPillar(direction, count) {
        const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
        const baseY = direction > 0 ? Ey * 0.4 : -Ey * 0.4;
        for (let i = 0; i < count; i++) {
            const t = Math.random();
            const y = baseY + direction * t * Ex * 1.5;
            const spread = (1 - t) * 2 + 0.2;
            pos[i*3]=(Math.random()-0.5)*spread;
            pos[i*3+1]=y;
            pos[i*3+2]=(Math.random()-0.5)*spread;
            const br = (0.02 + 0.12 * (1-t)) * (1 - Math.abs(pos[i*3])/spread);
            col[i*3]=0.9*br; col[i*3+1]=0.85*br; col[i*3+2]=1*br;
        }
        const g=new THREE.BufferGeometry();
        g.setAttribute('position',new THREE.BufferAttribute(pos,3));
        g.setAttribute('color',new THREE.BufferAttribute(col,3));
        return new THREE.Points(g, new THREE.PointsMaterial({
            size:0.5, vertexColors:true, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, opacity:0.18,
        }));
    }
    const pillarUp = createVerticalPillar(1, 300);
    pillarUp.name = 'L8_pillarUp'; pillarUp.renderOrder = 8; group.add(pillarUp);
    const pillarDown = createVerticalPillar(-1, 300);
    pillarDown.name = 'L8_pillarDown'; pillarDown.renderOrder = 8; group.add(pillarDown);

    // ================================================================
    // 第9层：四周弥散粒子云（包围眼睛的暖色微粒）
    // ================================================================
    const cloudCount = 800;
    const clp = new Float32Array(cloudCount * 3), clc = new Float32Array(cloudCount * 3);
    for (let i = 0; i < cloudCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const rx = Ex * 0.55, ry = Ey * 0.48;
        const baseR = (rx * ry) / Math.sqrt((ry * Math.cos(a)) ** 2 + (rx * Math.sin(a)) ** 2);
        const r = baseR + (Math.random()-0.5) * Ex * 0.2;
        const h = (Math.random()-0.5) * Ey * 0.3;
        clp[i*3]=Math.cos(a)*r; clp[i*3+1]=h; clp[i*3+2]=Math.sin(a)*r;
        const br=0.02+Math.random()*0.08;
        clc[i*3]=1*br; clc[i*3+1]=0.8*br; clc[i*3+2]=0.45*br;
    }
    const clg=new THREE.BufferGeometry();
    clg.setAttribute('position',new THREE.BufferAttribute(clp,3));
    clg.setAttribute('color',new THREE.BufferAttribute(clc,3));
    const cloud = new THREE.Points(clg, new THREE.PointsMaterial({
        size:1.2, vertexColors:true, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, opacity:0.22,
    }));
    cloud.name = 'L9_cloud'; cloud.renderOrder = 9;
    group.add(cloud);

    // ================================================================
    // 存储引用和基准数据
    // ================================================================
    const allSprites = [pupil, iris1, iris2, film, glow1, glow2];
    const allParticles = [outlineRing, upperLid, lowerLid, r1, r2, r3, l1, l2, l3, pillarUp, pillarDown, cloud];

    // 存储所有可呼吸缩放sprite的基准尺寸
    const baseScales = {};
    allSprites.forEach(s => { baseScales[s.name] = s.scale.clone(); });

    group.userData = {
        sprites: allSprites,
        particles: allParticles,
        baseScales,
        blinkTimer: 0,
        blinkInterval: 8 + Math.random() * 5,
        isBlinking: false,
        Ex, Ey,
    };
    group.position.set(0, 0, 0);
    scene.add(group);
    state.galaxyCores.push(group);
}

// ============================================
// 4. 星系螺旋臂粒子尘埃
// ============================================
function createGalaxyDustArm(config) {
    const group = new THREE.Group();
    const { center, type, radius, arms, armPitch, spread, coreColor } = config;
    const cc = new THREE.Color(coreColor || '#ffe4c4');
    const count = type === 'elliptical' || type === 'lenticular' ? 800 : 2000;

    const pos = new Float32Array(count*3), col = new Float32Array(count*3), siz = new Float32Array(count);
    for (let i = 0; i < count; i++) {
        let x = 0, y = 0, z = 0;

        if (type === 'elliptical' || type === 'lenticular') {
            const th = Math.random()*Math.PI*2, ph = Math.acos(2*Math.random()-1);
            const r = radius * Math.pow(Math.random(), 0.5) * 1.3;
            x = r*Math.sin(ph)*Math.cos(th);
            y = r*Math.sin(ph)*Math.sin(th) * (type==='lenticular'?0.2:0.4);
            z = r*Math.cos(ph);
        } else if (type === 'irregular') {
            const cl = Math.floor(Math.random() * 3);
            const ca = (cl/3)*Math.PI*2 + (Math.random()-0.5)*1.0;
            const cr = radius * Math.random() * 1.2;
            x = Math.cos(ca)*cr + (Math.random()-0.5)*spread*2;
            y = (Math.random()-0.5)*spread*2;
            z = Math.sin(ca)*cr + (Math.random()-0.5)*spread*2;
        } else if (type === 'triple') {
            const arm = Math.floor(Math.random() * 3);
            const aa = (arm/3)*Math.PI*2;
            const r = radius * (0.1 + Math.random() * 1.1);
            const sa = r * 0.4 + aa;
            const sc = (Math.random()-0.5)*spread*1.5;
            x = Math.cos(sa)*r + sc*Math.cos(sa+Math.PI/2);
            y = (Math.random()-0.5)*spread;
            z = Math.sin(sa)*r + sc*Math.sin(sa+Math.PI/2);
        } else if (type === 'ring') {
            const a = Math.random()*Math.PI*2;
            const r = radius*(0.75+Math.random()*0.35);
            x = Math.cos(a)*r; y = (Math.random()-0.5)*spread*1.2; z = Math.sin(a)*r;
        } else {
            // spiral / grand-spiral / barred
            const arm = Math.floor(Math.random() * arms);
            const aa = (arm/arms)*Math.PI*2;
            const r = radius * (0.08 + Math.random() * 1.15);
            const sa = r * armPitch * 3 + aa;
            const sc = (Math.random()-0.5)*spread*2;
            x = Math.cos(sa)*r + sc*Math.cos(sa+Math.PI/2)*0.5;
            y = (Math.random()-0.5)*spread*1.5;
            z = Math.sin(sa)*r + sc*Math.sin(sa+Math.PI/2)*0.5;
        }

        pos[i*3]=x; pos[i*3+1]=y; pos[i*3+2]=z;
        const br=0.04+Math.random()*0.15;
        col[i*3]=cc.r*br; col[i*3+1]=cc.g*br; col[i*3+2]=cc.b*br;
        siz[i]=0.03+Math.random()*0.15;
    }

    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.BufferAttribute(col,3));
    g.setAttribute('size',new THREE.BufferAttribute(siz,1));
    const m = new THREE.ShaderMaterial({
        uniforms:{uTime:{value:0}},
        vertexShader:`attribute float size; varying vec3 vC; varying float vA;
            void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=size*(100.0/-mv.z);gl_Position=projectionMatrix*mv;vC=color;vA=size;}`,
        fragmentShader:`varying vec3 vC; varying float vA;
            void main(){float d=length(gl_PointCoord-0.5)*2.0;float a=1.0-smoothstep(0.0,1.0,d);a=pow(a,2.2)*0.35;gl_FragColor=vec4(vC,a);}`,
        transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexColors:true,
    });

    const dust = new THREE.Points(g, m);
    dust.position.set(center.x, center.y, center.z);
    dust.userData = { rotSpeed: 0.01 + Math.random() * 0.03, type };
    scene.add(dust);
    state.galaxyDust.push(dust);
    return dust;
}

function createAllGalaxies() {
    // 唯一的宇宙中心之眼
    createCentralEye();
    // 统一螺旋星系尘埃（不再按朝代分星系）
    createUnifiedSpiralDust();
}

// 星云尾翼 — 从螺旋臂延伸出的宇宙光翼
function createNebulaWings() {
    if (!state._nebulaWings) state._nebulaWings = [];
    const wings = [
        { angle: 0.3,  len: 35, count: 300, color: '#8866cc', spread: 6 },
        { angle: 1.5,  len: 38, count: 320, color: '#4488cc', spread: 7 },
        { angle: 2.8,  len: 32, count: 280, color: '#cc8844', spread: 5 },
        { angle: 4.1,  len: 36, count: 310, color: '#44aa88', spread: 6 },
        { angle: 5.4,  len: 34, count: 290, color: '#aa6688', spread: 5 },
    ];

    wings.forEach(cfg => {
        const particles = [];
        for (let i = 0; i < cfg.count; i++) {
            const t = i / cfg.count;
            const dist = 8 + t * cfg.len;
            const spread = (1 - t) * cfg.spread * 0.5 + t * cfg.spread;
            const angle = cfg.angle + (Math.random() - 0.5) * 0.8;
            const r = dist + (Math.random() - 0.5) * spread;

            const hex = cfg.color;
            const tex = makePointTex(hex, 16);
            const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
                map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.3 + Math.random() * 0.3,
            }));
            const sz = 0.15 + (1 - t) * 0.35 + Math.random() * 0.2;
            sprite.scale.set(sz, sz, 1);
            sprite.position.set(
                Math.cos(angle) * r,
                (Math.random() - 0.5) * 3 * (1 - t * 0.6),
                Math.sin(angle) * r
            );
            sprite.userData = {
                baseX: sprite.position.x, baseY: sprite.position.y, baseZ: sprite.position.z,
                angle, life: Math.random() * 10, speed: 0.3 + Math.random() * 0.6,
                offset: Math.random() * Math.PI * 2, baseOpacity: sprite.material.opacity,
            };
            scene.add(sprite);
            particles.push(sprite);
        }
        state._nebulaWings.push({ particles });
    });
    console.log('Nebula wings created');
}

// 统一螺旋尘埃
function createUnifiedSpiralDust() {
    const count = 6000;
    const pos = new Float32Array(count*3), col = new Float32Array(count*3), siz = new Float32Array(count);
    const arms = 5;
    for (let i = 0; i < count; i++) {
        const arm = i % arms;
        const armAngle = (arm / arms) * Math.PI * 2;
        const radius = 2 + Math.pow(Math.random(), 0.5) * 55;
        const spiralAngle = radius * 0.35 + armAngle;
        const scatter = (Math.random() - 0.5) * radius * 0.3;
        pos[i*3] = Math.cos(spiralAngle) * radius + scatter * Math.cos(spiralAngle + Math.PI/2);
        pos[i*3+1] = (Math.random() - 0.5) * radius * 0.08;
        pos[i*3+2] = Math.sin(spiralAngle) * radius + scatter * Math.sin(spiralAngle + Math.PI/2);
        // 银蓝→暖色渐变
        const t = radius / 55;
        col[i*3] = 0.25 + t * 0.35;
        col[i*3+1] = 0.3 + t * 0.3;
        col[i*3+2] = 0.55 - t * 0.25;
        siz[i] = 0.02 + Math.random() * 0.08;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos,3));
    g.setAttribute('color', new THREE.BufferAttribute(col,3));
    g.setAttribute('size', new THREE.BufferAttribute(siz,1));
    const m = new THREE.ShaderMaterial({
        uniforms:{uTime:{value:0}},
        vertexShader:'attribute float size; varying vec3 vC; varying float vA; void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=size*(100.0/-mv.z);gl_Position=projectionMatrix*mv;vC=color;vA=size;}',
        fragmentShader:'varying vec3 vC; varying float vA; void main(){float d=length(gl_PointCoord-0.5)*2.0;float a=1.0-smoothstep(0.0,1.0,d);a=pow(a,2.0)*0.3;gl_FragColor=vec4(vC,a);}',
        transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexColors:true,
    });
    const dust = new THREE.Points(g,m);
    dust.name = 'spiralDust';
    dust.userData = { rotSpeed: 0.015 };
    scene.add(dust);
    state.galaxyDust.push(dust);
}

// ============================================
// 5. 漂浮宇宙尘埃
// ============================================
function createFloatingDust() {
    const count=2500;
    const pos=new Float32Array(count*3),col=new Float32Array(count*3),vel=new Float32Array(count*3);
    for(let i=0;i<count;i++){
        const th=Math.random()*Math.PI*2,ph=Math.acos(2*Math.random()-1),r=6+Math.random()*60;
        pos[i*3]=r*Math.sin(ph)*Math.cos(th);pos[i*3+1]=r*Math.sin(ph)*Math.sin(th);pos[i*3+2]=r*Math.cos(ph);
        const tint=Math.random();
        col[i*3]=tint<0.3?0.5:tint<0.6?0.2:0.35;
        col[i*3+1]=tint<0.3?0.4:tint<0.6?0.45:0.5;
        col[i*3+2]=tint<0.3?0.6:tint<0.6?0.7:0.4;
        vel[i*3]=(Math.random()-0.5)*0.008;vel[i*3+1]=(Math.random()-0.5)*0.008;vel[i*3+2]=(Math.random()-0.5)*0.008;
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.BufferAttribute(col,3));
    state.dustParticles=new THREE.Points(g,new THREE.PointsMaterial({
        size:0.025,vertexColors:true,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:0.3,
    }));
    scene.add(state.dustParticles);state.dustVelocities=vel;
}

// ============================================
// 6. 人物星辰
// ============================================
// 合并主星+背景星为单个Points（一次GPU绘制）
function createMergedNormalStars(figures) {
    const mainCount = figures.length;
    const bgCount = 25000; // 极小尺寸背景繁星
    const total = mainCount + bgCount;
    const pos = new Float32Array(total*3), col = new Float32Array(total*3);

    // 主星
    figures.forEach((f,i)=>{
        const p = generateFigurePosition(f);
        pos[i*3]=p.x; pos[i*3+1]=p.y; pos[i*3+2]=p.z;
        const hex = FIELD_COLORS[f.field]||'#8b9dc3';
        const c = new THREE.Color(hex);
        col[i*3]=c.r*0.5; col[i*3+1]=c.g*0.5; col[i*3+2]=c.b*0.5;
    });

    // 背景繁星（极小低亮，均匀分布在球壳内）
    for(let i=0;i<bgCount;i++){
        const idx = mainCount + i;
        const th=Math.random()*Math.PI*2, ph=Math.acos(2*Math.random()-1);
        const r=3+Math.random()*55;
        pos[idx*3]=r*Math.sin(ph)*Math.cos(th);
        pos[idx*3+1]=r*Math.sin(ph)*Math.sin(th)*0.1;
        pos[idx*3+2]=r*Math.cos(ph);
        const b=0.06+Math.random()*0.18;
        col[idx*3]=0.5*b; col[idx*3+1]=0.6*b; col[idx*3+2]=0.9*b;
    }

    // 标记主星（isMain=1）和背景星（isMain=0）
    const isMainArr = new Float32Array(total);
    for(let i=0;i<mainCount;i++)isMainArr[i]=1.0;
    for(let i=mainCount;i<total;i++)isMainArr[i]=0.0;

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos,3));
    g.setAttribute('color', new THREE.BufferAttribute(col,3));
    g.setAttribute('isMain', new THREE.BufferAttribute(isMainArr,1));
    const m = new THREE.ShaderMaterial({
        uniforms: { uProgress: { value: 0 }, uTime: { value: 0 } },
        vertexShader: `
            uniform float uProgress; uniform float uTime;
            attribute vec3 color; attribute float isMain;
            varying vec3 vColor; varying float vIsMain;
            void main(){
                vec3 pos = position;
                float dist = length(pos);
                float factor = dist > 25.0 ? uProgress * 0.9 : uProgress * 0.3;
                pos = mix(pos, vec3(0.0), factor);
                vec4 mv = modelViewMatrix * vec4(pos, 1.0);
                gl_PointSize = 0.25 * (200.0 / -mv.z);
                gl_Position = projectionMatrix * mv;
                vColor = color;
                vIsMain = isMain;
            }
        `,
        fragmentShader: `
            varying vec3 vColor; varying float vIsMain;
            void main(){
                float d=length(gl_PointCoord-0.5)*2.0;
                float a=1.0-smoothstep(0.0,1.0,d);
                a=pow(a,1.3);
                float alpha = vIsMain > 0.5 ? a*0.5 : a*0.25;
                gl_FragColor=vec4(vColor,alpha);
            }
        `,
        transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    });
    const pts = new THREE.Points(g,m);
    pts.name='mergedStars';
    pts.userData = { figures, bgStartIdx: mainCount };
    scene.add(pts);
    state._mergedStars = pts;
    // 移除旧的独立背景层（已在合并几何体中）
    ['secondaryStars','farNebula','fillStars'].forEach(n=>{const o=scene.getObjectByName(n);if(o)scene.remove(o);});
}

function createFigureStar(figure) {
    const group = new THREE.Group();
    const pos = generateFigurePosition(figure);
    const hex = FIELD_COLORS[figure.field] || '#8b9dc3';
    const color = new THREE.Color(hex);
    const infl = figure.influence;

    // === 2档亮度：高亮星 vs 普通星 ===
    const isHighlight = infl >= 8;
    let tier, coreSize, coreOpacity, dustCount, dustRadius, dustOpacity, hasCluster;
    if (isHighlight) {
        // 高亮星 — 大、亮、尘多、有星簇
        tier = 1;
        coreSize = 0.35 + infl * 0.04;
        coreOpacity = 1.0;
        dustCount = 60 + infl * 18;
        dustRadius = 0.8 + infl * 0.22;
        dustOpacity = 0.6;
        hasCluster = true;
    } else {
        // 普通星 — 纯光点、无尘（性能优化）
        tier = 0;
        coreSize = 0.22;
        coreOpacity = 0.5;
        dustCount = 0;
        dustRadius = 0;
        dustOpacity = 0;
        hasCluster = false;
    }

    // ===== 1. 中心光点 =====
    const dotTex = makePointTex(hex);
    const core = new THREE.Sprite(new THREE.SpriteMaterial({
        map: dotTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: coreOpacity,
    }));
    core.scale.set(coreSize * 2.2, coreSize * 2.2, 1);
    core.userData = { figureId: figure.id, type: 'core', tier };
    core.name = 'core';
    group.add(core);

    // ===== 2. 径向梯度粒子星尘 =====
    const dp = new Float32Array(dustCount * 3);
    const dc = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
        const th = Math.random() * Math.PI * 2;
        const ph = Math.acos(2 * Math.random() - 1);
        const r = dustRadius * Math.pow(Math.random(), 0.55);
        dp[i*3] = r * Math.sin(ph) * Math.cos(th);
        dp[i*3+1] = r * Math.sin(ph) * Math.sin(th);
        dp[i*3+2] = r * Math.cos(ph);
        const distRatio = r / dustRadius;
        const brightness = (1 - distRatio) * 0.7 + 0.05;
        dc[i*3] = color.r * brightness;
        dc[i*3+1] = color.g * brightness;
        dc[i*3+2] = color.b * brightness;
    }
    const dustGeom = new THREE.BufferGeometry();
    dustGeom.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    dustGeom.setAttribute('color', new THREE.BufferAttribute(dc, 3));
    const dustMat = new THREE.PointsMaterial({
        size: isHighlight ? 0.05 : 0.02,
        vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: dustOpacity,
    });
    const dustCloud = new THREE.Points(dustGeom, dustMat);
    dustCloud.name = 'dustCloud';
    group.add(dustCloud);

    // ===== 3. 簇拥星簇（仅第一档） =====
    const clusterStars = [];
    if (hasCluster) {
        const clusterCount = 4 + infl;
        for (let i = 0; i < clusterCount; i++) {
            const orbitR = dustRadius * (0.5 + Math.random() * 0.9);
            const orbitA = Math.random() * Math.PI * 2;
            const sx = orbitR * Math.cos(orbitA);
            const sy = (Math.random() - 0.5) * dustRadius * 0.7;
            const sz = orbitR * Math.sin(orbitA);
            const subHex = '#' + [
                Math.min(255, Math.floor(color.r * 255 * (0.5 + Math.random() * 0.5))),
                Math.min(255, Math.floor(color.g * 255 * (0.5 + Math.random() * 0.5))),
                Math.min(255, Math.floor(color.b * 255 * (0.5 + Math.random() * 0.5))),
            ].map(v => v.toString(16).padStart(2, '0')).join('');
            const subTex = makePointTex(subHex, 32);
            const subStar = new THREE.Sprite(new THREE.SpriteMaterial({
                map: subTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.35 + Math.random() * 0.35,
            }));
            const ss = 0.03 + Math.random() * 0.08;
            subStar.scale.set(ss, ss, 1);
            subStar.position.set(sx, sy, sz);
            subStar.userData = {
                type: 'clusterStar', orbitR, orbitA,
                baseX: sx, baseY: sy, baseZ: sz,
                phase: Math.random() * Math.PI * 2, speed: 0.15 + Math.random() * 0.5,
            };
            subStar.name = 'clusterStar';
            group.add(subStar);
            clusterStars.push(subStar);
        }
    }

    // ===== 4. 悬浮名称 =====
    const label = makeLabel(figure.name);
    label.visible = false;
    label.position.y = dustRadius + 0.35;
    label.name = 'label';
    group.add(label);

    // ===== 5. 事迹暗星（仅高亮星Tier1，影响力≥8） =====
    const achievementStars = [];
    const achievementLines = [];
    if (isHighlight && figure.achievements && figure.achievements.length > 0) {
        const achCount = figure.achievements.length;
        const achRadius = dustRadius * 3.5;
        figure.achievements.forEach((ach, idx) => {
            // 均匀分布在环绕轨道上
            const angle = (idx / achCount) * Math.PI * 2;
            const ax = Math.cos(angle) * achRadius;
            const ay = (Math.random() - 0.5) * dustRadius * 1.5;
            const az = Math.sin(angle) * achRadius;

            // 暗星（极小的低亮光点）
            const achTex = makePointTex(hex, 16);
            const achStar = new THREE.Sprite(new THREE.SpriteMaterial({
                map: achTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.4,
            }));
            achStar.scale.set(0.12, 0.12, 1);
            achStar.position.set(ax, ay, az);
            achStar.visible = false;
            achStar.userData = { type: 'achStar', achTitle: typeof ach === 'string' ? ach : ach.title || ach, idx };
            achStar.name = 'achStar';
            group.add(achStar);
            achievementStars.push(achStar);

            // 连接光线（高亮星→事迹暗星）
            const linePts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(ax, ay, az)];
            const lineGeom = new THREE.BufferGeometry().setFromPoints(linePts);
            const lineMat = new THREE.LineBasicMaterial({
                color: color, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending,
            });
            const line = new THREE.Line(lineGeom, lineMat);
            line.visible = false;
            line.userData = { type: 'achLine', idx };
            line.name = 'achLine';
            group.add(line);
            achievementLines.push(line);
        });
    }

    group.position.set(pos.x, pos.y, pos.z);
    scene.add(group);
    const data = { group, core, dustCloud, label, figure, clusterStars, isMajor: hasCluster, dustRadius, tier, achievementStars, achievementLines };
    state.starMeshes.set(figure.id, data);
    return data;
}

function makeLabel(text) {
    const c=document.createElement('canvas');c.width=512;c.height=128;
    const ctx=c.getContext('2d');
    ctx.font='bold 32px "Noto Serif SC","SimSun",serif';
    ctx.fillStyle='#ffffff'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.shadowColor='rgba(255,255,255,0.3)'; ctx.shadowBlur=4;
    ctx.fillText(text,256,64);
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,depthTest:false}));
    sp.scale.set(2.4,0.6,1); return sp;
}

// ============================================
// 7. 微丝光线 — 同星系内精细关系引导
// ============================================
function createConnection(relation) {
    const ff = getFigureById(relation.from), tf = getFigureById(relation.to);
    if (!ff || !tf) return null;

    const fp = generateFigurePosition(ff), tp = generateFigurePosition(tf);
    const s = new THREE.Vector3(fp.x, fp.y, fp.z);
    const e = new THREE.Vector3(tp.x, tp.y, tp.z);

    // 判断是否同一朝代（同一星系）
    const sameGalaxy = ff.dynasty === tf.dynasty;

    const cfg = {
        '师承': { color: 0xffd700, brightness: 0.7 },
        '同僚': { color: 0x7ec8e3, brightness: 0.5 },
        '敌对': { color: 0xff6b6b, brightness: 0.4 },
    };
    const c = cfg[relation.type] || { color: 0x888899, brightness: 0.3 };

    // 向各自星系中心弯曲
    const mid = new THREE.Vector3().addVectors(s, e).multiplyScalar(0.5);
    let ctrl;
    if (sameGalaxy) {
        const gcfg = getGalaxyConfig(ff.dynasty);
        const gcenter = gcfg ? new THREE.Vector3(gcfg.center.x, gcfg.center.y, gcfg.center.z) : new THREE.Vector3(0, 0, 0);
        const toG = gcenter.clone().sub(mid);
        const pull = 0.3 * Math.min(1, 4 / (mid.distanceTo(gcenter) + 1));
        ctrl = mid.clone().add(toG.normalize().multiplyScalar(pull * mid.length() * 0.4));
    } else {
        ctrl = mid.clone().add(new THREE.Vector3(0, (Math.random() - 0.5) * 4, 0));
    }

    const curve = new THREE.QuadraticBezierCurve3(s.clone(), ctrl, e.clone());
    const pts = curve.getPoints(sameGalaxy ? 100 : 80);

    // 同星系：稍亮微丝；跨星系：极淡细丝
    const baseOpacity = sameGalaxy ? 0.18 : 0.06;
    const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: c.color, transparent: true, opacity: baseOpacity, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    line.userData = { fromId: relation.from, toId: relation.to, type: relation.type, desc: relation.desc, curve, color: c.color, sameGalaxy, baseOpacity };
    line.visible = false; // 默认隐藏，点击星体后显示
    scene.add(line);

    // 同星系：加流动微光点（默认隐藏）
    if (sameGalaxy) {
        const pc = 3 + Math.floor(Math.random() * 3);
        for (let i = 0; i < pc; i++) {
            const dot = new THREE.Mesh(
                new THREE.SphereGeometry(0.025, 3, 3),
                new THREE.MeshBasicMaterial({ color: c.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.7 })
            );
            dot.userData = { fromId: relation.from, toId: relation.to };
            dot.visible = false;
            scene.add(dot);
            state.pulseDots.push({ mesh: dot, curve, t: i / pc, speed: 0.06 + Math.random() * 0.1, color: c.color, sameGalaxy });
        }
    }

    return line;
}

// ============================================
// 宇宙背景 — 龙腾粒子 + 巨字浮现
// ============================================
function createCosmicDragon() {
    const group = new THREE.Group();
    const allPos = [], allCol = [], allSiz = [];
    const goldR=1, goldG=0.72, goldB=0.18;

    // 辅助函数
    function addParticle(x,y,z,br,sz){
        allPos.push(x,y,z);
        allCol.push(goldR*br, goldG*br, goldB*br);
        allSiz.push(sz);
    }

    // === 1. 龙身主曲线（蜿蜒的3D贝塞尔路径） ===
    const bodyPts = [];
    const segments = 200;
    for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const x = (t - 0.35) * 160;
        const y = Math.sin(t * Math.PI * 5) * 45 + Math.cos(t * Math.PI * 2.5) * 20;
        const z = Math.cos(t * Math.PI * 3.5) * 30 + Math.sin(t * Math.PI * 6) * 15;
        bodyPts.push({x,y,z,t});
    }

    // 身体粒子：沿曲线分布，管状加粗
    bodyPts.forEach((pt, i) => {
        const t = pt.t;
        const bodyR = 2.5 + Math.sin(t * Math.PI) * 1.5; // 中间粗头尾细
        const density = 15;
        for (let j = 0; j < density; j++) {
            const angle = Math.random() * Math.PI * 2;
            const r = bodyR * Math.pow(Math.random(), 0.6);
            const px = pt.x + Math.cos(angle) * r;
            const py = pt.y + Math.sin(angle) * r * 0.7;
            const pz = pt.z + Math.cos(angle) * r * 0.5;
            const br = 0.25 + (1 - Math.abs(t - 0.25)) * 0.7 + Math.random() * 0.1;
            const sz = 0.1 + (1 - Math.abs(t - 0.25)) * 0.4 + Math.random() * 0.15;
            addParticle(px, py, pz, Math.min(1, br), sz);
        }
    });

    // === 2. 龙头（详细特征） ===
    const head = bodyPts[0];
    const hx=head.x, hy=head.y, hz=head.z;
    // 龙头主体（椭圆）
    for (let i = 0; i < 200; i++) {
        const a = Math.random() * Math.PI * 2;
        const ph = Math.acos(2 * Math.random() - 1);
        const rx = 2.5, ry = 2.0, rz = 1.8;
        const px = hx + Math.sin(ph) * Math.cos(a) * rx;
        const py = hy + Math.sin(ph) * Math.sin(a) * ry;
        const pz = hz + Math.cos(ph) * rz;
        addParticle(px, py, pz, 0.6 + Math.random() * 0.4, 0.15 + Math.random() * 0.35);
    }
    // 龙角（两支）
    for (let horn = -1; horn <= 1; horn += 2) {
        for (let i = 0; i < 60; i++) {
            const t = i / 60;
            const px = hx + horn * 1.5 + t * horn * 6;
            const py = hy + 2.5 + t * 8;
            const pz = hz + (Math.random() - 0.5) * 1.5;
            addParticle(px, py, pz, 0.7 + Math.random() * 0.3, 0.1 + (1 - t) * 0.25);
        }
    }
    // 龙须（两条长须）
    for (let w = -1; w <= 1; w += 2) {
        for (let i = 0; i < 80; i++) {
            const t = i / 80;
            const px = hx + w * 1.5 + Math.sin(t * Math.PI * 2) * 3 + t * w * 12;
            const py = hy - 1 - t * 5 + Math.cos(t * Math.PI * 3) * 2;
            const pz = hz + Math.sin(t * Math.PI * 4) * 1.5;
            addParticle(px, py, pz, 0.5 + (1 - t) * 0.5, 0.06 + (1 - t) * 0.15);
        }
    }
    // 龙眼（两点极亮）
    for (let eye = -1; eye <= 1; eye += 2) {
        for (let i = 0; i < 12; i++) {
            addParticle(hx + eye * 1.6 + Math.random() * 0.3, hy + 2 + Math.random() * 0.3, hz + 1.2 + Math.random() * 0.2, 0.95, 0.2);
        }
    }

    // === 3. 四只龙爪 ===
    const legPositions = [0.15, 0.35, 0.55, 0.75];
    legPositions.forEach((lt, li) => {
        const bi = Math.floor(lt * segments);
        const bp = bodyPts[bi];
        const side = li % 2 === 0 ? 1 : -1;
        // 腿
        for (let i = 0; i < 70; i++) {
            const t = i / 70;
            const px = bp.x + side * (3 + t * 6);
            const py = bp.y - 2 - t * 7;
            const pz = bp.z + (Math.random() - 0.5) * 2;
            addParticle(px, py, pz, 0.45 + Math.random() * 0.3, 0.08 + (1 - t) * 0.15);
        }
        // 爪（3趾）
        for (let toe = -1; toe <= 1; toe++) {
            const tipX = bp.x + side * 9;
            const tipY = bp.y - 9;
            for (let i = 0; i < 15; i++) {
                const px = tipX + toe * 1.2 + (Math.random() - 0.5) * 0.8;
                const py = tipY + i * 0.2;
                const pz = bp.z + toe * 1.5 + Math.random() * 0.5;
                addParticle(px, py, pz, 0.7, 0.06);
            }
        }
    });

    // === 4. 背鳍/龙鳞突出 ===
    bodyPts.forEach((pt, i) => {
        if (i % 6 === 0) {
            for (let j = 0; j < 8; j++) {
                const px = pt.x + (Math.random() - 0.5) * 4;
                const py = pt.y + 2 + Math.random() * 3;
                const pz = pt.z + (Math.random() - 0.5) * 2;
                addParticle(px, py, pz, 0.35 + Math.random() * 0.2, 0.06 + Math.random() * 0.1);
            }
        }
    });

    // === 5. 周围星尘光点 ===
    for (let i = 0; i < 400; i++) {
        const ri = Math.floor(Math.random() * segments);
        const bp = bodyPts[ri];
        const r = 4 + Math.random() * 12;
        const a = Math.random() * Math.PI * 2;
        addParticle(bp.x + Math.cos(a) * r, bp.y + (Math.random() - 0.5) * 8, bp.z + Math.sin(a) * r, 0.1 + Math.random() * 0.2, 0.03 + Math.random() * 0.08);
    }

    const count = allPos.length / 3;
    const posArr = new Float32Array(allPos);
    const colArr = new Float32Array(allCol);
    const sizArr = new Float32Array(allSiz);

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    g.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    const m = new THREE.PointsMaterial({
        size: 0.35, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55,
    });
    const dragon = new THREE.Points(g, m);
    dragon.position.set(0, 25, -130);
    dragon.visible = false;
    dragon.userData = { phase: 0, visibleTime: 0, showDuration: 18, cooldown: 22, isVisible: false };
    scene.add(dragon);
    state.cosmicDragon = dragon;
    console.log('Dragon particles:', count);
}

function createCosmicChars() {
    const loader = new THREE.TextureLoader();
    loader.load('群像.jpg', function(tex) {
        // 将图片绘制到Canvas以采样像素
        const img = tex.image;
        const canvas = document.createElement('canvas');
        const sampleW = 300; // 采样分辨率
        const sampleH = Math.floor(sampleW * img.height / img.width);
        canvas.width = sampleW; canvas.height = sampleH;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, sampleW, sampleH);
        const imgData = ctx.getImageData(0, 0, sampleW, sampleH);
        const pixels = imgData.data;

        // 将图片水平分为3个区域（假设3个人物）
        const figureRegions = [
            { name: 'left',  startX: 0,            endX: Math.floor(sampleW * 0.33) },
            { name: 'center', startX: Math.floor(sampleW * 0.33), endX: Math.floor(sampleW * 0.66) },
            { name: 'right',  startX: Math.floor(sampleW * 0.66), endX: sampleW },
        ];

        figureRegions.forEach((region, fi) => {
            const group = new THREE.Group();
            const positions = [];
            const colors = [];

            // 每隔N个像素采样，亮度超过阈值则创建粒子
            const step = 3;
            for (let y = 0; y < sampleH; y += step) {
                for (let x = region.startX; x < region.endX; x += step) {
                    const idx = (y * sampleW + x) * 4;
                    const r = pixels[idx], g = pixels[idx+1], b = pixels[idx+2], a = pixels[idx+3];
                    const brightness = (r + g + b) / 3;
                    // 只采样较亮的像素（人物轮廓）
                    if (brightness > 40 && a > 20) {
                        // 映射到3D空间（居中缩放）
                        const px = (x - region.startX - (region.endX - region.startX) / 2) * 0.35;
                        const py = (sampleH / 2 - y) * 0.35;
                        const pz = (Math.random() - 0.5) * 4;
                        positions.push(px, py, pz);
                        // 金色渐变，亮度决定颜色
                        const br = brightness / 255;
                        colors.push(br * 1.0, br * 0.75, br * 0.2);
                    }
                }
            }

            if (positions.length === 0) return;

            const geom = new THREE.BufferGeometry();
            geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
            geom.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));

            const mat = new THREE.PointsMaterial({
                size: 0.5, vertexColors: true,
                blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0,
            });

            const pts = new THREE.Points(geom, mat);
            pts.visible = false;
            pts.userData = { region: region.name, targetOpacity: 0, basePositions: new Float32Array(positions), particleCount: positions.length / 3 };
            group.add(pts);

            // 散布星尘围绕
            const dustCount = 150;
            const dp = new Float32Array(dustCount * 3), dc = new Float32Array(dustCount * 3);
            for (let i = 0; i < dustCount; i++) {
                const a = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
                const r = 10 + Math.random() * 25;
                dp[i*3]=Math.sin(ph)*Math.cos(a)*r; dp[i*3+1]=Math.sin(ph)*Math.sin(a)*r; dp[i*3+2]=Math.cos(ph)*r;
                dc[i*3]=0.3; dc[i*3+1]=0.2; dc[i*3+2]=0.05;
            }
            const dg = new THREE.BufferGeometry();
            dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
            dg.setAttribute('color', new THREE.BufferAttribute(dc, 3));
            const dust = new THREE.Points(dg, new THREE.PointsMaterial({ size: 0.3, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
            dust.name = 'dust';
            dust.userData = { targetOpacity: 0 };
            group.add(dust);

            group.position.set((fi-1)*55, (Math.random()-0.5)*30, -60-Math.random()*40);
            group.visible = false;
            group.userData = { fi, particles: pts, dust, targetOpacity: 0, rotSpeed: 0.01 + Math.random() * 0.03 };
            scene.add(group);
            state.cosmicChars.push(group);
            console.log('Figure', region.name, ':', pts.userData.particleCount, 'particles');
        });
    });
}

// ============================================
// 构建场景
// ============================================
function buildScene() {
    createBackgroundStars();
    createAllNebulae();
    createFloatingDust();
    createAllGalaxies();
    createCosmicDragon();
    createCosmicChars();
    createNebulaWings();
    // 分离高亮星和普通星
    const hlFigs=[], normFigs=[];
    HISTORICAL_FIGURES.forEach(f => {
        if(f.influence>=8) hlFigs.push(f); else normFigs.push(f);
    });
    // 普通星合并为单个Points对象
    createMergedNormalStars(normFigs);
    // 高亮星单独创建（可交互）
    hlFigs.forEach(f => createFigureStar(f));
    console.log('Stars: one merged Points + '+hlFigs.length+' highlight sprites');
    RELATIONS.forEach(r => { const l = createConnection(r); if (l) state.connectionLines.push(l); });
}

// ============================================
// 射线检测
// ============================================
const raycaster = new THREE.Raycaster(); raycaster.params.Points.threshold = 0.3;
function getIntersections(event) {
    const mouse = new THREE.Vector2();
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    const targets = [];
    // 高亮星独立sprite
    state.starMeshes.forEach(d => { targets.push(d.core); });
    // 合并普通星Points
    if(state._mergedStars) targets.push(state._mergedStars);
    const hits = raycaster.intersectObjects(targets);
    // 处理合并星的点击：通过index找figure
    return hits.map(h => {
        if(h.object === state._mergedStars && h.index !== undefined && state._mergedStars.userData.figures) {
            const fig = state._mergedStars.userData.figures[h.index];
            if(fig) return { object: { userData: { type:'merged', figureId: fig.id } }, point: h.point, figureId: fig.id };
        }
        return h;
    });
}

// ============================================
// 飞行
// ============================================
function flyToFigure(fid) {
    const d = state.starMeshes.get(fid); if (!d) return;
    controls.autoRotate = false;
    const p = d.group.position.clone();
    state.flyTarget = p.clone().add(camera.position.clone().sub(p).normalize().multiplyScalar(3));
    state.flyLookAt = p.clone(); state.isFlying = true;
}

// ============================================
// 筛选
// ============================================
function applyFilters() {
    const { dynasties, fields } = state.activeFilters;
    const hd = dynasties.size > 0, hf = fields.size > 0; let vc = 0;
    state.starMeshes.forEach(d => {
        const f = d.figure; let v = true;
        if (hd && !dynasties.has(f.dynasty)) v = false;
        if (hf && !fields.has(f.field)) v = false;
        d.group.visible = v; if (v) vc++;
    });
    // 关系线默认隐藏，仅在点击星体时显示
    state.connectionLines.forEach(l => { l.visible = false; });
    state.pulseDots.forEach(p => { p.mesh.visible = false; });
    document.getElementById('visibleCount').textContent = vc;
}
function toggleFilter(type, value) {
    const s = state.activeFilters[type]; s.has(value) ? s.delete(value) : s.add(value);
    updateFilterUI(); applyFilters();
}
function resetFilters() { state.activeFilters.dynasties.clear(); state.activeFilters.fields.clear(); updateFilterUI(); applyFilters(); }

// ============================================
// UI
// ============================================
function initUI() {
    const dc=document.getElementById('dynastyFilters');
    getAllDynasties().forEach(d=>{const t=document.createElement('button');t.className='filter-tag';t.textContent=d;t.dataset.type='dynasties';t.dataset.value=d;t.addEventListener('click',()=>toggleFilter('dynasties',d));dc.appendChild(t);});
    const fc=document.getElementById('fieldFilters');
    getAllFields().forEach(f=>{const t=document.createElement('button');t.className='filter-tag';t.textContent=f;t.dataset.type='fields';t.dataset.value=f;t.addEventListener('click',()=>toggleFilter('fields',f));fc.appendChild(t);});
    document.getElementById('resetFilters').addEventListener('click',resetFilters);
    const lc=document.getElementById('legendItems');
    getAllFields().forEach(f=>{const it=document.createElement('div');it.className='legend-item';it.innerHTML=`<span class="legend-dot" style="background:${FIELD_COLORS[f]};box-shadow:0 0 5px ${FIELD_COLORS[f]};"></span>${f}`;lc.appendChild(it);});
    document.getElementById('totalCount').textContent=HISTORICAL_FIGURES.length;
    document.getElementById('visibleCount').textContent=HISTORICAL_FIGURES.length;

    const si=document.getElementById('searchInput'),sb=document.getElementById('searchBtn'),ss=document.getElementById('searchSuggestions');
    function doSearch(){const q=si.value.trim();if(!q)return;const m=HISTORICAL_FIGURES.find(f=>f.name===q||f.nameCN===q||f.name.includes(q));if(m){selectStar(m.id);flyToFigure(m.id);ss.classList.remove('active');}}
    sb.addEventListener('click',doSearch);si.addEventListener('keydown',e=>{if(e.key==='Enter')doSearch();});
    si.addEventListener('input',()=>{const q=si.value.trim();if(!q){ss.classList.remove('active');return;}const ms=HISTORICAL_FIGURES.filter(f=>f.name.includes(q)||f.nameCN?.includes(q)).slice(0,8);if(ms.length){ss.innerHTML=ms.map(f=>`<div class="suggestion-item" data-id="${f.id}"><span style="color:${FIELD_COLORS[f.field]}">✦</span> ${f.name}<span class="suggestion-dynasty">${f.dynasty}·${f.field}</span></div>`).join('');ss.classList.add('active');ss.querySelectorAll('.suggestion-item').forEach(el=>el.addEventListener('click',()=>{selectStar(el.dataset.id);flyToFigure(el.dataset.id);ss.classList.remove('active');si.value='';}));}else ss.classList.remove('active');});
    document.addEventListener('click',e=>{if(!si.contains(e.target)&&!ss.contains(e.target))ss.classList.remove('active');});
    document.getElementById('closeDetail').addEventListener('click',closeDetail);
    const ap=document.getElementById('aboutPanel');
    document.getElementById('infoToggle').addEventListener('click',()=>ap.style.display=ap.style.display==='none'?'block':'none');
    document.getElementById('closeAbout').addEventListener('click',()=>ap.style.display='none');
    document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeDetail();ap.style.display='none';}});
}
function updateFilterUI(){document.querySelectorAll('.filter-tag').forEach(t=>{const ty=t.dataset.type,v=t.dataset.value,act=state.activeFilters[ty].has(v);t.classList.toggle('active',act);t.classList.toggle('dimmed',state.activeFilters[ty].size>0&&!act);});}

// ============================================
// 详情面板
// ============================================
// ============================================
// 点击流光四溢 — 冲击波+射线+螺旋+朝代色
// ============================================
function triggerBurst(position, figure) {
    const colorHex = FIELD_COLORS[figure.field] || '#c9a64e';
    const galaxyCfg = getGalaxyConfig(figure.dynasty);
    const galaxyColor = galaxyCfg ? galaxyCfg.coreColor : colorHex;
    const particles = [];

    // === 0. 冲击波光环 (2层简洁环) ===
    for (let ring = 0; ring < 2; ring++) {
        const ringGeom = new THREE.TorusGeometry(0.3 + ring * 0.1, 0.03, 12, 80);
        const ringMat = new THREE.MeshBasicMaterial({
            color: ring === 0 ? new THREE.Color(colorHex) : new THREE.Color('#ffffff'),
            blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 - ring * 0.2,
        });
        const ringMesh = new THREE.Mesh(ringGeom, ringMat);
        ringMesh.position.copy(position);
        ringMesh.rotation.x = Math.random() * Math.PI;
        ringMesh.rotation.y = Math.random() * Math.PI;
        ringMesh.userData = { type: 'shockwave', ring, life: 0, maxLife: 2.0, delay: ring * 0.3, baseScale: 0.3 };
        scene.add(ringMesh); particles.push(ringMesh);
    }

    // === 1. 全屏射线 (24条，多色渐变，超长射程) ===
    const rayColors = [colorHex, galaxyColor, '#ffffff', '#ffd700', '#ff9944', '#88ccff', '#ff6699', '#aaee77'];
    for (let ray = 0; ray < 24; ray++) {
        const baseAngle = (ray / 24) * Math.PI * 2;
        const rayLen = 40 + Math.random() * 30;  // 全屏射程
        const rayCount = 30;
        const rc = rayColors[ray % rayColors.length];

        for (let j = 0; j < rayCount; j++) {
            const tex = makePointTex(rc, 32);
            const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
                map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85,
            }));
            const t = j / rayCount;
            const dist = 0.2 + t * rayLen;
            const spreadAngle = baseAngle + (Math.random() - 0.5) * 0.08;
            sprite.position.copy(position);
            sprite.position.x += Math.cos(spreadAngle) * dist;
            sprite.position.y += (Math.random() - 0.5) * dist * 0.15;
            sprite.position.z += Math.sin(spreadAngle) * dist;
            const size = 0.08 + (1 - t) * 0.2;
            sprite.scale.set(size, size, 1);
            sprite.userData = { type: 'ray', origin: position.clone(), baseAngle, dist, rayLen, spreadAngle, life: 0, maxLife: 999, baseSize: size, color: rc };
            scene.add(sprite); particles.push(sprite);
        }
    }

    // === 2. 螺旋臂 (4臂，双色混合) ===
    for (let arm = 0; arm < 4; arm++) {
        const armAngle = (arm / 4) * Math.PI * 2;
        for (let j = 0; j < 40; j++) {
            const mixedHex = j % 2 === 0 ? colorHex : galaxyColor;
            const tex = makePointTex(mixedHex, 32);
            const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
                map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8,
            }));
            const t = j / 40;
            const r = 0.5 + t * 16;
            const angle = armAngle + t * Math.PI * 3;
            sprite.position.copy(position);
            sprite.position.x += Math.cos(angle) * r;
            sprite.position.y += (Math.random() - 0.5) * r * 0.4;
            sprite.position.z += Math.sin(angle) * r;
            const size = 0.04 + (1 - t) * 0.12;
            sprite.scale.set(size, size, 1);
            sprite.userData = {
                type: 'spiral', origin: position.clone(),
                armAngle, r, t, angle,
                life: 0, maxLife: 999, baseSize: size, rotSpeed: 1.5 + Math.random() * 2,
            };
            scene.add(sprite); particles.push(sprite);
        }
    }

    // === 3. 扩散光尘 (60粒，朝代色) ===
    for (let i = 0; i < 60; i++) {
        const tex = makePointTex(galaxyColor, 32);
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.65,
        }));
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const r = 0.3 + Math.random() * 2;
        sprite.position.copy(position);
        sprite.position.x += Math.sin(phi) * Math.cos(theta) * r;
        sprite.position.y += Math.sin(phi) * Math.sin(theta) * r;
        sprite.position.z += Math.cos(phi) * r;
        const dir = new THREE.Vector3(
            Math.sin(phi) * Math.cos(theta),
            Math.sin(phi) * Math.sin(theta),
            Math.cos(phi)
        ).normalize().multiplyScalar(2 + Math.random() * 6);
        const size = 0.04 + Math.random() * 0.12;
        sprite.scale.set(size, size, 1);
        sprite.userData = {
            type: 'dust', velocity: dir, origin: position.clone(),
            life: 0, maxLife: 999, baseSize: size,
        };
        scene.add(sprite); particles.push(sprite);
    }

    state.clickBursts.push({ particles, time: 0, origin: position.clone(), figureId: figure.id, persistent: true });
}

function selectStar(fid){
    // 清理上一个选中星的旧特效
    if(state.selectedStar && state.selectedStar!==fid) clearBursts();
    if(state.highlightedStar&&state.highlightedStar!==fid){
        const p=state.starMeshes.get(state.highlightedStar);
        if(p){
            p.core.material.opacity=0.9;p.label.visible=false;
            if(p.achievementStars){p.achievementStars.forEach(s=>s.visible=false);p.achievementLines.forEach(l=>l.visible=false);}
        }
    }
    state.highlightedStar=fid;state.selectedStar=fid;
    const d=state.starMeshes.get(fid);
    if(d){
        d.core.material.opacity=1.3;
        d.label.visible=true;
        // 触发流光四溢特效
        triggerBurst(d.group.position.clone(), d.figure);
        // 自动飞近
        const distToStar = camera.position.distanceTo(d.group.position);
        if (distToStar > 6) flyToFigure(fid);
        // 显示事迹暗星+连接光线（仅Tier1高亮星）
        if(d.achievementStars){
            d.achievementStars.forEach(s=>s.visible=true);
            d.achievementLines.forEach(l=>l.visible=true);
        }
        // 显示相关关系线
        state.connectionLines.forEach(l=>{
            const related=l.userData.fromId===fid||l.userData.toId===fid;
            l.visible=related&&(state.starMeshes.get(l.userData.fromId)?.group.visible&&state.starMeshes.get(l.userData.toId)?.group.visible);
            if(related)l.material.opacity=0.35;
        });
        state.pulseDots.forEach(pd=>{
            const related=pd.fromId===fid||pd.toId===fid;
            if(related)pd.mesh.visible=true;
        });
    }
    showDetail(fid);
}
function showDetail(fid){
    const fig=getFigureById(fid);if(!fig)return;
    const rf=RELATIONS.filter(r=>r.from===fid),rt=RELATIONS.filter(r=>r.to===fid);
    const ar=[...rf.map(r=>({...r,oid:r.to})),...rt.map(r=>({...r,oid:r.from}))];
    const panel=document.getElementById('detailPanel'),content=document.getElementById('detailContent');

    // 事迹列表（可展开）
    const achievementsHTML = fig.achievements && fig.achievements.length > 0 ? `
        <div class="detail-section"><h4>✦ 事迹（${fig.achievements.length}项）</h4>
        <div class="achievement-list">
            ${fig.achievements.map((a, i) => {
                const title = typeof a === 'string' ? a : (a.title || a);
                const detail = typeof a === 'string' ? generateAchievementDetail(fig, title) : (a.detail || title);
                return `<div class="ach-item" data-idx="${i}">
                    <div class="ach-title">✦ ${title}</div>
                    <div class="ach-detail">${detail}</div>
                </div>`;
            }).join('')}
        </div></div>` : '';

    const relH=ar.length?`<div class="detail-section"><h4>✦ 星轨连接</h4><div class="relation-links">${ar.map(r=>{const o=getFigureById(r.oid);if(!o)return'';const tc={'师承':'#ffd700','同僚':'#7ec8e3','敌对':'#ff6b6b'}[r.type]||'#fff';return`<button class="relation-link" data-fid="${r.oid}" style="border-color:${tc}33;"><span style="color:${tc}">${r.type}</span> ${o.name}<span style="font-size:10px;color:#666;">${r.desc||''}</span></button>`;}).join('')}</div></div>`:'';

    content.innerHTML=`<div class="detail-name" style="color:${FIELD_COLORS[fig.field]}">${fig.name}</div><div class="detail-meta"><span>${fig.dynasty}</span><span style="color:${FIELD_COLORS[fig.field]}">${fig.field}</span><span>★${fig.influence}</span><span>${fig.lifespan}</span></div><div class="detail-section"><h4>✦ 生平</h4><p>${fig.bio}</p></div>${achievementsHTML}${relH}`;
    panel.classList.add('open');

    // 绑定事迹点击展开/折叠
    setTimeout(()=>{
        content.querySelectorAll('.ach-title').forEach(titleEl => {
            titleEl.addEventListener('click', function(){
                this.parentElement.classList.toggle('expanded');
            });
        });
        content.querySelectorAll('.relation-link').forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();const rid=b.dataset.fid;selectStar(rid);flyToFigure(rid);}));
    },100);
}

// 虚空点击：随机色小星闪现 + 匹配颜色人物弹窗
if (!state._voidStars) state._voidStars = [];

function voidClick(event) {
    closeDetail();
    // 获取3D点击位置
    const mouse = new THREE.Vector2();
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    const rc = new THREE.Raycaster();
    rc.setFromCamera(mouse, camera);
    // 在相机前方生成位置
    const pos = rc.ray.at(15 + Math.random() * 20, new THREE.Vector3());

    // 随机领域颜色
    const fields = getAllFields();
    const randField = fields[Math.floor(Math.random() * fields.length)];
    const hex = FIELD_COLORS[randField] || '#c9a64e';

    // 创建临时小星体
    const tex = makePointTex(hex, 32);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9,
    }));
    sprite.position.copy(pos);
    const sz = 0.2 + Math.random() * 0.4;
    sprite.scale.set(sz, sz, 1);
    scene.add(sprite);
    state._voidStars.push({ sprite, life: 0, maxLife: 1.8 + Math.random(), baseSize: sz });

    // 随机选该领域的人物
    const matched = HISTORICAL_FIGURES.filter(f => f.field === randField);
    const fig = matched.length > 0 ? matched[Math.floor(Math.random() * matched.length)] : HISTORICAL_FIGURES[Math.floor(Math.random() * HISTORICAL_FIGURES.length)];
    if (fig) showDetailOnly(fig.id);
}

// 虚空弹窗（仅展示信息）
function showDetailOnly(fid) {
    const fig = getFigureById(fid); if (!fig) return;
    const panel = document.getElementById('detailPanel');
    const content = document.getElementById('detailContent');

    const achievementsHTML = fig.achievements && fig.achievements.length > 0 ? `
        <div class="detail-section"><h4>✦ 事迹</h4><div class="achievement-tags">${fig.achievements.map(a => `<span class="achievement-tag">${typeof a==='string'?a:a.title||a}</span>`).join('')}</div></div>` : '';

    content.innerHTML = `<div class="detail-name" style="color:${FIELD_COLORS[fig.field]||'#c9a64e'}">${fig.name}</div>
        <div class="detail-meta"><span>${fig.dynasty}</span><span style="color:${FIELD_COLORS[fig.field]}">${fig.field}</span><span>★${fig.influence}</span><span>${fig.lifespan||''}</span></div>
        <div class="detail-section"><h4>✦ 生平</h4><p>${fig.bio||'(暂无)'}</p></div>${achievementsHTML}
        <div style=\"margin-top:12px;font-size:11px;color:#666;text-align:center;\">— 虚空浮现 · 点击任意星体可关闭 —</div>`;
    panel.classList.add('open');

    // 短暂高亮对应星体（微闪）
    const d = state.starMeshes.get(fid);
    if (d && d.core) {
        d.core.material.opacity = 0.7;
        state._ambientFlashStar = fid;
        state._ambientFlashTime = 0;
    }
}

// 根据人物和事迹标题生成详细描述
function generateAchievementDetail(fig, title) {
    const details = {
        '统一六国': '秦始皇嬴政先后灭韩、赵、魏、楚、燕、齐六国，于公元前221年完成中国历史上第一次大一统，结束五百余年诸侯割据局面。',
        '皇帝制度': '嬴政创立"皇帝"称号，自称始皇帝，建立三公九卿制，废分封、立郡县，中央集权制度延续两千余年。',
        '创立儒家': '孔子周游列国十四年，删述六经，开创私人讲学之风，提出仁、义、礼、智、信为核心思想，成为中国最主要的思想体系。',
    };
    if (details[title]) return details[title];
    return `${fig.name}的"${title}"是其历史贡献的重要组成部分，在${fig.dynasty}时期产生了深远影响。`;
}
function clearBursts(){
    state.clickBursts.forEach(burst => {
        burst.particles.forEach(p => {
            scene.remove(p);
            if(p.material){p.material.dispose();if(p.material.map)p.material.map.dispose();}
            if(p.geometry)p.geometry.dispose();
        });
    });
    state.clickBursts = [];
}

function closeDetail(){
    document.getElementById('detailPanel').classList.remove('open');
    if(state.highlightedStar){
        const d=state.starMeshes.get(state.highlightedStar);
        if(d){
            d.core.material.opacity=0.9;d.label.visible=false;
            if(d.achievementStars){d.achievementStars.forEach(s=>s.visible=false);d.achievementLines.forEach(l=>l.visible=false);}
        }
        state.highlightedStar=null;
    }
    state.selectedStar=null;
    state.connectionLines.forEach(l=>{l.visible=false;});
    state.pulseDots.forEach(pd=>{pd.mesh.visible=false;});
    clearBursts(); // 清除所有流光特效
}

// ============================================
// 鼠标
// ============================================
let mouseMoved=false,mdx=0,mdy=0;
renderer.domElement.addEventListener('pointerdown',e=>{mouseMoved=false;mdx=e.clientX;mdy=e.clientY;});
renderer.domElement.addEventListener('pointermove',e=>{
    if(Math.abs(e.clientX-mdx)>3||Math.abs(e.clientY-mdy)>3)mouseMoved=true;
    const hits=getIntersections(e);
    if(hits.length>0){const o=hits[0].object;
        if((o.userData.type==='core'||o.userData.type==='merged')&&o.userData.figureId){
            renderer.domElement.style.cursor='pointer';
        }
    }else{renderer.domElement.style.cursor='grab';}
});
renderer.domElement.addEventListener('pointerup',e=>{if(mouseMoved)return;const hits=getIntersections(e);if(hits.length>0){const o=hits[0].object;if((o.userData.type==='core'||o.userData.type==='merged')&&o.userData.figureId)selectStar(o.userData.figureId);}else voidClick(e);});
renderer.domElement.addEventListener('dblclick',e=>{const hits=getIntersections(e);if(hits.length>0){const o=hits[0].object;if((o.userData.type==='core'||o.userData.type==='merged')&&o.userData.figureId)flyToFigure(o.userData.figureId);}});
renderer.domElement.addEventListener('contextmenu',()=>{controls.autoRotate=false;setTimeout(()=>{if(!state.isFlying)controls.autoRotate=true;},2500);});
window.addEventListener('resize',()=>{camera.aspect=window.innerWidth/window.innerHeight;camera.updateProjectionMatrix();renderer.setSize(window.innerWidth,window.innerHeight);composer.setSize(window.innerWidth,window.innerHeight);});

// WASD键盘控制
window.addEventListener('keydown', e => {
    const key = e.key.toLowerCase();
    if (key in state.keys) { state.keys[key] = true; e.preventDefault(); }
});
window.addEventListener('keyup', e => {
    const key = e.key.toLowerCase();
    if (key in state.keys) { state.keys[key] = false; e.preventDefault(); }
});

// ============================================
// 主循环
// ============================================
const clock = new THREE.Clock();
function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.1);
    state.time += dt;
    controls.update();

    // WASD缓慢移动
    if (!state.isFlying && (state.keys.w || state.keys.a || state.keys.s || state.keys.d)) {
        const speed = 0.15;
        const forward = new THREE.Vector3();
        camera.getWorldDirection(forward);
        forward.y = 0; forward.normalize();
        const right = new THREE.Vector3().crossVectors(forward, camera.up).normalize();

        if (state.keys.w) { camera.position.addScaledVector(forward, speed); controls.target.addScaledVector(forward, speed); }
        if (state.keys.s) { camera.position.addScaledVector(forward, -speed); controls.target.addScaledVector(forward, -speed); }
        if (state.keys.a) { camera.position.addScaledVector(right, -speed); controls.target.addScaledVector(right, -speed); }
        if (state.keys.d) { camera.position.addScaledVector(right, speed); controls.target.addScaledVector(right, speed); }
        controls.autoRotate = false;
        setTimeout(() => { if (!state.isFlying && !Object.values(state.keys).some(k => k)) controls.autoRotate = true; }, 2000);
    }

    // 飞行
    if (state.isFlying && state.flyTarget) {
        camera.position.lerp(state.flyTarget, 0.06);
        controls.target.lerp(state.flyLookAt, 0.06);
        if (camera.position.distanceTo(state.flyTarget) < 0.04) {
            camera.position.copy(state.flyTarget); controls.target.copy(state.flyLookAt);
            state.isFlying = false; state.flyTarget = null; state.flyLookAt = null;
        }
    }

    // Shader uTime (仅背景星空和星云需要)
    if (state.bgStars?.material?.uniforms?.uTime) state.bgStars.material.uniforms.uTime.value = state.time;
    state.nebulae.forEach(n => { if (n.material?.uniforms?.uTime) n.material.uniforms.uTime.value = state.time; });

    // 宇宙之眼动画 — 25秒呼吸周期 + 7~13秒眨眼 + 星芒舒展
    state.galaxyCores.forEach(gc => {
        const ud = gc.userData;
        if (!ud.sprites) return;

        const breath25 = Math.sin(state.time * (2 * Math.PI / 25)) * 0.5 + 0.5; // 25秒完整周期
        const breathPulse = 1 + (breath25 - 0.5) * 0.06; // ±3%

        // ---- 眨眼计时器（7~13秒） ----
        ud.blinkTimer += dt;
        if (ud.blinkTimer > ud.blinkInterval) {
            ud.isBlinking = true;
            ud.blinkTimer = 0;
            ud.blinkInterval = 7 + Math.random() * 6;
        }

        let blinkY = 1; // Y轴压缩因子
        if (ud.isBlinking) {
            const bp = ud.blinkTimer / 0.75;
            if (bp < 0.12) blinkY = 1 - (bp / 0.12);       // 快速闭合 0→1
            else if (bp < 0.28) blinkY = 0;                  // 闭眼停顿
            else if (bp < 1.0) blinkY = (bp - 0.28) / 0.72; // 缓慢张开
            else { blinkY = 1; ud.isBlinking = false; }

            // 眨眼时Y轴压缩，所有sprite和眼睑同步
            const eyeY = 0.06 + blinkY * 0.94;
            ud.sprites.forEach(s => {
                if (ud.baseScales[s.name]) {
                    s.scale.y = ud.baseScales[s.name].y * eyeY;
                }
            });
            // 眼睑在闭眼时显眼
            const lidVisible = blinkY < 0.55;
            ud.particles.forEach(p => {
                if (p.name && (p.name.includes('Lid'))) p.visible = lidVisible;
            });
        } else {
            // 正常呼吸态 — 同步所有sprite微缩放
            ud.sprites.forEach(s => {
                if (ud.baseScales[s.name]) {
                    s.scale.x = ud.baseScales[s.name].x * breathPulse;
                    s.scale.y = ud.baseScales[s.name].y * breathPulse;
                }
            });
            // 眼睑正常可见
            ud.particles.forEach(p => {
                if (p.name && (p.name.includes('Lid'))) p.visible = true;
            });
        }

        // ---- 各层opacity微动（6层同步递进渐变） ----
        // L0 瞳孔: 0.82~0.94
        const s0 = ud.sprites[0]; if (s0) s0.material.opacity = 0.82 + breath25 * 0.12;
        // L1 内虹膜: 0.36~0.48
        const s1 = ud.sprites[1]; if (s1) s1.material.opacity = 0.36 + breath25 * 0.12;
        // L2 外虹膜: 0.2~0.3
        const s2 = ud.sprites[2]; if (s2) s2.material.opacity = 0.2 + breath25 * 0.1;
        // L3 镜头薄膜: 0.09~0.15
        const s3 = ud.sprites[3]; if (s3) s3.material.opacity = 0.09 + breath25 * 0.06;
        // L4 内光晕: 0.12~0.2
        const s4 = ud.sprites[4]; if (s4) s4.material.opacity = 0.12 + breath25 * 0.08;
        // L5 外光晕: 0.07~0.13
        const s5 = ud.sprites[5]; if (s5) s5.material.opacity = 0.07 + breath25 * 0.06;

        // ---- 轮廓环缓慢自转 ----
        const ring = ud.particles.find(p => p.name === 'L6_outline');
        if (ring) ring.rotation.z += dt * 0.015;

        // ---- 眼睑弧线微动 ----
        ud.particles.forEach(p => {
            if (p.name && p.name.includes('Lid')) {
                p.material.opacity = 0.28 + breath25 * 0.1;
            }
        });

        // ---- 光翼跟随呼吸舒展 ----
        ud.particles.forEach(p => {
            if (p.name && p.name.includes('wing')) {
                const wingBreath = 0.88 + breath25 * 0.24;
                const lvl = p.name.includes('3') ? 3 : p.name.includes('2') ? 2 : 1;
                p.material.size = [0.8, 0.55, 0.35][lvl-1] * wingBreath * (lvl === 3 ? 1.3 : lvl === 2 ? 1.15 : 1);
                p.material.opacity = [0.28, 0.16, 0.06][lvl-1] + breath25 * 0.12;
            }
            if (p.name && p.name.includes('pillar')) {
                p.material.opacity = 0.12 + breath25 * 0.08;
                p.material.size = 0.5 + breath25 * 0.15;
            }
        });

        // ---- 弥散粒子云旋转 ----
        const cloud = ud.particles.find(p => p.name === 'L9_cloud');
        if (cloud) cloud.rotation.y += dt * 0.01;
        if (cloud) cloud.material.opacity = 0.16 + breath25 * 0.08;
    });

    // 统一螺旋尘埃旋转
    const spiralDust = scene.getObjectByName('spiralDust');
    if (spiralDust) { spiralDust.rotation.y += dt * 0.02; spiralDust.material.uniforms.uTime.value = state.time; }

    // 星云旋转
    state.nebulae.forEach(n => { n.rotation.y += dt*n.userData.rotSpeed*0.05; n.rotation.x += dt*n.userData.rotSpeed*0.01; });

    // 银河带旋转
    const mw = scene.getObjectByName('milkyWay');
    if (mw) mw.rotation.y += dt * 0.003;

    // === 宇宙背景特效：龙腾 + 巨字 ===
    // 龙腾动画
    const dragon = state.cosmicDragon;
    if (dragon) {
        const du = dragon.userData;
        du.phase += dt;
        if (du.isVisible) {
            du.visibleTime += dt;
            if (du.visibleTime > du.showDuration) { du.isVisible = false; du.visibleTime = 0; dragon.visible = false; }
        } else {
            if (du.phase > du.cooldown) { du.isVisible = true; du.phase = 0; dragon.visible = true; }
        }
        if (dragon.visible) {
            // 龙形在宇宙中盘旋游动
            dragon.position.x = Math.sin(du.phase * 0.12) * 50;
            dragon.position.y = 25 + Math.sin(du.phase * 0.1) * 25;
            dragon.position.z = -130 + Math.cos(du.phase * 0.08) * 30;
            dragon.rotation.y += dt * 0.03;
            dragon.rotation.z += dt * 0.01;
            // 呼吸闪烁
            const flicker = 0.4 + Math.sin(du.phase * 0.7) * 0.15 + Math.sin(du.phase * 2.3) * 0.08;
            dragon.material.opacity = flicker;
        }
    }

    // 虚空点击临时星体动画
    if (state._voidStars) {
        for (let i = state._voidStars.length - 1; i >= 0; i--) {
            const vs = state._voidStars[i];
            vs.life += dt;
            const progress = vs.life / vs.maxLife;
            if (progress >= 1) {
                scene.remove(vs.sprite); vs.sprite.material.dispose(); if(vs.sprite.material.map)vs.sprite.material.map.dispose();
                state._voidStars.splice(i, 1);
                continue;
            }
            const fade = 1 - progress;
            vs.sprite.material.opacity = 0.9 * fade;
            vs.sprite.scale.setScalar(vs.baseSize * (1 + progress * 2));
        }
    }

    // 粒子群像轮换浮现
    state.charTimer += dt;
    if (state.charTimer > 16) {
        state.charTimer = 0;
        // 隐藏所有
        state.cosmicChars.forEach(g => {
            g.userData.targetOpacity = 0;
            if(g.userData.particles) g.userData.particles.userData.targetOpacity = 0;
            if(g.userData.dust) g.userData.dust.userData.targetOpacity = 0;
        });
        // 随机激活一个
        state.charIndex = (state.charIndex + 1) % state.cosmicChars.length;
        const active = state.cosmicChars[state.charIndex];
        if (active) {
            active.userData.targetOpacity = 1;
            if(active.userData.particles) active.userData.particles.userData.targetOpacity = 1;
            if(active.userData.dust) active.userData.dust.userData.targetOpacity = 1;
            active.position.set((Math.random()-0.5)*100, (Math.random()-0.5)*50, -55-Math.random()*40);
        }
    }
    state.cosmicChars.forEach(g => {
        const ud = g.userData;
        const target = ud.targetOpacity || 0;

        // 粒子主体
        const pts = ud.particles;
        if (pts) {
            pts.material.opacity += (pts.userData.targetOpacity * 0.45 - pts.material.opacity) * 0.6 * dt;
            g.visible = pts.material.opacity > 0.003;
            // 粒子微动
            if (g.visible && pts.userData.basePositions) {
                const bp = pts.userData.basePositions;
                const ap = pts.geometry.attributes.position.array;
                for (let i = 0; i < ap.length; i += 3) {
                    ap[i] = bp[i] + Math.sin(state.time * 2 + i) * 0.3;
                    ap[i+1] = bp[i+1] + Math.cos(state.time * 1.8 + i) * 0.3;
                    ap[i+2] = bp[i+2] + Math.sin(state.time * 1.5 + i) * 0.2;
                }
                pts.geometry.attributes.position.needsUpdate = true;
            }
        }
        // 星尘
        const dust = ud.dust;
        if (dust) {
            dust.material.opacity += (dust.userData.targetOpacity * 0.25 - dust.material.opacity) * 0.5 * dt;
            if (g.visible) dust.rotation.y += dt * 0.03;
        }
        // 整体浮动
        if (g.visible) {
            g.position.y += Math.sin(state.time * 0.12 + g.position.x * 0.04) * dt * 2;
            g.rotation.y += ud.rotSpeed * dt;
        }
    });

    // 合并星收缩动画（外围先收缩）
    if(state._mergedStars && state._mergedStars.material.uniforms){
        const prog = Math.sin(state.time * 0.15) * 0.5 + 0.5; // 0→1 缓慢循环
        state._mergedStars.material.uniforms.uProgress.value = prog * 0.25;
        state._mergedStars.material.uniforms.uTime.value = state.time;
    }

    // 背景星缓慢旋转
    if(state.bgStars){state.bgStars.rotation.y+=dt*0.003;state.bgStars.rotation.x+=dt*0.0008;}
var s2=scene.getObjectByName('secondaryStars');if(s2)s2.rotation.y+=dt*0.005;
var s3=scene.getObjectByName('farNebula');if(s3){s3.rotation.y+=dt*0.001;s3.rotation.x+=dt*0.0005;}

    // 亮星闪烁
    if(state._brightStars){state._brightStars.forEach(bs=>{
        const tw=0.5+0.5*Math.sin(state.time*bs.userData.speed+bs.userData.phase);
        bs.material.opacity=(0.4+tw*0.5);
    });}

    // 暗尘埃带旋转
    const darkDust=scene.getObjectByName('darkDust');
    if(darkDust)darkDust.rotation.y+=dt*0.002;

    // === 星云尾翼动态特效 ===
    if (state._nebulaWings) {
        state._nebulaWings.forEach(wing => {
            wing.particles.forEach(p => {
                const ud = p.userData;
                ud.life += dt;
                const phase = ud.life * ud.speed;
                // 沿尾翼方向摆动
                const sway = Math.sin(phase * 1.5 + ud.offset) * 0.8;
                p.position.x = ud.baseX + sway * Math.cos(ud.angle + Math.PI/2);
                p.position.y = ud.baseY + Math.cos(phase * 0.7 + ud.offset) * 0.5;
                p.position.z = ud.baseZ + sway * Math.sin(ud.angle + Math.PI/2);
                // 呼吸闪烁
                p.material.opacity = ud.baseOpacity * (0.7 + 0.3 * Math.sin(phase * 0.8));
            });
        });
    }

    // 背景星动态辗转（已禁用-性能优化）

    // 漂浮尘埃
    if (state.dustParticles && state.dustVelocities) {
        const p=state.dustParticles.geometry.attributes.position.array, v=state.dustVelocities;
        for(let i=0;i<v.length;i+=3){v[i]+=(Math.random()-0.5)*0.00025;v[i+1]+=(Math.random()-0.5)*0.00025;v[i+2]+=(Math.random()-0.5)*0.00025;v[i]*=0.998;v[i+1]*=0.998;v[i+2]*=0.998;
            const spd=Math.sqrt(v[i]*v[i]+v[i+1]*v[i+1]+v[i+2]*v[i+2]);if(spd>0.02){const s=0.02/spd;v[i]*=s;v[i+1]*=s;v[i+2]*=s;}p[i]+=v[i];p[i+1]+=v[i+1];p[i+2]+=v[i+2];}
        state.dustParticles.geometry.attributes.position.needsUpdate=true;
    }

    // 星体呼吸闪烁：高亮星呼吸，普通星恒定微光
    state.starMeshes.forEach((d,id)=>{
        if(!d.group.visible)return;
        const isHL = d.tier === 1;
        const ph=(id.charCodeAt(0)+id.charCodeAt(1))*0.3;

        if(d.core&&d.core.isSprite&&d.figure.id!==state.selectedStar){
            if(isHL){
                const breath=1+Math.sin(state.time*0.9+ph)*0.1;
                d.core.material.opacity=0.9*breath;
            } else {
                d.core.material.opacity=0.45;
            }
        }

        // 粒子尘旋转（仅高亮星）
        if(isHL && d.dustCloud){
            d.dustCloud.rotation.y+=0.004;
            d.dustCloud.rotation.x+=0.0015;
        }

        // 事迹暗星轨道微动（仅高亮星+选中态）
        if(d.achievementStars && d.achievementStars.length > 0 && d.figure.id===state.selectedStar && d.tier===1){
            d.achievementStars.forEach((s,idx)=>{
                const baseAngle = (idx / d.achievementStars.length) * Math.PI * 2 + state.time * 0.3;
                const r = d.dustRadius * 3.5;
                s.position.x = Math.cos(baseAngle) * r;
                s.position.z = Math.sin(baseAngle) * r;
                s.material.opacity = 0.3 + Math.sin(state.time * 1.2 + idx) * 0.15;
            });
            // 更新连接线
            d.achievementLines.forEach((l,idx)=>{
                if(d.achievementStars[idx]){
                    const sp = d.achievementStars[idx].position.clone();
                    const pts = [new THREE.Vector3(0,0,0), sp];
                    l.geometry.dispose();
                    l.geometry = new THREE.BufferGeometry().setFromPoints(pts);
                }
            });
        }

        // 簇拥星轨道（仅Tier 1）
        if(d.clusterStars){
            d.clusterStars.forEach(cs=>{
                cs.userData.orbitA+=0.003*cs.userData.speed;
                const a=cs.userData.orbitA,r=cs.userData.orbitR;
                cs.position.x=r*Math.cos(a);
                cs.position.y=cs.userData.baseY+Math.sin(state.time*0.7+cs.userData.phase)*0.06;
                cs.position.z=r*Math.sin(a);
            });
        }
    });

    // 同星系微丝流光脉冲
    state.pulseDots.forEach(pd=>{
        if(!pd.mesh.visible)return;
        pd.t+=pd.speed*dt; if(pd.t>1)pd.t-=1;
        const pt=pd.curve.getPointAt(pd.t); pd.mesh.position.copy(pt);
        const fi=pd.t<0.12?pd.t/0.12:1, fo=pd.t>0.88?(1-pd.t)/0.12:1;
        pd.mesh.material.opacity=Math.min(fi,fo)*0.65;
    });

    // 流光爆发粒子动画 (冲击波+射线+螺旋+扩散，持续至取消)
    for (let bi = state.clickBursts.length - 1; bi >= 0; bi--) {
        const burst = state.clickBursts[bi];
        burst.time += dt;
        const isActive = burst.persistent && state.selectedStar === burst.figureId;
        burst.particles.forEach(p => {
            const ud = p.userData;
            ud.life += dt;

            if (ud.type === 'shockwave') {
                if (ud.life < ud.delay) return;
                const progress = Math.min((ud.life - ud.delay) / ud.maxLife, 1);
                const scale = ud.baseScale + progress * 30;
                p.scale.set(scale, scale, scale);
                p.material.opacity = (0.6 - ud.ring * 0.2) * (1 - progress);
                p.rotation.z += dt * 0.2;
                if (progress >= 1) { scene.remove(p); p.material.dispose(); p.geometry.dispose(); }
                return;
            }

            // 持久粒子：选中时循环呼吸，取消后渐隐
            if (ud.type !== 'shockwave') {
                if (!isActive) {
                    // 取消选中 → 渐隐消失
                    const progress = (ud.life % 999) / 2;
                    if (progress > 1) {
                        scene.remove(p); p.material.dispose(); if(p.material.map)p.material.map.dispose();
                        return;
                    }
                    p.material.opacity = Math.max(0, p.material.opacity - dt * 1.5);
                    if (p.material.opacity <= 0) {
                        scene.remove(p); p.material.dispose(); if(p.material.map)p.material.map.dispose();
                    }
                    return;
                }
                // 选中态：持续呼吸循环
                const cycle = ud.life % 3;
                const breathe = 0.7 + 0.3 * Math.sin(cycle * Math.PI * 2 / 3);

                if (ud.type === 'ray') {
                    const curDist = ud.dist + Math.sin(ud.life * 0.5 + ud.baseAngle) * 2;
                    p.position.copy(ud.origin);
                    p.position.x += Math.cos(ud.baseAngle + Math.sin(ud.life * 0.3) * 0.1) * curDist;
                    p.position.y += Math.sin(ud.life * 0.7 + ud.baseAngle) * 0.6;
                    p.position.z += Math.sin(ud.baseAngle + Math.sin(ud.life * 0.3) * 0.1) * curDist;
                    p.material.opacity = 0.7 * breathe;
                } else if (ud.type === 'spiral') {
                    const curAngle = ud.angle + ud.life * 0.8 * ud.rotSpeed;
                    const curR = ud.r + Math.sin(ud.life * 0.4) * 3;
                    p.position.copy(ud.origin);
                    p.position.x += Math.cos(curAngle) * curR;
                    p.position.y += Math.sin(curAngle * 0.3 + ud.armAngle) * curR * 0.3;
                    p.position.z += Math.sin(curAngle) * curR;
                    p.material.opacity = 0.6 * breathe;
                } else if (ud.type === 'dust') {
                    p.position.x += ud.velocity.x * dt * 0.5;
                    p.position.y += ud.velocity.y * dt * 0.5;
                    p.position.z += ud.velocity.z * dt * 0.5;
                    // 保持在原点附近
                    const dist = p.position.distanceTo(ud.origin);
                    if (dist > 12) {
                        const back = ud.origin.clone().sub(p.position).normalize().multiplyScalar(0.1);
                        ud.velocity.add(back);
                    }
                    p.material.opacity = 0.5 * breathe;
                }
            }
        });
    }

    // 选中星的关系线微光脉动
    state.connectionLines.forEach(l=>{
        if(!l.visible)return;
        const pulse=0.25+Math.sin(state.time*1.5)*0.1;
        l.material.opacity=pulse;
    });

    composer.render();
}

function init(){initUI();buildScene();setTimeout(()=>document.getElementById('loading').classList.add('hidden'),800);animate();}
init();
