"use client";

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  DownOutlined,
  ShoppingOutlined,
  AppstoreOutlined,
  DashboardOutlined,
  PictureOutlined,
  VideoCameraOutlined,
  MenuOutlined,
  SettingOutlined,
  UserOutlined,
  LogoutOutlined,
  InfoCircleOutlined,
  BookOutlined,
  NotificationOutlined,
  HomeOutlined,
  MailOutlined,
  FolderOpenOutlined,
  LineChartOutlined,
  GlobalOutlined,
  FileSearchOutlined,
  RobotOutlined,
  ApiOutlined,
  CodeOutlined,
  TeamOutlined,
  ScheduleOutlined,
} from '@ant-design/icons';
import { Button, Layout, Menu, ConfigProvider, Avatar, Dropdown, App, Tag } from 'antd';
import type { MenuProps } from 'antd';
import viVN from 'antd/locale/vi_VN';
import 'dayjs/locale/vi';
import dayjs from 'dayjs';
import { usePathname, useRouter } from 'next/navigation';
import { AdminLoadingProvider } from '@/lib/AdminLoadingContext';
import { AdminRole } from '@/types/seo';

dayjs.locale('vi');

const { Header, Sider, Content } = Layout;

interface CurrentAdminUser {
  id: string;
  username: string;
  email: string;
  name: string;
  role: AdminRole;
}

const SIDEBAR_SECTIONS_STORAGE_KEY = 'admin_sidebar_collapsed_sections';

interface MenuSectionItem {
  key: string;
  icon: React.ReactNode;
  label: string;
}

interface MenuSectionConfig {
  key: string;
  label: string;
  items: MenuSectionItem[];
}

function isItemActive(itemKey: string, pathname: string): boolean {
  return pathname === itemKey || (itemKey !== '/admin' && pathname.startsWith(`${itemKey}/`));
}

function SectionLabel({
  label,
  collapsed,
  sectionCollapsed,
  hasActiveItem,
  onToggle,
}: {
  label: string;
  collapsed: boolean;
  sectionCollapsed: boolean;
  hasActiveItem: boolean;
  onToggle: () => void;
}) {
  if (collapsed) {
    return (
      <div className="mx-auto my-2 w-6 border-t" style={{ borderColor: 'rgba(255,255,255,0.14)' }} />
    );
  }
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={!sectionCollapsed}
      title={sectionCollapsed ? `Mở rộng ${label}` : `Thu gọn ${label}`}
      className="group w-full flex items-center gap-2 px-5 pt-5 pb-1.5 text-left cursor-pointer bg-transparent border-0 outline-none"
    >
      <span
        className="transition-colors"
        style={{
          fontSize: 10,
          fontWeight: 700,
          letterSpacing: '0.14em',
          color: sectionCollapsed && hasActiveItem ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.52)',
          textTransform: 'uppercase',
          whiteSpace: 'nowrap',
        }}
      >
        {label}
      </span>
      {sectionCollapsed && hasActiveItem && (
        <span
          style={{
            width: 6,
            height: 6,
            borderRadius: '50%',
            background: '#d9531f',
            flexShrink: 0,
          }}
        />
      )}
      <div className="flex-1 border-t mt-px" style={{ borderColor: 'rgba(255,255,255,0.12)' }} />
      <DownOutlined
        style={{
          fontSize: 9,
          color: 'rgba(255,255,255,0.48)',
          transform: sectionCollapsed ? 'rotate(-90deg)' : 'rotate(0deg)',
          transition: 'transform 0.2s cubic-bezier(0.4, 0, 0.2, 1), color 0.15s',
          flexShrink: 0,
        }}
      />
    </button>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [currentUser, setCurrentUser] = useState<CurrentAdminUser | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const hasLoadedSectionsRef = useRef(false);
  const prevPathnameRef = useRef(pathname);

  useEffect(() => {
    let active = true;
    const checkAuth = async () => {
      try {
        const sessionToken = localStorage.getItem('admin_session');
        const res = await fetch('/api/admin/auth/me', {
          credentials: 'same-origin',
          headers: sessionToken ? { 'x-admin-session': sessionToken } : {},
        });
        if (!active) return;

        if (res.ok) {
          const data = await res.json();
          if (!active) return;
          if (data?.user) {
            setCurrentUser(data.user);
            localStorage.setItem('admin_user', JSON.stringify(data.user));
            setIsAuthChecking(false);
            return;
          }
        }

        const token = localStorage.getItem('admin_token');
        if (token && token === process.env.NEXT_PUBLIC_ACCESS_TOKEN_SECRET) {
          const fallbackUser: CurrentAdminUser = {
            id: 'legacy-admin',
            username: 'admin',
            email: 'admin@binovet.com.vn',
            name: 'Admin',
            role: 'SuperAdmin',
          };
          setCurrentUser(fallbackUser);
          setIsAuthChecking(false);
          return;
        }

        localStorage.removeItem('admin_token');
        localStorage.removeItem('admin_session');
        localStorage.removeItem('admin_user');
        router.push('/admin/login');
      } catch {
        if (!active) return;
        router.push('/admin/login');
      }
    };

    checkAuth();
    return () => {
      active = false;
    };
  }, [router, pathname]);

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/auth/logout', { method: 'POST', credentials: 'same-origin' });
    } catch {
      // ignore
    }
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_session');
    localStorage.removeItem('admin_user');
    router.push('/admin/login');
  };

  const role: AdminRole = currentUser?.role || 'SuperAdmin';
  const isSuperAdmin = true;

  const menuSections: MenuSectionConfig[] = useMemo(
    () => [
      {
        key: 'dashboard',
        label: 'Dashboard',
        items: [
          { key: '/admin', icon: <DashboardOutlined />, label: 'Tổng quan' },
        ],
      },
      {
        key: 'content',
        label: 'Nội dung',
        items: [
          { key: '/admin/products', icon: <ShoppingOutlined />, label: 'Sản phẩm' },
          { key: '/admin/categories', icon: <AppstoreOutlined />, label: 'Danh mục' },
          { key: '/admin/handbooks', icon: <BookOutlined />, label: 'Cẩm nang chăn nuôi' },
          { key: '/admin/news', icon: <NotificationOutlined />, label: 'Tin tức' },
        ],
      },
      {
        key: 'interaction',
        label: 'Tương tác',
        items: [
          { key: '/admin/contact-requests', icon: <MailOutlined />, label: 'Yêu cầu liên hệ' },
        ],
      },
      {
        key: 'seo',
        label: 'Phân hệ SEO & AI',
        items: [
          { key: '/admin/seo', icon: <LineChartOutlined />, label: 'Tổng quan SEO' },
          { key: '/admin/seo/pages', icon: <GlobalOutlined />, label: 'SEO Website & Danh mục' },
          { key: '/admin/seo/articles', icon: <FileSearchOutlined />, label: 'Bài viết chuẩn SEO' },
          { key: '/admin/seo/auto-articles', icon: <ScheduleOutlined />, label: 'Tự động & Lên lịch bài' },
          { key: '/admin/seo/ai-assistant', icon: <RobotOutlined />, label: 'AI SEO Studio' },
          { key: '/admin/seo/technical', icon: <CodeOutlined />, label: 'Sitemap, Robots & Schema' },
          { key: '/admin/seo/settings', icon: <ApiOutlined />, label: 'Cấu hình AI (Groq/OR)' },
        ],
      },
      {
        key: 'system',
        label: 'Hệ thống',
        items: [
          { key: '/admin/banners', icon: <PictureOutlined />, label: 'Banner / Slider' },
          { key: '/admin/media-gallery', icon: <VideoCameraOutlined />, label: 'Video & Hình ảnh' },
          { key: '/admin/catalogue', icon: <FolderOpenOutlined />, label: 'Catalogue & Tài liệu' },
          { key: '/admin/menus', icon: <MenuOutlined />, label: 'Quản lý Menu' },
          { key: '/admin/settings', icon: <SettingOutlined />, label: 'Thông tin chung' },
          { key: '/admin/about', icon: <InfoCircleOutlined />, label: 'Trang Giới thiệu' },
          ...(isSuperAdmin ? [{ key: '/admin/users', icon: <TeamOutlined />, label: 'Tài khoản & Phân quyền' }] : []),
        ],
      },
    ],
    [isSuperAdmin],
  );

  useEffect(() => {
    const activeSection = menuSections.find((section) =>
      section.items.some((item) => isItemActive(item.key, pathname)),
    );

    if (!hasLoadedSectionsRef.current) {
      hasLoadedSectionsRef.current = true;
      let stored: Record<string, boolean> = {};
      try {
        const raw = localStorage.getItem(SIDEBAR_SECTIONS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            stored = parsed;
          }
        }
      } catch {
        // ignore invalid storage
      }
      if (activeSection && stored[activeSection.key]) {
        stored = { ...stored, [activeSection.key]: false };
        try {
          localStorage.setItem(SIDEBAR_SECTIONS_STORAGE_KEY, JSON.stringify(stored));
        } catch {
          // ignore
        }
      }
      if (Object.keys(stored).length > 0) {
        queueMicrotask(() => setCollapsedSections(stored));
      }
      prevPathnameRef.current = pathname;
      return;
    }

    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      if (activeSection) {
        queueMicrotask(() => {
          setCollapsedSections((prev) => {
            if (!prev[activeSection.key]) return prev;
            const next = { ...prev, [activeSection.key]: false };
            try {
              localStorage.setItem(SIDEBAR_SECTIONS_STORAGE_KEY, JSON.stringify(next));
            } catch {
              // ignore
            }
            return next;
          });
        });
      }
    }
  }, [pathname, menuSections]);

  const toggleSection = (sectionKey: string) => {
    setCollapsedSections((prev) => {
      const next = { ...prev, [sectionKey]: !prev[sectionKey] };
      try {
        localStorage.setItem(SIDEBAR_SECTIONS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const userMenuItems: MenuProps['items'] = [
    { key: 'logout', label: 'Đăng xuất', icon: <LogoutOutlined />, danger: true },
  ];

  const handleMenuClick = (e: { key: string }) => {
    if (e.key === 'logout') {
      handleLogout();
    } else {
      router.push(e.key);
    }
  };

  if (isAuthChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f6f4ef]">
        <div className="text-primary font-semibold">Đang kiểm tra quyền truy cập...</div>
      </div>
    );
  }

  const roleBadgeColor = 'blue';
  const roleDisplayName = 'Quản trị viên (Toàn quyền)';

  return (
    <ConfigProvider
      locale={viVN}
      theme={{
        token: {
          colorPrimary: '#0a4d8c',
          colorInfo: '#0a4d8c',
          colorLink: '#0a4d8c',
          colorLinkHover: '#072e57',
          borderRadius: 10,
          fontFamily: "var(--font-be-vietnam), 'Be Vietnam Pro', system-ui, sans-serif",
          colorBgBase: '#ffffff',
          colorTextHeading: '#0c2236',
          colorText: '#33414f',
          colorTextSecondary: '#4a5a6a',
          colorBorderSecondary: '#eef1f5',
          controlHeight: 40,
        },
        components: {
          Menu: {
            itemSelectedBg: '#eaf1f9',
            itemSelectedColor: '#0a4d8c',
            itemHoverBg: 'rgba(10,77,140,0.05)',
            itemHoverColor: '#0a4d8c',
            itemColor: '#5a6b7a',
            itemHeight: 42,
            itemMarginInline: 8,
            itemBorderRadius: 10,
            itemPaddingInline: 12,
            iconSize: 16,
            fontSize: 13.5,
          },
          Layout: {
            headerBg: '#ffffff',
            headerHeight: 64,
            bodyBg: '#f6f4ef',
            siderBg: '#0a4d8c',
          },
          Button: {
            borderRadius: 10,
            controlHeight: 40,
            fontWeight: 600,
            primaryShadow: '0 2px 8px rgba(10,77,140,0.18)',
          },
          Card: {
            borderRadiusLG: 16,
            boxShadow: '0 1px 2px rgba(12,34,54,0.04), 0 8px 24px rgba(12,34,54,0.05)',
            colorBorderSecondary: '#eef1f5',
          },
          Table: {
            headerBg: '#f3f6fb',
            headerColor: '#072e57',
            headerSplitColor: 'transparent',
            borderColor: '#eef1f5',
            rowHoverBg: '#f7f9fc',
            headerBorderRadius: 12,
            cellPaddingBlock: 14,
          },
          Input: {
            borderRadius: 10,
            controlHeight: 40,
            activeBorderColor: '#0a4d8c',
            hoverBorderColor: '#0a4d8c',
            activeShadow: '0 0 0 2px rgba(10,77,140,0.10)',
          },
          Select: {
            borderRadius: 10,
            controlHeight: 40,
            optionSelectedBg: '#eaf1f9',
            optionSelectedColor: '#0a4d8c',
          },
          DatePicker: {
            borderRadius: 10,
            controlHeight: 40,
            activeBorderColor: '#0a4d8c',
            hoverBorderColor: '#0a4d8c',
          },
          Tabs: {
            inkBarColor: '#0a4d8c',
            itemSelectedColor: '#0a4d8c',
            itemHoverColor: '#0a4d8c',
            itemActiveColor: '#0a4d8c',
            titleFontSize: 14,
          },
          Tag: {
            borderRadiusSM: 8,
          },
          Modal: {
            borderRadiusLG: 16,
            titleFontSize: 17,
          },
          Pagination: {
            borderRadius: 10,
            itemActiveBg: '#0a4d8c',
          },
          Segmented: {
            borderRadius: 10,
            itemSelectedBg: '#ffffff',
            itemSelectedColor: '#0a4d8c',
            trackBg: '#eef1f5',
          },
          Tooltip: {
            colorBgSpotlight: '#06243f',
            borderRadius: 8,
          },
        },
      }}
    >
      <AdminLoadingProvider>
        <App>
          <Layout hasSider className="min-h-screen" style={{ background: '#f6f4ef' }}>
            <Sider
              trigger={null}
              collapsible
              collapsed={collapsed}
              theme="light"
              width={256}
              collapsedWidth={68}
              className="admin-sider"
              style={{
                overflow: 'hidden',
                height: '100vh',
                position: 'sticky',
                top: 0,
                left: 0,
                alignSelf: 'flex-start',
                zIndex: 20,
                background: 'linear-gradient(180deg, #0a4d8c 0%, #083f73 52%, #072e57 100%)',
                borderRight: '1px solid rgba(255,255,255,0.06)',
                boxShadow: '1px 0 24px rgba(7,46,87,0.28)',
                transition: 'width 0.2s cubic-bezier(0.4,0,0.2,1)',
              }}
            >
              <div
                style={{
                  height: 64,
                  flexShrink: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: collapsed ? 'center' : 'flex-start',
                  padding: collapsed ? '0' : '0 20px',
                  borderBottom: '1px solid rgba(255,255,255,0.1)',
                  gap: 10,
                  transition: 'all 0.2s',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    position: 'relative',
                    minWidth: 34,
                    height: 34,
                    borderRadius: 10,
                    background: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 4px 14px rgba(0,0,0,0.22)',
                  }}
                >
                  <span style={{ color: '#0a4d8c', fontWeight: 800, fontSize: 16, letterSpacing: '-0.5px' }}>B</span>
                  <span
                    style={{
                      position: 'absolute',
                      top: 5,
                      right: 5,
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      background: '#d9531f',
                    }}
                  />
                </div>

                {!collapsed && (
                  <div style={{ overflow: 'hidden' }}>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: 14,
                        letterSpacing: '-0.1px',
                        color: '#ffffff',
                        lineHeight: 1.15,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      BINOVET
                    </div>
                    <div
                      style={{
                        fontSize: 10,
                        fontWeight: 600,
                        color: 'rgba(255,255,255,0.6)',
                        letterSpacing: '0.1em',
                        textTransform: 'uppercase',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Admin Panel
                    </div>
                  </div>
                )}
              </div>

              <div className="admin-sider-scroll" style={{ padding: '8px 0 16px', flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden' }}>
                <ConfigProvider
                  theme={{
                    components: {
                      Menu: {
                        itemBg: 'transparent',
                        subMenuItemBg: 'transparent',
                        itemColor: 'rgba(255,255,255,0.74)',
                        itemHoverColor: '#ffffff',
                        itemHoverBg: 'rgba(255,255,255,0.08)',
                        itemSelectedColor: '#ffffff',
                        itemSelectedBg: 'rgba(255,255,255,0.14)',
                        itemActiveBg: 'rgba(255,255,255,0.10)',
                        itemHeight: 42,
                        itemMarginInline: 10,
                        itemBorderRadius: 10,
                        itemPaddingInline: 14,
                        iconSize: 16,
                        fontSize: 13.5,
                      },
                    },
                  }}
                >
                  {menuSections.map((section) => {
                    const isSectionCollapsed = Boolean(collapsedSections[section.key]);
                    const isHidden = !collapsed && isSectionCollapsed;
                    const hasActiveItem = section.items.some((item) => isItemActive(item.key, pathname));

                    return (
                      <div key={section.key}>
                        <SectionLabel
                          label={section.label}
                          collapsed={collapsed}
                          sectionCollapsed={isSectionCollapsed}
                          hasActiveItem={hasActiveItem}
                          onToggle={() => toggleSection(section.key)}
                        />
                        <div
                          aria-hidden={isHidden}
                          style={{
                            display: 'grid',
                            gridTemplateRows: isHidden ? '0fr' : '1fr',
                            opacity: isHidden ? 0 : 1,
                            visibility: isHidden ? 'hidden' : 'visible',
                            transition:
                              'grid-template-rows 0.22s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.18s ease, visibility 0.22s',
                          }}
                        >
                          <div style={{ overflow: 'hidden' }}>
                            <Menu
                              mode="inline"
                              className="admin-sider-menu"
                              selectedKeys={[pathname]}
                              items={section.items as MenuProps['items']}
                              onClick={handleMenuClick}
                              inlineIndent={12}
                              style={{ border: 'none', background: 'transparent' }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </ConfigProvider>
              </div>

              <div
                style={{
                  flexShrink: 0,
                  borderTop: '1px solid rgba(255,255,255,0.1)',
                  padding: collapsed ? '12px 10px 16px' : '14px 14px 18px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <button
                  type="button"
                  onClick={() => window.open('/', '_blank')}
                  title="Về trang chủ"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: collapsed ? 'center' : 'flex-start',
                    gap: 10,
                    width: '100%',
                    height: 40,
                    padding: collapsed ? 0 : '0 14px',
                    borderRadius: 10,
                    border: '1px solid rgba(255,255,255,0.16)',
                    background: 'rgba(255,255,255,0.04)',
                    color: 'rgba(255,255,255,0.82)',
                    fontSize: 13.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                    transition: 'background 0.15s, color 0.15s, border-color 0.15s',
                  }}
                >
                  <HomeOutlined style={{ fontSize: 16 }} />
                  {!collapsed && <span>Về trang chủ</span>}
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                  title="Đăng xuất"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 10,
                    width: '100%',
                    height: 40,
                    padding: collapsed ? 0 : '0 14px',
                    borderRadius: 10,
                    border: 'none',
                    background: '#ffffff',
                    color: '#c0461a',
                    fontSize: 13.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.18)',
                    transition: 'background 0.15s, color 0.15s',
                  }}
                >
                  <LogoutOutlined style={{ fontSize: 16 }} />
                  {!collapsed && <span>Đăng xuất</span>}
                </button>
              </div>
            </Sider>

            <Layout style={{ background: '#f6f4ef', minHeight: '100vh', minWidth: 0 }}>
              <Header
                style={{
                  padding: '0 24px',
                  background: '#ffffff',
                  borderBottom: '1px solid #eef1f5',
                  position: 'sticky',
                  top: 0,
                  zIndex: 15,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  boxShadow: '0 1px 3px rgba(12,34,54,0.04)',
                  overflow: 'hidden',
                }}
              >
                <div className="flex items-center gap-3">
                  <Button
                    type="text"
                    icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                    onClick={() => setCollapsed(!collapsed)}
                    style={{
                      width: 38,
                      height: 38,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: 10,
                      color: '#5a6b7a',
                      fontSize: 16,
                    }}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                  <Tag color={roleBadgeColor} className="m-0 font-semibold hidden sm:inline-flex">
                    {role}
                  </Tag>
                  <Dropdown
                    menu={{ items: userMenuItems, onClick: handleMenuClick }}
                    placement="bottomRight"
                    arrow={false}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        cursor: 'pointer',
                        padding: '5px 10px 5px 5px',
                        borderRadius: 10,
                        transition: 'background 0.15s',
                        border: '1px solid transparent',
                      }}
                    >
                      <Avatar
                        size={32}
                        style={{
                          backgroundColor: '#0a4d8c',
                          boxShadow: '0 2px 8px rgba(10,77,140,0.22)',
                        }}
                        icon={<UserOutlined />}
                      />
                      <div className="hidden lg:block" style={{ lineHeight: 'normal' }}>
                        <div style={{ fontSize: 12.5, fontWeight: 700, color: '#0c2236', lineHeight: 1.2 }}>
                          {currentUser?.name || 'Admin'}
                        </div>
                        <div style={{ fontSize: 11, color: '#94a3b8', fontWeight: 500 }}>
                          {roleDisplayName}
                        </div>
                      </div>
                    </div>
                  </Dropdown>
                </div>
              </Header>

              <Content
                style={{
                  padding: 24,
                  paddingBottom: 24,
                  minHeight: 280,
                  background: '#f6f4ef',
                  flex: 'auto',
                }}
              >
                <div style={{ maxWidth: 1600, margin: '0 auto' }}>
                  {children}
                </div>
              </Content>
            </Layout>
          </Layout>
        </App>
      </AdminLoadingProvider>
    </ConfigProvider>
  );
}
