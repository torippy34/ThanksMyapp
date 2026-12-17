// 人物アイコン（フラットなイラスト）。一人ずつ髪型・髪色・肌・服を変えて描く
const SKIN = { a: '#f6d7c3', b: '#efc6a8', c: '#e3b08f' };
const SHADE = { a: '#e9bfa6', b: '#ddaa88', c: '#cd9572' };

function hair(style, c) {
  switch (style) {
    case 'short': return { back: '', front: `<path d="M20.5 27.5c-.6-9.6 4.6-15.8 11.5-15.8 7.3 0 12.4 5.9 11.6 15.6-1.4-4.2-3.6-6.9-7-8-3.6 2.4-9.6 3.4-14.2 2.8-1 1.4-1.6 3.2-1.9 5.4z" fill="${c}"/>` };
    case 'messy': return { back: '', front: `<path d="M20 28c-1.4-9 3-16.6 11.6-16.8 3-.1 4.6 1 6.2 1.2 3.6.4 6.6 3.6 6.4 9.2l-.6 6.4c-1-4-3-6.6-6-7.6-1.8 1.6-4.6 2.4-7.4 2-1.8 1.8-5 2-7.6 1.6-1.2 1.2-2.2 2.4-2.6 4z" fill="${c}"/>` };
    case 'side': return { back: '', front: `<path d="M20.6 28c-1-10 4.4-16.4 11.8-16.4 7 0 12.2 5.6 11.4 15.4-1-3.8-2.6-6.6-5-8.2-5.4 2.2-11.2 1.2-14.8-1.6-2 2.4-3 5.8-3.4 10.8z" fill="${c}"/><path d="M27 15.2c4 2.6 9.6 3.6 13.4 2.2" stroke="rgba(255,255,255,.18)" stroke-width="1.2" fill="none" stroke-linecap="round"/>` };
    case 'gray': return { back: '', front: `<path d="M20.4 27.6c-.6-9.4 4.6-15.6 11.6-15.6 7.2 0 12.4 5.8 11.6 15.4-1.2-4-3.4-6.6-6.8-7.6-3.8 2.2-9.6 3-14 2.4-1.2 1.4-2 3.2-2.4 5.4z" fill="${c}"/>` };
    case 'long': return { back: `<path d="M18.4 30c-1.6-11.6 4.4-19.4 13.6-19.4 9.4 0 15.2 7.6 13.6 19.4l1.4 16.4c-3.4 2-8 2.8-15 2.8s-11.6-.8-15-2.8z" fill="${c}"/>`, front: `<path d="M20.4 28.6c-.4-9.6 4.8-16.6 11.6-16.6 7 0 12.2 6.6 11.6 16.4-2.2-5-6-8.4-11.4-9.6-2.4 4-6.6 7.4-11.8 9.8z" fill="${c}"/>` };
    case 'wavy': return { back: `<path d="M17.8 30.4c-1.8-12 4.4-19.8 14.2-19.8 9.6 0 15.6 7.8 14 19.8 1.6 3 1.8 6.6.4 9.6 1.4 2.4 1 5.2-.8 7-3.6 1.8-8 2.4-13.6 2.4s-10-.6-13.6-2.4c-1.8-1.8-2.2-4.6-.8-7-1.4-3-1.2-6.6.2-9.6z" fill="${c}"/>`, front: `<path d="M20.2 29c-.6-10 4.6-17 11.8-17 7.4 0 12.6 6.8 11.8 16.8-3.6-3.6-7-5.6-10.4-6-3 2.6-7.4 4.8-13.2 6.2z" fill="${c}"/>` };
    case 'bob': return { back: `<path d="M18.6 30.6c-1.6-11.8 4.4-19.6 13.4-19.6s15 7.8 13.4 19.6l.8 8.4c-2.6 1.6-6.4 2.2-9.4 2.2H27.2c-3 0-6.8-.6-9.4-2.2z" fill="${c}"/>`, front: `<path d="M20.4 26.4c0-8.6 5-14.4 11.6-14.4s11.6 5.8 11.6 14.4c-3.6.4-8.2 0-12.2-1.4-3.6 1.4-7.4 1.8-11 1.4z" fill="${c}"/>` };
    case 'bun': return { back: `<circle cx="32" cy="9.6" r="5.6" fill="${c}"/>`, front: `<path d="M20.4 28.4c-.6-9.8 4.8-16 11.6-16 7 0 12.4 6.2 11.6 16-2.8-5-6.6-7.8-11.6-8.4-5 .6-8.8 3.4-11.6 8.4z" fill="${c}"/>` };
  }
  return { back: '', front: '' };
}

export function faceSvg(p) {
  const f = p.face; const skin = SKIN[f.skin || 'a'], shade = SHADE[f.skin || 'a'];
  const h = hair(f.hair, f.hairColor);
  const tie = f.tie ? `<path d="M32 47.5l-2 3 2 9 2-9z" fill="${f.tie}"/>` : '';
  const collar = f.collar ? `<path d="M26.4 45.2l5.6 5.4 5.6-5.4" fill="none" stroke="${f.collar}" stroke-width="2" stroke-linejoin="round"/>` : '';
  const glasses = f.glasses ? `<g fill="none" stroke="#2f3442" stroke-width="1.3"><circle cx="27.6" cy="28.6" r="3.6"/><circle cx="36.4" cy="28.6" r="3.6"/><path d="M31.2 28.4h1.6"/></g>` : '';
  const blush = f.blush ? `<ellipse cx="25.4" cy="33" rx="2.2" ry="1.2" fill="#f2a4a4" opacity=".55"/><ellipse cx="38.6" cy="33" rx="2.2" ry="1.2" fill="#f2a4a4" opacity=".55"/>` : '';
  const lash = f.lash ? `<path d="M25.4 27.2l-1.2-.8M38.6 27.2l1.2-.8" stroke="#2f3442" stroke-width="1" stroke-linecap="round"/>` : '';
  return `<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
<rect width="64" height="64" fill="${f.bg}"/>
${h.back}
<path d="M9 64c1.6-11.4 10.8-17.6 23-17.6S53.4 52.6 55 64z" fill="${f.shirt}"/>
${collar}${tie}
<path d="M28 38h8v8.6c-2.6 1.6-5.4 1.6-8 0z" fill="${shade}"/>
<ellipse cx="20.6" cy="30" rx="2" ry="2.8" fill="${shade}"/><ellipse cx="43.4" cy="30" rx="2" ry="2.8" fill="${shade}"/>
<ellipse cx="32" cy="29" rx="11.4" ry="12.8" fill="${skin}"/>
${h.front}
<path d="M25.8 25.2c1.2-.8 2.8-.8 3.8-.2M34.4 25c1-.6 2.6-.6 3.8.2" stroke="${f.brow || '#3b3434'}" stroke-width="1.2" fill="none" stroke-linecap="round"/>
<ellipse cx="27.6" cy="28.8" rx="1.25" ry="1.6" fill="#2f3442"/><ellipse cx="36.4" cy="28.8" rx="1.25" ry="1.6" fill="#2f3442"/>
${lash}${glasses}${blush}
<path d="M31.4 31.4c.4.8.8 1.2 1.4 1.2" stroke="${shade}" stroke-width="1" fill="none" stroke-linecap="round"/>
<path d="M28.8 35.2c1.8 1.6 4.6 1.6 6.4 0" stroke="#b5655a" stroke-width="1.3" fill="none" stroke-linecap="round"/>
</svg>`;
}
