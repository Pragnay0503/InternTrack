function ScoreBreakdown({
    factorBreakdown = [],
    overallScore,
    weightedNumerator,
    availableWeight,
    dataCompleteness,
    rankingExplanation
}) {
    return (
        <div className="score-breakdown-panel">
            <div className="breakdown-formula-bar">
                <strong>Weighted Formula Breakdown:</strong>{" "}
                {overallScore === null ? (
                    <span>
                        Insufficient Data ({dataCompleteness}% available factor
                        weight)
                    </span>
                ) : (
                    <span>
                        ({weightedNumerator} weighted pts ÷ {availableWeight}{" "}
                        available weight × 100) ={" "}
                        <strong>{overallScore}%</strong> • Data Completeness:{" "}
                        <strong>{dataCompleteness}%</strong>
                    </span>
                )}
            </div>

            <div className="breakdown-table-wrap">
                <table className="breakdown-table">
                    <thead>
                        <tr>
                            <th>Ranking Factor</th>
                            <th>Raw Score</th>
                            <th>Configured Weight</th>
                            <th>Weighted Contribution</th>
                            <th>Explanation</th>
                        </tr>
                    </thead>
                    <tbody>
                        {factorBreakdown.map(row => (
                            <tr
                                key={row.factorKey}
                                className={
                                    row.available ? "" : "factor-unavailable-row"
                                }
                            >
                                <td>
                                    <strong>{row.factor}</strong>
                                </td>
                                <td>
                                    {row.available ? (
                                        <span className="privacy-pill">
                                            {row.rawScore} / 100
                                        </span>
                                    ) : (
                                        <span className="missing-badge">
                                            Unavailable
                                        </span>
                                    )}
                                </td>
                                <td>{row.configuredWeight}%</td>
                                <td>
                                    {row.available &&
                                    row.weightedContribution !== null
                                        ? `${row.weightedContribution} pts`
                                        : "Excluded"}
                                </td>
                                <td className="muted-text">{row.reason}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <p className="muted-text breakdown-summary-note">
                {rankingExplanation}
            </p>
        </div>
    );
}

export default ScoreBreakdown;
