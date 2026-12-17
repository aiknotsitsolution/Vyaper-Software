
import { useEffect, useRef, useState } from "react";
import {
  Home,
  Users,
  ShoppingBag,
  Receipt,
  ShoppingCart,
  TrendingUp,
  Landmark,
  ChartNoAxesColumnIncreasing,
  RefreshCcw,
  Wrench,
  Settings,
  Award,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Plus,
  Search,
  X,
  CircleArrowDown,
  ArrowRight,
} from "lucide-react";
import { getPagePath } from "../routes";
import { useSelector } from "react-redux";
import { getActiveBusinessId } from "@/features/businesses/businessStorage";

const menuItems = [
  { name: "Home", icon: Home },
  {
    name: "Parties",
    icon: Users,
    children: ["Party details", "Whatsapp connect", "Vyapar network"],
  },
  { name: "Items", icon: ShoppingBag, add: true },
  {
    name: "Sale",
    icon: Receipt,
    children: [
      "Sale Invoices",
      "Estimate/Quotation",
      "Proforma Invoice",
      "Payment-In",
      "Sale Order",
      "Delivery Challan",
      "Sale Return/ Credit Note",
      "Vyaper POS",
    ],
  },
  {
    name: "Purchase & Expense",
    icon: ShoppingCart,
    children: [
      "Purchase Bills",
      "Payment-Out",
      "Expenses",
      "Purchase Order",
      "Purchase Return/Dr. Note",
    ],
  },
  {
    name: "Grow Your Business",
    icon: TrendingUp,
    children: [
      "Google Profile Manager",
      "Marketing Tools",
      "Whatsapp Marketing",
      "Online Store",
      "Smart Ads",
    
    ],
  },
  {
    name: "Cash & Bank",
    icon: Landmark,
     children: [
      "Bank Accounts",
      "Cash in Hand",
      "Cheques",
      "Loan Accounts",
      
    
    ],
  },
  { name: "Reports", icon: ChartNoAxesColumnIncreasing },
  {
    name: "Sync, Share & Backup",
    icon: RefreshCcw,
 children: [
      "Sync & Share",
      "Auto Backup",
      "Backup To Computer",
      "Backup To Drive",
      "Restore Backup",
      
    
    ],
  },
  {
    name: "Utilities",
    icon: Wrench,
    children: [
      "Import Items",
      "Set Up My Business",
      "Accountant Access",
      "Barcode Generator",
      "Update Items In Bulk",
      "Import From Tally",
      "Import Parties",
      "Track Your Salesmen",
      "Exports To Tally",
      "Export Items",
      "Verify My Data",
      "Recycle Bin",
      "Close Financial Year",
    ],
  },
  { name: "Settings", icon: Settings },
  { name: "Plans & Pricing", icon: Award },
];

const suggestedPages = [
  { label: "Sale Invoices", page: "Sale Invoices" },
  { label: "Party Details (Party listing page)", page: "Parties" },
  { label: "Item Details (Item Listing page)", page: "Items" },
  { label: "Settings", page: "Settings" },
  { label: "Sale Report", page: "Reports" },
  { label: "Home", page: "Home" },
  { label: "Whatsapp Connect", page: "Whatsapp connect", parent: "Parties" },
];

const searchablePages = [
  ...suggestedPages,
  ...menuItems.flatMap((item) => [
    { label: item.name, page: item.children?.[0] || item.name },
    ...(item.children || []).map((child) => ({
      label: child,
      page: child,
      parent: item.name,
    })),
  ]),
];

function matchesActivePage(active, page) {
  const path = getPagePath(page);
  return active === path || active.startsWith(`${path}/`);
}

function isMenuDefaultExpanded(item, active) {
  const activeChild = item.children?.some((child) => matchesActivePage(active, child));
  const expandedOnHome = active === "/" &&
    ["Purchase & Expense", "Grow Your Business"].includes(item.name);
  return Boolean(activeChild || expandedOnHome);
}

export default function Sidebar({ activePage, onNavigate, onClose, mobileNavOpen = false }) {
  const active = activePage || "Home";
  const businesses = useSelector((state) => state.businesses);
  const activeBusinessId = getActiveBusinessId();
  const activeBusiness = businesses.find((business) => business.id === activeBusinessId) || businesses[0];
  const [expandedMenus, setExpandedMenus] = useState(() => ({ active, groups: {} }));
  const expanded = expandedMenus.active === active ? expandedMenus.groups : {};
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const searchInputRef = useRef(null);
  useEffect(() => {
    const handleShortcut = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };

    document.addEventListener("keydown", handleShortcut);
    return () => document.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus();
  }, [searchOpen]);

  const toggleMenu = (name) => {
    const currentGroups = expandedMenus.active === active ? expandedMenus.groups : {};
    const menuItem = menuItems.find((item) => item.name === name);
    const defaultExpanded = menuItem ? isMenuDefaultExpanded(menuItem, active) : false;
    setExpandedMenus({
      active,
      groups: { ...currentGroups, [name]: !(currentGroups[name] ?? defaultExpanded) },
    });
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const matchingPages = searchablePages
    .filter((page, index, pages) =>
      pages.findIndex((candidate) =>
        candidate.label.toLowerCase() === page.label.toLowerCase(),
      ) === index,
    )
    .filter((page) =>
      !normalizedQuery ||
      `${page.label} ${page.page}`.toLowerCase().includes(normalizedQuery),
    )
    .slice(0, 20);

  const closeSearch = () => {
    setSearchOpen(false);
    setSearchQuery("");
    setHighlightedIndex(0);
  };

  const navigateToPage = (result) => {
    const destination = result.page;
    if (result.parent) {
      setExpandedMenus({
        active: getPagePath(destination),
        groups: { [result.parent]: true },
      });
    }
    onNavigate(destination);
    closeSearch();
  };

  return (
    <aside
      id="app-sidebar"
      className={`sidebar-scroll-area w-[275px] shrink-0 h-screen bg-[#141426] text-white flex flex-col font-roboto overflow-y-scroll overflow-x-hidden${mobileNavOpen ? " mobile-open" : ""}`}
    >

      <div className="mobile-sidebar-header">
        <span>Menu</span>
        <button type="button" aria-label="Close sidebar navigation" onClick={onClose}>
          <X size={19} />
        </button>
      </div>

      {/* Search */}
      <div className="px-5 pt-5 pb-5">
        <button
          className="w-full bg-[#292A4D] rounded-full px-4 py-3 text-left text-[12px] text-[#D6D7E9]"
          onClick={() => setSearchOpen(true)}
        >
          Open Anything (Ctrl+F)
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = matchesActivePage(active, item.name);
          const defaultExpanded = isMenuDefaultExpanded(item, active);
          const isExpanded = expanded[item.name] ?? defaultExpanded;

          return (
            <div key={item.name}>
              <div
                role="button"
                tabIndex={0}
                aria-expanded={item.children ? isExpanded : undefined}
                onClick={() => {
                  if (item.children) toggleMenu(item.name);
                  else onNavigate(item.name);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    if (item.children) toggleMenu(item.name);
                    else onNavigate(item.name);
                  }
                }}
                className={`relative flex items-center h-[51px] px-5 cursor-pointer
                transition-colors duration-150
                ${isActive ? "bg-[#292A4D]" : "hover:bg-[#22223B]"}`}
              >
                {isActive && (
                  <span className="absolute left-0 top-0 h-full w-[3px] bg-[#FF1744]" />
                )}

                <Icon size={22} strokeWidth={2.2} />

                <span className="ml-[18px] flex-1 text-[13px] font-medium whitespace-nowrap">
                  {item.name}
                </span>

                {item.children && (
                  isExpanded
                    ? <ChevronUp size={19} />
                    : <ChevronDown size={19} />
                )}

                {item.add && <Plus size={21} />}
              </div>

              {/* Submenu */}
              {item.children && isExpanded && (
                <div className="bg-[#101020] py-1">
                  {item.children.map((child, index) => {
                    const isChildActive = matchesActivePage(active, child);
                    return (
                      <div
                        key={`${item.name}-${index}`}
                        onClick={() => {
                          onNavigate(child);
                        }}
                        className={`relative pl-[60px] pr-5 py-3 text-[12px] cursor-pointer
                      hover:bg-[#292A4D]
                      ${isChildActive ? "bg-[#292A4D] text-white font-medium" : "text-gray-300"}`}
                      >
                        {isChildActive && (
                          <span className="absolute left-0 top-0 h-full w-[3px] bg-[#FF1744]" />
                        )}
                        <span className="flex w-full items-center justify-between gap-3">
                          {child}
                          {(
                            item.name === "Sale" ||
                            item.name === "Purchase & Expense" ||
                            item.name === "Cash & Bank"
                          ) && (
                            <Plus size={14} className="shrink-0 text-[#8FAEFF]" aria-hidden="true" />
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {searchOpen && (
        <div
          className="anything-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeSearch();
          }}
        >
          <section
            className="anything-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="anything-title"
          >
            <div className="anything-search-row">
              <label className="anything-search-box">
                <Search size={18} />
                <input
                  ref={searchInputRef}
                  type="search"
                  placeholder="Open anything like invoices, reports..."
                  aria-label="Search pages"
                  value={searchQuery}
                  onChange={(event) => {
                    setSearchQuery(event.target.value);
                    setHighlightedIndex(0);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      closeSearch();
                    } else if (event.key === "ArrowDown" && matchingPages.length) {
                      event.preventDefault();
                      setHighlightedIndex((index) => (index + 1) % matchingPages.length);
                    } else if (event.key === "ArrowUp" && matchingPages.length) {
                      event.preventDefault();
                      setHighlightedIndex((index) =>
                        (index - 1 + matchingPages.length) % matchingPages.length,
                      );
                    } else if (event.key === "Enter" && matchingPages[highlightedIndex]) {
                      navigateToPage(matchingPages[highlightedIndex]);
                    }
                  }}
                />
              </label>
              <span className="anything-divider" />
              <button
                className="anything-close"
                type="button"
                aria-label="Close search"
                onClick={closeSearch}
              >
                <X size={21} />
              </button>
            </div>
            <h2 id="anything-title" className="anything-title">Suggested Pages</h2>
            <div className="anything-results" role="listbox" aria-label="Pages">
              {matchingPages.map((result, index) => (
                <button
                  key={`${result.page}-${result.label}`}
                  className={`anything-result${highlightedIndex === index ? " highlighted" : ""}`}
                  role="option"
                  aria-selected={highlightedIndex === index}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  onClick={() => navigateToPage(result)}
                >
                  {result.label}
                </button>
              ))}
              {matchingPages.length === 0 && (
                <p className="anything-empty">No matching pages found.</p>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Free Trial Card */}
      <div className="mx-[10px] mb-[18px] rounded-[12px] border border-[#FFE1A9] overflow-hidden bg-[#FFF0D3]">

        <div className="p-[15px]">
          <h3 className="text-[13px] font-bold text-[#202448]">
            5 days Free Trial left
          </h3>

          <div className="w-full h-[10px] bg-white rounded-full mt-[12px] overflow-hidden">
            <div className="w-[28%] h-full bg-[#FF8A00] rounded-full" />
          </div>
        </div>

        <div className="border-t border-[#D6C6A6] bg-[#292A4D] px-[14px] py-[13px] flex items-center gap-2">
          <CircleArrowDown
            size={25}
            className="text-[#FFBD35]"
          />

          <span className="flex-1 text-[#FFCE69] font-bold text-[13px] whitespace-nowrap">
            Get Vyapar Premium
          </span>

          <ArrowRight size={22} className="text-[#FFCE69]" />
        </div>
      </div>

      {/* Company Footer */}
      <button
        type="button"
        onClick={() => onNavigate("Edit Profile")}
        aria-label={`Edit business profile${activeBusiness?.name ? ` for ${activeBusiness.name}` : ""}`}
        className="mx-[10px] mb-2 w-[calc(100%-20px)] bg-[#292A4D] rounded-xl px-3 py-3 flex items-center gap-3 cursor-pointer hover:bg-[#34365D] text-left"
      >
        <div className="w-7 h-7 bg-white rounded-full flex items-center justify-center">
          <Plus size={20} className="text-blue-500" />
        </div>

        <span className="flex-1 text-[13px]">
          {activeBusiness?.name || "Edit Business Profile"}
        </span>

        <ChevronRight size={20} />
      </button>

    </aside>
  );
}
