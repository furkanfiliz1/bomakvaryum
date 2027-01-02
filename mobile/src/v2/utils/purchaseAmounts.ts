import type { Purchase, PurchaseItem } from '../types/purchase';
import type { PurchasePayment } from '../types/purchasePayment';

const cents = (amount: number) => Math.round((Number(amount) || 0) * 100);

export const purchaseLineTotal = (quantity: number, unitPrice: number) => cents(quantity * unitPrice) / 100;

export function purchaseTotals(items: Pick<PurchaseItem, 'lineTotal'>[], travelCost: number) {
  const subtotal = items.reduce((sum, item) => sum + cents(item.lineTotal), 0);
  return {
    grossTotal: subtotal / 100,
    totalCostWithShipping: (subtotal + cents(travelCost)) / 100,
  };
}

export function purchasesWithBalance(purchases: Purchase[], payments: PurchasePayment[]) {
  const paidByPurchase = new Map<string, number>();
  for (const payment of payments)
    paidByPurchase.set(payment.purchaseId, (paidByPurchase.get(payment.purchaseId) || 0) + cents(payment.paidAmount));
  return purchases.map((purchase) => {
    const paid = paidByPurchase.get(purchase.id || '') || 0;
    return {
      ...purchase,
      totalPaid: paid / 100,
      remainingAmount: Math.max(0, cents(purchase.totalCostWithShipping) - paid) / 100,
    };
  });
}
