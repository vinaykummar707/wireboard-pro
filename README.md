# Pluto Board Pro

Mobile-, tablet-, and desktop-friendly infinite canvas whiteboard and wireframe studio built with **React 19 + TypeScript + Tailwind CSS v4 + Zustand**.

## Features
- **Infinite Canvas**: Drag or scroll to pan, pinch or use the canvas zoom controls to zoom, and navigate with the optional corner minimap. Includes snap-to-grid and adaptive Dot / Line / Cross / Blank grids.
- **Rich Drawing Tools**: Select/Marquee, Hand/Pan, Freehand Pen, **Freehand Pen Arrow** (Shift+P), Highlighter, Eraser, Rectangle, Ellipse, Diamond, Triangle, Callout Bubble, Line (L), Arrow, Text, Sticky Note.
- **Stroke & Arrow Customization**: Solid / Dashed / Dotted strokes, configurable stroke width, opacity slider, corner radius, arrow heads (`none`, `arrow`, `double`, `dot`, `diamond`), lock/unlock elements, layer ordering, duplicate, 60-step undo/redo.
- **35+ Wireframe Elements & 7 Device Frames**: iPhone, Android, Tablet Landscape, Tablet Portrait, Laptop, Browser Window, Smartwatch, plus navigation, inputs, charts, tables, modals, toast banners, and starter flows.
- **Export & Persistence**: Auto-saves to IndexedDB. Download the current page as **PNG (2×)** or **Vector SVG**, or back up and restore the whole board with **JSON**.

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

## Board backups and export

Open **Export or restore board** to download a JSON backup of every page, including embedded images, viewport positions, and board settings. To restore it, choose the backup file, review the board name and page count, and select **Replace Board**. The original single-page JSON downloads can also be restored.

Undo and redo are tracked separately for each page during the current session. A restored backup starts a fresh history.

**Download Vector SVG** exports the visible content of the current page. Text stays editable, and images are embedded. The exported SVG uses the configured font families and their fallbacks.

**Download PNG (2×)** saves the visible page at twice its logical resolution with the page background. Pages over 8,192 pixels on either edge or 16,777,216 pixels in total at 2× can be downloaded as SVG.

Select **Toggle minimap** in the board utilities to open the corner map. Click the map to center the canvas at that location. With the map focused, use the arrow keys to pan or press Enter to center the board.

For stylus work, enable **Pen-only drawing** in the board utilities. Your pen uses the selected tool, while a finger pans and two fingers pinch to zoom. Touch contacts are ignored during an active pen gesture.

With **Eraser (E)** selected, tap to remove the topmost unlocked element, or drag across several elements to erase them together. Undo restores the entire sweep.
