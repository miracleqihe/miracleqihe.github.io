(() => {
  'use strict';
  const canvas = document.getElementById('trefoil');
  const frame = canvas.closest('figure');
  const reset = frame.querySelector('[data-reset]');
  const context = canvas.getContext('2d', {alpha:true});
  const tau = Math.PI * 2;
  const rings = 336;
  const sides = 72;
  const tubeRadius = 0.585;
  const vertices = [];
  const triangles = [];
  const defaultAngle = [-0.405, -0.14, -0.62];
  const angles = defaultAngle.slice();

  // A regular parametrization of a trefoil, thickened in its normal planes.
  function center(t) {
    return [
      Math.sin(t) + 2 * Math.sin(2*t),
      -Math.cos(t) + 2 * Math.cos(2*t),
      -1.07 * Math.sin(3*t)
    ];
  }
  function unit(x,y,z) {
    const length = Math.hypot(x,y,z);
    return [x/length, y/length, z/length];
  }

  function makeMesh() {
    const spine = Array.from({length:rings+1}, (_,i) => center(tau*i/rings));
    const distances = [0];
    for (let i = 1; i <= rings; i++) {
      const step = Math.hypot(...spine[i].map((c,k) => c - spine[i-1][k]));
      distances.push(distances[i-1] + step);
    }
    for (let i = 0; i <= rings; i++) {
      const t = tau*i/rings;
      const [cx,cy,cz] = spine[i];
      const [tx,ty,tz] = unit(Math.cos(t)+4*Math.cos(2*t),
        Math.sin(t)-4*Math.sin(2*t), -3.21*Math.cos(3*t));
      const [nx,ny] = unit(-ty,tx,0);
      const bx = -tz*ny, by = tz*nx, bz = tx*ny - ty*nx;
      for (let j = 0; j <= sides; j++) {
        const a = tau*j/sides;
        const co = Math.cos(a), si = Math.sin(a);
        const rx = co*nx + si*bx, ry = co*ny + si*by, rz = si*bz;
        const x = cx + tubeRadius*rx, y = cy + tubeRadius*ry, z = cz + tubeRadius*rz;
        // Nearby strands deepen the ink in the crossings.
        let ambient = 0;
        for (let k = 0; k < rings; k+=6) {
          const gap = Math.abs(i-k);
          if (gap < 22 || gap > rings-22) continue;
          const dx = spine[k][0]-x, dy = spine[k][1]-y, dz = spine[k][2]-z;
          const d2 = dx*dx + dy*dy + dz*dz;
          const towards = rx*dx + ry*dy + rz*dz;
          if (d2 < 9 && towards > 0) ambient += towards * (1/d2 - 1/9) / d2;
        }
        vertices.push({
          x,y,z,rx,ry,rz,shade:Math.min(0.62,ambient*0.15),
          u:distances[i]/distances[rings]*148, v:j/sides*50,
          px:0,py:0,depth:0,light:0
        });
        if (!i || !j) continue;
        const d = vertices.length-1, c = d-1, b = d-sides-1, a0 = b-1;
        triangles.push(a0,b,d, a0,d,c);
      }
    }
  }

  let pixels, zBuffer, width, height, ratio;
  function prepare(fast) {
    ratio = fast ? 1 : Math.max(2,Math.min(3,window.devicePixelRatio || 1));
    const w = Math.round(canvas.clientWidth*ratio);
    const h = Math.round(canvas.clientHeight*ratio);
    if (!w || !h) return false;
    if (w !== width || h !== height) {
      width = canvas.width = w;
      height = canvas.height = h;
      pixels = context.createImageData(width,height);
      zBuffer = new Float32Array(width*height);
    }
    pixels.data.fill(0);
    zBuffer.fill(-Infinity);
    return true;
  }

  function project() {
    const [sx,sy,sz] = angles.map(Math.sin);
    const [cx,cy,cz] = angles.map(Math.cos);
    const xx = cz*cy, xy = cz*sy*sx-sz*cx, xz = cz*sy*cx+sz*sx;
    const yx = sz*cy, yy = sz*sy*sx+cz*cx, yz = sz*sy*cx-cz*sx;
    const zx = -sy, zy = cy*sx, zz = cy*cx;
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const p of vertices) {
      p.px = xx*p.x + xy*p.y + xz*p.z;
      p.py = yx*p.x + yy*p.y + yz*p.z;
      p.depth = zx*p.x + zy*p.y + zz*p.z;
      left = Math.min(left,p.px);
      right = Math.max(right,p.px);
      top = Math.min(top,p.py);
      bottom = Math.max(bottom,p.py);
      const nx = xx*p.rx+xy*p.ry+xz*p.rz;
      const ny = yx*p.rx+yy*p.ry+yz*p.rz;
      const nz = zx*p.rx+zy*p.ry+zz*p.rz;
      const light = -0.41*nx - 0.68*ny + 0.61*nz;
      p.light = Math.max(0,Math.min(1,0.58+0.46*light - p.shade - 0.12*(1-Math.abs(nz))));
    }
    const scale = Math.min((width-8*ratio)/(right-left), (height-8*ratio)/(bottom-top));
    const centerX = (left+right)/2, centerY = (top+bottom)/2;
    for (const p of vertices) {
      p.px = (p.px-centerX)*scale + width/2;
      p.py = (p.py-centerY)*scale + height/2;
    }
  }

  // The depth buffer keeps the drawing correct at every crossing. Distances
  // in screen pixels give the two families of engraved lines a constant width.
  function triangle(a,b,c) {
    const x1 = b.px-a.px, y1 = b.py-a.py, x2 = c.px-a.px, y2 = c.py-a.py;
    const area = x1*y2 - x2*y1;
    if (Math.abs(area) < 0.0001) return;
    const left = Math.max(0,Math.floor(Math.min(a.px,b.px,c.px)));
    const right = Math.min(width-1,Math.ceil(Math.max(a.px,b.px,c.px)));
    const top = Math.max(0,Math.floor(Math.min(a.py,b.py,c.py)));
    const bottom = Math.min(height-1,Math.ceil(Math.max(a.py,b.py,c.py)));
    const ax = y2/area, ay = -x2/area, bx = -y1/area, by = x1/area;
    const du1=b.u-a.u, du2=c.u-a.u, dv1=b.v-a.v, dv2=c.v-a.v;
    const unitU = 1 / Math.sqrt((du1*ax+du2*bx)**2 + (du1*ay+du2*by)**2);
    const unitV = 1 / Math.sqrt((dv1*ax+dv2*bx)**2 + (dv1*ay+dv2*by)**2);
    const data=pixels.data;
    for (let y=top; y<=bottom; y++) {
      let f = ax*(left+0.5-a.px)+ay*(y+0.5-a.py);
      let g = bx*(left+0.5-a.px)+by*(y+0.5-a.py);
      let index=y*width+left;
      for (let x=left; x<=right; x++,index++,f+=ax,g+=bx) {
        if (f < -1e-6 || g < -1e-6 || f+g > 1.000001) continue;
        const depth = a.depth + f*(b.depth-a.depth)+g*(c.depth-a.depth);
        if (depth <= zBuffer[index]) continue;
        zBuffer[index] = depth;
        const light = a.light + f*(b.light-a.light)+g*(c.light-a.light);
        const u = a.u + f*du1 + g*du2, v = a.v + f*dv1 + g*dv2;
        const across = Math.abs(u-Math.round(u))*unitU;
        const along = Math.abs(v-Math.round(v))*unitV;
        const hatching = Math.max(0,Math.min(1,(0.31+0.49*(1-light))*ratio+0.52-along));
        const ribs = Math.max(0,Math.min(1,(0.25+0.17*(1-light))*ratio+0.5-across));
        const ink = Math.max(hatching,0.85*ribs);
        const base = Math.pow(1-light,1.55);
        const density = 0.03 + 0.89*base + (1-0.89*base)*ink*0.93;
        data[4*index] = 255 - 174*density - 48*base;
        data[4*index+1] = 246 - 151*density - 49*base;
        data[4*index+2] = 238 - 89*density - 74*base;
        data[4*index+3] = 255;
      }
    }
  }
  function draw(fast = false) {
    if (!prepare(fast)) return;
    project();
    for (let i=0; i<triangles.length; i+=3) {
      triangle(vertices[triangles[i]],vertices[triangles[i+1]],vertices[triangles[i+2]]);
    }
    context.putImageData(pixels,0,0);
  }

  let drag, pending = 0;
  function repaint() {
    if (!pending) pending = requestAnimationFrame(() => {
      pending = 0;
      draw(Boolean(drag));
    });
  }
  canvas.addEventListener('pointerdown',event=>{
    if (!event.isPrimary || event.button !== 0) return;
    drag = {x:event.clientX, y:event.clientY, pitch:angles[0], yaw:angles[1], id:event.pointerId};
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove',event=>{
    if (!drag || drag.id !== event.pointerId) return;
    const speed = 4/canvas.clientWidth;
    angles[0] = drag.pitch - (event.clientY-drag.y)*speed;
    angles[1] = drag.yaw + (event.clientX-drag.x)*speed;
    repaint();
  });
  canvas.addEventListener('lostpointercapture',()=>{
    drag = null;
    canvas.classList.remove('dragging');
    repaint();
  });
  function restore() {
    angles.splice(0,3,...defaultAngle);
    repaint();
  }
  reset.addEventListener('click',restore);
  canvas.addEventListener('keydown',event=>{
    const step = 0.16;
    if (event.key === 'Home') {
      event.preventDefault();
      return restore();
    }
    if (!['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'ArrowLeft') angles[1] -= step;
    if (event.key === 'ArrowRight') angles[1] += step;
    if (event.key === 'ArrowUp') angles[0] += step;
    if (event.key === 'ArrowDown') angles[0] -= step;
    repaint();
  });
  makeMesh();
  draw();
  new ResizeObserver(repaint).observe(canvas);
})();
