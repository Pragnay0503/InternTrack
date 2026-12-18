/**
 * Generate honest, actionable recommendations grounded solely in detected skill
 * overlaps and document similarity. Never advises claiming unpossessed skills.
 */
function generateRecommendations({
    resumeText,
    jobSkills,
    matchedSkills,
    missingSkills,
    skillMatchScore,
    documentSimilarityScore
}) {
    const recommendations = [];

    if (jobSkills.length === 0) {
        recommendations.push({
            category: "Job Description Clarity",
            title: "No standard skill keywords found in job description",
            message:
                "Skill match is shown as Not available because no tracked technical or professional skill keywords were detected in the job description. Rely on the document similarity score and review the role's specific responsibilities manually.",
            priority: "medium"
        });
    }

    for (const skill of missingSkills.slice(0, 6)) {
        recommendations.push({
            category: "Missing Skill",
            title: `Address "${skill}"`,
            message: `If you have used ${skill}, show where. If not, consider learning it.`,
            priority: "high"
        });
    }

    if (missingSkills.length > 6) {
        const remaining = missingSkills.slice(6).join(", ");
        recommendations.push({
            category: "Additional Missing Skills",
            title: `Review ${missingSkills.length - 6} additional skills from the posting`,
            message: `If you have used ${remaining}, show where. If not, consider learning them over time based on the role's priorities.`,
            priority: "medium"
        });
    }

    if (matchedSkills.length > 0) {
        const highlighted = matchedSkills.slice(0, 5).join(", ");
        recommendations.push({
            category: "Highlight Real Experience",
            title: "Surface matched skills with concrete evidence",
            message: `Your resume already includes ${highlighted}. Make sure each one is backed by a specific project, internship, or coursework bullet showing what you built and the outcome.`,
            priority: "medium"
        });
    }

    if (
        skillMatchScore !== null &&
        skillMatchScore >= 50 &&
        documentSimilarityScore < 35
    ) {
        recommendations.push({
            category: "Terminology Alignment",
            title: "Align wording with the role's real tasks",
            message:
                "Your skill overlap is solid, while overall text phrasing differs from the job description. Where your real projects match the role's responsibilities, describe them using clear, direct domain terminology from the posting.",
            priority: "medium"
        });
    }

    const wordCount = String(resumeText || "")
        .trim()
        .split(/\s+/)
        .filter(Boolean).length;

    if (wordCount < 80) {
        recommendations.push({
            category: "Resume Detail",
            title: "Expand context for your existing work",
            message:
                "Your resume text is brief. Adding concrete details about tools, architecture choices, and results from your real projects helps reviewers understand your practical experience.",
            priority: "low"
        });
    }

    if (recommendations.length === 0) {
        recommendations.push({
            category: "Strong Overlap",
            title: "Maintain clear, quantified project bullets",
            message:
                "Your resume covers the detected skills for this posting. Keep your strongest real achievements near the top and double-check that project outcomes are easy to scan.",
            priority: "low"
        });
    }

    return recommendations;
}

module.exports = {
    generateRecommendations
};
