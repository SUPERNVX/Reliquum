package com.reliquum.app.service

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Tests for NotificationUtils — extracted from PaymentNotificationListener.
 * Pure-function tests, no Android framework dependencies.
 */
class NotificationUtilsTest {

    // ── extractMerchantFromText ──────────────────────────────

    @Test
    fun `extract merchant from standard Samsung Pay text`() {
        val result = NotificationUtils.extractMerchantFromText("AUTOPASS S.A*ATM TMOB R$ 5,40")
        assertEquals("AUTOPASS S.A*ATM TMOB", result)
    }

    @Test
    fun `extract merchant with dollar sign`() {
        val result = NotificationUtils.extractMerchantFromText("STARBUCKS R$ 18,90")
        assertEquals("STARBUCKS", result)
    }

    @Test
    fun `extract merchant with USD format`() {
        val result = NotificationUtils.extractMerchantFromText("Amazon $29.99")
        assertEquals("Amazon", result)
    }

    @Test
    fun `extract merchant with Brazilian thousands separator`() {
        val result = NotificationUtils.extractMerchantFromText("Magalu R$ 1.234,56")
        assertEquals("Magalu", result)
    }

    @Test
    fun `extract merchant with multiple amounts returns last`() {
        val result = NotificationUtils.extractMerchantFromText("COMPRA R$ 10,00 TAXA R$ 2,50")
        assertEquals("COMPRA R$ 10,00 TAXA", result)
    }

    @Test
    fun `extract merchant when no currency prefix returns full text`() {
        val result = NotificationUtils.extractMerchantFromText("Some text without amount")
        assertEquals("Some text without amount", result)
    }

    @Test
    fun `extract merchant from empty string`() {
        val result = NotificationUtils.extractMerchantFromText("")
        assertEquals("", result)
    }

    @Test
    fun `extract merchant from amount-only text returns empty`() {
        val result = NotificationUtils.extractMerchantFromText("R$ 50,00")
        assertEquals("", result)
    }

    @Test
    fun `extract merchant trims whitespace`() {
        val result = NotificationUtils.extractMerchantFromText("  STARBUCKS   R$ 18,90  ")
        assertEquals("STARBUCKS", result)
    }

    @Test
    fun `extract merchant with unicode characters`() {
        val result = NotificationUtils.extractMerchantFromText("PADARIA São Jorge R$ 12,50")
        assertEquals("PADARIA São Jorge", result)
    }

    @Test
    fun `extract merchant with R without dollar sign is not matched`() {
        // "R 50,00" should not match since we require R$ or $
        val result = NotificationUtils.extractMerchantFromText("STORE R 50,00")
        assertEquals("STORE R 50,00", result)
    }

    @Test
    fun `extract merchant from real Samsung Wallet USD text`() {
        // Formato capturado via notif-reader em 2026-09-25
        val result = NotificationUtils.extractMerchantFromText("CRMH FOOD SERVICES USD  3,78")
        assertEquals("CRMH FOOD SERVICES", result)
    }

    // ── isDuplicate ──────────────────────────────────────────

    @Test
    fun `first notification is not duplicate`() {
        val hashes = mutableMapOf<String, Long>()
        val result = NotificationUtils.isDuplicate("key1", 1000L, hashes)
        assertFalse(result)
        assertEquals(1000L, hashes["key1"])
    }

    @Test
    fun `same key within window is duplicate`() {
        val hashes = mutableMapOf<String, Long>()
        NotificationUtils.isDuplicate("key1", 1000L, hashes)
        val result = NotificationUtils.isDuplicate("key1", 3000L, hashes)
        assertTrue(result)
    }

    @Test
    fun `same key outside window is not duplicate`() {
        val hashes = mutableMapOf<String, Long>()
        NotificationUtils.isDuplicate("key1", 1000L, hashes)
        val result = NotificationUtils.isDuplicate("key1", 7000L, hashes)
        assertFalse(result)
    }

    @Test
    fun `different keys are not duplicates`() {
        val hashes = mutableMapOf<String, Long>()
        NotificationUtils.isDuplicate("key1", 1000L, hashes)
        val result = NotificationUtils.isDuplicate("key2", 2000L, hashes)
        assertFalse(result)
    }

    @Test
    fun `old entries are pruned`() {
        val hashes = mutableMapOf<String, Long>()
        NotificationUtils.isDuplicate("old", 1000L, hashes)
        NotificationUtils.isDuplicate("new", 12000L, hashes, pruneAgeMs = 10000L)
        assertFalse(hashes.containsKey("old"))
        assertTrue(hashes.containsKey("new"))
    }

    @Test
    fun `custom dedup window`() {
        val hashes = mutableMapOf<String, Long>()
        NotificationUtils.isDuplicate("key1", 1000L, hashes, dedupWindowMs = 1000L)
        // Within 1s window
        assertTrue(NotificationUtils.isDuplicate("key1", 1500L, hashes, dedupWindowMs = 1000L))
        // Outside 1s window
        assertFalse(NotificationUtils.isDuplicate("key1", 2500L, hashes, dedupWindowMs = 1000L))
    }
}
