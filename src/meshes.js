// Procedural 3D Geometry Builder with Baked Cavity AO & Per-Vertex PBR Material Channels
window.MESHES = (() => {
  class MeshBuilder {
    constructor() {
      this.pos = [];
      this.norm = [];
      this.uv = [];
      this.col = [];
      this.ao = [];
      this.mat = [];   // matType (0=std,1=chrome,2=rust,3=tarp,4=glass,5=emissive), rough, metal, texId
      this.extra = []; // emissive, uvScale, bumpScale, tarpWind
      this.idx = [];
      this.vCount = 0;
    }

    pushVertex(x, y, z, nx, ny, nz, u, v, r, g, b, ao, matType, rough, metal, texId, emissive, uvScale, bumpScale, tarpWind) {
      this.pos.push(x, y, z);
      this.norm.push(nx, ny, nz);
      this.uv.push(u, v);
      this.col.push(r, g, b);
      this.ao.push(ao);
      this.mat.push(matType, rough, metal, texId);
      this.extra.push(emissive, uvScale, bumpScale, tarpWind);
      return this.vCount++;
    }

    addQuad(p0, p1, p2, p3, n, uvs, color, ao4, opts = {}) {
      const m = opts.matType ?? 0;
      const ro = opts.rough ?? 0.65;
      const me = opts.metal ?? 0.0;
      const ti = opts.texId ?? 0;
      const em = opts.emissive ?? 0;
      const us = opts.uvScale ?? 1.0;
      const bs = opts.bumpScale ?? 0.0;
      const tw = opts.tarpWind ?? 0.0;
      const [r, g, b] = color;

      const i0 = this.pushVertex(p0[0], p0[1], p0[2], n[0], n[1], n[2], uvs[0][0], uvs[0][1], r, g, b, ao4[0], m, ro, me, ti, em, us, bs, tw);
      const i1 = this.pushVertex(p1[0], p1[1], p1[2], n[0], n[1], n[2], uvs[1][0], uvs[1][1], r, g, b, ao4[1], m, ro, me, ti, em, us, bs, tw);
      const i2 = this.pushVertex(p2[0], p2[1], p2[2], n[0], n[1], n[2], uvs[2][0], uvs[2][1], r, g, b, ao4[2], m, ro, me, ti, em, us, bs, tw);
      const i3 = this.pushVertex(p3[0], p3[1], p3[2], n[0], n[1], n[2], uvs[3][0], uvs[3][1], r, g, b, ao4[3], m, ro, me, ti, em, us, bs, tw);
      this.idx.push(i0, i1, i2, i0, i2, i3);
    }

    addTri(p0, p1, p2, n, uvs, color, ao3, opts = {}) {
      const m = opts.matType ?? 0;
      const ro = opts.rough ?? 0.65;
      const me = opts.metal ?? 0.0;
      const ti = opts.texId ?? 0;
      const em = opts.emissive ?? 0;
      const us = opts.uvScale ?? 1.0;
      const bs = opts.bumpScale ?? 0.0;
      const tw = opts.tarpWind ?? 0.0;
      const [r, g, b] = color;
      const i0 = this.pushVertex(p0[0], p0[1], p0[2], n[0], n[1], n[2], uvs[0][0], uvs[0][1], r, g, b, ao3[0], m, ro, me, ti, em, us, bs, tw);
      const i1 = this.pushVertex(p1[0], p1[1], p1[2], n[0], n[1], n[2], uvs[1][0], uvs[1][1], r, g, b, ao3[1], m, ro, me, ti, em, us, bs, tw);
      const i2 = this.pushVertex(p2[0], p2[1], p2[2], n[0], n[1], n[2], uvs[2][0], uvs[2][1], r, g, b, ao3[2], m, ro, me, ti, em, us, bs, tw);
      this.idx.push(i0, i1, i2);
    }

    // Box with independent top/bottom AO so all base crevices/seams stay dark!
    addBox(cx, cy, cz, sx, sy, sz, color, opts = {}) {
      const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
      const aoTop = opts.aoTop ?? 1.0;
      const aoBot = opts.aoBot ?? 0.42;
      const x0 = cx - hx, x1 = cx + hx;
      const y0 = cy - hy, y1 = cy + hy;
      const z0 = cz - hz, z1 = cz + hz;
      const uS = opts.tileUV ? sx * opts.tileUV : 1;
      const vS = opts.tileUV ? sy * opts.tileUV : 1;
      const wS = opts.tileUV ? sz * opts.tileUV : 1;

      // +Z Front
      this.addQuad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1], [0,0,1], [[0,0],[uS,0],[uS,vS],[0,vS]], color, [aoBot,aoBot,aoTop,aoTop], opts);
      // -Z Back
      this.addQuad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0], [0,0,-1], [[0,0],[uS,0],[uS,vS],[0,vS]], color, [aoBot,aoBot,aoTop,aoTop], opts);
      // +X Right
      this.addQuad([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1], [1,0,0], [[0,0],[wS,0],[wS,vS],[0,vS]], color, [aoBot,aoBot,aoTop,aoTop], opts);
      // -X Left
      this.addQuad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0], [-1,0,0], [[0,0],[wS,0],[wS,vS],[0,vS]], color, [aoBot,aoBot,aoTop,aoTop], opts);
      // +Y Top
      this.addQuad([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0], [0,1,0], [[0,0],[uS,0],[uS,wS],[0,wS]], color, [aoTop,aoTop,aoTop,aoTop], opts);
      // -Y Bottom
      this.addQuad([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1], [0,-1,0], [[0,0],[uS,0],[uS,wS],[0,wS]], color, [aoBot*0.5,aoBot*0.5,aoBot*0.5,aoBot*0.5], opts);
    }

    // Cylinder along axis 'y', 'x', or 'z'
    addCylinder(cx, cy, cz, rTop, rBot, h, segs, axis, color, opts = {}) {
      const hh = h * 0.5;
      const aoA = opts.aoBot ?? 0.55;
      const aoB = opts.aoTop ?? 0.95;
      const pt = (ang, r, d) => {
        const c = Math.cos(ang) * r, s = Math.sin(ang) * r;
        if (axis === 'x') return [cx + d, cy + c, cz + s];
        if (axis === 'z') return [cx + c, cy + s, cz + d];
        return [cx + c, cy + d, cz + s];
      };
      const nrm = (ang, slope = 0) => {
        const c = Math.cos(ang), s = Math.sin(ang);
        let nx = 0, ny = 0, nz = 0;
        if (axis === 'x') { nx = slope; ny = c; nz = s; }
        else if (axis === 'z') { nx = c; ny = s; nz = slope; }
        else { nx = c; ny = slope; nz = s; }
        const l = Math.hypot(nx, ny, nz) || 1;
        return [nx / l, ny / l, nz / l];
      };

      const slope = (rBot - rTop) / Math.max(h, 0.001);
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        const p00 = pt(a0, rBot, -hh), p10 = pt(a1, rBot, -hh);
        const p11 = pt(a1, rTop, hh),  p01 = pt(a0, rTop, hh);
        const nMid = nrm((a0 + a1) * 0.5, slope);
        this.addQuad(p00, p10, p11, p01, nMid, [[i/segs,0],[(i+1)/segs,0],[(i+1)/segs,1],[i/segs,1]], color, [aoA, aoA, aoB, aoB], opts);
      }

      if (!opts.openEnds) {
        const topN = axis === 'x' ? [1,0,0] : axis === 'z' ? [0,0,1] : [0,1,0];
        const botN = [-topN[0], -topN[1], -topN[2]];
        const capTop = axis === 'x' ? [cx+hh,cy,cz] : axis === 'z' ? [cx,cy,cz+hh] : [cx,cy+hh,cz];
        const capBot = axis === 'x' ? [cx-hh,cy,cz] : axis === 'z' ? [cx,cy,cz-hh] : [cx,cy-hh,cz];
        for (let i = 0; i < segs; i++) {
          const a0 = (i / segs) * Math.PI * 2;
          const a1 = ((i + 1) / segs) * Math.PI * 2;
          if (rTop > 0.001) {
            this.addTri(capTop, pt(a0, rTop, hh), pt(a1, rTop, hh), topN, [[0.5,0.5],[1,0.5],[0.5,1]], color, [aoB, aoB, aoB], opts);
          }
          if (rBot > 0.001) {
            this.addTri(capBot, pt(a1, rBot, -hh), pt(a0, rBot, -hh), botN, [[0.5,0.5],[1,0.5],[0.5,1]], color, [aoA, aoA, aoA], opts);
          }
        }
      }
    }

    // Translucent Sun-Lit Tarp Sheet (Sagging, Double-Sided, Wind-Reactive, Dark Edge Crevices)
    addTarpSheet(cx, y, cz, w, d, sag, segsX, segsZ, color, windAmp = 1.0, tiltX = 0, tiltZ = 0) {
      const optsTop = { matType: 3, rough: 0.5, metal: 0.0, tarpWind: windAmp };
      const hw = w * 0.5, hd = d * 0.5;
      const grid = [];
      for (let iz = 0; iz <= segsZ; iz++) {
        const tz = iz / segsZ;
        const row = [];
        for (let ix = 0; ix <= segsX; ix++) {
          const tx = ix / segsX;
          const lx = (tx - 0.5) * w;
          const lz = (tz - 0.5) * d;
          const edgeDist = Math.min(tx, 1 - tx, tz, 1 - tz);
          const sagY = -Math.sin(tx * Math.PI) * Math.sin(tz * Math.PI) * sag;
          const py = y + sagY + lx * tiltX + lz * tiltZ;
          const ao = 0.45 + 0.55 * Math.min(1, edgeDist * 4.5);
          row.push({ p: [cx + lx, py, cz + lz], u: tx, v: tz, ao });
        }
        grid.push(row);
      }
      for (let iz = 0; iz < segsZ; iz++) {
        for (let ix = 0; ix < segsX; ix++) {
          const a = grid[iz][ix], b = grid[iz][ix+1], c = grid[iz+1][ix+1], d0 = grid[iz+1][ix];
          const ux = b.p[0] - a.p[0], uy = b.p[1] - a.p[1], uz = b.p[2] - a.p[2];
          const vx = d0.p[0] - a.p[0], vy = d0.p[1] - a.p[1], vz = d0.p[2] - a.p[2];
          let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
          const l = Math.hypot(nx, ny, nz) || 1;
          nx /= l; ny /= l; nz /= l;
          if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          this.addQuad(a.p, d0.p, c.p, b.p, [nx, ny, nz], [[a.u,a.v],[d0.u,d0.v],[c.u,c.v],[b.u,b.v]], color, [a.ao, d0.ao, c.ao, b.ao], optsTop);
          // Underside face so looking up from street/car shows glowing backlit tarp too!
          this.addQuad(a.p, b.p, c.p, d0.p, [-nx, -ny, -nz], [[a.u,a.v],[b.u,b.v],[c.u,c.v],[d0.u,d0.v]], color, [a.ao*0.85, b.ao*0.85, c.ao*0.85, d0.ao*0.85], optsTop);
        }
      }
    }

    // Organic Botanical Foliage Crown (No blocky Minecraft cubes!)
    addOrganicCrown(cx, cy, cz, rx, ry, rz, color, opts = {}) {
      const stacks = opts.stacks || 5;
      const slices = opts.slices || 9;
      const seed = (cx * 13.7 + cz * 7.3) * 0.1;
      const verts = [];
      for (let i = 0; i <= stacks; i++) {
        const v = i / stacks;
        const phi = v * Math.PI;
        const row = [];
        for (let j = 0; j <= slices; j++) {
          const u = j / slices;
          const theta = u * Math.PI * 2;
          const wob = 1.0 + 0.16 * Math.sin(theta * 3.0 + seed + i * 1.3) * Math.sin(phi * 2.0);
          const nx = Math.sin(phi) * Math.cos(theta);
          const ny = Math.cos(phi);
          const nz = Math.sin(phi) * Math.sin(theta);
          const px = cx + nx * rx * wob;
          const py = cy + ny * ry * (ny < 0 ? 0.72 : 1.05) * wob;
          const pz = cz + nz * rz * wob;
          const ao = 0.24 + 0.76 * Math.max(0, ny * 0.55 + 0.45);
          row.push({ p: [px, py, pz], n: [nx, ny, nz], u: u * 2.5, v: v * 2.0, ao });
        }
        verts.push(row);
      }
      for (let i = 0; i < stacks; i++) {
        for (let j = 0; j < slices; j++) {
          const a = verts[i][j], b = verts[i][j+1], c = verts[i+1][j+1], d = verts[i+1][j];
          const [r, g, bl] = color;
          const m = opts.matType ?? 0, ro = opts.rough ?? 0.88, me = opts.metal ?? 0.0, ti = opts.texId ?? 0;
          const ia = this.pushVertex(a.p[0],a.p[1],a.p[2], a.n[0],a.n[1],a.n[2], a.u,a.v, r,g,bl, a.ao, m,ro,me,ti, 0,1,0,0);
          const ib = this.pushVertex(b.p[0],b.p[1],b.p[2], b.n[0],b.n[1],b.n[2], b.u,b.v, r,g,bl, b.ao, m,ro,me,ti, 0,1,0,0);
          const ic = this.pushVertex(c.p[0],c.p[1],c.p[2], c.n[0],c.n[1],c.n[2], c.u,c.v, r,g,bl, c.ao, m,ro,me,ti, 0,1,0,0);
          const id = this.pushVertex(d.p[0],d.p[1],d.p[2], d.n[0],d.n[1],d.n[2], d.u,d.v, r,g,bl, d.ao, m,ro,me,ti, 0,1,0,0);
          this.idx.push(ia, id, ic, ia, ic, ib);
        }
      }
    }

    // Realistic 8-Panel Octagonal PKL Payung Tenda (Translucent Backlit Tarp!)
    addOctagonalUmbrella(cx, baseY, cz, r, peakH, color, windAmp = 1.0) {
      const segs = 8;
      const top = [cx, baseY + peakH, cz];
      const opts = { matType: 3, rough: 0.50, metal: 0.0, tarpWind: windAmp };
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        const p0 = [cx + Math.cos(a0) * r, baseY, cz + Math.sin(a0) * r];
        const p1 = [cx + Math.cos(a1) * r, baseY, cz + Math.sin(a1) * r];
        const am = (a0 + a1) * 0.5;
        const nTop = [Math.cos(am) * 0.45, 0.89, Math.sin(am) * 0.45];
        const panelCol = (i % 2 === 0) ? color : [Math.min(1, color[0] * 0.55 + 0.45), Math.min(1, color[1] * 0.55 + 0.45), Math.min(1, color[2] * 0.55 + 0.45)];
        this.addTri(top, p1, p0, nTop, [[0.5, 0], [1, 1], [0, 1]], panelCol, [1.0, 0.58, 0.58], opts);
        this.addTri(top, p0, p1, [-nTop[0], -nTop[1], -nTop[2]], [[0.5, 0], [0, 1], [1, 1]], panelCol, [0.9, 0.50, 0.50], opts);
      }
    }

    // Pitched Roof (Genteng / Seng Perumahan with eaves & ridge cap)
    addPitchedRoof(cx, baseY, cz, w, d, peakH, color, opts = {}) {
      const hw = w * 0.5, hd = d * 0.5;
      const x0 = cx - hw, x1 = cx + hw, z0 = cz - hd, z1 = cz + hd;
      const topY = baseY + peakH;
      const uS = Math.max(2, Math.round(w * 0.45));
      const vS = Math.max(2, Math.round(d * 0.45));
      const aoEave = 0.34, aoPeak = 1.0;

      const nL = [-peakH, hw, 0], lL = Math.hypot(nL[0], nL[1]);
      const nR = [peakH, hw, 0],  lR = Math.hypot(nR[0], nR[1]);
      const leftN = [nL[0]/lL, nL[1]/lL, 0];
      const rightN = [nR[0]/lR, nR[1]/lR, 0];

      this.addQuad([x0,baseY,z0],[x0,baseY,z1],[cx,topY,z1],[cx,topY,z0], leftN, [[0,0],[vS,0],[vS,uS],[0,uS]], color, [aoEave,aoEave,aoPeak,aoPeak], opts);
      this.addQuad([x1,baseY,z1],[x1,baseY,z0],[cx,topY,z0],[cx,topY,z1], rightN, [[0,0],[vS,0],[vS,uS],[0,uS]], color, [aoEave,aoEave,aoPeak,aoPeak], opts);
      // Dark under-eave soffit shadow planes
      this.addQuad([x0,baseY,z1],[x0,baseY,z0],[cx,topY,z0],[cx,topY,z1], [0,-1,0], [[0,0],[1,0],[1,1],[0,1]], [0.18,0.14,0.12], [0.18,0.18,0.35,0.35], { rough: 0.9 });
      this.addQuad([x1,baseY,z0],[x1,baseY,z1],[cx,topY,z1],[cx,topY,z0], [0,-1,0], [[0,0],[1,0],[1,1],[0,1]], [0.18,0.14,0.12], [0.18,0.18,0.35,0.35], { rough: 0.9 });

      // Front & Back Gable Triangles
      const gableCol = opts.gableColor || [color[0]*0.85, color[1]*0.85, color[2]*0.85];
      const gableOpts = { matType: 0, rough: 0.85, metal: 0.0 };
      this.addTri([x0,baseY,z1],[x1,baseY,z1],[cx,topY,z1], [0,0,1], [[0,0],[1,0],[0.5,1]], gableCol, [aoEave,aoEave,aoPeak], gableOpts);
      this.addTri([x1,baseY,z0],[x0,baseY,z0],[cx,topY,z0], [0,0,-1], [[0,0],[1,0],[0.5,1]], gableCol, [aoEave,aoEave,aoPeak], gableOpts);
    }

    // Build WebGL2 VAO
    build(gl) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);

      const bindBuf = (loc, data, size) => {
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
        return buf;
      };

      const bufs = [
        bindBuf(0, this.pos, 3),
        bindBuf(1, this.norm, 3),
        bindBuf(2, this.uv, 2),
        bindBuf(3, this.col, 3),
        bindBuf(4, this.ao, 1),
        bindBuf(5, this.mat, 4),
        bindBuf(6, this.extra, 4),
      ];

      const ebo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
      const use32 = this.vCount > 65535;
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, use32 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), gl.STATIC_DRAW);
      gl.bindVertexArray(null);

      return {
        vao,
        bufs: [...bufs, ebo],
        count: this.idx.length,
        indexType: use32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT
      };
    }
  }

  return { MeshBuilder };
})();
