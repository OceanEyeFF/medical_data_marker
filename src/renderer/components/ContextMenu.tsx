/**
 * 通用右键菜单组件
 * 支持自定义菜单项、图标、分隔线、禁用状态
 */

import React, { useEffect, useRef } from 'react';

/**
 * 菜单项配置接口
 */
export interface ContextMenuItem {
  /** 菜单项文本（分隔线时可选） */
  label?: string;

  /** 图标（可选） */
  icon?: React.ReactNode;

  /** 点击回调（分隔线时可选） */
  onClick?: () => void;

  /** 是否禁用 */
  disabled?: boolean;

  /** 是否为危险操作（红色显示） */
  danger?: boolean;

  /** 是否为分隔线 */
  divider?: boolean;
}

/**
 * 右键菜单组件Props
 */
export interface ContextMenuProps {
  /** 菜单项列表 */
  items: ContextMenuItem[];

  /** 显示位置 */
  position: { x: number; y: number };

  /** 关闭回调 */
  onClose: () => void;

  /** 是否显示 */
  visible: boolean;
}

/**
 * 通用右键菜单组件
 *
 * 特性：
 * - 自动定位（避免超出屏幕边界）
 * - 点击外部自动关闭
 * - ESC键关闭
 * - 支持图标、禁用状态、危险操作标记
 * - TailwindCSS样式
 *
 * 使用示例：
 * ```tsx
 * const [menuState, setMenuState] = useState({ visible: false, x: 0, y: 0 });
 *
 * const handleContextMenu = (e: React.MouseEvent) => {
 *   e.preventDefault();
 *   setMenuState({ visible: true, x: e.clientX, y: e.clientY });
 * };
 *
 * const menuItems: ContextMenuItem[] = [
 *   { label: '打开', icon: <FolderIcon />, onClick: () => {} },
 *   { divider: true },
 *   { label: '删除', danger: true, onClick: () => {} }
 * ];
 *
 * <ContextMenu
 *   items={menuItems}
 *   position={{ x: menuState.x, y: menuState.y }}
 *   visible={menuState.visible}
 *   onClose={() => setMenuState({ ...menuState, visible: false })}
 * />
 * ```
 */
export const ContextMenu: React.FC<ContextMenuProps> = ({
  items,
  position,
  onClose,
  visible
}) => {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!visible) return;

    // 点击外部关闭
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    // ESC键关闭
    const handleEscKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    // 添加事件监听（延迟添加，避免立即触发）
    const timeoutId = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscKey);
    }, 0);

    return () => {
      clearTimeout(timeoutId); // ✅ 清理 timeout，防止内存泄漏
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscKey);
    };
  }, [visible, onClose]);

  // 自动调整菜单位置，避免超出屏幕
  useEffect(() => {
    if (!visible || !menuRef.current) return;

    const menu = menuRef.current;
    const rect = menu.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let adjustedX = position.x;
    let adjustedY = position.y;

    // 右侧超出
    if (rect.right > viewportWidth) {
      adjustedX = viewportWidth - rect.width - 10;
    }

    // 左侧超出
    if (adjustedX < 0) {
      adjustedX = 10;
    }

    // 底部超出
    if (rect.bottom > viewportHeight) {
      adjustedY = viewportHeight - rect.height - 10;
    }

    // 顶部超出
    if (adjustedY < 0) {
      adjustedY = 10;
    }

    menu.style.left = `${adjustedX}px`;
    menu.style.top = `${adjustedY}px`;
  }, [visible, position]);

  if (!visible) return null;

  return (
    <div
      ref={menuRef}
      className="fixed z-50 bg-white rounded-lg shadow-lg border border-gray-200 py-1 min-w-[160px]"
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`
      }}
    >
      {items.map((item, index) => {
        // 分隔线
        if (item.divider) {
          return (
            <div
              key={`divider-${index}`}
              className="my-1 border-t border-gray-200"
            />
          );
        }

        // 菜单项
        return (
          <button
            key={`item-${index}`}
            onClick={() => {
              if (!item.disabled && item.onClick) {
                item.onClick();
                onClose();
              }
            }}
            disabled={item.disabled}
            className={`
              w-full px-4 py-2 text-left text-sm flex items-center gap-2
              transition-colors duration-150
              ${item.disabled
                ? 'text-gray-400 cursor-not-allowed'
                : item.danger
                  ? 'text-red-600 hover:bg-red-50 active:bg-red-100 cursor-pointer'
                  : 'text-gray-700 hover:bg-gray-100 active:bg-gray-200 cursor-pointer'
              }
            `}
          >
            {item.icon && (
              <span className="flex-shrink-0 w-4 h-4">
                {item.icon}
              </span>
            )}
            <span className="flex-1">{item.label || ''}</span>
          </button>
        );
      })}
    </div>
  );
};

export default ContextMenu;
