import React from "react";
import { AccountantSalesRevenueView } from "@/features/accountant/AccountantSalesRevenueView";
import { AccountantShell } from "@/features/accountant/AccountantShell";

export default function AccountantSalesRevenueRoute() {
  return (
    <AccountantShell activeNav="sales-revenue" activeNavStyle="solid">
      <AccountantSalesRevenueView />
    </AccountantShell>
  );
}
