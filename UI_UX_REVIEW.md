# WireBoard Pro UI and UX review

## Recommendation

Keep the canvas visually quiet and give the interface a clear hierarchy. A small board header should identify the board and current page. A short, stable tool dock should keep pen, eraser, select, pan, and undo within reach. Give the Library and inspector layouts that adapt to the available space, with text labels for the controls users need to recognize.

The current delivery targets are desktop and tablet. The original phone measurements are retained as audit evidence. The P0 implementation addresses page actions and keyboard semantics before the larger dock, Library, and inspector redesign.

## Original Chrome coverage

Reviewed the production build in Chrome using disposable boards. Layout checks covered 1440×880, 1024×768, 768×1024, 390×844, and 320×568 CSS pixels. The three smallest contexts exposed touch capability. The review used 57 targeted probes, plus the existing 43-test Playwright suite. All 43 regression tests passed. The probes checked both successful workflows and the usability findings below. Accessibility findings come from Chrome's accessibility tree and keyboard interaction. Physical pen hardware, screen readers, and other browsers were outside this review.

| Surface | Exercised in Chrome |
|---|---|
| Drawing tools | Select, marquee, move, Pan, Pen, Freehand Pen Arrow, Highlighter, Eraser, Rectangle, Ellipse, Diamond, Triangle, Callout, Line, Arrow, Text, Sticky Note, Frame, Upload Image, Laser Pointer |
| Style and selection | Stroke and fill palettes, widths and line styles, arrowheads, routing, radius, font size, opacity, handwritten font, width and height, element label, lock and unlock, duplicate, layer order, delete, group and ungroup, align and distribute |
| Frame and child layout | Layout enable and disable, directions, alignment, spacing, sizing, child flow and absolute positioning, fill and fixed sizing, self alignment, reorder, detach |
| Library and commands | All category and fidelity controls, filtering, search, insertion, ungrouping, all four starter flows, palette search, keyboard navigation and focus return |
| Workspace | Pages and Layers, hide and lock actions, zoom and fit, undo and redo, snap, all grid choices and page background swatches, sketch mode, pen-only mode, minimap, light and dark |
| Export and recovery | SVG, PNG, and JSON downloads, backup picker, restore confirmation and cancel. The regression suite also exercised full-board restore, invalid backups, and storage recovery. |

### Visible controls before the P0 changes

Counts include controls whose centers were hittable before scrolling. The drawing row includes 18 tools and the Library trigger. The inspector count is for the default state with no selection.

| Viewport | Drawing controls | Utilities | Inspector controls | First Library card |
|---|---:|---:|---:|---:|
| 1440×880 | 19/19 | 11/11 | 9/9 | 103 px |
| 1024×768 | 19/19 | 11/11 | 9/9 | 103 px |
| 768×1024 | 15/19 | 11/11 | 9/9 | 103 px |
| 390×844 | 7/19 | 11/11 | 7/9 | 77 px |
| 320×568 | 6/19 | 8/11 | 6/9 | 42 px |

## Priority 0 · Fix safety and discoverability

| Finding | Status | Implemented |
|---|---|---|
| Starter-flow tiles immediately replaced page contents. | ✅ Fixed | Library and palette use the same starter-flow choices. **New page from starter flow** preserves the source page and opens the new one fitted between the header and the dock. **Replace current page…** requires a separate confirmation naming the page. Replacement remains undoable. |
| Clear Board and page deletion committed immediately. | ✅ Fixed | **Clear page…** lives in the Board actions menu, describes its scope, and remains undoable. Page deletion requires a named confirmation. Cancel is focused by default, and the dialog states that deleting a page also removes its undo history. |
| Double-clicking a page row closed the menu before rename opened. | ✅ Fixed | Each page has an explicit **Rename** control with Save and Cancel. The board header shows the active page name, and the Pages menu marks the active row visually and with `aria-current="page"`. |
| The vertical toolbar used left/right navigation. The export dialog was unnamed. | ✅ Fixed | Board utilities uses vertical React Aria navigation. **Export or restore board** has an accessible name linked to its visible heading. Destructive confirmations use named alert dialogs. |
| Icons lacked hover and keyboard tooltips, and the Library was hidden inside the toolbar's scroll area. | ✅ Fixed for desktop and tablet | React Aria tooltips now serve icon controls, including shortcuts where provided. Pen, Eraser, and Library have visible labels. Library stays outside the scrolling section of the tool row. Freehand Pen Arrow has a distinct icon. |
| Toolbar glyphs briefly lost contrast during a theme switch. | ✅ Fixed | Control animations are limited to transforms, so foreground and background switch together. Chrome sampled the dark glyph color as soon as the toolbar background changed. |

### P0 verification

- [x] TypeScript check and production build.
- [x] All 48 Chrome Playwright tests against the production build. New checks cover new-page and replacement starter flows, clear confirmation and undo, page rename and delete, utility arrow keys, pointer and keyboard tooltips, accessible export naming, and immediate dark glyph updates.
- [x] Desktop at 1440×880 and tablet touch emulation at 768×1024 and 1024×768. The desktop suite also runs at its standard 1100×760 viewport. Physical tablet and pen testing remains open.

The production entry chunk is 649.98 kB before gzip (198.65 kB gzip). Vite still reports its default 500 kB warning.

## Priority 1 · Revamp the editor layout

### Implemented in the desktop and tablet pass

| Status | Change |
|---|---|
| ✅ Tools dock | Keep labeled Select, Pan, Pen, Eraser, and Library controls visible. Group secondary tools under Ink, Shapes, Connectors, and Content. The active tool appears on its group, existing keyboard shortcuts still work, and Board actions can move the dock left, center, or right. |
| ✅ Library | Use a searchable side panel with readable two-column cards, a separate Starter Flows view, and labeled category and fidelity filters. **Keep Library open after insertion** supports repeated placement. The panel and its catalog load on demand. |
| ✅ Contextual inspector | Show a desktop panel or a touch bottom sheet. Style, geometry, connector, text, and Auto Layout controls appear when applicable. Property cards show current values, and mixed selections are labeled. The desktop panel can move to the opposite side when a selection reaches into the right margin. |
| ✅ Export popover | Anchor export to the board header. Separate SVG and 2× PNG for the current page from whole-board JSON backup and restore. Keep restore validation and the replacement confirmation in the popover. |
| ✅ Drawing release | Commit the final pointer position even when the browser skips the last move event. Preserve a meaningful mouse or pen shape when capture is interrupted. Escape and canceled touch gestures still discard drafts. |

The recording shows a large ellipse disappearing around 20.5 seconds while earlier shapes stay visible. Its pointer events are unavailable in the recording. Chrome regression tests covered a reverse drag whose release was the only end sample and a completed-size preview interrupted by capture loss. Both shapes persisted through reload.

### Remaining P1 follow-up


1. **Board header.** Build on the current-page header with the board title and a subtle save state. Place Pages, Export, and board settings in recognizable locations. Use a quiet neutral surface, one accent for selection, and fewer competing shadows.
2. **Consistent property editing.** Extend precise numeric entry and sliders across size, spacing, opacity, and corner radius. Give a separate name to the default font and the action that changes existing text across a page.
3. **Better selection feedback.** Give touch and pen a larger hit area on transform handles. Add a small selection toolbar for edit, duplicate, and style where it does not cover the object. Preserve the status announcement and keep keyboard focus on the active item.
4. **Unified status feedback.** Present saving, saved, and retry states near the board title. Use one live status region for insertions and reversible edits, with a short Undo action where it helps. Replace broad floating actions with a consistent primary, secondary, and destructive hierarchy.

## Priority 2 · Shorten common workflows

| Workflow | Change |
|---|---|
| Find and place components | Add recent and favorite items. Make click-to-place near the pen tip available, alongside keyboard insertion. Allow repeated placement without reopening the Library. Today insertion places the component at the viewport center and closes the Library. |
| Find a command | Put tools, selection actions, pages, and component insertion in a shared command registry. Add platform-appropriate shortcuts, grouped and ranked results, and a way to reach results beyond the current 14-item cap. Keep the tested Escape focus return. |
| Duplicate and restyle | Add discoverable Duplicate, Copy Style, and Paste Style shortcuts, plus a selection menu usable by pointer and keyboard. Add presets for frequently used strokes and text styles. |
| Navigate Layers | Add search, collapse/expand for frames and groups, clearer hierarchy than arrows beside flat rows, and a way to reveal the selected layer. Preserve virtualized rows, keyboard movement, and focus after actions. |
| Compare layouts | Add a navigator for frames or pages and make Fit Page and Fit Selection distinct. Surface named page backgrounds and grid settings under View. |
| Export or back up | Add export dimension estimates to the popover. The current page, page formats, and board backup actions are now separate. |
| Repeat product patterns | After the placement workflow is solid, consider reusable components with editable slots and simple frame-to-frame links for flow reviews. |

## React Aria and icon refactor

| Refactor | Detail |
|---|---|
| Keep React Aria as the primitive layer | The existing Button, ToggleButton, Select, Toolbar, and dialog primitives already provide useful focus and keyboard behavior. Fix wrapper contracts for orientation, names, descriptions, and labels tied to headings. Retain the tested focus landing points for Layers, text editing, and the command palette. |
| Represent the real interaction | Use a named single-selection group for grid, fidelity, direction, and routing, and independent toggles for sketch, snap, and visibility. Use appropriate menu semantics for page and selection actions. Keep the command search and focused results in one coherent keyboard model. |
| Consolidate button and field variants | Share focus, hover, selected, disabled, destructive, and mixed-value styles. Reuse accessible number and color controls in both desktop and touch inspectors. The current slider and menu wrappers were found in the library but have no editor consumers. Wire them into real surfaces when appropriate or remove unused variants. |
| Treat Tabler as one icon system | Keep Tabler, standardize size and stroke by control tier, and mark decorative glyphs hidden from assistive technology inside named controls. The accessibility snapshots include standalone image nodes beneath several named buttons. Give Freehand Pen Arrow, Pen-only mode, and Handwritten Font distinct glyphs or labels. They currently share the writing icon. |
| Promote theme tokens | Put surface, text, muted, focus, accent, destructive, border, shadow, radius, and spacing tokens into light and dark themes. Use them in shared wrappers and panel variants. The current CSS variables coexist with repeated literal colors and shadows across the shell, inspector, and wrappers. |
| Separate feature surfaces and command definitions | Split the inspector into Style, Geometry, Text, Frame Layout, and Selection Actions. Extract the Library and palette from App, and let them share an action catalog with the keyboard map and toolbar. Keep the existing narrow store subscriptions and virtualized Layers. |

## Suggested delivery order

1. **Complete:** Ship the page-safety and semantics fixes with Chrome regressions.
2. **Complete:** Implement the desktop and tablet dock, Library, and inspector, plus the export popover.
3. Measure the steps to place a device frame, add three controls, edit text, create a second page, and export both a page and a backup.
4. Add repeated placement, command and shortcut improvements, reusable styles, and deeper Layers organization after the primary surfaces settle.
