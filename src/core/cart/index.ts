import type { ModuleSlug } from "@/core/types/module";

export interface CartModuleItem {
  moduleId: string;
  slug: ModuleSlug;
  name: string;
  price: number;
}

export function calculateCartTotal(items: readonly Pick<CartModuleItem, "price">[]): number {
  return items.reduce((total, item) => total + Math.max(0, item.price), 0);
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}
