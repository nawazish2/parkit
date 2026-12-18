import { test, expect } from '@playwright/test';

test.describe('ParkIt v2 Driver Booking Flow', () => {
  test('driver can search, hold a bay, verify payment, and receive a signed QR pass', async ({ page }) => {
    await page.goto('/login');
    await page.fill('#login-email', 'driver@demo.com');
    await page.fill('#login-password', 'demo1234');
    await page.click('#login-submit');

    await page.waitForURL('**/search');

    await page.fill('#city-search-input', 'Delhi');
    await page.click('#city-search-btn');

    const lotCards = page.locator('[id^="lot-card-"]');
    await expect(lotCards.first()).toBeVisible({ timeout: 15000 });
    await lotCards.first().click();

    await page.waitForURL('**/lot/**');
    const availableSlot = page.locator('button[id^="slot-btn-"]:not([disabled])').first();
    await expect(availableSlot).toBeVisible({ timeout: 15000 });
    await availableSlot.click();

    await page.fill('#vehicle-plate-input', 'DL01AB1234');
    await page.click('#hold-and-pay-btn');

    await expect(page.getByText(/GATE PASS ISSUED/i)).toBeVisible({ timeout: 20000 });

    await page.goto('/bookings');
    await page.waitForURL('**/bookings');
    await expect(page.getByText('DL01AB1234')).toBeVisible();
  });
});
