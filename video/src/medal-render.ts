// Small orthographic software renderer. The same meshes, depth test and
// lighting are used for Remotion, offline preview and transparent badge PNGs.
// This also works in browsers with no WebGL context.
import * as T from 'three';
import { medal, type Design } from './medal';

const names = ['silver','gold','lightgold','onyx','enamel','gem'];
const tint = [
  [179,195,225],[241,169,74],[255,222,148],[39,43,65],
];
const min = Math.min, max = Math.max;
const box = (v: number, w: number) => max(0, min(1, (w - Math.abs(v))*10));

// Reflections of broad softboxes and narrow strips in a dark studio.
function studio(x: number, y: number, z: number) {
  const u = x * (.95 + z), v = y * (.95 + z);
  const a = u*.78 + v*.52, b = v - u*.44;
  const key = box(a+.48,.38) * box(b-.44,.76);
  return .18 + max(0,y)*.6 + .98*key + 1.3*box(a+.83,.06)
    + 1.6*box(b-.78,.15) + .75*box(b+.85,.29) + 1.5*box(u-1.04,.1)
    + .54*box(a-.42,.12) + .36*box(v+.45,.09);
}

export function renderer(design: Design, size: number) {
  const model = medal(design);
  const parts: { pos: T.BufferAttribute; normal: T.BufferAttribute; index: T.BufferAttribute | null; id: number }[] = [];
  model.traverse(mesh => {
    if (!(mesh instanceof T.Mesh)) return;
    const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    parts.push({ pos: geo.attributes.position, normal: geo.attributes.normal, index: geo.index, id: names.indexOf(mesh.material.name) });
  });
  const n = size*size, scale = size/3;
  const depth = new Float32Array(n), nx = new Float32Array(n), ny = new Float32Array(n);
  const mat = new Uint8Array(n);
  const rgb = [1,3,5].map(i => parseInt(design.color.slice(i,i+2),16));
  const peak = max(...rgb, 1);
  const colors = [...tint, rgb.map(c=>16+c*107/peak), rgb.map(c=>24+c*192/peak)];
  const p = new T.Vector3(), normal = new T.Vector3();
  const rotation = new T.Matrix4();
  const image = new ImageData(size,size);
  const samples = [[-1,-1],[-1,1],[1,1],[1,-1],[0,-1],[0,1],[1,0],[-1,0]];
  const steps = [.025,.07,.16].map(r => max(1,Math.round(r*scale)));

  function triangle(a: number[], b: number[], c: number[], material: number) {
    const dx = b[0]-a[0], dy = b[1]-a[1], ex = c[0]-a[0], ey = c[1]-a[1];
    const det = dx*ey - dy*ex;
    if (Math.abs(det)<1e-6) return;
    const x0=max(0,Math.ceil(min(a[0],b[0],c[0]))), x1=min(size-1,max(a[0],b[0],c[0]));
    const y0=max(0,Math.ceil(min(a[1],b[1],c[1]))), y1=min(size-1,max(a[1],b[1],c[1]));
    for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++) {
      const u=((x-a[0])*ey-(y-a[1])*ex)/det, v=((y-a[1])*dx-(x-a[0])*dy)/det, w=1-u-v;
      if(min(u,v,w)<-1e-6) continue;
      const i=y*size+x, z=w*a[2]+u*b[2]+v*c[2];
      if(z<=depth[i]) continue;
      depth[i]=z;
      const sign = (w*a[5]+u*b[5]+v*c[5]) < 0 ? -1 : 1;
      nx[i]=sign*(w*a[3]+u*b[3]+v*c[3]);
      ny[i]=sign*(w*a[4]+u*b[4]+v*c[4]);
      mat[i]=material;
    }
  }

  return (frame: number) => {
    depth.fill(-Infinity);
    const angle = frame/36;
    const yaw = -.47*Math.cos(angle) - .91*Math.exp(-frame/14);
    rotation.makeRotationFromEuler(new T.Euler(.22+.11*Math.sin(angle),yaw,-.065*Math.cos(angle+.45),'YXZ'));
    for (const {pos,normal:ns,index,id} of parts) {
      const vertices = [];
      for(let i=0;i<pos.count;i++) {
        p.fromBufferAttribute(pos,i).applyMatrix4(rotation);
        normal.fromBufferAttribute(ns,i).transformDirection(rotation);
        vertices.push([size/2+p.x*scale,size/2-p.y*scale,p.z,normal.x,normal.y,normal.z]);
      }
      for(let k=0;k<(index?.count ?? pos.count);k+=3)
        triangle(vertices[index ? index.getX(k):k],vertices[index ? index.getX(k+1):k+1],vertices[index ? index.getX(k+2):k+2],id);
    }
    const pixels=image.data;
    pixels.fill(0);
    for(let i=0;i<n;i++) {
      const h=depth[i];
      if(h===-Infinity) continue;
      const u=(i%size-size/2)/scale, v=(size/2-Math.floor(i/size))/scale;
      const x=nx[i], y=ny[i], z=Math.sqrt(max(0,1-x*x-y*y));
      const kind=mat[i], col=colors[kind] ?? colors[0];
      const reflection=studio(x+u*.21,y+v*.21,z);
      let ao=0, shadow=0;
      for(const r of steps) {
        for(const [sx,sy] of samples) {
          const dh = depth[i+(sx+sy*size)*r]-h;
          if(dh>1.45*r/scale) ao++;
        }
        for(let dx=0;dx<3;dx++) if(depth[i-(size*2+dx)*r]-h > r*1.7/scale) shadow+=1/9;
      }
      const diffuse=max(0,.67*z-.44*x+.62*y);
      const sheen= Math.pow(1-z,3);
      let light=.33*diffuse + reflection*.75;
      let specular= Math.pow(max(0,reflection-1.1),2)*58 + sheen*85;
      if(kind===4) {
        const ring=Math.sqrt(u*u+v*v);
        const ray=Math.cos(Math.atan2(v,u)*80)*.04;
        light=(.42+diffuse*.23+v*.35-u*.32+ray+ring*.13);
        specular=reflection*6;
      } else if(kind===5) {
        light=.3+.76*diffuse+.33*reflection;
        specular+=32*reflection;
      } else if(kind===3) {
        light=.42+diffuse*.38+reflection*.22; specular*=.25;
      } else if(kind===2) light=max(light,1);
      const occlusion=(1-min(.7,ao*.041))*(1-shadow*.66);
      for(let k=0;k<3;k++) {
        const blueRim=k===2 ? max(0,x)*45 : 0;
        pixels[4*i+k]=(col[k]*light+specular+blueRim)*occlusion;
      }
      pixels[4*i+3]=255;
    }
    return image;
  };
}
