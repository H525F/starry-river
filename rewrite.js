var fs=require('fs');
var d=fs.readFileSync('D:/my-website/app.js','utf8');

// 简化方案：直接把所有主星+背景合并，用简单PointsMaterial
// 找一个合适的插入位置 - 在 buildScene 中

// 先把 buildScene 改简单
var oldBuild='function buildScene() {';
var newBuild='function buildScene() {createSingleGalaxy();';

// 找到 buildScene 并替换后续所有 create 调用
var idx=d.indexOf(oldBuild);
var endBuild=d.indexOf('RELATIONS.forEach',idx);
if(endBuild>0){
    d=d.substring(0,idx)+newBuild+d.substring(endBuild);
}

// 删除旧的 createBackgroundStars, createAllNebulae 等调用（已在 createSingleGalaxy 中）
// 增加 createSingleGalaxy 函数
var fnCode=`
function createSingleGalaxy() {
    var total = HISTORICAL_FIGURES.length;
    var bgExtra = 8000;
    var allCount = total + bgExtra;
    var pos = new Float32Array(allCount*3), col = new Float32Array(allCount*3);

    // 主星
    for(var i=0;i<total;i++){
        var f=HISTORICAL_FIGURES[i];
        var p=generateFigurePosition(f);
        pos[i*3]=p.x; pos[i*3+1]=p.y; pos[i*3+2]=p.z;
        var hex=FIELD_COLORS[f.field]||'#8b9dc3'; var c=new THREE.Color(hex);
        col[i*3]=c.r; col[i*3+1]=c.g; col[i*3+2]=c.b;
    }
    // 背景星
    for(var i=total;i<allCount;i++){
        var th=Math.random()*Math.PI*2, ph=Math.acos(2*Math.random()-1), r=3+Math.random()*55;
        pos[i*3]=r*Math.sin(ph)*Math.cos(th); pos[i*3+1]=r*Math.sin(ph)*Math.sin(th)*0.06; pos[i*3+2]=r*Math.cos(ph);
        var b=0.05+Math.random()*0.12; col[i*3]=0.5*b; col[i*3+1]=0.6*b; col[i*3+2]=0.9*b;
    }

    var g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.BufferAttribute(col,3));
    var m=new THREE.PointsMaterial({size:0.2,vertexColors:true,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:0.5});
    var pts=new THREE.Points(g,m); pts.name='allStars';
    pts.userData={figures:HISTORICAL_FIGURES,bgStart:total};
    scene.add(pts); state._allStars=pts;
    // 宇宙之眼
    createCentralEye();
}
`;

d=d.replace('function createBackgroundStars(){',fnCode+'function createBackgroundStars(){');

// 更新射线检测中的引用
d=d.replace(/state\._mergedStars/g,'state._allStars');

// 删除旧的 createFigureStar 中的复杂逻辑 - 不再需要，因为没有独立sprite了
// 但保留空函数避免报错
if(d.indexOf('function createFigureStar')>0){
    var start=d.indexOf('function createFigureStar');
    var end=d.indexOf('function makeLabel',start);
    if(end>0) d=d.substring(0,start)+'function createFigureStar(){} function _unused_'+d.substring(end);
}

fs.writeFileSync('D:/my-website/app.js',d);
console.log('Rewritten');
