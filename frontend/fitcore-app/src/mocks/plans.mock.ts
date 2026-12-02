export const mockPlans = [
  { id: 'PKG-001', code: 'PREMIUM-12', name: 'Premium 12 Tháng', price: 12000000, durationDays: 365, status: 'ACTIVE', activeMembers: 47,
    benefits: [{ type: 'PT_SESSION', qty: 12 }, { type: 'GROUP_CLASS', qty: 20 }, { type: 'BODY_METRICS', qty: 4 }, { type: 'GYM_ACCESS', qty: 365 }] },
  { id: 'PKG-002', code: 'GOLD-6', name: 'Gold 6 Tháng', price: 7000000, durationDays: 180, status: 'ACTIVE', activeMembers: 38,
    benefits: [{ type: 'PT_SESSION', qty: 6 }, { type: 'GROUP_CLASS', qty: 10 }, { type: 'GYM_ACCESS', qty: 180 }] },
  { id: 'PKG-003', code: 'SILVER-3', name: 'Silver 3 Tháng', price: 3500000, durationDays: 90, status: 'ACTIVE', activeMembers: 24,
    benefits: [{ type: 'GYM_ACCESS', qty: 90 }] },
  { id: 'PKG-004', code: 'PT-COMBO', name: 'PT Combo 10 buổi', price: 4500000, durationDays: 90, status: 'ACTIVE', activeMembers: 15,
    benefits: [{ type: 'PT_SESSION', qty: 10 }] },
  { id: 'PKG-005', code: 'CLASS-20', name: 'Class Pack 20 lượt', price: 2000000, durationDays: 180, status: 'ACTIVE', activeMembers: 12,
    benefits: [{ type: 'GROUP_CLASS', qty: 20 }] },
  { id: 'PKG-006', code: 'ELITE-12', name: 'Elite 12 Tháng', price: 18000000, durationDays: 365, status: 'ACTIVE', activeMembers: 8,
    benefits: [{ type: 'PT_SESSION', qty: 24 }, { type: 'GROUP_CLASS', qty: 40 }, { type: 'BODY_METRICS', qty: 8 }, { type: 'GYM_ACCESS', qty: 365 }, { type: 'GUEST_PASS', qty: 4 }] },
];
