
// Web Worker: 预计算所有星体位置和颜色
self.onmessage = function(e) {
    var figures = e.data.figures;
    var bgCount = e.data.bgCount || 20000;
    var total = figures.length + bgCount;
    var positions = new Float32Array(total * 3);
    var colors = new Float32Array(total * 3);

    // 处理主星位置
    for(var i = 0; i < figures.length; i++) {
        var f = figures[i];
        var h = 0;
        for(var j = 0; j < f.id.length; j++) { h = ((h << 5) - h) + f.id.charCodeAt(j); h |= 0; }
        var s1 = (h & 0xffff) / 0xffff, s2 = ((h >> 16) & 0xffff) / 0xffff;
        var arms = 5, arm = Math.abs(h) % arms;
        var armAngle = (arm / arms) * Math.PI * 2;
        var pitch = 0.35;
        var radius = 1.5 + Math.pow(s2, 0.55) * 27;
        var spiralAngle = radius * pitch + armAngle;
        var scatter = (s1 - 0.5) * radius * 0.25;
        positions[i*3] = Math.cos(spiralAngle) * radius + scatter * Math.cos(spiralAngle + Math.PI / 2);
        positions[i*3+1] = (s2 - 0.5) * radius * 0.12 + scatter * 0.3;
        positions[i*3+2] = Math.sin(spiralAngle) * radius + scatter * Math.sin(spiralAngle + Math.PI / 2);

        var hex = f.fieldColor || '#8b9dc3';
        colors[i*3] = f.colorR || 0.5;
        colors[i*3+1] = f.colorG || 0.5;
        colors[i*3+2] = f.colorB || 0.5;
    }

    // 背景星
    for(var i = figures.length; i < total; i++) {
        var th = Math.random() * Math.PI * 2;
        var ph = Math.acos(2 * Math.random() - 1);
        var r = 3 + Math.random() * 55;
        positions[i*3] = r * Math.sin(ph) * Math.cos(th);
        positions[i*3+1] = r * Math.sin(ph) * Math.sin(th) * 0.06;
        positions[i*3+2] = r * Math.cos(ph);
        var b = 0.04 + Math.random() * 0.12;
        colors[i*3] = 0.5 * b;
        colors[i*3+1] = 0.6 * b;
        colors[i*3+2] = 0.9 * b;
    }

    self.postMessage({ positions: positions.buffer, colors: colors.buffer, total: total, mainCount: figures.length }, [positions.buffer, colors.buffer]);
};
