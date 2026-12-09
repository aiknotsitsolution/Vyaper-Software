
import { useState } from "react";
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
  ChevronRight,
  Plus,
  CircleArrowDown,
  ArrowRight,
} from "lucide-react";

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
      "Sale Invoice",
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

export default function Sidebar({ onNavigate }) {
  const [active, setActive] = useState("Home");
  const [expanded, setExpanded] = useState({});

  const toggleMenu = (name) => {
    setExpanded((prev) => ({
      ...prev,
      [name]: !prev[name],
    }));
  };

  return (
    <aside className="w-[290px] h-screen bg-[#141426] text-white flex flex-col font-roboto overflow-y-auto">

      {/* Search */}
      <div className="px-5 pt-5 pb-5">
        <button className="w-full bg-[#292A4D] rounded-full px-4 py-3 text-left text-sm text-[#D6D7E9]">
          Open Anything (Ctrl+F)
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.name;
          const isExpanded = expanded[item.name];

          return (
            <div key={item.name}>
              <div
                onClick={() => {
                  setActive(item.name);
                  onNavigate(item.name);
                  if (item.children) toggleMenu(item.name);
                }}
                className={`relative flex items-center h-[51px] px-5 cursor-pointer
                transition-colors duration-150
                ${isActive ? "bg-[#292A4D]" : "hover:bg-[#22223B]"}`}
              >
                {isActive && (
                  <span className="absolute left-0 top-0 h-full w-[3px] bg-[#FF1744]" />
                )}

                <Icon size={22} strokeWidth={2.2} />

                <span className="ml-[18px] flex-1 text-[16px] font-medium whitespace-nowrap">
                  {item.name}
                </span>

                {item.children && (
                  isExpanded
                    ? <ChevronDown size={19} />
                    : <ChevronDown size={19} />
                )}

                {item.add && <Plus size={21} />}
              </div>

              {/* Submenu */}
              {item.children && isExpanded && (
                <div className="bg-[#101020] py-1">
                  {item.children.map((child, index) => (
                    <div
                      key={`${item.name}-${index}`}
                      onClick={() => {
                        setActive(child);
                        onNavigate(child);
                      }}
                      className={`pl-[60px] pr-5 py-3 text-sm cursor-pointer
                      hover:bg-[#292A4D]
                      ${active === child ? "text-[#FFB547]" : "text-gray-300"}`}
                    >
                      <span className="flex w-full items-center justify-between gap-3">
                        {child}
                        {(
                          item.name === "Sale" ||
                          item.name === "Purchase & Expense" ||
                          item.name === "Grow Your Business" ||
                          item.name === "Cash & Bank"
                        ) && (
                          <Plus size={14} className="shrink-0 text-[#8FAEFF]" aria-hidden="true" />
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Free Trial Card */}
      <div className="mx-[10px] mb-[18px] rounded-[12px] border border-[#FFE1A9] overflow-hidden bg-[#FFF0D3]">

        <div className="p-[15px]">
          <h3 className="text-[16px] font-bold text-[#202448]">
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

          <span className="flex-1 text-[#FFCE69] font-bold text-[16px] whitespace-nowrap">
            Get Vyapar Premium
          </span>

          <ArrowRight size={22} className="text-[#FFCE69]" />
        </div>
      </div>

      {/* Company Footer */}
      <div className="mx-[10px] mb-2 bg-[#292A4D] rounded-xl px-3 py-3 flex items-center gap-3 cursor-pointer hover:bg-[#34365D]">
        <div className="w-7 h-7 bg-white rounded-full flex items-center justify-center">
          <Plus size={20} className="text-blue-500" />
        </div>

        <span className="flex-1 text-[16px]">
          Aditya Software
        </span>

        <ChevronRight size={20} />
      </div>

    </aside>
  );
}
