import * as THREE from 'three';

type Kind = 'moon' | 'lyre' | 'shield' | 'compass' | 'prism' | 'quill';
type Finish = 'gold' | 'lightgold' | 'silver' | 'onyx' | 'gem' | 'enamel';
type Point = [number, number];
const tau = 2 * Math.PI;

function perimeter(n: number, radius: number, inner = radius, angle = Math.PI / 2): Point[] {
  return Array.from({ length: n }, (_, i) => {
    const a = angle + tau * i / n;
    const r = i % 2 ? inner : radius;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
}

function polygon(points: Point[]) {
  const path = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  path.closePath();
  return path;
}

// Local coordinates use the face of the badge as the XY plane. Materials
// just name the finish; offline and interactive renderers own the lighting.
export function classIcon(kind: Kind): THREE.Group {
  const group = new THREE.Group();
  const materials = new Map<Finish, THREE.MeshBasicMaterial>();
  const add = (geometry: THREE.BufferGeometry, finish: Finish) => {
    if (!materials.has(finish)) materials.set(finish, new THREE.MeshBasicMaterial({ name: finish }));
    group.add(new THREE.Mesh(geometry, materials.get(finish)));
  };
  const plate = (path: THREE.Shape, finish: Finish, bottom: number, top: number, bevel: number) => {
    const g = new THREE.ExtrudeGeometry(path, {
      depth: top - bottom - bevel * 2, bevelSize: bevel, bevelThickness: bevel,
      bevelSegments: 3, curveSegments: 10,
    });
    add(g.translate(0, 0, bottom + bevel), finish);
  };
  const wire = (path: Point[], z: number, radius: number, finish: Finish = 'gold', steps = 16) => {
    const curve = new THREE.CatmullRomCurve3(path.map(([x,y]) => new THREE.Vector3(x,y,z)));
    add(new THREE.TubeGeometry(curve, steps, radius, 8), finish);
  };
  const ring = (x: number, y: number, z: number, radius: number, thickness: number, finish: Finish = 'gold') => {
    add(new THREE.TorusGeometry(radius, thickness, 8, radius > 0.3 ? 56 : 18).translate(x, y, z), finish);
  };
  const pearl = (x: number, y: number, z: number, radius: number, finish: Finish) => {
    add(new THREE.SphereGeometry(radius, 10, 7).translate(x, y, z), finish);
  };
  // Each facet owns its vertices, keeping the ridges sharp under reflection.
  const cut = (outline: Point[], x: number, y: number, z: number, height: number, finishes: Finish[]) => {
    const surfaces = new Map<Finish, number[]>();
    outline.forEach(([a, b], i) => {
      const [c, d] = outline[(i + 1) % outline.length];
      const finish = finishes[i % finishes.length];
      if (!surfaces.has(finish)) surfaces.set(finish, []);
      surfaces.get(finish)!.push(a, b, z, c, d, z, x, y, z + height);
    });
    for (const [finish, positions] of surfaces) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.computeVertexNormals();
      add(g, finish);
    }
  };
  const star = (x: number, y: number, r: number, z: number) => {
    const points = perimeter(8, r, 0.32 * r).map(([u,v]): Point => [x + u * 0.84, y + v]);
    plate(polygon(points), 'gold', 0, z, Math.min(0.014, r * 0.045));
    cut(points, x, y, z + 0.001, r * 0.42, ['lightgold', 'gold']);
  };
  const stone = (x: number, y: number, z: number, r: number) => {
    ring(x, y, z, r, r * 0.2, 'lightgold');
    add(new THREE.IcosahedronGeometry(r, 0).scale(1, 1, 0.76).translate(x, y, z), 'gem');
  };

  switch (kind) {
    case 'moon': {
      const arc = new THREE.Shape();
      arc.moveTo(0.09, 0.85);
      arc.bezierCurveTo(-0.45, 0.91, -0.86, 0.48, -0.86, 0);
      arc.bezierCurveTo(-0.86, -0.48, -0.46, -0.86, 0, -0.86);
      arc.bezierCurveTo(0.34, -0.86, 0.66, -0.64, 0.78, -0.34);
      arc.quadraticCurveTo(0.79, -0.3, 0.75, -0.31);
      arc.bezierCurveTo(0.27, -0.53, -0.21, -0.22, -0.21, 0.26);
      arc.bezierCurveTo(-0.21, 0.48, -0.13, 0.68, 0.1, 0.81);
      arc.quadraticCurveTo(0.13, 0.83, 0.09, 0.85);
      plate(arc, 'gold', 0, 0.206, 0.069);
      const rim = Array.from({ length: 14 }, (_, i): Point => {
        const a = 1.81 + i * 0.27;
        return [0.783 * Math.cos(a), 0.783 * Math.sin(a)];
      });
      wire(rim, 0.21, 0.017, 'lightgold', 32);
      for (let i = 0; i < 5; i++) {
        const a = 2.62 + 0.48 * i;
        stone(0.565 * Math.cos(a), 0.565 * Math.sin(a), 0.209, i === 2 ? 0.094 : 0.048);
      }
      star(0.29, 0.245, 0.43, 0.121);
      star(0.664, 0.473, 0.155, 0.09);
      star(0.714, -0.06, 0.116, 0.076);
      break;
    }
    case 'lyre': {
      // The bridge sits below the scrolls. Leave daylight between the strings.
      for (let i = -2; i <= 2; i++) {
        const x = 0.138 * i;
        wire([[x, 0.49], [x * 0.7, -0.41]], 0.077, 0.016, 'lightgold', 1);
        pearl(x, 0.518, 0.148, 0.032, 'lightgold');
      }
      plate(polygon([[-0.54, 0.47], [0.54, 0.47], [0.54, 0.558], [-0.54, 0.558]]), 'gold', 0, 0.146, 0.024);
      for (const s of [-1, 1]) {
        // A continuous scroll from the sound box to a coiled, gem-set end.
        const arm: Point[] = [[0,-0.57],[s*0.38,-0.43],[s*0.62,-0.1],[s*0.646,0.34],
          [s*0.55,0.625],[s*0.41,0.706],[s*0.324,0.653],[s*0.351,0.561]];
        wire(arm, 0.115, 0.107, 'gold', 36);
        const spiral: Point[] = Array.from({length: 17}, (_, i) => {
          const a = i * 0.32, r = 0.147 - i * 0.007;
          return [s * (0.415 + r * Math.cos(a)), 0.619 + r * Math.sin(a)];
        });
        wire([[s*0.18,-0.51],[s*0.498,-0.306],[s*0.651,0.11],[s*0.61,0.45], ...spiral],
          0.218, 0.026, 'lightgold', 42);
        stone(s * 0.641, 0.09, 0.224, 0.066);
        pearl(s * 0.351, 0.561, 0.125, 0.064, 'lightgold');
      }
      const box = new THREE.Shape();
      box.moveTo(-0.426, -0.304);
      box.quadraticCurveTo(0, -0.43, 0.426, -0.304);
      box.lineTo(0.353, -0.49);
      box.quadraticCurveTo(0.14, -0.61, 0.356, -0.779);
      box.lineTo(-0.356, -0.779);
      box.quadraticCurveTo(-0.14, -0.61, -0.353, -0.49);
      box.closePath();
      plate(box, 'gold', 0, 0.226, 0.035);
      wire([[-0.307,-0.75],[0.307,-0.75]], 0.227, 0.023, 'lightgold', 1);
      stone(0, -0.541, 0.227, 0.107);
      break;
    }
    case 'shield': {
      const outline = (scale: number) => {
        const path = new THREE.Shape();
        path.moveTo(0, 0.842 * scale);
        for (const s of [1, -1]) {
          if (s === 1) {
            path.quadraticCurveTo(0.32*scale, 0.61*scale, 0.687*scale, 0.578*scale);
            path.bezierCurveTo(0.698*scale, -0.22*scale, 0.612*scale, -0.536*scale, 0, -0.88*scale);
          } else {
            path.bezierCurveTo(-0.612*scale, -0.536*scale, -0.698*scale, -0.22*scale, -0.687*scale, 0.578*scale);
            path.quadraticCurveTo(-0.32*scale, 0.61*scale, 0, 0.842*scale);
          }
        }
        return path;
      };
      plate(outline(1), 'gold', 0, 0.152, 0.05);
      plate(outline(0.813), 'enamel', 0.12, 0.183, 0.025);
      for (const s of [-1,1]) {
        for (const [x,y] of [[0.622,0.52],[0.569,-0.083],[0.342,-0.507]])
          pearl(x*s, y, 0.156, 0.039, 'lightgold');
        wire([[s*0.46,0.307],[s*0.465,0.095],[s*0.397,-0.193],[s*0.277,-0.353],[0,-0.585]], 0.184, 0.018, 'lightgold');
      }
      const diamond: Point[] = [[0,0.561],[-0.365,0.038],[0,-0.448],[0.365,0.038]];
      plate(polygon(diamond), 'gold', 0.165, 0.241, 0.029);
      cut(diamond.map(([x,y]) => [x*0.79,y*0.79]), 0, 0.086, 0.242, 0.078, ['gem','gem','gem','gem']);
      break;
    }
    case 'compass': {
      ring(0, 0, 0.072, 0.676, 0.071);
      ring(0, 0, 0.109, 0.599, 0.037, 'lightgold');
      for (let i = 0; i < 24; i++) {
        if (i % 3 === 0) continue;
        const a = i * tau / 24;
        pearl(0.683*Math.cos(a), 0.683*Math.sin(a), 0.142, 0.031, 'silver');
      }
      for (const diagonal of [true, false]) {
        const points = perimeter(8, diagonal ? 0.635 : 0.936, 0.201, diagonal ? Math.PI/4 : 0);
        const z = diagonal ? 0.15 : 0.183;
        cut(points, 0, 0, z, 0.071, diagonal ? ['silver','enamel'] : ['gold','lightgold']);
      }
      stone(0,0,0.231,0.112);
      break;
    }
    case 'prism': {
      const profile: Point[] = [[0,0.921],[-0.576,0.341],[-0.404,-0.524],[0,-0.92],[0.404,-0.524],[0.576,0.341]];
      plate(polygon(profile), 'gold', 0, 0.104, 0.034);
      const edge = profile.map(([x,y]): Point => [x*0.903,y*0.903]);
      const crown: Point[] = [[0,0.497],[-0.213,0.214],[-0.166,-0.338],[0,-0.628],[0.166,-0.338],[0.213,0.214]];
      // Cut the girdle into six trapezoidal facets around the tall crown.
      const facets: number[] = [];
      edge.forEach(([x,y], i) => {
        const j = (i+1) % edge.length;
        facets.push(x,y,0.105, ...edge[j],0.105, ...crown[i],0.224,
          ...crown[i],0.224, ...edge[j],0.105, ...crown[j],0.224);
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(facets, 3));
      g.computeVertexNormals();
      add(g, 'gem');
      cut(crown, 0, 0.13, 0.224, 0.09, ['gem']);
      for (const x of [-0.736,0.736]) star(x,-0.085,0.155,0.067);
      break;
    }
    case 'quill': {
      const feather = new THREE.Shape();
      feather.moveTo(-0.45,-0.429);
      feather.quadraticCurveTo(-0.55,-0.13,-0.342,0.151);
      feather.lineTo(-0.316,-0.006);
      feather.quadraticCurveTo(-0.24,0.376,0.03,0.513);
      feather.lineTo(0.001,0.35);
      feather.quadraticCurveTo(0.244,0.636,0.613,0.663);
      feather.quadraticCurveTo(0.633,0.294,0.38,0.078);
      feather.lineTo(0.515,0.094);
      feather.quadraticCurveTo(0.41,-0.165,0.063,-0.207);
      feather.lineTo(0.205,-0.239);
      feather.quadraticCurveTo(-0.056,-0.478,-0.45,-0.429);
      plate(feather, 'gold', 0, 0.142, 0.036);
      const rachis: Point[] = [[-0.656,-0.696],[-0.398,-0.339],[-0.01,0.097],[0.534,0.562]];
      wire(rachis,0.158,0.042,'lightgold');
      for (const [x,y] of [[-0.344,-0.279],[-0.197,-0.111],[-0.036,0.064],[0.125,0.219]]) {
        wire([[x,y],[x+0.128,y+0.03],[x+0.253,y+0.087]], 0.15, 0.016,'lightgold',7);
        wire([[x,y],[x+0.032,y+0.122],[x+0.082,y+0.225]], 0.15, 0.016,'lightgold',7);
      }
      star(-0.53,0.502,0.213,0.084);
      break;
    }
  }
  return group;
}
