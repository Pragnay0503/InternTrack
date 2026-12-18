const STOP_WORDS = new Set([
    "a", "about", "above", "after", "all", "am", "an", "and", "any", "are",
    "as", "at", "be", "because", "been", "before", "being", "below", "between",
    "both", "but", "by", "can", "could", "did", "do", "does", "doing", "down",
    "during", "each", "few", "for", "from", "further", "had", "has", "have",
    "having", "he", "her", "here", "hers", "herself", "him", "himself", "his",
    "how", "i", "if", "in", "into", "is", "it", "its", "itself", "just", "me",
    "might", "more", "most", "my", "myself", "no", "nor", "not", "now", "of",
    "off", "on", "once", "only", "or", "other", "our", "ours", "ourselves",
    "out", "over", "own", "same", "she", "should", "so", "some", "such",
    "than", "that", "the", "their", "theirs", "them", "themselves", "then",
    "there", "these", "they", "this", "those", "through", "to", "too", "under",
    "until", "up", "very", "was", "we", "were", "what", "when", "where",
    "which", "while", "who", "whom", "why", "will", "with", "would", "you",
    "your", "yours", "yourself", "yourselves"
]);

function tokenize(text) {
    if (!text || typeof text !== "string") {
        return [];
    }

    const rawMatches = text
        .toLowerCase()
        .match(/[a-z0-9+#.]+/g) || [];

    const cleaned = rawMatches
        .map(token => token.replace(/^[.-]+|[.-]+$/g, ""))
        .filter(token => Boolean(token) && /[a-z0-9]/.test(token));

    const filtered = cleaned.filter(token => !STOP_WORDS.has(token));

    return filtered.length > 0 ? filtered : cleaned;
}

function buildTermFrequency(tokens) {
    const counts = new Map();

    for (const token of tokens) {
        counts.set(token, (counts.get(token) || 0) + 1);
    }

    return counts;
}

/**
 * Compute cosine similarity (0-100) between two documents using smoothed TF-IDF:
 *   IDF(t) = ln((N + 1) / (df(t) + 1)) + 1
 * With N = 2, identical non-empty documents score 100 and disjoint documents score 0.
 */
function calculateDocumentSimilarity(resumeText, jobDescriptionText) {
    const resumeTokens = tokenize(resumeText);
    const jobTokens = tokenize(jobDescriptionText);

    if (resumeTokens.length === 0 || jobTokens.length === 0) {
        return 0;
    }

    const resumeTf = buildTermFrequency(resumeTokens);
    const jobTf = buildTermFrequency(jobTokens);
    const vocabulary = new Set([...resumeTf.keys(), ...jobTf.keys()]);

    const documentCount = 2;
    let dotProduct = 0;
    let resumeNormSq = 0;
    let jobNormSq = 0;

    for (const term of vocabulary) {
        const tf1 = resumeTf.get(term) || 0;
        const tf2 = jobTf.get(term) || 0;
        const df = (tf1 > 0 ? 1 : 0) + (tf2 > 0 ? 1 : 0);

        const idf = Math.log((documentCount + 1) / (df + 1)) + 1;
        const weight1 = tf1 * idf;
        const weight2 = tf2 * idf;

        dotProduct += weight1 * weight2;
        resumeNormSq += weight1 * weight1;
        jobNormSq += weight2 * weight2;
    }

    if (resumeNormSq === 0 || jobNormSq === 0) {
        return 0;
    }

    const cosine = dotProduct / (Math.sqrt(resumeNormSq) * Math.sqrt(jobNormSq));
    return Math.min(100, Math.max(0, Math.round(cosine * 100)));
}

module.exports = {
    tokenize,
    calculateDocumentSimilarity
};
