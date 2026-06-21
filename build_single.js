var fs=require('fs');
var d=fs.readFileSync('D:/my-website/app.js','utf8');

var newFn = ''+
'function buildGalaxy() {\n'+
'    var total = HISTORICAL_FIGURES.length;\n'+
'    var bgExtra = 25000;\n'+
'    var allCount = total + bgExtra;\n'+
'    var positions = new Float32Array(allCount * 3);\n'+
'    var colors = new Float32Array(allCount * 3);\n'+
'    var sizes = new Float32Array(allCount);\n'+
'\n'+
'    for (var i = 0; i < total; i++) {\n'+
'        var item = HISTORICAL_FIGURES[i];\n'+
'        var p = generateFigurePosition(item);\n'+
'        positions[i*3] = p.x;\n'+
'        positions[i*3+1] = p.y;\n'+
'        positions[i*3+2] = p.z;\n'+
'        var hex = FIELD_COLORS[item.field] || "#8b9dc3";\n'+
'        var c = new THREE.Color(hex);\n'+
'        colors[i*3] = c.r;\n'+
'        colors[i*3+1] = c.g;\n'+
'        colors[i*3+2] = c.b;\n'+
'        sizes[i] = item.influence >= 8 ? 0.55 : 0.25;\n'+
'    }\n'+
'\n'+
'    for (var i = total; i < allCount; i++) {\n'+
'        var theta = Math.random() * Math.PI * 2;\n'+
'        var r = Math.random() * 75;\n'+
'        positions[i*3] = Math.cos(theta) * r;\n'+
'        positions[i*3+1] = (Math.random() - 0.5) * 10;\n'+
'        positions[i*3+2] = Math.sin(theta) * r;\n'+
'        var b = 0.04 + Math.random() * 0.12;\n'+
'        colors[i*3] = 0.5 * b;\n'+
'        colors[i*3+1] = 0.6 * b;\n'+
'        colors[i*3+2] = 0.9 * b;\n'+
'        sizes[i] = 0.08;\n'+
'    }\n'+
'\n'+
'    var geo = new THREE.BufferGeometry();\n'+
'    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));\n'+
'    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));\n'+
'    geo.setAttribute("size", new THREE.BufferAttribute(sizes, 1));\n'+
'\n'+
'    var pointMat = new THREE.ShaderMaterial({\n'+
'        vertexShader: \"attribute vec3 color;attribute float size;varying vec3 vC;varying float vS;void main(){vC=color;vS=size;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=size*(200.0/-mv.z);gl_Position=projectionMatrix*mv;}\",\n'+
'        fragmentShader: \"varying vec3 vC;varying float vS;void main(){float d=length(gl_PointCoord-0.5)*2.0;if(d>1.0)discard;float a=1.0-smoothstep(0.0,1.0,d);a=pow(a,1.2);gl_FragColor=vec4(vC,a*0.65);}\",\n'+
'        transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,\n'+
'    });\n'+
'\n'+
'    var galaxy = new THREE.Points(geo, pointMat);\n'+
'    galaxy.name = "galaxyStars";\n'+
'    galaxy.userData = { figures: HISTORICAL_FIGURES, bgStart: total };\n'+
'    scene.add(galaxy);\n'+
'    state._allStars = galaxy;\n'+
'\n'+
'    // 221颗高亮星独立sprite（可点击交互）\n'+
'    HISTORICAL_FIGURES.forEach(function(f) {\n'+
'        if (f.influence < 8) return;\n'+
'        var p = generateFigurePosition(f);\n'+
'        var hex = FIELD_COLORS[f.field] || \"#c9a64e\";\n'+
'        var tex = makePointTex(hex);\n'+
'        var sprite = new THREE.Sprite(new THREE.SpriteMaterial({\n'+
'            map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9\n'+
'        }));\n'+
'        sprite.scale.set(0.8, 0.8, 1);\n'+
'        sprite.position.set(p.x, p.y, p.z);\n'+
'        sprite.userData = { figureId: f.id, type: \"core\" };\n'+
'        sprite.name = \"hlSprite\";\n'+
'        scene.add(sprite);\n'+
'        state.starMeshes.set(f.id, { group: sprite, core: sprite, label: null, figure: f, tier: 1, dustRadius: 2, achievementStars: null, achievementLines: null });\n'+
'    });\n'+
'\n'+
'    createCentralEye();\n'+
'}\n';

var bs=d.indexOf('function buildScene() {');
var bse=d.indexOf('RELATIONS.forEach',bs);
if(bs>0&&bse>0){
    d=d.substring(0,bs)+newFn+'\nfunction buildScene(){buildGalaxy();\n'+d.substring(bse);
}

d=d.replace(/createBackgroundStars\(\);/g,'');
d=d.replace(/createAllNebulae\(\);/g,'');
d=d.replace(/createFloatingDust\(\);/g,'');
d=d.replace(/createAllGalaxies\(\);/g,'');
d=d.replace(/createCosmicDragon\(\);/g,'');
d=d.replace(/createCosmicChars\(\);/g,'');
d=d.replace(/createNebulaWings\(\);/g,'');
d=d.replace(/var s2C=[\\s\\S]*?scene\.add\(s4M\);/,'// bg merged');
d=d.replace(/state\._mergedStars/g,'state._allStars');

fs.writeFileSync('D:/my-website/app.js',d);
console.log('Done');
