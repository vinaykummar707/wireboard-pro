import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useBoardStore } from '../store/useBoardStore';
import type { Camera, Point } from '../types/canvas';
import { getBounds, screenToWorld } from '../utils/geometry';
import { getWireframeThemeAccent } from '../theme/wireframeTheme';

const WIDTH = 168;
const HEIGHT = 108;
const PADDING = 8;
const DPR = 2;
const arrows: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
};

export interface BoardMinimapHandle {
  updateViewport: (camera: Camera) => void;
}

interface Projection {
  origin: Point;
  center: Point;
  scale: number;
}

export default function BoardMinimap({
  ref, centerOn,
}: { ref: Ref<BoardMinimapHandle>; centerOn: (point: Point) => void }) {
  const { elements, theme, wireframeTheme, pageBackground } = useBoardStore(useShallow((state) => ({
    elements: state.elements, theme: state.theme, wireframeTheme: state.wireframeTheme, pageBackground: state.pageBackground,
  })));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewRef = useRef(useBoardStore.getState().camera);
  const projectionRef = useRef<Projection | null>(null);
  const drawViewportRef = useRef<(() => void) | null>(null);

  useImperativeHandle(ref, () => ({
    updateViewport(camera) {
      previewRef.current = camera;
      drawViewportRef.current?.();
    },
  }), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    const overview = document.createElement('canvas');
    overview.width = WIDTH * DPR;
    overview.height = HEIGHT * DPR;
    const base = overview.getContext('2d');
    if (!canvas || !context || !base) return;

    const buildOverview = () => {
      const bounds = elements
        .filter((element) => !element.hidden && !element.containerOnly)
        .map(getBounds);
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const { x, y, w, h } of bounds) {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x + w);
        maxY = Math.max(maxY, y + h);
      }
      if (bounds.length === 0) {
        const camera = previewRef.current;
        ({ x: minX, y: minY } = screenToWorld(0, 0, camera));
        ({ x: maxX, y: maxY } = screenToWorld(window.innerWidth, window.innerHeight, camera));
      }
      const width = Math.max(1, maxX - minX);
      const height = Math.max(1, maxY - minY);
      const scale = Math.min((WIDTH - PADDING * 2) / width, (HEIGHT - PADDING * 2) / height);
      const center = { x: minX + width / 2, y: minY + height / 2 };
      const origin = { x: WIDTH / 2 - center.x * scale, y: HEIGHT / 2 - center.y * scale };
      projectionRef.current = { origin, center, scale };
      base.setTransform(DPR, 0, 0, DPR, 0, 0);
      base.fillStyle = pageBackground || (theme === 'dark' ? '#121215' : '#f8f9fa');
      base.fillRect(0, 0, WIDTH, HEIGHT);
      base.fillStyle = theme === 'dark' ? '#9494ad' : '#68708c';
      base.globalAlpha = 0.55;
      for (const { x, y, w, h } of bounds) {
        base.fillRect(origin.x + x * scale, origin.y + y * scale, Math.max(1, w * scale), Math.max(1, h * scale));
      }
      base.globalAlpha = 1;
      drawViewportRef.current?.();
    };

    drawViewportRef.current = () => {
      const projection = projectionRef.current;
      if (!projection) return;
      const { origin, scale } = projection;
      const camera = previewRef.current;
      const corner = screenToWorld(0, 0, camera);
      const x = origin.x + corner.x * scale;
      const y = origin.y + corner.y * scale;
      const w = window.innerWidth / camera.zoom * scale;
      const h = window.innerHeight / camera.zoom * scale;
      context.setTransform(DPR, 0, 0, DPR, 0, 0);
      context.drawImage(overview, 0, 0, WIDTH, HEIGHT);
      const accent = getWireframeThemeAccent(wireframeTheme, theme === 'dark');
      context.strokeStyle = accent;
      context.fillStyle = `${accent}2e`;
      context.lineWidth = 2;
      if (x + w < 0 || x > WIDTH || y + h < 0 || y > HEIGHT) {
        // Keep the camera direction legible when the viewport is off the board.
        const cx = Math.min(WIDTH - 5, Math.max(5, x + w / 2));
        const cy = Math.min(HEIGHT - 5, Math.max(5, y + h / 2));
        context.beginPath();
        context.arc(cx, cy, 3, 0, Math.PI * 2);
        context.fillStyle = accent;
        context.fill();
      } else {
        // Clamp to inner edge so the viewport outline remains clearly visible even when zoomed out
        const rx = Math.max(1, x);
        const ry = Math.max(1, y);
        const rw = Math.max(6, Math.min(WIDTH - 2, x + w) - rx);
        const rh = Math.max(6, Math.min(HEIGHT - 2, y + h) - ry);
        context.fillRect(rx, ry, rw, rh);
        context.strokeRect(rx, ry, rw, rh);
      }
    };

    buildOverview();
    window.addEventListener('resize', buildOverview);
    return () => {
      window.removeEventListener('resize', buildOverview);
      drawViewportRef.current = null;
    };
  }, [elements, theme, wireframeTheme, pageBackground]);

  return (
    <button
      type="button"
      aria-label="Board minimap"
      aria-describedby="minimap-keys"
      className={`fixed right-4 bottom-36 z-20 overflow-hidden rounded-xl border shadow-md focus-visible:outline-2 focus-visible:outline-[#6965db] lg:bottom-20 ${theme === 'dark' ? 'border-[#3e3e4d] bg-[#1a1a20]' : 'border-[#cbd5e1] bg-white'}`}
      onClick={(event) => {
        const projection = projectionRef.current;
        if (!projection) return;
        if (event.detail === 0) {
          centerOn(projection.center);
        } else if (canvasRef.current) {
          const bounds = canvasRef.current.getBoundingClientRect();
          centerOn({
            x: ((event.clientX - bounds.left) * WIDTH / bounds.width - projection.origin.x) / projection.scale,
            y: ((event.clientY - bounds.top) * HEIGHT / bounds.height - projection.origin.y) / projection.scale,
          });
        }
      }}
      onKeyDown={(event) => {
        const direction = arrows[event.key];
        const projection = projectionRef.current;
        if (!direction || !projection || event.ctrlKey || event.metaKey || event.altKey) return;
        event.preventDefault();
        event.stopPropagation();
        const center = screenToWorld(window.innerWidth / 2, window.innerHeight / 2, previewRef.current);
        centerOn({
          x: center.x + direction.x * WIDTH * 0.1 / projection.scale,
          y: center.y + direction.y * HEIGHT * 0.1 / projection.scale,
        });
      }}
    >
      <span id="minimap-keys" className="sr-only">Click to center the view. Arrow keys pan. Enter centers the board.</span>
      <canvas ref={canvasRef} width={WIDTH * DPR} height={HEIGHT * DPR} style={{ width: WIDTH, height: HEIGHT }} aria-hidden="true" className="block" />
    </button>
  );
}
