import {
  LayoutDashboard,
  TrendingUp,
  BarChart3,
  ClipboardList,
  Shield,
  Settings,
  Users,
  Briefcase,
  LineChart,
  Building2,
  ArrowLeftRight,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import { BuysideRole } from "@/types/auth";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
  /**
   * Role slugs that can see this nav item.
   * Omit to show to all authenticated users.
   * Superadmin always sees all items regardless of this list.
   */
  roles?: BuysideRole[];
}

interface NavGroup {
  label?: string;
  items: NavItem[];
}

export const navigationConfig: NavGroup[] = [
  {
    items: [
      {
        label: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    label: "Investment",
    items: [
      {
        label: "Buyside",
        href: "/dashboard/buyside",
        icon: LineChart,
      },
      {
        label: "Funds",
        href: "/dashboard/funds",
        icon: Briefcase,
      },
      {
        label: "Portfolio",
        href: "/dashboard/portfolio",
        icon: BarChart3,
      },
      {
        label: "Orders",
        href: "/dashboard/orders",
        icon: ClipboardList,
        badge: "38",
      },
      {
        label: "FX Orders",
        href: "/dashboard/fx-orders",
        icon: ArrowLeftRight,
      },
    ],
  },
  {
    label: "Operations",
    items: [
      {
        label: "Compliance",
        href: "/dashboard/compliance",
        icon: Shield,
      },
      {
        label: "Operations",
        href: "/dashboard/operations",
        icon: TrendingUp,
      },
      {
        label: "Back Office",
        href: "/dashboard/back-office",
        icon: Building2,
        roles: [BuysideRole.MASTER, BuysideRole.OPERATIONS],
      },
    ],
  },
  {
    label: "Admin",
    items: [
      {
        label: "Fund Management",
        href: "/dashboard/funds/manage",
        icon: SlidersHorizontal,
        roles: [BuysideRole.MASTER, BuysideRole.OPERATIONS],
      },
      {
        label: "Settings",
        href: "/dashboard/settings",
        icon: Settings,
      },
      {
        label: "Users & Roles",
        href: "/dashboard/settings/users",
        icon: Users,
        roles: [BuysideRole.MASTER],
      },
    ],
  },
];
