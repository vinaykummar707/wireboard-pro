export type ToolType =
  | 'select'
  | 'hand'
  | 'pen'
  | 'pen-arrow'
  | 'highlighter'
  | 'eraser'
  | 'rect'
  | 'ellipse'
  | 'diamond'
  | 'triangle'
  | 'callout'
  | 'line'
  | 'arrow'
  | 'text'
  | 'sticky'
  | 'pin'
  | 'frame'
  | 'swimlane'
  | 'table'
  | 'image'
  | 'laser';

export type StrokeStyle = 'solid' | 'dashed' | 'dotted';
export type ArrowHead = 'none' | 'arrow' | 'double' | 'dot' | 'diamond';
export type ConnectorStyle = 'straight' | 'curved' | 'elbow';
export type AnchorSide = 'top' | 'right' | 'bottom' | 'left';
export type GridMode = 'dots' | 'lines' | 'cross' | 'none';
export type ThemeMode = 'light' | 'dark';
export type WireframeTheme = 'slate' | 'sage' | 'terracotta' | 'rose' | 'cobalt' | 'graphite' | 'indigo' | 'mono' | 'ocean';
export type RenderMode = 'clean' | 'sketch' | 'blueprint' | 'xray' | 'skeleton' | 'chalkboard' | 'print' | 'paper' | 'risograph' | 'nord' | 'cyber';
export type HandFontId = 'patrick' | 'caveat' | 'architects' | 'kalam' | 'indie' | 'sans' | 'mono';
export type TextAlign = 'left' | 'center' | 'right';
export type VerticalAlign = 'top' | 'middle' | 'bottom';
export type FontWeight = 'normal' | 'medium' | 'semibold' | 'bold';
export type FontStyle = 'normal' | 'italic';
export type TextDecoration = 'none' | 'underline' | 'line-through';
export type TextTransform = 'none' | 'uppercase' | 'capitalize' | 'lowercase';
export type TextOverflow = 'visible' | 'clip' | 'ellipsis';
export type CalloutTail = 'bl' | 'br' | 'tl' | 'tr';
export type StickyVariant = 'classic' | 'taped' | 'pinned' | 'lined' | 'minimal' | 'outline';
export type StampKind =
  | 'approved'
  | 'wip'
  | 'blocked'
  | 'review'
  | 'warning'
  | 'bug'
  | 'draft'
  | 'urgent'
  | 'thumbs-up'
  | 'fire'
  | 'heart'
  | 'party'
  | 'dot-vote'
  | 'question'
  | 'mind-blown'
  | 'clap'
  | 'idea'
  | 'rocket'
  | 'star'
  | 'trophy'
  | 'target'
  | 'lightning'
  | 'diamond'
  | 'megaphone'
  | 'crown'
  | 'clock'
  | 'lock'
  | 'coffee'
  | 'flag'
  | 'puzzle'
  | 'gift'
  | 'checkmark';
export type SwimlaneOrientation = 'horizontal' | 'vertical';
export type ImageFit = 'cover' | 'contain' | 'fill';
export type ImageMask = 'none' | 'circle' | 'browser' | 'phone';
export type ImageFilter = 'none' | 'grayscale' | 'muted';
export type EmbedProvider = 'youtube' | 'loom' | 'vimeo' | 'figma' | 'link';

export interface ImageCrop {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TableData {
  rows: string[][];
  headerRow?: boolean;
  headerCol?: boolean;
}

export interface ConnectorBind {
  id: string;
  anchor: AnchorSide;
}

export type AutoLayoutDirection = 'vertical' | 'horizontal' | 'wrap';
export type AutoLayoutJustify = 'start' | 'center' | 'end' | 'space-between';
export type AutoLayoutAlign = 'start' | 'center' | 'end' | 'stretch';
export type AutoLayoutSizing = 'fixed' | 'hug';
export type ChildLayoutPosition = 'flow' | 'absolute';
export type ChildAlignSelf = 'auto' | 'start' | 'center' | 'end' | 'stretch';

export interface FrameAutoLayout {
  enabled: boolean;
  direction: AutoLayoutDirection;
  gap: number;
  padding: number;
  justify: AutoLayoutJustify;
  align: AutoLayoutAlign;
  sizing: AutoLayoutSizing;
}

export const HAND_FONTS: { id: HandFontId; label: string; family: string }[] = [
  { id: 'sans', label: 'Clean Sans', family: '"Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' },
  { id: 'mono', label: 'Monospace', family: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace' },
  { id: 'patrick', label: 'Patrick Hand', family: '"Patrick Hand", "Segoe Print", cursive' },
  { id: 'caveat', label: 'Caveat', family: '"Caveat", "Bradley Hand", cursive' },
  { id: 'architects', label: 'Architects', family: '"Architects Daughter", "Chalkboard SE", cursive' },
  { id: 'kalam', label: 'Kalam', family: '"Kalam", "Segoe Print", cursive' },
  { id: 'indie', label: 'Indie Flower', family: '"Indie Flower", "Comic Sans MS", cursive' },
];

export type WireCategory =
  | 'all'
  | 'mf-nav'
  | 'mf-forms'
  | 'mf-cards'
  | 'mf-data'
  | 'mf-layouts'
  | 'frames'
  | 'nav'
  | 'inputs'
  | 'content'
  | 'overlays';

export type WireFidelity = 'low' | 'mid';

export interface Point {
  x: number;
  y: number;
}

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export interface CanvasElement {
  id: string;
  type: string; // ToolType | 'wf-*' | 'mf-*'
  x: number;
  y: number;
  w: number;
  h: number;
  x2?: number;
  y2?: number;
  points?: Point[];
  stroke: string;
  fill: string;
  strokeWidth: number;
  strokeStyle?: StrokeStyle;
  arrowHead?: ArrowHead;
  startArrowHead?: ArrowHead;
  connectorStyle?: ConnectorStyle;
  startBind?: ConnectorBind;
  endBind?: ConnectorBind;
  imageSrc?: string;
  imageAssetId?: string;
  imageFit?: ImageFit;
  imageMask?: ImageMask;
  imageFilter?: ImageFilter;
  imageCrop?: ImageCrop;
  imageNaturalWidth?: number;
  imageNaturalHeight?: number;
  imageShadow?: boolean;
  imageCaption?: boolean;
  embedProvider?: EmbedProvider;
  embedDuration?: string;
  opacity?: number;
  radius?: number;
  fontSize?: number;
  fontFamily?: string;
  textColor?: string;
  fontWeight?: FontWeight;
  fontStyle?: FontStyle;
  textDecoration?: TextDecoration;
  textAlign?: TextAlign;
  verticalAlign?: VerticalAlign;
  lineHeight?: number;
  textTransform?: TextTransform;
  letterSpacing?: number;
  paragraphSpacing?: number;
  textOverflow?: TextOverflow;
  rotation?: number;
  flipX?: boolean;
  flipY?: boolean;
  calloutTail?: CalloutTail;
  stickyVariant?: StickyVariant;
  stampKind?: StampKind;
  swimlaneOrientation?: SwimlaneOrientation;
  tableData?: TableData;
  linkUrl?: string;
  codeLang?: string;
  iconName?: string;
  pinNumber?: number;
  text?: string;
  locked?: boolean;
  hidden?: boolean;
  groupId?: string;
  autoLayout?: FrameAutoLayout;
  clipContent?: boolean;
  parentFrameId?: string;
  layoutPosition?: ChildLayoutPosition;
  alignSelf?: ChildAlignSelf;
  flexGrow?: 0 | 1;
  containerOnly?: boolean;
  vector?: {
    path: string;
    bounds: Bounds;
    dash: number[];
    lineCap: CanvasLineCap;
    lineJoin: CanvasLineJoin;
    shadow?: { color: string; blur: number; offsetY: number };
  };
  textPlacement?: {
    offsetX: number;
    offsetY: number;
    align: 'left' | 'center' | 'right';
    weight: string;
    maxWidth?: number;
  };
}

export interface BoardPage {
  id: string;
  name: string;
  elements: CanvasElement[];
  camera: Camera;
  background?: string;
}

export interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WireframeDef {
  id: string;
  cat: Exclude<WireCategory, 'all'>;
  fidelity?: WireFidelity;
  name: string;
  w: number;
  h: number;
  text: string;
  defaultFill?: string;
  svg: string;
}

export interface StyleState {
  stroke: string;
  fill: string;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  arrowHead: ArrowHead;
  startArrowHead?: ArrowHead;
  connectorStyle: ConnectorStyle;
  opacity: number;
  radius: number;
  fontSize: number;
  fontWeight?: FontWeight;
  fontStyle?: FontStyle;
  textDecoration?: TextDecoration;
  textAlign?: TextAlign;
  verticalAlign?: VerticalAlign;
  lineHeight?: number;
  textTransform?: TextTransform;
  letterSpacing?: number;
  paragraphSpacing?: number;
  textOverflow?: TextOverflow;
  calloutTail?: CalloutTail;
  stickyVariant?: StickyVariant;
  textColor?: string;
}
