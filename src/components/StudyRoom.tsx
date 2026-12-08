import { useId } from 'react';
import { palabrariumRanks } from '../lib/palabrariumRanks';
import '../styles/studyRoom.css';

type RankId = typeof palabrariumRanks[number]['id'];

// All masks are drawn in the native 1280 × 600 coordinates of the published Home plate.
const silhouettes = {
  curtain: 'M47 0H134C125 54 103 124 81 156L94 269 52 272 42 167Z',
  stone: 'M707 161 1173 160 1180 176 1155 181 1147 197 1155 449 1181 462 1181 477 699 477 699 462 719 449 737 198 721 182 712 178Z',
  hearth: 'M820 449V340C820 294 873 259 934 259S1049 292 1049 339V449Z',
  picture: 'M840 12H1010V131H840Z',
  vase: 'M739 50Q754 52 761 77L768 95 766 79Q760 70 766 63 774 65 771 78L774 107Q782 95 784 83 779 72 791 62 796 76 788 85L782 99Q793 82 801 74 810 67 818 66 814 77 800 83L787 98 777 117 785 117 785 122 782 125Q782 130 790 134 799 140 797 151 797 160 786 161H761Q751 160 752 151 751 141 757 135L766 127 765 123 762 121 763 117 770 117Q765 100 756 92 744 92 738 78 751 79 758 88L764 96 756 75Q744 69 739 50Z',
  stack: 'M1044 145Q1047 141 1050 142 1047 137 1050 128L1053 126 1111 128 1111 133 1108 134 1108 141 1116 144 1116 160 1045 160Z',
  chair: 'M210 230Q207 211 221 205 231 201 244 206 273 181 311 186 350 184 374 205 387 197 400 201 420 198 427 218 431 236 418 306 436 295 458 309 481 310 484 325L469 442 464 448 461 487 449 488 443 450 392 451 390 477 376 477 372 451 309 451 301 495 287 495 282 452 253 442 249 482 237 483 236 439 223 335Q218 301 212 261Z',
  lamp: 'M137 151Q166 148 196 152L213 241 212 247 182 250 181 255 183 257 182 263 179 265 179 432 184 433 184 440 180 443 181 447Q187 454 200 455L206 460 205 465Q177 478 145 468L144 463 149 458Q165 456 170 448L171 442 166 440 166 433 171 432 171 266 168 262 168 254 166 249 107 245 106 241Z',
  table: 'M486 374Q487 360 525 357L581 354Q643 356 656 368 663 373 657 381L650 386 649 494 637 496 617 391 581 394 578 486 568 486 562 395 531 393 508 496 498 497 512 389Q485 386 486 374Z',
  reading: 'M501 368Q517 347 532 349 541 347 552 356 562 344 580 353L589 356 587 361 568 379 546 375 527 372 502 370ZM591 362Q595 357 602 357 598 348 599 337 608 332 630 336L632 338 632 342Q643 338 642 347 640 355 631 356L627 358Q641 358 641 363 633 371 608 369 596 369 591 365Z',
  rug: 'M181 497 987 497 1045 578 115 578Z',
} as const;

// Broad cloth faces, narrow recessed joints and small paper labels echo the bindings on the mantel.
const cloth = ['#a5502b', '#64573c', '#9c7846', '#485b47', '#834527', '#ad824a', '#777a50'];
function Volumes({ x, y, widths, variant = 0 }: { x: number; y: number; widths: number[]; variant?: number }) {
  return <g transform={`translate(${x} ${y})`}>{widths.map((w, i) => {
    const n = i + variant;
    const h = [47, 54, 43, 58, 60, 49, 52, 55, 45][n % 9];
    const start = widths.slice(0, i).reduce((sum, size) => sum + size, 0);
    return <g key={i} transform={`translate(${start} 0)`}>
      <path d={`M0 0v-${h-1}q${w/2} -2 ${w} -1V0Z`} fill={cloth[n % cloth.length]}/>
      <path d={`M1 -1v-${h-3}`} stroke="#e4b779" opacity=".34"/>
      <path d={`M${w-1} -1v-${h-2}`} stroke="#45301e" opacity=".8"/>
      <path d={`M1 -5h${w-2}m-${w-2} -${h-11}h${w-2}`} stroke="#ce9d5d" strokeWidth="1.5"/>
      {n % 3 === 0 && <path d={`M2 -11h${w-4}m-${w-4} -3h${w-4}`} stroke="#b9955d" strokeWidth="1"/>}
      {n % 3 === 1 && <path d={`m${w/2} -${h-13} 1.7 2.5-1.7 2.5-1.7-2.5Z`} fill="#d2a968"/>}
      {w >= 11 && n % 3 !== 1 && <path d={`M2 -${h-12}h${w-4}v6H2Z`} fill="#dbba81"/>}
    </g>;
  })}</g>;
}

export default function StudyRoom({ rank, label }: { rank: RankId; label: string }) {
  const instance = useId();
  const id = (name: string) => instance + '-' + name;
  const link = (name: string) => '#' + id(name);
  const paint = (name: string) => 'url(' + link(name) + ')';
  const stage = palabrariumRanks.findIndex(item => item.id === rank);
  const has = (unlock: RankId) => palabrariumRanks.findIndex(item => item.id === unlock) <= stage;

  // Each cut references the same decoded image, including its original print grain.
  const cut = (name: keyof typeof silhouettes) => <use href={link('plate')} clipPath={paint(name)}/>;
  const crop = (source: string, x: number, y: number, width: number, height: number) =>
    <svg x={x} y={y} width={width} height={height} viewBox={source} preserveAspectRatio="none" overflow="hidden">
      <use href={link('plate')}/>
    </svg>;
  // Reflect small material samples at both edges so the printed grain joins continuously.
  const swatch = (name: string, x: number, y: number, w: number, h: number, baseColor: string) =>
    <pattern id={id(name)} width={2*w} height={2*h} patternUnits="userSpaceOnUse">
      <rect width={2*w} height={2*h} fill={baseColor}/>
      <g id={id(name + '-sample')}>{crop([x,y,w,h].join(' '), 0, 0, w, h)}</g>
      <use href={link(name + '-sample')} transform={`translate(${2*w} 0) scale(-1 1)`}/>
      <use href={link(name + '-sample')} transform={`translate(0 ${2*h}) scale(1 -1)`}/>
      <use href={link(name + '-sample')} transform={`translate(${2*w} ${2*h}) scale(-1 -1)`}/>
    </pattern>;

  return <svg className="study-room" viewBox="-28 -165 1376 860" fill="none" role="img"
    aria-labelledby={id('title')} data-rank={rank} xmlns="http://www.w3.org/2000/svg">
    <title id={id('title')}>{label}</title>
    <defs>
      <image id={id('plate')} href={import.meta.env.BASE_URL + 'reading-room.jpg'} width="1280" height="600"/>
      {Object.entries(silhouettes).map(([name, d]) => <clipPath id={id(name)} key={name}><path d={d}/></clipPath>)}
      <pattern id={id('wall')} width="240" height="160" patternUnits="userSpaceOnUse">
        <rect width="240" height="160" fill="#394936"/>
        {crop('440 42 240 160', 0, 0, 240, 160)}
        <g mask={paint('edge-x')}>{crop('680 42 12 160', 0, 0, 12, 160)}</g>
        <g mask={paint('edge-y')}>{crop('440 202 240 12', 0, 0, 240, 12)}</g>
      </pattern>
      <linearGradient id={id('fade-x')}><stop stopColor="white"/><stop offset="1" stopColor="black"/></linearGradient>
      <linearGradient id={id('fade-y')} x2="0" y2="1"><stop stopColor="white"/><stop offset="1" stopColor="black"/></linearGradient>
      <mask id={id('edge-x')} maskUnits="userSpaceOnUse" x="0" y="0" width="12" height="160"><path d="M0 0h12v160H0z" fill={paint('fade-x')}/></mask>
      <mask id={id('edge-y')} maskUnits="userSpaceOnUse" x="0" y="0" width="240" height="12"><path d="M0 0h240v12H0z" fill={paint('fade-y')}/></mask>
      {swatch('pine', 27, 366, 88, 52, '#354b38')}
      {swatch('stone-paper', 1020, 23, 86, 90, '#a78c67')}
      {swatch('oak', 1060, 534, 54, 18, '#75563d')}
      {swatch('velvet', 289, 237, 61, 58, '#b6542a')}
      {swatch('olive', 425, 353, 13, 36, '#77764c')}
      <filter id={id('vapor-ink')} colorInterpolationFilters="sRGB">
        <feColorMatrix type="matrix" values="0 0 0 0 .99  0 0 0 0 .84  0 0 0 0 .61  .8 1.6 .5 0 -.97"/>
      </filter>
      <filter id={id('ink-grain')} colorInterpolationFilters="sRGB">
        <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 .91  0 0 0 0 .73  .7 3 .3 0 -2.04"/>
      </filter>
      <pattern id={id('flecks')} width="86" height="90" patternUnits="userSpaceOnUse">
        <g filter={paint('ink-grain')}>{crop('1020 23 86 90', 0, 0, 86, 90)}</g>
      </pattern>
      <linearGradient id={id('plaster')}><stop stopColor="#65533d" stopOpacity=".4"/><stop offset=".18" stopColor="#c79b61" stopOpacity=".28"/><stop offset=".72" stopColor="#d0aa72" stopOpacity=".25"/><stop offset="1" stopColor="#6b573c" stopOpacity=".35"/></linearGradient>
      <linearGradient id={id('floor-depth')} x2=".12" y2="1"><stop stopColor="#352e22" stopOpacity=".36"/><stop offset=".6" stopColor="#a07c4e" stopOpacity=".08"/><stop offset="1" stopColor="#402d21" stopOpacity=".26"/></linearGradient>
      <clipPath id={id('table-legs')}><rect x="485" y="389" width="178" height="110"/></clipPath>
      <radialGradient id={id('firelight')}><stop stopColor="#ffc165" stopOpacity=".84"/><stop offset=".52" stopColor="#ed9c47" stopOpacity=".22"/><stop offset="1" stopColor="#d3893a" stopOpacity="0"/></radialGradient>
      <linearGradient id={id('soot')} x2="0" y2="1"><stop stopColor="#26271f"/><stop offset=".58" stopColor="#383127"/><stop offset="1" stopColor="#4d3b2b"/></linearGradient>
      <linearGradient id={id('recess')} x2="0" y2="1"><stop stopColor="#251e16" stopOpacity=".65"/><stop offset=".4" stopColor="#33281a" stopOpacity=".34"/><stop offset="1" stopColor="#4e3924" stopOpacity=".12"/></linearGradient>
      <radialGradient id={id('shadow')}><stop stopColor="#241f17" stopOpacity=".58"/><stop offset="1" stopColor="#30271c" stopOpacity="0"/></radialGradient>
      <g id={id('cabinet')}>
        <path d="M5 10h203v349H5z" fill={paint('oak')}/>
        {[20, 92, 164, 236].map(y => <g key={y} transform={`translate(0 ${y})`}>
          <path d="M18 0h177v65H18z" fill={paint('recess')}/>
          <path d="M61 1v60m46-60v60m44-60v60" stroke="#36291d" opacity=".52"/>
          <path d="M17 65h180l-5-5H22Z" fill="#946b40"/>
          <path d="M13 65h185v7H13z" fill="#67462a"/><path d="M14 66h183" stroke="#bd915c" strokeWidth="2"/>
        </g>)}
        <path d="M8 16h6v292H8zm190 0h6v292h-6z" fill="#936c42"/>
        <path d="M1 7 6 2h201l8 6-2 7H3Z" fill={paint('oak')}/>
        <path d="M2 8h211M8 17h196M9 310h193" stroke="#ba905f" strokeWidth="2"/>
        <path d="M17 318h83v24H17zm93 0h84v24h-84z" stroke="#a27c50" strokeWidth="2"/>
        <g fill="#bf985b"><circle cx="87" cy="331" r="2.7"/><circle cx="123" cy="331" r="2.7"/></g>
        <path d="M3 349h207v9H3zM8 356h16l-4 11H9zm180 0h15v11h-11z" fill="#513b27"/>
      </g>
    </defs>

    <g data-layer="apprentice">
      <path d="M-28-165h1376v860H-28z" fill="#77563e"/>
      <path d="M-28-165h1376v498H-28z" fill={paint('wall')}/>
      <path d="M-28-165h1376v15H-28z" fill={paint('oak')}/>
      <path d="M-28-151h1376m-1376 5h1376" stroke="#97805b" strokeWidth="2"/>
      <path d="M-28 325h1376v133H-28z" fill={paint('pine')}/>
      {Array.from({ length: 10 }, (_, i) => <g key={i} transform={`translate(${i * 160 - 5} 0)`}>
        <path d="M18 350h138v86H18z" stroke="#666e50" strokeWidth="4"/>
        <path d="M21 433v-80h132" stroke="#233d32" strokeWidth="2"/>
      </g>)}
      <path d="M-28 327h1376v8H-28z" fill="#897c58"/><path d="M-28 337h1376" stroke="#24392d" strokeWidth="2"/>
      <path d="M-28 456h1376v239H-28z" fill={paint('oak')}/>
      <path d="M-28 456h1376v239H-28z" fill={paint('floor-depth')}/>
      <g stroke="#493426" strokeWidth="2" opacity=".8">
        <path d="M-28 485h1376m-1376 41h1376m-1376 54h1376m-1376 72h1376"/>
        <path d="m140 456-168 116m331-116L18 695m439-239L241 695m370-239L471 695m293-239-49 239m207-239 56 239m101-239 153 239m12-239 104 111"/>
      </g>
      <path d="M-28 456h1376" stroke="#423729" strokeWidth="3"/>

      {/* Complete the lower panes behind the chair and lamp; the sky, moon, sash and curtain are printed Home fragments. */}
      <g transform="translate(40 -69) scale(1 1.12)">
        <path d="M54 8h320v285H54z" fill="#563f2a"/>
        {crop('56 9 318 139', 56, 9, 318, 139)}
        <path d="M79 148h276v132H79z" fill="#687b59"/>
        <path d="M79 180q28-21 62-18t70 2q34-18 83-7l61 8v115H79Z" fill="#536e53"/>
        <path d="M79 221q41-17 73-16t84-18q52-13 119-4v97H79Z" fill="#405d49"/>
        {[105, 127, 151, 185, 218, 257, 276, 313, 340].map((x, i) => <path key={x}
          transform={`translate(${x} ${[151,167,159,189,175,155,167,154,173][i]}) scale(${[1,.74,.92,.72,.95,1.05,.75,1,.85][i]})`}
          d="m0 0-13 27 5-2-14 25 6-2-17 30 25-2v23h9V76l25 3-17-31 6 2-14-26 5 2Z" fill={i % 2 ? '#385342' : '#405a46'}/>)}
        <path d="M79 148h276v132H79z" fill={paint('flecks')} opacity=".58"/>
        {crop('214 44 10 92', 214, 147, 10, 134)}
        {crop('355 26 18 105', 355, 147, 18, 137)}
        {crop('99 278 67 21', 55, 278, 321, 21)}
        {cut('curtain')}
        <path d="M36-1h106" stroke="#654b30" strokeWidth="7" strokeLinecap="round"/>
        <path d="M35-2h108" stroke="#bc9762" strokeWidth="2" strokeLinecap="round"/>
      </g>

      {/* Sandstone jambs, the voussoirs and the mantel lip are all one continuous cut. */}
      <g transform="translate(-110 0)">
        <path d="M764-165h363l17 329H751z" fill={paint('stone-paper')}/>
        <path d="M764-165h363l17 329H751z" fill={paint('plaster')}/>
        <path d="m764-165-13 328h9l12-328Z" fill="#776344" opacity=".55"/>
        <path d="m1122-165 14 327h8l-17-327Z" fill="#70573a" opacity=".58"/>
        <ellipse cx="944" cy="477" rx="259" ry="12" fill={paint('shadow')}/>
        {cut('stone')}
        <path d={silhouettes.hearth} fill={paint('soot')}/>
        <g clipPath={paint('hearth')}>
          <path d="M820 339h230m-231 33h230m-230 35h230m-199-67v32m60-32v32m60-32v32m58-32v32m-207 1v33m60-33v33m60-33v33m60-33v33" stroke="#554337" strokeWidth="2" opacity=".48"/>
          <path d={silhouettes.hearth} fill={paint('flecks')} opacity=".34"/>
          <ellipse cx="929" cy="447" rx="100" ry="12" fill={paint('shadow')}/>
          <path d="m855 431 121-20 10 5-2 10-119 19Z" fill="#584331"/><path d="m859 434 116-18" stroke="#76604a" strokeWidth="2"/>
          <path d="m901 411 8-3 109 22-6 15-111-25Z" fill="#654b35"/><path d="m910 413 100 19m-109-13 97 20" stroke="#3b3026" strokeWidth="2"/>
          <path d="m924 414 28 8 19 2m-100 10 16-2 12-4" stroke="#887051" opacity=".75" strokeWidth="1.8"/>
          <ellipse cx="1013" cy="438" rx="4" ry="7" transform="rotate(19 1013 438)" fill="#806349"/>
        </g>
        {has('weaver') && <g data-layer="weaver">
          {cut('hearth')}
          <g className="study-fire">
            <path d="M897 415q-14-21-5-44 4 14 17 20 9-17 9-39 17 20 12 38 20-21 23-45 14 25 5 46 12-9 20-24 8 21-4 42l-12 9Z" fill="#ffdb8d" opacity=".65"/>
            <g fill="#ffd58d"><circle cx="912" cy="305" r="2"/><circle cx="982" cy="319" r="1.7"/></g>
          </g>
        </g>}
        {has('explorer') && <g data-layer="explorer">{cut('vase')}<g transform="translate(-61 -34) scale(1.065)">{cut('picture')}</g></g>}
        {has('archivist') && cut('stack')}
      </g>
    </g>

    {/* The joinery borrows the oak and the binding colours of the original mantel. */}
    <g transform="translate(1087 16) scale(1.09 1.2)">
      <ellipse cx="107" cy="366" rx="117" ry="8" fill={paint('shadow')}/>
      <use href={link('cabinet')}/>
      {has('seeker') && <g data-layer="seeker"><Volumes x={20} y={153} widths={[13,10,14,9]}/>
        <g transform="rotate(-11 82 153)"><Volumes x={81} y={153} widths={[12]} variant={3}/></g>
      </g>}
      {has('custodian') && <g data-layer="custodian">
        <Volumes x={20} y={81} widths={[14,11,15,12,10]} variant={2}/>
        <Volumes x={117} y={153} widths={[10,15,10,12,15]} variant={4}/>
        <Volumes x={37} y={225} widths={[14,12,10,15,13,14]} variant={5}/>
        <g transform="translate(-706 185) scale(.7)">{cut('stack')}</g>
      </g>}
      {has('archivist') && <g data-layer="archivist">
        <Volumes x={112} y={81} widths={[12,10,13,15,13,12]} variant={6}/>
        <Volumes x={128} y={225} widths={[12,11,14,10,12]} variant={1}/>
        <Volumes x={95} y={297} widths={[13,16,14,12,10,14,13]} variant={2}/>
        <g transform="translate(139 -14)">
          <path d="M-22 16q3-5 17-6V2h8v8q16 2 19 6Z" fill="#9e753f"/>
          <circle cy="-20" r="22" fill={paint('olive')}/>
          <path d="M-16-32q6-7 13-7l3 5-3 4 2 4-6 2-1 5-5-3-1-6-4-1Zm10 17 7 3 2 5-5 7-3-4 1-4Zm13-17q7 1 12 9l-3 6-5-1-2 7-5-3-3-8 5-3Z" fill="#bba06c"/>
          <ellipse cy="-20" rx="13" ry="21" transform="rotate(-25 0 -20)" stroke="#d4b68a" strokeWidth="1.15"/>
          <path d="M-20-15q20 2 39-12m-37 23 5 1" stroke="#685b40" strokeWidth="1.2"/>
          <path d="M-15-44q-16 9-13 27 2 18 23 22 13 1 24-9m-35-40 32 46" stroke="#b48b50" strokeWidth="3"/>
        </g>
      </g>}
      <rect x="6" y="12" width="197" height="335" fill={paint('flecks')} opacity=".32"/>
    </g>
    {has('sage') && <g data-layer="sage" transform="translate(-15 147) scale(.69 .84)">
      <ellipse cx="107" cy="366" rx="116" ry="8" fill={paint('shadow')}/>
      <use href={link('cabinet')}/>
      <Volumes x={20} y={81} widths={[12,16,12,13,12,11]} variant={4}/>
      <Volumes x={86} y={153} widths={[12,13,10,15,10,12]} variant={1}/>
      <Volumes x={20} y={225} widths={[13,16,15,11]} variant={3}/>
      {has('archivist') && <g>
        <Volumes x={112} y={81} widths={[13,15,11,12,13,10]} variant={1}/>
        <Volumes x={19} y={153} widths={[10,13,11,12,11]} variant={5}/>
        <Volumes x={95} y={225} widths={[11,16,13,12,14,15]} variant={6}/>
        <Volumes x={29} y={297} widths={[17,13,13,12,15,11,10,13,10]} variant={2}/>
      </g>}
      <rect x="6" y="12" width="197" height="335" fill={paint('flecks')} opacity=".32"/>
    </g>}

    {has('collector') && <g data-layer="collector" transform="translate(43 20)">
      <path d="m180 500 810-1 58 81-936 1Z" fill="#422e20" opacity=".58"/>
      {Array.from({ length: 13 }, (_, i) => <g key={i} stroke="#d6b581" strokeWidth="4">
        <path d={`M${180-i*5.1} ${501+i*6.2}l-20 1m${825+i*9.3} -1 19 1`}/>
      </g>)}
      {cut('rug')}
    </g>}
    {has('weaver') && <g className="study-hearth-glow" transform="translate(-110 0)">
      <ellipse cx="938" cy="459" rx="232" ry="89" fill={paint('firelight')} opacity=".34"/>
      <ellipse cx="933" cy="497" rx="226" ry="45" fill={paint('firelight')} opacity=".36"/>
    </g>}
    {has('scholar') && <g data-layer="scholar" transform="translate(50 0)">
      <ellipse cx="174" cy="224" rx="176" ry="190" fill={paint('firelight')} opacity=".63"/>
      <ellipse cx="176" cy="467" rx="45" ry="11" fill={paint('shadow')}/>
      {cut('lamp')}
    </g>}

    <g transform="translate(26 0)">
      <ellipse cx="357" cy="486" rx="159" ry="20" fill={paint('shadow')}/>
      {cut('chair')}
      {/* Restore the upholstery that is hidden behind the throw in the flattened print. */}
      {!has('master') && <g clipPath={paint('chair')}>
        <path d="M383 346q0-26 16-37 28-19 64 1l20 9-13 128-46 6-3-93-38-2Z" fill={paint('velvet')}/>
        <path d="M384 347q1-25 16-36 21-14 48-5l20 9q-23-1-36 16l-10 27Z" fill="#d76c35" opacity=".48"/>
        <path d="M422 354q5-22 19-33 10-9 24-7 17 2 18 14l-14 119-46 4Z" fill="#a74a25" opacity=".36"/>
      </g>}
      {has('master') && <g data-layer="master">
        <path d="M271 299q-4-8 5-7 23 3 52-6 5-2 7 3 2 18 17 42 5 7-3 8-29 1-55 11-5 2-7-4-5-25-16-47Z" fill={paint('olive')}/>
        <path d="M277 298q24 1 53-7 4 23 17 43-27 3-55 12-4-25-15-48Z" stroke="#c3a979" strokeWidth="2"/>
        <path d="m299 328 22-20m-14 13q-9-3-8-10 8 1 8 10Zm5-5q1-9 7-12 2 6-7 12Zm-6 7q9 3 15-3-6-3-15 3Z" stroke="#ccac74" strokeWidth="1.8"/>
      </g>}
    </g>
    {has('inquirer') && <g data-layer="inquirer" transform="translate(-6 0)">
      <ellipse cx="574" cy="495" rx="103" ry="15" fill={paint('shadow')}/>
      <g clipPath={paint('table-legs')}>{cut('table')}</g>
      <ellipse cx="572" cy="380" rx="86" ry="16" fill="#704326"/>
      <ellipse cx="572" cy="375" rx="85" ry="19" fill={paint('oak')}/>
      <ellipse cx="572" cy="375" rx="85" ry="19" fill="#9c5226" opacity=".54"/>
      {has('artisan') && <g data-layer="artisan">
        {cut('table')}{cut('reading')}
        <g className="study-steam" filter={paint('vapor-ink')}>{crop('602 280 24 48', 602, 280, 24, 48)}</g>
      </g>}
    </g>}
    <path d="M-28-165h1376v860H-28z" fill="#e9a754" opacity={.0025 * stage}/>
  </svg>;
}
