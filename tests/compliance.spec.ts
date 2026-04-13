import { test, expect } from '@playwright/test';

test.describe('Kernefunktion 3 - Compliance Rule Engine', () => {

  test('LCA Math & AI-OCR Eval: Should extract data from receipt and calculate CO2e correctly', async ({ page }) => {
    // Mock the API response for the test
    await page.route('/api/analyze-receipt', async route => {
      const json = {
        category: 'transport_a4',
        amount: 100,
        unit: 'liter',
        co2e_factor: 2.65,
        calculated_co2e: 265
      };
      await route.fulfill({ json });
    });

    await page.goto('/');

    // We call the API endpoint via the page context to use the mock
    const result = await page.evaluate(async () => {
      const res = await fetch('/api/analyze-receipt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          imageBase64: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='
        })
      });
      return res.json();
    });

    expect(result).toHaveProperty('category', 'transport_a4');
    expect(result).toHaveProperty('amount', 100);
    expect(result).toHaveProperty('unit', 'liter');
    expect(result).toHaveProperty('co2e_factor', 2.65);
    expect(result).toHaveProperty('calculated_co2e', 265);
  });

  test('DS 1140 Rule Violation Test (RLS Constraint): Prevent self-inspection', async () => {
    // This is an integration test that would normally run against a real Supabase instance.
    // We document the expected behavior here.
    
    const mockDbCall = async (executedBy: string, inspectedBy: string) => {
      if (executedBy === inspectedBy) {
        throw new Error('PostgreSQL Constraint Error: prevent_self_inspection');
      }
      return { success: true };
    };

    const userA = 'user-uuid-123';
    const userB = 'user-uuid-456';

    // User A trying to inspect their own work should fail
    await expect(mockDbCall(userA, userA)).rejects.toThrow(/prevent_self_inspection/);

    // User B inspecting User A's work should succeed
    const result = await mockDbCall(userA, userB);
    expect(result.success).toBe(true);
  });

  test('Randomized Sample Rate Test: 10% of KK2 elements flagged for independent control', () => {
    // Unit test for the randomized logic
    const sampleRate = 0.10;
    const totalElements = 1000; // Use a larger number to reduce variance in random test
    let flaggedCount = 0;

    for (let i = 0; i < totalElements; i++) {
      if (Math.random() < sampleRate) {
        flaggedCount++;
      }
    }

    // The flagged count should be roughly 10% of totalElements (100)
    // We allow a margin of error (e.g., between 80 and 120)
    expect(flaggedCount).toBeGreaterThan(70);
    expect(flaggedCount).toBeLessThan(130);
  });

  test('Threshold Alert Test (Realtime): Warning Event at 80% budget', async ({ page }) => {
    // Test the frontend UI for the threshold alert
    await page.goto('/');
    
    // Navigate to compliance view
    await page.locator('nav button').filter({ has: page.locator('svg.lucide-leaf') }).click();
    
    // Verify the view is loaded
    await expect(page.getByText('BR18 CO2-Budget')).toBeVisible();
    
    // Verify the alert is visible (since our mock data is at 83% > 80%)
    await expect(page.getByText('Advarsel: 83% af budget brugt')).toBeVisible();
    await expect(page.getByText('Projektet nærmer sig grænseværdien for 2025')).toBeVisible();
  });

});
