import { forwardRef, useId, useImperativeHandle, useRef, type MouseEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { animateLetterTrail } from '../lib/letterTrail';
import type { EventPuzzleTheme } from '../lib/specialPuzzles';
import { useLanguage } from '../contexts/useLanguage';
import GameMark from './icons/GameMark';

interface HeptagramBoardSvgProps {
  center: string;
  centerLabel?: string;
  outer: string[];
  onLetterClick: (letter: string) => void | boolean;
  wordInputRef: RefObject<HTMLInputElement | null>;
  successAnimation?: boolean;
  onShuffleOuter?: (shuffled: string[]) => void;
  extraLetterIndices?: Set<number>;
  variant?: EventPuzzleTheme;
  children?: ReactNode;
}

const SVG_SIZE = 300;
const CENTER_X = 150;
const CENTER_Y = 150;
const POLYGON_RADIUS = 66;
const g = 6;
const depth = 55;
const OUTER_HIT_MARGIN = 4;
const t = g * 0.6;

function polarToCartesian(cx: number, cy: number, radius: number, angleInDegrees: number) {
  const angleInRadians = (angleInDegrees * Math.PI) / 180.0;
  return {
    x: cx + radius * Math.cos(angleInRadians),
    y: cy + radius * Math.sin(angleInRadians),
  };
}

function getPolygonPoints(n: number, radius: number) {
  const angleStep = 360 / n;
  const startAngle = -90;
  const angles = Array.from({ length: n }, (_, i) => startAngle + i * angleStep);
  return angles.map((angle) => polarToCartesian(CENTER_X, CENTER_Y, radius, angle));
}

function lerp(p1: { x: number; y: number }, p2: { x: number; y: number }, tValue: number) {
  return {
    x: p1.x + (p2.x - p1.x) * tValue,
    y: p1.y + (p2.y - p1.y) * tValue,
  };
}

function distance(p1: { x: number; y: number }, p2: { x: number; y: number }) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function getTrapezoidWithGaps(
  i: number,
  n: number,
  polyInterior: { x: number; y: number }[],
  polyExterior: { x: number; y: number }[]
) {
  const intA = polyInterior[i];
  const intB = polyInterior[(i + 1) % n];
  const Li = distance(intA, intB);
  const extA = polyExterior[i];
  const extB = polyExterior[(i + 1) % n];
  const Lo = distance(extA, extB);

  const innerA = lerp(intA, intB, t / Li);
  const innerB = lerp(intA, intB, 1 - t / Li);
  const outerA = lerp(extA, extB, t / Lo);
  const outerB = lerp(extA, extB, 1 - t / Lo);

  return [innerA, innerB, outerB, outerA];
}

function pointsToString(points: { x: number; y: number }[]) {
  return points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
}

function getTrapezoidCenter(points: { x: number; y: number }[]) {
  const sumX = points.reduce((sum, p) => sum + p.x, 0);
  const sumY = points.reduce((sum, p) => sum + p.y, 0);
  return { x: sumX / points.length, y: sumY / points.length };
}

export interface HeptagramBoardHandle {
  shuffle: () => void;
}

const HeptagramBoardSvg = forwardRef<HeptagramBoardHandle, HeptagramBoardSvgProps>(({
  center,
  centerLabel,
  outer,
  onLetterClick,
  wordInputRef,
  successAnimation,
  onShuffleOuter,
  extraLetterIndices,
  variant = 'default',
  children,
}, ref) => {
  const { t: translate } = useLanguage();
  const outerLetters = outer;
  const gradientId = useId();
  const trailLayer = useRef<HTMLDivElement>(null);
  const variantClass = variant !== 'default' ? `heptagram-section-${variant}` : '';

  function tapLetter(event: MouseEvent<SVGGElement>, letter: string) {
    if (onLetterClick(letter) === false) return;
    if ('pointerType' in event.nativeEvent && event.nativeEvent.pointerType === 'touch') {
      navigator.vibrate?.(8);
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const surface = event.currentTarget.querySelector('.trap-shape, .center-polygon');
    if (surface?.animate) {
      surface.getAnimations().filter(animation => animation.id === 'letter-tap').forEach(animation => animation.cancel());
      surface.animate([
        { opacity: .7 },
        { opacity: 1 },
      ], { id: 'letter-tap', duration: 160, easing: 'ease-out' });
      const label = event.currentTarget.querySelector('text');
      if (label && trailLayer.current && wordInputRef.current) {
        animateLetterTrail(trailLayer.current, label, wordInputRef.current, letter);
      }
    }
  }

  const shuffleOuter = () => {
    const shuffled = [...outerLetters];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    onShuffleOuter?.(shuffled);
  };

  useImperativeHandle(ref, () => ({
    shuffle: shuffleOuter,
  }));

  const n = outerLetters.length;
  const centerPolygonPoints = getPolygonPoints(n, POLYGON_RADIUS);
  const apotema = POLYGON_RADIUS * Math.cos(Math.PI / n);
  const apotemaInterior = apotema + g;
  const radioInterior = apotemaInterior / Math.cos(Math.PI / n);
  const polyInterior = getPolygonPoints(n, radioInterior);
  const apotemaExterior = apotemaInterior + depth;
  const radioExterior = apotemaExterior / Math.cos(Math.PI / n);
  const polyExterior = getPolygonPoints(n, radioExterior);
  // Shared edges give each gap to its two neighbours, even on boards with extra letters.
  const hitInner = getPolygonPoints(n, (apotema + g / 2) / Math.cos(Math.PI / n));
  const hitOuter = getPolygonPoints(n, (apotemaExterior + OUTER_HIT_MARGIN) / Math.cos(Math.PI / n));
  const trapezoids = Array.from({ length: n }, (_, i) =>
    getTrapezoidWithGaps(i, n, polyInterior, polyExterior)
  );

  return (
    <div className={`heptagram-section ${variantClass}`}>
      <div className="board-corners" aria-hidden="true">
        <GameMark kind="corner" /><GameMark kind="corner" />
        <GameMark kind="corner" /><GameMark kind="corner" />
      </div>
      <div className="svg-container">
        <svg viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`} className="heptagram-svg">
          <defs>
            {(['center', 'outer', 'extra'] as const).map(ink => (
              <linearGradient key={ink} id={`${gradientId}-${ink}`} x2="0.35" y2="1">
                <stop stopColor={`var(--tile-${ink}-light)`} />
                <stop offset="1" stopColor={`var(--tile-${ink}-dark)`} />
              </linearGradient>
            ))}
          </defs>

          {trapezoids.map((points, i) => {
            const centerPoint = getTrapezoidCenter(points);
            const isExtra = extraLetterIndices?.has(i) || false;

            return (
              <g key={`trap-${i}`} className="letter-tile" role="button" aria-label={outerLetters[i].toUpperCase()} onClick={event => tapLetter(event, outerLetters[i])}>
                <polygon points={pointsToString([hitInner[i], hitInner[(i + 1) % n], hitOuter[(i + 1) % n], hitOuter[i]])}
                  fill="transparent" aria-hidden="true" />
                <polygon
                  points={pointsToString(points)}
                  fill={`url(#${gradientId}-${isExtra ? 'extra' : 'outer'})`}
                  stroke={isExtra ? 'var(--foil)' : 'var(--tile-outer-dark)'}
                  strokeWidth={isExtra ? 2.5 : 0.9}
                  className="trap-shape"
                />
                <text
                  x={centerPoint.x}
                  y={centerPoint.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="trap-letter"
                  style={{ pointerEvents: 'none' }}
                >
                  {outerLetters[i].toUpperCase()}
                </text>
              </g>
            );
          })}

          <g className="letter-tile" role="button" aria-label={`${centerLabel ?? translate('game.center_tile')} ${center.toUpperCase()}`} onClick={event => tapLetter(event, center)}>
            <polygon points={pointsToString(hitInner)} fill="transparent" aria-hidden="true" />
            <polygon
              points={pointsToString(centerPolygonPoints)}
              fill={`url(#${gradientId}-center)`}
              stroke="none"
              className={`center-polygon${successAnimation ? ' center-confirmed' : ''}`}
            />
            <g className="tile-imprint" aria-hidden="true" pointerEvents="none">
              <polygon points={pointsToString(getPolygonPoints(n, POLYGON_RADIUS - 5))} fill="none" stroke="currentColor" strokeWidth=".85" />
              <path d="m150 177 2.6 3.4-2.6 3.4-2.6-3.4Z" fill="currentColor" />
            </g>
            <text
              x={CENTER_X}
              y={CENTER_Y}
              textAnchor="middle"
              dominantBaseline="central"
              className="center-letter"
              style={{ pointerEvents: 'none' }}
            >
              {center.toUpperCase()}
            </text>
          </g>
        </svg>
      </div>
      {children}
      {createPortal(<div ref={trailLayer} className="letter-trail-layer" aria-hidden="true" />, document.body)}
    </div>
  );
});

export default HeptagramBoardSvg;
