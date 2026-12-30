"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  LogOut,
  Coins,
  Bell,
  Briefcase,
  Headset,
  CalendarDays,
  ClipboardList,
  CreditCard,
  FileText,
  House,
  IdCard,
  KeyRound,
  Megaphone,
  TrendingUp,
  Users,
  Wallet,
  LayoutGrid,
  Tag,
  Ticket,
  User,
  UserPlus,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { signOut } from "@/app/auth-actions";
import { getSide, type AppRole, type Tab } from "@/config/sides";

const icons: Record<string, LucideIcon> = {
  "pro:offers": Tag,
  "pro:board": LayoutGrid,
  "pro:tickets": Ticket,
  "pro:money": Coins,
  "pro:profile": User,
  "owner:home": House,
  "owner:request": Wrench,
  "owner:properties": Building2,
  "owner:tickets": Ticket,
  "owner:money": Coins,
  "owner:profile": User,
  "tenant:home": House,
  "tenant:repairs": Wrench,
  "tenant:updates": Bell,
  "tenant:payments": CreditCard,
  "tenant:documents": FileText,
  "agent:home": House,
  "agent:blocks": CalendarDays,
  "agent:showings": KeyRound,
  "agent:fees": Coins,
  "agent:profile": User,
  "team:jobs": Briefcase,
  "team:live": Headset,
  "team:tickets": Ticket,
  "team:today": ClipboardList,
  "team:updates": Megaphone,
  "team:showings": CalendarDays,
  "team:leads": UserPlus,
  "team:residents": Users,
  "team:money": Wallet,
  "team:team": IdCard,
  "team:marketing": TrendingUp,
};

/** How many things wait on each tab, by tab id. Zero or missing shows no number. */
export type TabBadges = Record<string, number>;

function TabBadge({ count }: { count?: number }) {
  if (!count) return null;
  return (
    <span className="flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-warn px-1 text-[11px] font-bold text-bg">
      {count > 99 ? "99+" : count}
      <span className="sr-only"> need a person</span>
    </span>
  );
}

/** Screens reached from a tab that has no path in common with it: the HBI Network lives under Request. */
const tabAliases: [string, string][] = [["/owner/network", "/owner/request"]];
const tabPath = (path: string) =>
  tabAliases.find(
    ([from]) => path === from || path.startsWith(`${from}/`),
  )?.[1] ?? path;

function useActive(role: AppRole) {
  const pathname = tabPath(usePathname());
  const side = getSide(role)!;
  // The longest matching tab path wins, so /pro/board is not also "Offers".
  const match = [...side.tabs]
    .sort((a, b) => b.href.length - a.href.length)
    .find((t) => pathname === t.href || pathname.startsWith(`${t.href}/`));
  return { side, activeId: match?.id };
}

/** Bottom tab bar (pro, owner, tenant), as in the prototype. */
export function BottomTabs({ role }: { role: AppRole }) {
  const { activeId } = useActive(role);
  return <BottomTabsView role={role} activeId={activeId} />;
}

/** The bar itself; also shown (with nothing highlighted) while the page address loads. */
export function BottomTabsView({
  role,
  activeId,
}: {
  role: AppRole;
  activeId?: string;
}) {
  const side = getSide(role)!;
  return (
    <nav
      aria-label={`${side.title} tabs`}
      className="sticky bottom-0 grid border-t border-accent/30 bg-bg/90 px-2 pt-1.5 pb-3.5 backdrop-blur-md"
      style={{
        gridTemplateColumns: `repeat(${side.tabs.length}, minmax(0, 1fr))`,
      }}
    >
      {side.tabs.map((t) => {
        const Icon = icons[`${role}:${t.id}`] ?? House;
        const on = t.id === activeId;
        return (
          <Link
            key={t.id}
            href={t.href}
            aria-current={on ? "page" : undefined}
            className={`flex h-14 flex-col items-center justify-center gap-0.5 text-xs font-bold ${
              on ? "text-accent" : "text-text-3"
            }`}
          >
            <Icon aria-hidden="true" size={22} strokeWidth={2} />
            {t.label}
            <span
              aria-hidden="true"
              className={`size-1 rounded-full ${on ? "bg-accent" : "bg-transparent"}`}
            />
          </Link>
        );
      })}
    </nav>
  );
}

/** Row of pill tabs at the top (HBI team Control center), as in the prototype. */
export function TopTabs({
  role,
  only,
  badges,
}: {
  role: AppRole;
  only?: string[];
  badges?: TabBadges;
}) {
  const { activeId } = useActive(role);
  return (
    <TopTabsView role={role} activeId={activeId} only={only} badges={badges} />
  );
}

/** `only` limits the pills to these tab ids (team roles); an empty list shows a blank bar while loading. */
export function TopTabsView({
  role,
  activeId,
  only,
  badges,
}: {
  role: AppRole;
  activeId?: string;
  only?: string[];
  badges?: TabBadges;
}) {
  const side = getSide(role)!;
  const tabs = only ? side.tabs.filter((t) => only.includes(t.id)) : side.tabs;
  return (
    <nav
      aria-label={`${side.title} tabs`}
      className={`grid min-h-14 gap-[5px] px-5 pb-3 ${tabs.length > 6 ? "overflow-x-auto [scrollbar-width:none]" : ""}`}
      style={{
        gridTemplateColumns: `repeat(${Math.max(tabs.length, 1)}, ${tabs.length > 6 ? "minmax(64px, 1fr)" : "minmax(0, 1fr)"})`,
      }}
    >
      {tabs.map((t) => {
        const on = t.id === activeId;
        return (
          <Link
            key={t.id}
            href={t.href}
            aria-current={on ? "page" : undefined}
            className={`flex h-11 items-center justify-center gap-1 rounded-full border text-[11px] font-bold ${
              on
                ? "border-accent bg-text text-bg"
                : "border-border bg-surface text-text"
            }`}
          >
            {t.label}
            <TabBadge count={badges?.[t.id]} />
          </Link>
        );
      })}
    </nav>
  );
}

/** Left menu on wide screens (tenant web portal, Control center). Hidden on phones. `only` limits it to these tab ids. */
export function SideMenu({
  role,
  tabs: all,
  only,
  badges,
  footer,
}: {
  role: AppRole;
  tabs: Tab[];
  only?: string[];
  badges?: TabBadges;
  /** Shown under the last menu item (the Owner menu puts Sign out here). */
  footer?: React.ReactNode;
}) {
  const tabs = only ? all.filter((t) => only.includes(t.id)) : all;
  const pathname = usePathname();
  const activeId = [...tabs]
    .sort((a, b) => b.href.length - a.href.length)
    .find((t) => pathname === t.href || pathname.startsWith(`${t.href}/`))?.id;
  return (
    <SideMenuView
      role={role}
      tabs={tabs}
      activeId={activeId}
      badges={badges}
      footer={footer}
    />
  );
}

export function SideMenuView({
  role,
  tabs,
  activeId,
  badges,
  footer,
}: {
  role: AppRole;
  tabs: Tab[];
  activeId?: string;
  badges?: TabBadges;
  footer?: React.ReactNode;
}) {
  return (
    <nav
      aria-label="Menu"
      className="sticky top-6 hidden w-[188px] shrink-0 flex-col gap-1 self-start lg:flex"
    >
      {tabs.map((t) => {
        const Icon = icons[`${role}:${t.id}`] ?? House;
        const on = t.id === activeId;
        return (
          <Link
            key={t.id}
            href={t.href}
            aria-current={on ? "page" : undefined}
            className={`flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold ${
              on ? "bg-surface text-text" : "text-text-2 hover:text-text"
            }`}
          >
            <Icon
              aria-hidden="true"
              size={19}
              strokeWidth={2}
              className={on ? "text-accent" : ""}
            />
            <span className="flex-1">{t.label}</span>
            <TabBadge count={badges?.[t.id]} />
          </Link>
        );
      })}
      <div className="mt-3 border-t border-border pt-3">
        {footer}
        <form action={signOut}>
          <button
            type="submit"
            className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-bold text-text-2 hover:text-text"
          >
            <LogOut aria-hidden size={19} strokeWidth={2} />
            Sign out
          </button>
        </form>
      </div>
    </nav>
  );
}
