export type IconCategory =
  | 'all'
  | 'nav'
  | 'actions'
  | 'users'
  | 'commerce'
  | 'comms'
  | 'media'
  | 'system';

export interface WireframeIconDef {
  id: string;
  name: string;
  category: Exclude<IconCategory, 'all'>;
  tags: string[];
  /** Standard 24x24 viewBox SVG path commands (M/L/H/V/C/Q/Z) rendered with stroke */
  paths: string[];
  /** Optional circles [cx, cy, r] on 24x24 viewBox */
  circles?: [number, number, number][];
}

export const ICON_CATEGORIES: { id: IconCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'nav', label: 'Nav' },
  { id: 'actions', label: 'Actions' },
  { id: 'users', label: 'Users' },
  { id: 'commerce', label: 'Commerce' },
  { id: 'comms', label: 'Comms' },
  { id: 'media', label: 'Media' },
  { id: 'system', label: 'System' },
];

export const WIREFRAME_ICONS: WireframeIconDef[] = [
  // Navigation
  {
    id: 'home', name: 'Home', category: 'nav', tags: ['house', 'dashboard', 'main'],
    paths: ['M3 10.5L12 3L21 10.5', 'M5 9.5V20H19V9.5', 'M9.5 20V14H14.5V20'],
  },
  {
    id: 'menu', name: 'Menu', category: 'nav', tags: ['hamburger', 'bars', 'nav'],
    paths: ['M4 6H20', 'M4 12H20', 'M4 18H20'],
  },
  {
    id: 'search', name: 'Search', category: 'nav', tags: ['find', 'magnifier', 'lookup'],
    circles: [[10.5, 10.5, 6.5]],
    paths: ['M15.5 15.5L21 21'],
  },
  {
    id: 'arrow-left', name: 'Arrow Left', category: 'nav', tags: ['back', 'previous'],
    paths: ['M19 12H5', 'M11 6L5 12L11 18'],
  },
  {
    id: 'arrow-right', name: 'Arrow Right', category: 'nav', tags: ['next', 'forward'],
    paths: ['M5 12H19', 'M13 6L19 12L13 18'],
  },
  {
    id: 'arrow-up', name: 'Arrow Up', category: 'nav', tags: ['top', 'asc'],
    paths: ['M12 19V5', 'M6 11L12 5L18 11'],
  },
  {
    id: 'arrow-down', name: 'Arrow Down', category: 'nav', tags: ['bottom', 'desc'],
    paths: ['M12 5V19', 'M6 13L12 19L18 13'],
  },
  {
    id: 'chevron-left', name: 'Chevron Left', category: 'nav', tags: ['back', 'collapse'],
    paths: ['M15 6L9 12L15 18'],
  },
  {
    id: 'chevron-right', name: 'Chevron Right', category: 'nav', tags: ['next', 'expand'],
    paths: ['M9 6L15 12L9 18'],
  },
  {
    id: 'chevron-down', name: 'Chevron Down', category: 'nav', tags: ['dropdown', 'select'],
    paths: ['M6 9L12 15L18 9'],
  },
  {
    id: 'chevron-up', name: 'Chevron Up', category: 'nav', tags: ['collapse', 'up'],
    paths: ['M6 15L12 9L18 15'],
  },
  {
    id: 'external-link', name: 'External Link', category: 'nav', tags: ['open', 'new tab', 'url'],
    paths: ['M14 4H20V10', 'M10 14L20 4', 'M18 14V19H5V6H10'],
  },
  {
    id: 'map-pin', name: 'Map Pin', category: 'nav', tags: ['location', 'place', 'gps'],
    circles: [[12, 10, 2.5]],
    paths: ['M12 21C12 21 18.5 14.8 18.5 10C18.5 6.4 15.6 3.5 12 3.5C8.4 3.5 5.5 6.4 5.5 10C5.5 14.8 12 21 12 21Z'],
  },
  {
    id: 'compass', name: 'Compass', category: 'nav', tags: ['explore', 'discover', 'map'],
    circles: [[12, 12, 9]],
    paths: ['M15.5 8.5L13.5 13.5L8.5 15.5L10.5 10.5L15.5 8.5Z'],
  },

  // Actions
  {
    id: 'plus', name: 'Plus', category: 'actions', tags: ['add', 'new', 'create'],
    paths: ['M12 5V19', 'M5 12H19'],
  },
  {
    id: 'minus', name: 'Minus', category: 'actions', tags: ['remove', 'subtract'],
    paths: ['M5 12H19'],
  },
  {
    id: 'x', name: 'Close (X)', category: 'actions', tags: ['cancel', 'dismiss', 'delete'],
    paths: ['M6 6L18 18', 'M18 6L6 18'],
  },
  {
    id: 'check', name: 'Check', category: 'actions', tags: ['done', 'ok', 'tick', 'confirm'],
    paths: ['M5 12.5L9.5 17L19 7.5'],
  },
  {
    id: 'edit', name: 'Edit / Pencil', category: 'actions', tags: ['write', 'rename', 'compose'],
    paths: ['M4 20H8L18.5 9.5L14.5 5.5L4 16V20Z', 'M12.5 7.5L16.5 11.5'],
  },
  {
    id: 'trash', name: 'Trash', category: 'actions', tags: ['delete', 'remove', 'bin'],
    paths: ['M4 7H20', 'M9 7V4H15V7', 'M6 7L7 20H17L18 7', 'M10 11V16', 'M14 11V16'],
  },
  {
    id: 'copy', name: 'Copy', category: 'actions', tags: ['duplicate', 'clone'],
    paths: ['M8 8H19V19H8V8Z', 'M16 8V5H5V16H8'],
  },
  {
    id: 'download', name: 'Download', category: 'actions', tags: ['save', 'export'],
    paths: ['M12 4V15', 'M7 10L12 15L17 10', 'M4 19H20'],
  },
  {
    id: 'upload', name: 'Upload', category: 'actions', tags: ['import', 'cloud'],
    paths: ['M12 15V4', 'M7 9L12 4L17 9', 'M4 19H20'],
  },
  {
    id: 'share', name: 'Share', category: 'actions', tags: ['network', 'social', 'export'],
    circles: [[18, 5.5, 2.5], [6, 12, 2.5], [18, 18.5, 2.5]],
    paths: ['M8.2 10.7L15.8 6.8', 'M8.2 13.3L15.8 17.2'],
  },
  {
    id: 'filter', name: 'Filter', category: 'actions', tags: ['funnel', 'sort'],
    paths: ['M4 5H20L14 12.5V19L10 17V12.5L4 5Z'],
  },
  {
    id: 'sliders', name: 'Sliders', category: 'actions', tags: ['adjust', 'preferences', 'tune'],
    paths: ['M4 7H20', 'M4 12H20', 'M4 17H20'],
    circles: [[8, 7, 2], [15, 12, 2], [10, 17, 2]],
  },
  {
    id: 'refresh', name: 'Refresh', category: 'actions', tags: ['reload', 'sync', 'retry'],
    paths: ['M20 11C19.5 6.8 16 4 12 4C8.5 4 5.5 6.2 4.5 9.3', 'M20 4V11H13', 'M4 13C4.5 17.2 8 20 12 20C15.5 20 18.5 17.8 19.5 14.7', 'M4 20V13H11'],
  },
  {
    id: 'more-horizontal', name: 'More Dots', category: 'actions', tags: ['ellipsis', 'options', 'menu'],
    circles: [[5.5, 12, 1.4], [12, 12, 1.4], [18.5, 12, 1.4]],
    paths: [],
  },

  // Users & Social
  {
    id: 'user', name: 'User', category: 'users', tags: ['profile', 'account', 'avatar', 'person'],
    circles: [[12, 8, 3.8]],
    paths: ['M5 20C5 16.5 8 14.2 12 14.2C16 14.2 19 16.5 19 20'],
  },
  {
    id: 'users', name: 'Users / Team', category: 'users', tags: ['group', 'people', 'members'],
    circles: [[9, 8.5, 3.2], [16.5, 9.5, 2.5]],
    paths: ['M3.5 19.5C3.5 16.5 6 14.5 9 14.5C12 14.5 14.5 16.5 14.5 19.5', 'M15 15C17.5 15.2 20 16.8 20 19.5'],
  },
  {
    id: 'heart', name: 'Heart', category: 'users', tags: ['like', 'favorite', 'love'],
    paths: ['M12 20C12 20 4 14.8 4 9.2C4 6.5 6 4.5 8.5 4.5C10.2 4.5 11.4 5.4 12 6.6C12.6 5.4 13.8 4.5 15.5 4.5C18 4.5 20 6.5 20 9.2C20 14.8 12 20 12 20Z'],
  },
  {
    id: 'star', name: 'Star', category: 'users', tags: ['rating', 'favorite', 'featured'],
    paths: ['M12 3.5L14.7 9L20.8 9.8L16.3 14.1L17.4 20.1L12 17.2L6.6 20.1L7.7 14.1L3.2 9.8L9.3 9L12 3.5Z'],
  },
  {
    id: 'thumbs-up', name: 'Thumbs Up', category: 'users', tags: ['approve', 'like', 'vote'],
    paths: ['M7 11V20H4V11H7Z', 'M7 11L11 4.5C12.5 4.5 13.2 5.5 13 7L12.3 10H18.5C19.8 10 20.5 11.2 20.1 12.4L18.5 18.2C18.2 19.3 17.3 20 16.1 20H7'],
  },
  {
    id: 'message-circle', name: 'Comment / Chat', category: 'users', tags: ['bubble', 'feedback', 'discuss'],
    paths: ['M12 4C7.3 4 3.5 7.4 3.5 11.5C3.5 13.5 4.4 15.3 5.8 16.6L4.5 20.5L8.7 19C9.7 19.3 10.8 19.5 12 19.5C16.7 19.5 20.5 16.1 20.5 12C20.5 7.4 16.7 4 12 4Z'],
  },
  {
    id: 'bell', name: 'Bell / Alert', category: 'users', tags: ['notification', 'reminder'],
    paths: ['M6 16V10C6 6.7 8.7 4 12 4C15.3 4 18 6.7 18 10V16L20 18H4L6 16Z', 'M10 18C10 19.3 10.9 20.2 12 20.2C13.1 20.2 14 19.3 14 18'],
  },
  {
    id: 'bookmark', name: 'Bookmark', category: 'users', tags: ['save', 'pin', 'tag'],
    paths: ['M6 4H18V20L12 15.5L6 20V4Z'],
  },
  {
    id: 'eye', name: 'Eye / View', category: 'users', tags: ['visible', 'preview', 'show'],
    circles: [[12, 12, 2.8]],
    paths: ['M2.5 12C4.5 7.8 8 5.5 12 5.5C16 5.5 19.5 7.8 21.5 12C19.5 16.2 16 18.5 12 18.5C8 18.5 4.5 16.2 2.5 12Z'],
  },
  {
    id: 'eye-off', name: 'Eye Off / Hide', category: 'users', tags: ['hidden', 'password', 'private'],
    paths: ['M3 3L21 21', 'M10 6C10.6 5.7 11.3 5.5 12 5.5C16 5.5 19.5 7.8 21.5 12C20.7 13.7 19.5 15.2 18 16.3', 'M6 7.7C4.5 8.8 3.3 10.3 2.5 12C4.5 16.2 8 18.5 12 18.5C13.5 18.5 14.9 18.1 16.2 17.5'],
  },

  // Commerce & Data
  {
    id: 'shopping-cart', name: 'Cart', category: 'commerce', tags: ['shop', 'bag', 'checkout', 'buy'],
    circles: [[9.5, 19.5, 1.5], [17.5, 19.5, 1.5]],
    paths: ['M3 4H6L8 15.5H18.5L20.5 7.5H7'],
  },
  {
    id: 'credit-card', name: 'Credit Card', category: 'commerce', tags: ['payment', 'billing', 'pay'],
    paths: ['M3 6.5H21V17.5H3V6.5Z', 'M3 10.5H21', 'M6.5 14.5H10.5'],
  },
  {
    id: 'tag', name: 'Price Tag', category: 'commerce', tags: ['label', 'promo', 'category'],
    circles: [[8.5, 8.5, 1.4]],
    paths: ['M4 4H11.5L20 12.5L12.5 20L4 11.5V4Z'],
  },
  {
    id: 'bar-chart', name: 'Bar Chart', category: 'commerce', tags: ['analytics', 'stats', 'metrics'],
    paths: ['M4 20H20', 'M6 20V13H9.5V20', 'M11 20V6H14.5V20', 'M16 20V10H19.5V20'],
  },
  {
    id: 'trending-up', name: 'Trending Up', category: 'commerce', tags: ['growth', 'analytics', 'kpi'],
    paths: ['M3 17L9.5 10.5L13.5 14.5L21 7', 'M15 7H21V13'],
  },
  {
    id: 'dollar-sign', name: 'Currency / $', category: 'commerce', tags: ['money', 'price', 'revenue'],
    paths: ['M12 3V21', 'M16.5 7.5C16.5 5.8 14.5 5 12 5C9.5 5 7.5 6 7.5 7.8C7.5 9.8 9.5 10.6 12 11.3C14.5 12 16.8 12.8 16.8 15C16.8 17 14.8 18.2 12 18.2C9.2 18.2 7.2 17 7.2 15.2'],
  },
  {
    id: 'package', name: 'Package / Box', category: 'commerce', tags: ['shipping', 'order', 'product'],
    paths: ['M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3Z', 'M4 7.5L12 12L20 7.5', 'M12 12V21'],
  },
  {
    id: 'briefcase', name: 'Briefcase', category: 'commerce', tags: ['work', 'job', 'business'],
    paths: ['M3.5 8H20.5V19H3.5V8Z', 'M8.5 8V5.5H15.5V8', 'M3.5 12.5H20.5'],
  },

  // Communication
  {
    id: 'mail', name: 'Mail / Email', category: 'comms', tags: ['envelope', 'message', 'contact'],
    paths: ['M3.5 6H20.5V18H3.5V6Z', 'M3.5 7L12 13L20.5 7'],
  },
  {
    id: 'phone', name: 'Phone', category: 'comms', tags: ['call', 'contact', 'support'],
    paths: ['M6 4H10L11.5 8.5L9 10.2C10.2 12.6 11.9 14.3 14.3 15.5L16 13L20.5 14.5V18.5C20.5 19.6 19.6 20.5 18.5 20.5C10.5 20 4.5 14 4 6C4 4.9 4.9 4 6 4Z'],
  },
  {
    id: 'send', name: 'Send', category: 'comms', tags: ['paper plane', 'submit', 'share'],
    paths: ['M20.5 3.5L10.5 13.5', 'M20.5 3.5L14 20.5L10.5 13.5L3.5 10L20.5 3.5Z'],
  },
  {
    id: 'calendar', name: 'Calendar', category: 'comms', tags: ['date', 'schedule', 'event'],
    paths: ['M4 6H20V20H4V6Z', 'M4 10.5H20', 'M8 3.5V7', 'M16 3.5V7'],
  },
  {
    id: 'clock', name: 'Clock', category: 'comms', tags: ['time', 'history', 'recent'],
    circles: [[12, 12, 8.5]],
    paths: ['M12 7.5V12L15 14'],
  },
  {
    id: 'globe', name: 'Globe / Web', category: 'comms', tags: ['world', 'language', 'internet'],
    circles: [[12, 12, 8.5]],
    paths: ['M3.5 12H20.5', 'M12 3.5C14.5 6 15.5 9 15.5 12C15.5 15 14.5 18 12 20.5', 'M12 3.5C9.5 6 8.5 9 8.5 12C8.5 15 9.5 18 12 20.5'],
  },
  {
    id: 'link', name: 'Link / Chain', category: 'comms', tags: ['url', 'attach', 'connect'],
    paths: ['M10 14L14 10', 'M8.5 17.5L6.5 19.5C5 21 3 19 4.5 17.5L7.5 14.5C9 13 11 14.5 10.5 15.5', 'M15.5 6.5L17.5 4.5C19 3 21 5 19.5 6.5L16.5 9.5C15 11 13 9.5 13.5 8.5'],
  },

  // Media & Files
  {
    id: 'image', name: 'Image / Photo', category: 'media', tags: ['picture', 'gallery', 'thumbnail'],
    circles: [[8.5, 9, 1.5]],
    paths: ['M4 5H20V19H4V5Z', 'M4 16L9.5 11.5L13.5 15L16.5 12.5L20 16'],
  },
  {
    id: 'video', name: 'Video', category: 'media', tags: ['camera', 'movie', 'stream'],
    paths: ['M3.5 7H15.5V17H3.5V7Z', 'M15.5 10.5L20.5 7.5V16.5L15.5 13.5'],
  },
  {
    id: 'play', name: 'Play', category: 'media', tags: ['start', 'video', 'audio'],
    paths: ['M7 5L19 12L7 19V5Z'],
  },
  {
    id: 'pause', name: 'Pause', category: 'media', tags: ['stop', 'media'],
    paths: ['M7 5H10V19H7V5Z', 'M14 5H17V19H14V5Z'],
  },
  {
    id: 'mic', name: 'Microphone', category: 'media', tags: ['voice', 'audio', 'record'],
    paths: ['M9 6C9 4.3 10.3 3 12 3C13.7 3 15 4.3 15 6V11C15 12.7 13.7 14 12 14C10.3 14 9 12.7 9 11V6Z', 'M6 11C6 14.3 8.7 17 12 17C15.3 17 18 14.3 18 11', 'M12 17V21', 'M9 21H15'],
  },
  {
    id: 'camera', name: 'Camera', category: 'media', tags: ['photo', 'capture', 'snap'],
    circles: [[12, 13, 3.2]],
    paths: ['M3.5 8H7.5L9 5.5H15L16.5 8H20.5V19H3.5V8Z'],
  },
  {
    id: 'file', name: 'File / Doc', category: 'media', tags: ['document', 'page', 'pdf'],
    paths: ['M6 3.5H14L18.5 8V20.5H6V3.5Z', 'M14 3.5V8H18.5', 'M9 12H15', 'M9 15.5H15'],
  },
  {
    id: 'folder', name: 'Folder', category: 'media', tags: ['directory', 'files', 'project'],
    paths: ['M3.5 6H9.5L11.5 8.5H20.5V18.5H3.5V6Z'],
  },
  {
    id: 'paperclip', name: 'Attachment', category: 'media', tags: ['clip', 'file', 'upload'],
    paths: ['M18 10L10.5 17.5C8.8 19.2 6.2 19.2 4.5 17.5C2.8 15.8 2.8 13.2 4.5 11.5L13 3C14.2 1.8 16.2 1.8 17.4 3C18.6 4.2 18.6 6.2 17.4 7.4L9 15.8C8.4 16.4 7.4 16.4 6.8 15.8C6.2 15.2 6.2 14.2 6.8 13.6L14 6.5'],
  },

  // System & Status
  {
    id: 'settings', name: 'Settings / Gear', category: 'system', tags: ['cog', 'config', 'preferences'],
    circles: [[12, 12, 3]],
    paths: ['M12 3V5.5', 'M12 18.5V21', 'M3 12H5.5', 'M18.5 12H21', 'M5.6 5.6L7.4 7.4', 'M16.6 16.6L18.4 18.4', 'M18.4 5.6L16.6 7.4', 'M7.4 16.6L5.6 18.4'],
  },
  {
    id: 'lock', name: 'Lock', category: 'system', tags: ['security', 'private', 'password'],
    paths: ['M5.5 11H18.5V20H5.5V11Z', 'M8.5 11V7.5C8.5 5.6 10.1 4 12 4C13.9 4 15.5 5.6 15.5 7.5V11'],
  },
  {
    id: 'unlock', name: 'Unlock', category: 'system', tags: ['open', 'access', 'security'],
    paths: ['M5.5 11H18.5V20H5.5V11Z', 'M8.5 11V7.5C8.5 5.6 10.1 4 12 4C13.6 4 14.9 5 15.3 6.5'],
  },
  {
    id: 'shield', name: 'Shield', category: 'system', tags: ['security', 'verified', 'safe'],
    paths: ['M12 3.5L19 6.5V11.5C19 16 15.9 19.3 12 20.5C8.1 19.3 5 16 5 11.5V6.5L12 3.5Z'],
  },
  {
    id: 'info', name: 'Info', category: 'system', tags: ['details', 'tooltip', 'help'],
    circles: [[12, 12, 8.5], [12, 8.2, 0.7]],
    paths: ['M12 11.5V16'],
  },
  {
    id: 'alert-triangle', name: 'Warning', category: 'system', tags: ['caution', 'error', 'alert'],
    circles: [[12, 16.5, 0.7]],
    paths: ['M12 4L21 19.5H3L12 4Z', 'M12 9.5V13.8'],
  },
  {
    id: 'check-circle', name: 'Success', category: 'system', tags: ['verified', 'complete', 'ok'],
    circles: [[12, 12, 8.5]],
    paths: ['M8.5 12.2L11 14.7L15.8 9.8'],
  },
  {
    id: 'help-circle', name: 'Help (?)', category: 'system', tags: ['question', 'faq', 'support'],
    circles: [[12, 12, 8.5], [12, 16.5, 0.7]],
    paths: ['M9.5 9.5C9.5 8 10.6 7 12 7C13.4 7 14.5 8 14.5 9.3C14.5 10.8 12 11.2 12 13.5'],
  },
  {
    id: 'sun', name: 'Sun / Light', category: 'system', tags: ['theme', 'day', 'brightness'],
    circles: [[12, 12, 4]],
    paths: ['M12 3V5', 'M12 19V21', 'M3 12H5', 'M19 12H21', 'M5.6 5.6L7 7', 'M17 17L18.4 18.4', 'M18.4 5.6L17 7', 'M7 17L5.6 18.4'],
  },
  {
    id: 'moon', name: 'Moon / Dark', category: 'system', tags: ['theme', 'night', 'sleep'],
    paths: ['M18.5 14.5C17.3 15 16 15.2 14.6 15.2C10.5 15.2 7.2 11.9 7.2 7.8C7.2 6.4 7.5 5.1 8 4C5.4 5.4 3.8 8.2 3.8 11.4C3.8 16 7.5 19.7 12.1 19.7C15.1 19.7 17.6 18 18.5 14.5Z'],
  },
  {
    id: 'wifi', name: 'Wi-Fi', category: 'system', tags: ['signal', 'network', 'online'],
    circles: [[12, 18, 1.1]],
    paths: ['M5 10.5C8.9 6.8 15.1 6.8 19 10.5', 'M8 13.5C10.2 11.5 13.8 11.5 16 13.5'],
  },
  {
    id: 'zap', name: 'Zap / Flash', category: 'system', tags: ['bolt', 'fast', 'power', 'ai'],
    paths: ['M13 3L5 13.5H11.5L10.5 21L19 10.5H12.5L13 3Z'],
  },
];

export const ICON_BY_ID: Readonly<Record<string, WireframeIconDef>> = Object.fromEntries(
  WIREFRAME_ICONS.map((icon) => [icon.id, icon]),
);
