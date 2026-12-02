// Compatibility wrapper. Production data now comes only from the backend API.
export {
  fetchAllEntitlementLedger,
  fetchEntitlementDetail,
  fetchEntitlementLedger as fetchUsageLedger,
  fetchEntitlements,
  fetchEntitlementSummary,
} from '../api/adapters/managerEntitlementsApi';
