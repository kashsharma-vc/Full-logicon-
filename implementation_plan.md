# Implementation Plan - Admin Tracking Dashboard & API Centralization

## Goal Description
Transform the web application into a dedicated Admin Dashboard. We will restructure the `Tracking Dashboard` page layout, strip out all employee-side simulation logic, and centralize backend API communication. The Admin will be able to monitor employee progress across assigned sites with clean visual representations.

## User Review Required
> [!IMPORTANT]
> - All simulation features (Play/Pause/Reset buttons, OTP check-in modals, "I've Arrived" flows, fake wallet deposits) will be REMOVED from the `LiveTrackingMap`.
> - The map will purely reflect data fetched from the backend (or simulated API responses for now until the employee app is built).
> - Does the new layout (Log on Left, Map on Right) meet your expectations, and are you okay with us removing the employee UI components from this admin dashboard?

## Proposed Changes

### 1. Dashboard Layout Reorganization
#### [MODIFY] [Index.tsx](file:///c:/field-senses-app-main/frontend/src/pages/Index.tsx)
- Change the layout to place `DailyTrackingTab` on the left and `LiveTrackingMap` on the right side by side (e.g., using a CSS Grid or Flexbox).
- Ensure the map is scaled appropriately to fit on the right side of the screen without excessive scrolling.

### 2. Admin Map Refactoring
#### [MODIFY] [LiveTrackingMap.tsx](file:///c:/field-senses-app-main/frontend/src/components/tracking/LiveTrackingMap.tsx)
- Remove `isPlaying`, `otpModalOpen`, `handleSimulate`, `handleVerifyOtp`, `handleDepositEarnings` and related state variables.
- Remove all employee-specific UI elements from the overlay: Pause/Simulate buttons, Check-In buttons, and Wallet Deposit.
- Instead of a driving simulator, implement an animated visual representation that draws the path and updates employee position based on the data provided by the backend (simulated by polling or fixed state for now).
- Enhance the overlay panel to list the employee's assigned sites for the day and highlight their current status (e.g., Working, Reached, Leaving).

### 3. API Centralization
#### [NEW] [api.ts](file:///c:/field-senses-app-main/frontend/src/services/api.ts)
- Create a centralized service file to handle all communication with the Django backend.
- Define functions for fetching Tracking Entries, GeoFence Alerts, Attendance, and Employees.

#### [MODIFY] [MasterDataContext.tsx](file:///c:/field-senses-app-main/frontend/src/contexts/MasterDataContext.tsx)
- Refactor the data fetching logic to use the new `api.ts` service instead of inline `fetch()` calls.

---

## Verification Plan

### Automated Checks
- Run typescript compilation (`npx tsc` in `frontend` directory) to verify no type errors are introduced.

### Manual Verification
- Open the dashboard as an Admin.
- Verify the layout: Daily Operations Log is on the left, Live Tracking Map is on the right.
- Select an employee from the map dropdown.
- Verify the map contains no simulation buttons and accurately displays the list of sites and the employee's location.
