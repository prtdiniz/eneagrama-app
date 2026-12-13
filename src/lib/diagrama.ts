/** Diagrama pessoal do Eneagrama em SVG (mesma geometria do gerador da Etapa 2). Só recebe números. */
const CENTROS: [string, string, number[], number, number, string][] = [
  ["CENTRO INSTINTIVO", "ação · autonomia · limites", [8, 9, 1], -150, -30, "#B4483F"],
  ["CENTRO EMOCIONAL", "relações · imagem · identidade", [2, 3, 4], -30, 90, "#3F7A4A"],
  ["CENTRO MENTAL", "segurança · análise · planejamento", [5, 6, 7], 90, 210, "#2E5E8C"],
];
const ESTRESSE = [[1, 4], [4, 2], [2, 8], [8, 5], [5, 7], [7, 1], [9, 6], [6, 3], [3, 9]];
const ang = (n: number) => -90 + 40 * (n % 9);
const rad = (a: number) => (a * Math.PI) / 180;
const pt = (r: number, a: number): [number, number] => [500 + r * Math.cos(rad(a)), 500 + r * Math.sin(rad(a))];
const f1 = (v: number) => v.toFixed(1);
function arco(r: number, a1: number, a2: number) {
  const [x1, y1] = pt(r, a1), [x2, y2] = pt(r, a2);
  return `M${f1(x1)},${f1(y1)} A${r},${r} 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${f1(x2)},${f1(y2)}`;
}
function mix(s: number) {
  const t = Math.max(0, Math.min(1, s / 100));
  const c = [241, 245, 249].map((a, i) => Math.round(a + ([59, 99, 150][i] - a) * t));
  return `rgb(${c.join(",")})`;
}
function setaMeio(p: number[], q: number[], cor: string, tam = 13, t = 0.56) {
  const mx = p[0] + (q[0] - p[0]) * t, my = p[1] + (q[1] - p[1]) * t, a = Math.atan2(q[1] - p[1], q[0] - p[0]);
  const P = [[mx + tam * Math.cos(a), my + tam * Math.sin(a)], [mx + tam * 0.9 * Math.cos(a + 2.5), my + tam * 0.9 * Math.sin(a + 2.5)], [mx + tam * 0.9 * Math.cos(a - 2.5), my + tam * 0.9 * Math.sin(a - 2.5)]];
  return `<polygon points="${P.map((x) => x.map(f1).join(",")).join(" ")}" fill="${cor}"/>`;
}
function setaPessoal(p: number[], q: number[], cor: string, nr: number, tracejada: boolean, marcador: string) {
  const d = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / d, uy = (q[1] - p[1]) / d;
  return `<line x1="${f1(p[0] + ux * (nr + 6))}" y1="${f1(p[1] + uy * (nr + 6))}" x2="${f1(q[0] - ux * (nr + 12))}" y2="${f1(q[1] - uy * (nr + 12))}" stroke="${cor}" stroke-width="7" stroke-linecap="round" ${tracejada ? 'stroke-dasharray="14 9"' : ""} marker-end="url(#${marcador})"/>`;
}

export type DadosDiagrama = { escores: Record<number, number>; tipo: number; asa?: number; forte?: number; fraco?: number; completo: boolean };

export function diagramaSVG(d: DadosDiagrama): string {
  const R = 285, nr = 42, ri = 360, ro = 445, V = "#15803D", VM = "#C0262D", L = "#6B7787", FUNDO = "#ffffff";
  const sc = (n: number) => Math.max(0, Math.min(100, Number(d.escores[n]) || 0));
  let s = `<svg class="dg" viewBox="0 0 1000 1000" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Diagrama do Eneagrama com a sua pontuação em cada tipo"><defs>
<marker id="mv" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${V}"/></marker>
<marker id="mr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${VM}"/></marker>`;
  CENTROS.forEach(([, , , a1, a2], i) => {
    const meio = ((((a1 + a2) / 2) % 360) + 360) % 360;
    const baixo = meio > 20 && meio < 160;
    ([["n", (ri + ro) / 2 + 9], ["f", (ri + ro) / 2 - 17]] as [string, number][]).forEach(([k, rr]) => {
      let p: string;
      if (baixo) {
        const r2 = k === "n" ? rr - 22 : rr + 30;
        const [x1, y1] = pt(r2, a2 - 2), [x2, y2] = pt(r2, a1 + 2);
        p = `M${f1(x1)},${f1(y1)} A${r2},${r2} 0 0 0 ${f1(x2)},${f1(y2)}`;
      } else p = arco(rr, a1 + 2, a2 - 2);
      s += `<path id="c${i}${k}" d="${p}" fill="none"/>`;
    });
  });
  s += "</defs>";
  CENTROS.forEach(([nome, foco, tipos, a1, a2, cor], i) => {
    const [xo1, yo1] = pt(ro, a1), [xo2, yo2] = pt(ro, a2), [xi1, yi1] = pt(ri, a1), [xi2, yi2] = pt(ri, a2);
    s += `<path d="M${f1(xo1)},${f1(yo1)} A${ro},${ro} 0 0 1 ${f1(xo2)},${f1(yo2)} L${f1(xi2)},${f1(yi2)} A${ri},${ri} 0 0 0 ${f1(xi1)},${f1(yi1)} Z" fill="${cor}" opacity="${tipos.includes(d.tipo) ? 1 : 0.82}" stroke="${FUNDO}" stroke-width="4"/>`;
    s += `<text font-size="21" font-weight="800" fill="#fff" letter-spacing="1.5" font-family="Arial, sans-serif"><textPath href="#c${i}n" startOffset="50%" text-anchor="middle">${nome}</textPath></text>`;
    s += `<text font-size="16" fill="#fff" font-family="Arial, sans-serif"><textPath href="#c${i}f" startOffset="50%" text-anchor="middle">${foco}</textPath></text>`;
  });
  const P: Record<number, [number, number]> = {};
  for (let n = 1; n <= 9; n++) P[n] = pt(R, ang(n));
  s += `<circle cx="500" cy="500" r="${R}" fill="none" stroke="${L}" stroke-width="3"/>`;
  const pessoais = d.completo && d.forte && d.fraco ? [[d.tipo, d.forte], [d.tipo, d.fraco]].map((x) => [...x].sort().join()) : [];
  for (const [a, b] of ESTRESSE) {
    s += `<line x1="${f1(P[a][0])}" y1="${f1(P[a][1])}" x2="${f1(P[b][0])}" y2="${f1(P[b][1])}" stroke="${L}" stroke-width="3"/>`;
    if (!pessoais.includes([a, b].sort().join())) s += setaMeio(P[a], P[b], L);
  }
  if (d.completo && d.asa && d.forte && d.fraco) {
    let a1 = ang(d.tipo), a2 = ang(d.asa);
    if (Math.abs(a2 - a1) > 180) a2 += a2 < a1 ? 360 : -360;
    s += `<path d="${arco(R, Math.min(a1, a2), Math.max(a1, a2))}" fill="none" stroke="#D4A017" stroke-width="16" stroke-linecap="round" opacity=".85"/>`;
    s += setaPessoal(P[d.tipo], P[d.forte], V, nr, false, "mv") + setaPessoal(P[d.tipo], P[d.fraco], VM, nr, true, "mr");
  }
  for (let n = 1; n <= 9; n++) {
    const [x, y] = P[n], v = sc(n), principal = n === d.tipo, tc = principal || v >= 55 ? "#fff" : "#1F3A5F";
    if (principal) s += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${nr + 9}" fill="${FUNDO}" stroke="#D4A017" stroke-width="6"/>`;
    s += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${nr}" fill="${principal ? "#1F3A5F" : mix(v)}" stroke="${FUNDO}" stroke-width="3"/>`;
    s += `<text x="${f1(x)}" y="${f1(y + 4)}" text-anchor="middle" font-size="30" font-weight="800" fill="${tc}" font-family="Arial, sans-serif">${n}</text>`;
    s += `<text x="${f1(x)}" y="${f1(y + 26)}" text-anchor="middle" font-size="15" font-weight="800" fill="${tc}" font-family="Arial, sans-serif">${Math.round(v)}</text>`;
  }
  return s + "</svg>";
}
