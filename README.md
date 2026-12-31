# WireBoard Pro

Mobile-, tablet-, and desktop-friendly infinite canvas whiteboard and wireframe studio built with **React 19 + TypeScript + Tailwind CSS v4 + Zustand**.

## Features
- **Infinite Canvas**: Smooth pan & pinch-to-zoom (`Pointer Events API`), mouse-wheel zoom, snap-to-grid, adaptive Dot / Line / Cross / Blank grids, and corner Minimap.
- **Rich Drawing Tools**: Select/Marquee, Hand/Pan, Freehand Pen, **Freehand Pen Arrow** (solid, dashed, or dotted!), Highlighter, Eraser, Rectangle, Ellipse, Diamond, Triangle, Callout Bubble, Line, Arrow, Text, Sticky Note.
- **Stroke & Arrow Customization**: Solid / Dashed / Dotted strokes, configurable stroke width, opacity slider, corner radius, arrow heads (`none`, `arrow`, `double`, `dot`, `diamond`), lock/unlock elements, layer ordering, duplicate, 60-step undo/redo.
- **35+ Wireframe Elements & 7 Device Frames**: iPhone, Android, Tablet Landscape, Tablet Portrait, Laptop, Browser Window, Smartwatch, plus navigation, inputs, charts, tables, modals, toast banners, and starter flows.
- **Export & Persistence**: Auto-saves to `localStorage`; export as **PNG (2x HiDPI)**, **Vector SVG**, or **JSON** backup/restore.

## Getting Started
```bash
npm install
npm run dev
```

## Build for Production
```bash
npm run build
npm run preview
```

## Board backups and SVG export

Open **Export or restore board** to download a JSON backup of every page, including embedded images, viewport positions, and board settings. To restore it, choose the backup file, review the board name and page count, and select **Replace Board**. The original single-page JSON downloads can also be restored.

Undo and redo are tracked separately for each page during the current session. A restored backup starts a fresh history.

**Download Vector SVG** exports the visible content of the current page. Text stays editable, and images are embedded. The exported SVG uses the configured font families and their fallbacks.
