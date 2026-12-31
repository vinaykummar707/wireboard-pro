import React from 'react';
import {
  Button,
  Dialog,
  DialogTrigger,
  Input,
  ListBox,
  ListBoxItem,
  Menu,
  MenuItem,
  MenuTrigger,
  Modal,
  ModalOverlay,
  Popover,
  SearchField,
  Select,
  Slider,
  SliderThumb,
  SliderTrack,
  ToggleButton,
  Toolbar,
} from 'react-aria-components';

export interface AriaBtnProps {
  onPress?: () => void;
  isDisabled?: boolean;
  title?: string;
  'aria-label'?: string;
  className?: string;
  children?: React.ReactNode;
  buttonRef?: React.Ref<HTMLButtonElement>;
}

export const AriaButton: React.FC<AriaBtnProps> = ({
  onPress,
  isDisabled,
  title,
  'aria-label': ariaLabel,
  className = '',
  children,
  buttonRef,
}) => (
  <Button
    ref={buttonRef}
    onPress={onPress}
    isDisabled={isDisabled}
    aria-label={ariaLabel || title}
    className={`inline-flex cursor-pointer items-center justify-center outline-none transition select-none data-[focus-visible]:ring-2 data-[focus-visible]:ring-[#6965db] data-[pressed]:scale-95 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-35 ${className}`}
  >
    {children}
  </Button>
);

export interface AriaToggleProps {
  isSelected?: boolean;
  onChange?: (selected: boolean) => void;
  onPress?: () => void;
  title?: string;
  'aria-label'?: string;
  className?: string;
  buttonRef?: React.Ref<HTMLButtonElement>;
  children?: React.ReactNode;
}

export const AriaToggle: React.FC<AriaToggleProps> = ({
  isSelected,
  onChange,
  onPress,
  title,
  'aria-label': ariaLabel,
  className = '',
  buttonRef,
  children,
}) => (
  <ToggleButton
    ref={buttonRef}
    isSelected={isSelected}
    onChange={onChange}
    onPress={onPress}
    aria-label={ariaLabel || title}
    className={`inline-flex cursor-pointer items-center justify-center outline-none transition select-none data-[focus-visible]:ring-2 data-[focus-visible]:ring-[#6965db] data-[pressed]:scale-95 ${className}`}
  >
    {children}
  </ToggleButton>
);

export interface AriaToolbarProps {
  'aria-label': string;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}

export const AriaToolbar: React.FC<AriaToolbarProps> = ({
  'aria-label': ariaLabel,
  className = '',
  style,
  children,
}) => (
  <Toolbar aria-label={ariaLabel} style={style} className={className}>
    {children}
  </Toolbar>
);

export interface AriaSliderProps {
  'aria-label': string;
  min: number;
  max: number;
  value: number;
  step?: number;
  onChange: (val: number) => void;
  onChangeEnd?: (val: number) => void;
  isDark?: boolean;
}

export const AriaSlider: React.FC<AriaSliderProps> = ({
  'aria-label': ariaLabel,
  min,
  max,
  value,
  step,
  onChange,
  onChangeEnd,
  isDark,
}) => (
  <Slider
    aria-label={ariaLabel}
    minValue={min}
    maxValue={max}
    value={value}
    step={step}
    onChange={(v) => onChange(Array.isArray(v) ? v[0] : v)}
    onChangeEnd={onChangeEnd && ((v) => onChangeEnd(Array.isArray(v) ? v[0] : v))}
    className="flex w-full items-center py-1.5"
  >
    <SliderTrack className={`relative h-1.5 w-full cursor-pointer rounded-full ${isDark ? 'bg-[#363642]' : 'bg-[#e6e6ef]'}`}>
      {({ state }) => (
        <>
          <div
            className="absolute top-0 left-0 h-full rounded-full bg-[#6965db]"
            style={{ width: `${state.getThumbPercent(0) * 100}%` }}
          />
          <SliderThumb className="top-1/2 h-4 w-4 cursor-grab rounded-full border-2 border-[#6965db] bg-white shadow-sm outline-none data-[dragging]:scale-110 data-[dragging]:cursor-grabbing data-[focus-visible]:ring-2 data-[focus-visible]:ring-[#6965db]/50" />
        </>
      )}
    </SliderTrack>
  </Slider>
);

export interface AriaSearchProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  isDark?: boolean;
  icon?: React.ReactNode;
  clearIcon?: React.ReactNode;
  inputRef?: React.Ref<HTMLInputElement>;
  onInputKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
  autoFocus?: boolean;
}

export const AriaSearch: React.FC<AriaSearchProps> = ({
  value,
  onChange,
  placeholder,
  isDark,
  icon,
  clearIcon,
  inputRef,
  onInputKeyDown,
  autoFocus,
}) => (
  <SearchField
    aria-label={placeholder || 'Search'}
    value={value}
    onChange={onChange}
    className={`flex flex-1 max-w-[230px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 focus-within:border-[#6965db] ${
      isDark ? 'border-[#363642] bg-[#18181d] text-slate-100' : 'border-[#e6e6ef] bg-[#f7f7fb] text-slate-800'
    }`}
  >
    {icon}
    <Input
      ref={inputRef}
      autoFocus={autoFocus}
      onKeyDown={onInputKeyDown}
      placeholder={placeholder}
      className="w-full min-w-0 bg-transparent text-xs outline-none placeholder:opacity-50"
    />
    {value && (
      <Button onPress={() => onChange('')} aria-label="Clear search" className="cursor-pointer opacity-60 hover:opacity-100">
        {clearIcon}
      </Button>
    )}
  </SearchField>
);

export interface AriaModalProps {
  label?: string;
  isOpen: boolean;
  onClose: () => void;
  className?: string;
  children?: React.ReactNode;
}

export const AriaModal: React.FC<AriaModalProps> = ({ label, isOpen, onClose, className = '', children }) => (
  <ModalOverlay
    isOpen={isOpen}
    onOpenChange={(open) => { if (!open) onClose(); }}
    isDismissable
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
  >
    <Modal className={`w-full max-w-sm rounded-2xl border p-5 shadow-2xl outline-none ${className}`}>
      <Dialog aria-label={label} className="outline-none">{children}</Dialog>
    </Modal>
  </ModalOverlay>
);

export interface AriaPopoverProps {
  trigger: React.ReactNode;
  title?: string;
  'aria-label'?: string;
  isDark?: boolean;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  triggerClassName?: string;
  popoverClassName?: string;
  placement?: 'top' | 'bottom' | 'right' | 'bottom end' | 'bottom start';
  offset?: number;
  children: React.ReactNode | ((close: () => void) => React.ReactNode);
}

export const AriaPopover: React.FC<AriaPopoverProps> = ({
  trigger,
  title,
  'aria-label': ariaLabel,
  isDark,
  isOpen,
  onOpenChange,
  triggerClassName = '',
  popoverClassName = '',
  placement = 'top',
  offset = 12,
  children,
}) => (
  <DialogTrigger isOpen={isOpen} onOpenChange={onOpenChange}>
    <Button
      aria-label={ariaLabel || title}
      className={`inline-flex cursor-pointer items-center justify-center outline-none transition select-none data-[focus-visible]:ring-2 data-[focus-visible]:ring-[#6965db] data-[pressed]:scale-95 ${triggerClassName}`}
    >
      {trigger}
    </Button>
    <Popover
      placement={placement}
      offset={offset}
      containerPadding={16}
      className={`z-50 rounded-2xl border p-3 shadow-xl outline-none ${
        isDark
          ? 'border-[#34343f] bg-[#232329] text-[#e3e3ea]'
          : 'border-[#e6e6ef] bg-white text-[#1b1b1f]'
      } ${popoverClassName}`}
    >
      <Dialog aria-label={ariaLabel || title} className="outline-none">
        {({ close }) => (typeof children === 'function' ? children(close) : children)}
      </Dialog>
    </Popover>
  </DialogTrigger>
);

export interface AriaSelectItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  style?: React.CSSProperties;
}

export interface AriaSelectProps {
  items: AriaSelectItem[];
  selectedKey: string;
  onSelectionChange: (key: string) => void;
  trigger: React.ReactNode;
  title?: string;
  'aria-label'?: string;
  isDark?: boolean;
  triggerClassName?: string;
  placement?: 'top' | 'bottom' | 'right';
}

export const AriaSelect: React.FC<AriaSelectProps> = ({
  items,
  selectedKey,
  onSelectionChange,
  trigger,
  title,
  'aria-label': ariaLabel,
  isDark,
  triggerClassName = '',
  placement = 'top',
}) => (
  <Select
    aria-label={ariaLabel || title}
    selectedKey={selectedKey}
    onSelectionChange={(key) => {
      if (key !== null && key !== undefined) onSelectionChange(String(key));
    }}
    className="inline-flex shrink-0"
  >
    <Button
      aria-label={ariaLabel || title}
      className={`inline-flex cursor-pointer items-center justify-center outline-none transition select-none data-[focus-visible]:ring-2 data-[focus-visible]:ring-[#6965db] data-[pressed]:scale-95 ${triggerClassName}`}
    >
      {trigger}
    </Button>
    <Popover
      placement={placement}
      offset={10}
      className={`z-50 min-w-[164px] rounded-xl border p-1.5 shadow-xl outline-none ${
        isDark
          ? 'border-[#34343f] bg-[#232329] text-[#e3e3ea]'
          : 'border-[#e6e6ef] bg-white text-[#1b1b1f]'
      }`}
    >
      <ListBox className="flex flex-col gap-0.5 outline-none">
        {items.map((item) => (
          <ListBoxItem
            key={item.id}
            id={item.id}
            textValue={item.label}
            className={({ isFocused, isSelected }) =>
              `flex cursor-pointer items-center justify-between gap-2.5 rounded-lg px-2.5 py-1.5 text-xs outline-none transition ${
                isSelected
                  ? 'bg-[#6965db] font-semibold text-white shadow-xs'
                  : isFocused
                  ? isDark
                    ? 'bg-[#2e2e37] text-white'
                    : 'bg-[#f1f0ff] text-[#1b1b1f]'
                  : ''
              }`
            }
          >
            {({ isSelected }) => (
              <>
                <span className="flex items-center gap-2" style={item.style}>
                  {item.icon && <span className="flex h-4 w-5 shrink-0 items-center justify-center">{item.icon}</span>}
                  <span>{item.label}</span>
                </span>
                {isSelected && <span className="text-[11px] font-bold">✓</span>}
              </>
            )}
          </ListBoxItem>
        ))}
      </ListBox>
    </Popover>
  </Select>
);

export interface AriaMenuItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  destructive?: boolean;
}

export interface AriaMenuProps {
  items: AriaMenuItem[];
  onAction: (id: string) => void;
  trigger: React.ReactNode;
  title?: string;
  'aria-label'?: string;
  isDark?: boolean;
  triggerClassName?: string;
  placement?: 'top' | 'bottom' | 'right';
}

export const AriaMenu: React.FC<AriaMenuProps> = ({
  items,
  onAction,
  trigger,
  title,
  'aria-label': ariaLabel,
  isDark,
  triggerClassName = '',
  placement = 'top',
}) => (
  <MenuTrigger>
    <Button
      aria-label={ariaLabel || title}
      className={`inline-flex cursor-pointer items-center justify-center outline-none transition select-none data-[focus-visible]:ring-2 data-[focus-visible]:ring-[#6965db] data-[pressed]:scale-95 ${triggerClassName}`}
    >
      {trigger}
    </Button>
    <Popover
      placement={placement}
      offset={10}
      className={`z-50 min-w-[172px] rounded-xl border p-1.5 shadow-xl outline-none ${
        isDark
          ? 'border-[#34343f] bg-[#232329] text-[#e3e3ea]'
          : 'border-[#e6e6ef] bg-white text-[#1b1b1f]'
      }`}
    >
      <Menu
        onAction={(key) => onAction(String(key))}
        className="flex flex-col gap-0.5 outline-none"
      >
        {items.map((item) => (
          <MenuItem
            key={item.id}
            id={item.id}
            textValue={item.label}
            className={({ isFocused }) =>
              `flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium outline-none transition ${
                item.destructive
                  ? isFocused
                    ? 'bg-rose-500/15 text-rose-500'
                    : 'text-rose-500'
                  : isFocused
                  ? 'bg-[#6965db] text-white'
                  : ''
              }`
            }
          >
            {item.icon && <span className="flex h-4 w-4 shrink-0 items-center justify-center opacity-80">{item.icon}</span>}
            <span>{item.label}</span>
          </MenuItem>
        ))}
      </Menu>
    </Popover>
  </MenuTrigger>
);
