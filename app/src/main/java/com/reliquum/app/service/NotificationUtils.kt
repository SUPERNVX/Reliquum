package com.reliquum.app.service

/**
 * Pure-function utilities extracted from PaymentNotificationListener
 * for testability. No Android framework dependencies.
 */
object NotificationUtils {

    private val AMOUNT_PATTERN = Regex("""(?:R\$|\$|USD)\s*[\d.,]+""", RegexOption.IGNORE_CASE)

    /**
     * Extracts the merchant name from Samsung Pay notification text
     * by removing the last amount pattern (e.g., "R$ 5,40", "USD  3,78").
     *
     * Samsung Pay text formats:
     * - "MERCHANT NAME R$ 5,40"
     * - "CRMH FOOD SERVICES USD  3,78" (foreign currency)
     */
    fun extractMerchantFromText(text: String): String {
        val match = AMOUNT_PATTERN.findAll(text).lastOrNull()
        if (match != null) {
            val before = text.substring(0, match.range.first).trim()
            if (before.isNotBlank()) return before
            return ""
        }
        return text.trim()
    }

    /**
     * Checks if a notification key was seen within the dedup window.
     * Returns true if this is a duplicate (should be skipped).
     */
    fun isDuplicate(
        key: String,
        now: Long,
        recentHashes: MutableMap<String, Long>,
        dedupWindowMs: Long = 5000L,
        pruneAgeMs: Long = 10000L
    ): Boolean {
        synchronized(recentHashes) {
            val lastSeen = recentHashes[key]
            if (lastSeen != null && (now - lastSeen) < dedupWindowMs) {
                return true
            }
            recentHashes[key] = now
            val iterator = recentHashes.entries.iterator()
            while (iterator.hasNext()) {
                if (now - iterator.next().value > pruneAgeMs) iterator.remove()
            }
            return false
        }
    }
}
