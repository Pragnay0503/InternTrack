const {
    normalizeSkillName,
    inferSkillCategory
} = require("./skillExtractorService");

// Curated rule-based learning guides (no external URLs, paid courses, or invented certificates)
const CURATED_SKILL_GUIDES = {
    Python: {
        topics: ["Core syntax, data structures (lists, dicts, sets)", "Functions, list comprehensions, and modules", "File I/O, JSON handling, and error handling", "Virtual environments (venv) and pip packaging"],
        exercises: ["Write a CLI script to parse and summarize a CSV dataset using only stdlib csv/json", "Solve 15 array/dictionary transformation problems cleanly with unit tests"],
        miniProject: "Automated log & expense parser CLI that cleans raw files and outputs summary reports.",
        prerequisites: []
    },
    SQL: {
        topics: ["SELECT, WHERE, ORDER BY, and aggregate functions (GROUP BY, HAVING)", "INNER, LEFT, RIGHT, and SELF JOINs", "Subqueries, Common Table Expressions (CTEs)", "Window functions (ROW_NUMBER, RANK, running totals)"],
        exercises: ["Write 10 analytical queries against a sample e-commerce orders database", "Debug slow queries using indexing and execution plans"],
        miniProject: "Retail cohort & retention analytics SQL workbook answering 12 business questions.",
        prerequisites: []
    },
    Excel: {
        topics: ["Lookup formulas (XLOOKUP, VLOOKUP, INDEX-MATCH)", "PivotTables, slicers, and conditional aggregation (SUMIFS, COUNTIFS)", "Data cleaning functions and validation rules", "KPI charts and formatted executive summary sheets"],
        exercises: ["Clean a messy 1,000-row sales sheet with duplicates and date format inconsistencies", "Build a dynamic monthly dashboard driven by PivotTables"],
        miniProject: "Internship financial & funnel tracker workbook with automated KPI summaries.",
        prerequisites: []
    },
    Pandas: {
        topics: ["Series and DataFrame indexing (.loc, .iloc)", "Handling missing values, duplicates, and data types", "GroupBy aggregations, merges, and pivot tables", "Datetime parsing and time-series resampling"],
        exercises: ["Clean an unformatted dataset and compute category-level KPIs without loops", "Merge three relational CSV tables and verify row integrity"],
        miniProject: "Exploratory Data Analysis (EDA) notebook inspecting real public job or housing trends.",
        prerequisites: ["Python"]
    },
    NumPy: {
        topics: ["N-dimensional arrays (ndarray) and shapes", "Vectorized operations and broadcasting", "Boolean masking, slicing, and linear algebra basics", "Random sampling and descriptive statistics"],
        exercises: ["Replace nested Python loops with vectorized NumPy transformations", "Implement matrix normalization and cosine similarity from scratch"],
        miniProject: "Fast numerical simulation & vector similarity calculator using pure NumPy.",
        prerequisites: ["Python"]
    },
    Statistics: {
        topics: ["Descriptive statistics (mean, median, variance, IQR)", "Probability distributions (normal, binomial, Poisson)", "Hypothesis testing (t-test, chi-square, p-values)", "Confidence intervals, correlation vs causation, and A/B testing"],
        exercises: ["Analyze a sample A/B test conversion dataset and calculate statistical significance", "Identify outliers using z-scores and IQR on skewed distributions"],
        miniProject: "Statistical A/B test evaluation report comparing two onboarding variants.",
        prerequisites: ["Excel"]
    },
    "Data Analysis": {
        topics: ["Problem framing and metric definition (KPI trees)", "Data profiling, anomaly detection, and cleaning pipelines", "Exploratory trend, segmentation, and funnel analysis", "Synthesizing clear written insights for stakeholders"],
        exercises: ["Audit a dataset for bias, null spikes, and duplicate records", "Write a one-page insight memo summarizing top 3 actionable findings from a chart set"],
        miniProject: "End-to-end customer churn diagnostic notebook with data cleaning and recommendations.",
        prerequisites: ["SQL", "Excel"]
    },
    "Power BI": {
        topics: ["Power Query (M) ETL transformations", "Star-schema data modeling and relationships", "Core DAX measures (CALCULATE, FILTER, time intelligence)", "Interactive report design, drill-throughs, and tooltips"],
        exercises: ["Model a fact table and 3 dimension tables without bi-directional loops", "Create YoY growth and top-N DAX measures cleanly"],
        miniProject: "Multi-page Regional Sales & Margin interactive Power BI dashboard.",
        prerequisites: ["Excel", "SQL"]
    },
    Tableau: {
        topics: ["Connecting data sources and joins vs blends", "Calculated fields and Level of Detail (LOD) expressions", "Interactive filters, parameters, and dashboard actions", "Visual best practices for clear executive storytelling"],
        exercises: ["Build parameterized top-N and trend views cleanly", "Create a dashboard linking map selection to category breakdowns"],
        miniProject: "Supply Chain Delay & Fulfillment Performance interactive Tableau workbook.",
        prerequisites: ["Excel", "SQL"]
    },
    "Machine Learning": {
        topics: ["Supervised vs unsupervised learning workflows", "Train/validation/test splits and preventing data leakage", "Regression, tree-based models, and clustering fundamentals", "Evaluation metrics (RMSE, ROC-AUC, precision, recall, F1)"],
        exercises: ["Compare linear regression vs Random Forest on tabular data with cross-validation", "Tune thresholds to optimize recall vs precision for imbalanced labels"],
        miniProject: "Tabular predictive model pipeline predicting house prices or customer churn.",
        prerequisites: ["Python", "Pandas", "Statistics"]
    },
    "Scikit-learn": {
        topics: ["Estimator API (fit, transform, predict)", "ColumnTransformer and reproducible Pipelines", "Cross-validation and GridSearchCV/RandomizedSearchCV", "Model persistence and inspection"],
        exercises: ["Wrap missing-value imputation, scaling, and encoding inside one Pipeline", "Benchmark 3 classifiers cleanly using stratified k-fold CV"],
        miniProject: "Reusable scikit-learn tabular classification pipeline with evaluation summary.",
        prerequisites: ["Python", "Pandas"]
    },
    "Deep Learning": {
        topics: ["Perceptrons, activation functions, and backpropagation", "Loss functions and optimizers (SGD, Adam)", "Regularization (dropout, batch norm, early stopping)", "CNNs and sequence modeling foundations"],
        exercises: ["Train a baseline MLP cleanly and plot training vs validation loss", "Diagnose overfitting/underfitting systematically by tuning capacity and regularization"],
        miniProject: "Image or tabular neural network classifier with clear validation diagnostics.",
        prerequisites: ["Python", "Machine Learning", "NumPy"]
    },
    TensorFlow: {
        topics: ["tf.data input pipelines", "Keras Sequential and Functional APIs", "Custom callbacks, checkpoints, and SavedModel export", "Model evaluation and inference"],
        exercises: ["Build a tf.data pipeline with shuffling and prefetching", "Train and reload a saved Keras classifier for batch predictions"],
        miniProject: "Defect/category image classifier built with Keras Functional API.",
        prerequisites: ["Python", "Machine Learning"]
    },
    PyTorch: {
        topics: ["Tensors, autograd, and computational graphs", "Dataset and DataLoader abstractions", "Custom nn.Module architectures and training loops", "Checkpointing, eval mode, and reproducibility"],
        exercises: ["Write an explicit train/validation epoch loop with loss tracking", "Build and debug tensor shapes across convolutional/linear layers"],
        miniProject: "PyTorch multi-class classifier with reproducible training script and metrics log.",
        prerequisites: ["Python", "NumPy"]
    },
    NLP: {
        topics: ["Text preprocessing, tokenization, and normalization", "Bag-of-words, TF-IDF, and cosine similarity", "Named entity extraction and text classification", "Evaluation of retrieval and classification quality"],
        exercises: ["Build a TF-IDF keyword/document similarity matcher on sample articles", "Train a text sentiment or topic classifier using TF-IDF + Logistic Regression"],
        miniProject: "Support ticket auto-categorizer and similarity search tool.",
        prerequisites: ["Python", "Machine Learning"]
    },
    JavaScript: {
        topics: ["ES6+ syntax, closures, and lexical scope", "DOM manipulation, events, and browser APIs", "Promises, async/await, and fetch error handling", "Array methods (map, filter, reduce) and immutability"],
        exercises: ["Build an async API fetcher with loading, retry, and abort handling", "Implement array utility transformations without mutating state"],
        miniProject: "Interactive browser expense/task tracker with local persistence and filtering.",
        prerequisites: ["HTML", "CSS"]
    },
    TypeScript: {
        topics: ["Interfaces, types, union/intersection types, and narrowing", "Generics and utility types (Partial, Pick, Record)", "Strict null checks and API payload typing", "Typing React props/hooks and Express handlers cleanly"],
        exercises: ["Convert a plain JS API client and data utilities cleanly to strict TypeScript", "Model discriminated union states (loading, success, error) cleanly"],
        miniProject: "Strongly typed task tracker with schema-validated client models.",
        prerequisites: ["JavaScript"]
    },
    React: {
        topics: ["Functional components, props, and composition", "Hooks (useState, useEffect cleanup, useMemo/useCallback)", "Controlled forms, lifted state, and conditional rendering", "Client routing and accessible UI state patterns"],
        exercises: ["Build a searchable, filterable data table with empty and error states", "Refactor monolithic JSX into focused presentational and stateful components"],
        miniProject: "Multi-view student resource tracker built with React Router and clean component composition.",
        prerequisites: ["JavaScript", "HTML", "CSS"]
    },
    "Node.js": {
        topics: ["Event loop and non-blocking async I/O", "CommonJS/ESM modules and file/stream handling", "Environment configuration and structured error handling", "Writing Node built-in test runner unit tests"],
        exercises: ["Build a file-processing CLI using async fs/promises and streams", "Write automated unit tests using node:test and node:assert"],
        miniProject: "RESTful JSON API server with validation and automated tests.",
        prerequisites: ["JavaScript"]
    },
    "Express.js": {
        topics: ["Routing, middleware pipelines, and controller separation", "Request body parsing, file uploads, and input validation", "Consistent HTTP status codes and centralized error handling", "CORS and security headers"],
        exercises: ["Implement modular routes + controllers with dependency-injectable models", "Add request validation middleware returning structured 400 errors"],
        miniProject: "Bookmark/application backend API with search, filtering, and automated route tests.",
        prerequisites: ["Node.js"]
    },
    MongoDB: {
        topics: ["Document data modeling and embedded vs referenced schemas", "CRUD queries, projection, sorting, and filtering", "Compound indexes and query performance fundamentals", "Aggregation pipelines ($match, $group, $project)"],
        exercises: ["Design schemas for 1-to-many records and optimize common lookup indexes", "Write aggregation pipelines to summarize grouped monthly metrics"],
        miniProject: "Structured analytics persistence layer supporting filtered aggregation queries.",
        prerequisites: []
    },
    PostgreSQL: {
        topics: ["Relational normalization and foreign-key constraints", "JOINs, CTEs, transactions, and ACID guarantees", "B-tree/GIN indexing and EXPLAIN ANALYZE", "Migrations and parameterized queries"],
        exercises: ["Design normalized tables for users, orders, and line items with constraints", "Write transactional update queries preventing race conditions"],
        miniProject: "Relational inventory and audit log database schema with analytical queries.",
        prerequisites: ["SQL"]
    },
    Docker: {
        topics: ["Images, containers, layers, and Dockerfile best practices", "Multi-stage builds and .dockerignore optimization", "Environment variables, volumes, and port mapping", "Docker Compose for multi-container app + DB stacks"],
        exercises: ["Containerize a Node/React app with a multi-stage Dockerfile", "Wire a backend container and database container via Docker Compose"],
        miniProject: "Reproducible containerized full-stack local development setup.",
        prerequisites: ["Linux", "Git"]
    },
    Kubernetes: {
        topics: ["Pods, Deployments, ReplicaSets, and Services", "ConfigMaps, Secrets, and readiness/liveness probes", "Resource limits and rolling updates", "Debugging pods with kubectl logs and describe"],
        exercises: ["Write Deployment and ClusterIP Service YAML manifests for a stateless API", "Verify health probes and rolling update behavior locally"],
        miniProject: "Containerized microservice deployment manifests with health checks and config separation.",
        prerequisites: ["Docker", "Linux"]
    },
    AWS: {
        topics: ["IAM least-privilege roles and policies", "S3 object storage and bucket permissions", "Compute basics (EC2, Lambda, API Gateway)", "CloudWatch logging and basic VPC networking"],
        exercises: ["Design IAM role permissions scoped to one read-only S3 bucket", "Outline deployment architecture connecting static frontend, API compute, and managed DB"],
        miniProject: "Serverless file metadata processor design with IAM and S3 lifecycle rules.",
        prerequisites: ["Linux", "Git"]
    },
    Git: {
        topics: ["Branching, staging, committing, and clean diffs", "Merging vs rebasing and resolving conflicts safely", "Stashing, reverting commits, and inspecting git log", "Pull request workflows and conventional commits"],
        exercises: ["Simulate a merge conflict across two feature branches and resolve cleanly", "Practice interactive commit hygiene cleanly on a sandbox repository"],
        miniProject: "Feature-branch workflow exercise maintaining clean commit history across 3 modules.",
        prerequisites: []
    },
    "CI/CD": {
        topics: ["Automated lint, test, and build pipeline stages", "Fail-fast PR checks and caching dependencies", "Environment-separated secrets and artifact outputs", "Deployment safety checks and rollback strategies"],
        exercises: ["Write a CI workflow running backend syntax checks, tests, and frontend build", "Configure matrix or conditional checks preventing broken merges"],
        miniProject: "Automated quality-gate pipeline running lint, unit tests, and build verification.",
        prerequisites: ["Git", "Unit Testing"]
    },
    "Data Structures & Algorithms": {
        topics: ["Time and space complexity analysis (Big-O)", "Arrays, hash maps, stacks, queues, and linked lists", "Trees, graphs, BFS/DFS, and binary search", "Recursion, greedy strategies, and dynamic programming basics"],
        exercises: ["Solve 20 core pattern problems cleanly (two-pointer, sliding window, BFS/DFS)", "Trace time and space complexity trade-offs in writing"],
        miniProject: "Tested library of core data structures and graph traversal utilities.",
        prerequisites: []
    },
    FastAPI: {
        topics: ["Path/query parameters and Pydantic request/response schemas", "Dependency injection and async endpoints", "HTTP status handling and validation errors", "OpenAPI docs and pytest TestClient tests"],
        exercises: ["Build CRUD endpoints with strict Pydantic models", "Write automated TestClient integration tests for valid and 422 error payloads"],
        miniProject: "Validated analytics ingestion API built with FastAPI and Pydantic.",
        prerequisites: ["Python", "REST APIs"]
    },
    "REST APIs": {
        topics: ["Resource-oriented URL design and HTTP verbs (GET, POST, PUT, DELETE)", "Meaningful status codes (200, 201, 400, 404, 500)", "Pagination, filtering, and consistent JSON error schemas", "Idempotency and input sanitization"],
        exercises: ["Design an OpenAPI-ready endpoint spec for a 3-resource domain", "Test CRUD + error responses cleanly with automated HTTP assertions"],
        miniProject: "Well-documented REST service with filtering and validation.",
        prerequisites: []
    }
};

const CATEGORY_FALLBACK_GUIDES = {
    "Programming Languages": {
        topics: ["Core syntax, types, and control flow", "Standard collections, error handling, and modules", "Writing clean functions and unit tests"],
        exercises: ["Build 3 small algorithmic or file-processing utilities cleanly", "Write automated tests covering normal and edge inputs"],
        miniProject: "CLI data utility applying idiomatic patterns and unit tests."
    },
    "Frontend Development": {
        topics: ["Component architecture and accessible semantic markup", "Responsive layout, state management, and event handling", "Form validation, loading/error states, and performance"],
        exercises: ["Build a responsive card & filter layout working on desktop and mobile", "Add keyboard accessibility and validation feedback"],
        miniProject: "Interactive single-page utility widget with responsive UI states."
    },
    "Backend Development": {
        topics: ["Routing, controller/service layering, and request validation", "Persistence integration and structured error handling", "API security basics and integration tests"],
        exercises: ["Implement validated create/read/update/delete routes cleanly", "Write HTTP tests covering invalid input and edge states"],
        miniProject: "Modular REST microservice with validation and automated tests."
    },
    Databases: {
        topics: ["Schema modeling, constraints, and indexing", "Querying, filtering, joins/aggregations, and transactions", "Backup, safety, and query performance inspection"],
        exercises: ["Model 3 related entities with proper keys/indexes", "Write analytical aggregation queries cleanly"],
        miniProject: "Query-indexed persistence schema supporting real reporting queries."
    },
    "Data Analytics": {
        topics: ["Metric design, data profiling, and cleaning workflows", "Segmentation, cohort/funnel breakdowns, and edge checks", "Clear visual and written summary reporting"],
        exercises: ["Clean a multi-column raw CSV dataset with edge cases", "Produce a concise written insight summary from metrics"],
        miniProject: "End-to-end exploratory KPI diagnostic report on a real sample dataset."
    },
    "Data Science": {
        topics: ["Exploratory notebooks and reproducible data prep", "Feature transformations and statistical summaries", "Visualizing distributions and relationships clearly"],
        exercises: ["Write clean modular preprocessing utilities", "Compare distribution metrics across segments"],
        miniProject: "Reproducible analysis notebook documenting cleaning and feature discoveries."
    },
    "Machine Learning": {
        topics: ["Train/test split discipline and feature preparation", "Model comparison, hyperparameter tuning, and overfitting checks", "Task-appropriate evaluation metrics"],
        exercises: ["Benchmark baseline vs regularized model with cross-validation", "Analyze confusion matrix or residual errors cleanly"],
        miniProject: "Reproducible ML modeling pipeline with clear error analysis."
    },
    "Artificial Intelligence": {
        topics: ["Core representation, retrieval, and evaluation concepts", "Prompt/pipeline structuring and hallucination/error guards", "Latency, cost, and safety boundaries"],
        exercises: ["Build a deterministic evaluation test set for expected outputs", "Implement fallback handling for edge inputs cleanly"],
        miniProject: "Scoped prototype with structured outputs and evaluation checks."
    },
    "Cloud Computing": {
        topics: ["Identity/permissions (least privilege) and managed storage", "Compute/hosting fundamentals and environment configuration", "Monitoring logs and budget/quota awareness"],
        exercises: ["Map application components to compute, storage, and database services", "Document least-privilege environment config cleanly"],
        miniProject: "Cloud architecture blueprint and deployment checklist for a sample web service."
    },
    DevOps: {
        topics: ["Environment reproducibility and automation scripts", "Containers, configuration separation, and health checks", "Logs, debugging, and CI quality gates"],
        exercises: ["Automate lint + test + build steps reproducibly", "Write environment setup instructions and health checks"],
        miniProject: "Automated build & verification setup for a multi-part project."
    },
    "Software Testing": {
        topics: ["Unit, integration, and boundary/regression testing", "Mocking external dependencies cleanly and test isolation", "Readable assertions for failure diagnosis"],
        exercises: ["Write regression tests covering empty, invalid, and boundary cases", "Verify edge-case error status codes and messages"],
        miniProject: "Comprehensive automated test suite achieving clean regression coverage."
    },
    "Data Visualization": {
        topics: ["Choosing chart types matching comparison/trend questions", "Calculated fields, dynamic filters, and visual hierarchy", "Accessible color contrast and uncluttered labels"],
        exercises: ["Convert a dense summary table into 3 focused visual charts", "Verify chart tooltips and filter interactions work cleanly"],
        miniProject: "Interactive multi-chart analytical dashboard built from cleaned CSV data."
    },
    "Computer Science Fundamentals": {
        topics: ["Core theory, time/space trade-offs, and invariants", "Practical application in debugging and system choices", "Tracing real code examples step by step"],
        exercises: ["Write clean explanations and worked code examples for 5 core topics", "Analyze bottlenecks in a sample implementation"],
        miniProject: "Documented reference repository with runnable benchmarks and examples."
    },
    "Soft Skills": {
        topics: ["Structured communication (situation, action, measurable result)", "Active feedback loops and collaborative planning", "Documenting assumptions, risks, and outcomes clearly"],
        exercises: ["Draft 3 concise STAR-format project stories backed by metrics", "Practice writing a clear technical design summary in one page"],
        miniProject: "Portfolio case study documenting engineering trade-offs and outcomes."
    },
    "Other Skills": {
        topics: ["Core terminology, workflow mental model, and official concepts", "Hands-on fundamentals and common real-world use cases", "Integration patterns with adjacent stack tools"],
        exercises: ["Build a small focused prototype practicing the core capability", "Document 3 common pitfalls and how to verify correctness"],
        miniProject: "Focused sandbox project demonstrating practical competency cleanly."
    }
};

function getCuratedGuide(skillName, category) {
    const normalized = normalizeSkillName(skillName);
    if (CURATED_SKILL_GUIDES[normalized]) {
        return CURATED_SKILL_GUIDES[normalized];
    }

    const resolvedCategory = category || inferSkillCategory(normalized);
    const fallback =
        CATEGORY_FALLBACK_GUIDES[resolvedCategory] ||
        CATEGORY_FALLBACK_GUIDES["Other Skills"];

    return {
        topics: fallback.topics.map(topic => `${normalized}: ${topic}`),
        exercises: fallback.exercises.map(ex => `${normalized} — ${ex}`),
        miniProject: `${normalized} mini-project: ${fallback.miniProject}`,
        prerequisites: []
    };
}

function buildPriorityExplanation({
    primaryRequirementTier,
    requiredCount,
    preferredCount,
    inferredCount,
    overallCount,
    internshipsAnalyzed,
    requiredDemandPercent,
    preferredDemandPercent,
    inferredDemandPercent,
    targetRole,
    targetRoleMatches,
    highPriorityMatches,
    userPrioritizedMatches
}) {
    const parts = [];
    const safeSample = internshipsAnalyzed || 0;

    if (primaryRequirementTier === "Required") {
        parts.push(
            `Explicitly required in ${requiredCount} of ${safeSample} analyzed internship${
                safeSample === 1 ? "" : "s"
            } (${requiredDemandPercent ?? 0}% demand)`
        );
        if (preferredCount > 0) {
            parts.push(`also preferred in ${preferredCount}`);
        }
    } else if (primaryRequirementTier === "Preferred") {
        parts.push(
            `Listed as preferred in ${preferredCount} of ${safeSample} analyzed internship${
                safeSample === 1 ? "" : "s"
            } (${preferredDemandPercent ?? 0}% preferred demand)`
        );
    } else {
        parts.push(
            `Informational: inferred from role/responsibility prose in ${inferredCount} of ${safeSample} analyzed internship${
                safeSample === 1 ? "" : "s"
            } (${inferredDemandPercent ?? 0}%)`
        );
    }

    if (overallCount > Math.max(requiredCount, preferredCount, inferredCount)) {
        parts.push(`appears across ${overallCount} internships overall`);
    }

    if (targetRole && targetRoleMatches > 0) {
        parts.push(
            `matches your "${targetRole}" target role (${targetRoleMatches} posting${
                targetRoleMatches === 1 ? "" : "s"
            })`
        );
    }

    if (highPriorityMatches > 0) {
        parts.push(
            `needed by ${highPriorityMatches} High-priority application${
                highPriorityMatches === 1 ? "" : "s"
            }`
        );
    }

    if (userPrioritizedMatches > 0) {
        parts.push(
            `flagged in ${userPrioritizedMatches} prioritized internship${
                userPrioritizedMatches === 1 ? "" : "s"
            }`
        );
    }

    return `${parts.join("; ")}.`;
}

/**
 * Generate a transparent, prioritized learning roadmap from skill gap results,
 * user target role / priority settings, and persisted LearningProgress documents.
 */
function buildLearningRoadmap({
    skillGapResult,
    profileSkills = [],
    learningProgressDocs = [],
    targetRole = "",
    prioritizedApplicationIds = [],
    filters = {}
} = {}) {
    const analyzedApps = skillGapResult?.applicationBreakdowns || [];
    const internshipsAnalyzed = skillGapResult?.summary?.internshipsAnalyzed || 0;
    const allTrackedSkills = skillGapResult?.allTrackedSkills || [];

    const confirmedSet = new Set(
        profileSkills
            .map(item =>
                normalizeSkillName(typeof item === "string" ? item : item?.name).toLowerCase()
            )
            .filter(Boolean)
    );

    const progressMap = new Map();
    for (const doc of learningProgressDocs) {
        const key = String(
            doc?.skillKey || normalizeSkillName(doc?.skillName).toLowerCase()
        );
        if (key) {
            progressMap.set(key, {
                status: doc.status || "Not Started",
                notes: doc.notes || "",
                completedAt: doc.completedAt || null,
                confirmedInProfile: Boolean(doc.confirmedInProfile),
                updatedAt: doc.updatedAt || null
            });
        }
    }

    const normalizedTargetRole = String(targetRole || "").trim();
    const targetRoleLower = normalizedTargetRole.toLowerCase();
    const prioritizedSet = new Set(
        (prioritizedApplicationIds || []).map(id => String(id))
    );

    // Filter candidate missing skills (explicitly exclude confirmed profile skills)
    const missingCandidates = allTrackedSkills.filter(skill => {
        if (skill.matched) return false;

        if (
            filters.skillCategory &&
            filters.skillCategory !== "All" &&
            skill.category !== filters.skillCategory
        ) {
            return false;
        }

        const reqType = String(filters.requirementType || "all").toLowerCase();
        if (reqType === "required" && skill.requiredCount === 0) return false;
        if (reqType === "preferred" && skill.preferredCount === 0) return false;
        if (reqType === "inferred" && skill.inferredCount === 0) return false;

        return true;
    });

    const appLookup = new Map(analyzedApps.map(app => [app._id, app]));

    const items = missingCandidates.map(skill => {
        const skillKey = skill.name.toLowerCase();
        const savedProgress = progressMap.get(skillKey) || {
            status: "Not Started",
            notes: "",
            completedAt: null,
            confirmedInProfile: false,
            updatedAt: null
        };

        // Count target-role and priority internship alignment
        let targetRoleMatches = 0;
        let highPriorityMatches = 0;
        let userPrioritizedMatches = 0;

        for (const appId of skill.applicationIds || []) {
            const app = appLookup.get(appId);
            if (!app) continue;
            if (
                targetRoleLower &&
                app.role.toLowerCase().includes(targetRoleLower)
            ) {
                targetRoleMatches += 1;
            }
            if (app.priority === "High") {
                highPriorityMatches += 1;
            }
            if (prioritizedSet.has(appId)) {
                userPrioritizedMatches += 1;
            }
        }

        // Strict tier ordering: Required (3) > Preferred (2) > Inferred (1)
        const tierRank =
            skill.requiredCount > 0 ? 3 : skill.preferredCount > 0 ? 2 : 1;

        const priorityScore =
            skill.requiredCount * 40 +
            skill.preferredCount * 15 +
            skill.inferredCount * 5 +
            skill.overallCount * 10 +
            targetRoleMatches * 25 +
            highPriorityMatches * 20 +
            userPrioritizedMatches * 30;

        let learningPriority = "Low";
        if (tierRank === 3) {
            if (
                skill.requiredCount >= 2 ||
                (skill.requiredDemandPercent ?? 0) >= 34 ||
                targetRoleMatches > 0 ||
                highPriorityMatches > 0 ||
                userPrioritizedMatches > 0
            ) {
                learningPriority = "High";
            } else {
                learningPriority = "Medium";
            }
        } else if (tierRank === 2) {
            if (
                (skill.preferredDemandPercent ?? 0) >= 34 ||
                targetRoleMatches > 0 ||
                highPriorityMatches > 0 ||
                userPrioritizedMatches > 0
            ) {
                learningPriority = "Medium";
            } else {
                learningPriority = "Low";
            }
        }

        const guide = getCuratedGuide(skill.name, skill.category);
        const prerequisites = guide.prerequisites.map(prereq => ({
            name: prereq,
            met: confirmedSet.has(prereq.toLowerCase())
        }));

        const demandPercent =
            skill.requiredCount > 0
                ? skill.requiredDemandPercent
                : skill.preferredCount > 0
                ? skill.preferredDemandPercent
                : skill.inferredDemandPercent;

        const internshipsRequiringCount =
            skill.requiredCount > 0
                ? skill.requiredCount
                : skill.preferredCount > 0
                ? skill.preferredCount
                : skill.inferredCount;

        const reason = buildPriorityExplanation({
            primaryRequirementTier: skill.primaryRequirementTier,
            requiredCount: skill.requiredCount,
            preferredCount: skill.preferredCount,
            inferredCount: skill.inferredCount,
            overallCount: skill.overallCount,
            internshipsAnalyzed,
            requiredDemandPercent: skill.requiredDemandPercent,
            preferredDemandPercent: skill.preferredDemandPercent,
            inferredDemandPercent: skill.inferredDemandPercent,
            targetRole: normalizedTargetRole,
            targetRoleMatches,
            highPriorityMatches,
            userPrioritizedMatches
        });

        return {
            skillName: skill.name,
            category: skill.category,
            requirementTier: skill.primaryRequirementTier,
            tierRank,
            priorityScore,
            learningPriority,
            internshipsRequiringCount,
            requiredCount: skill.requiredCount,
            preferredCount: skill.preferredCount,
            inferredCount: skill.inferredCount,
            overallCount: skill.overallCount,
            demandPercent,
            overallDemandPercent: skill.overallDemandPercent,
            roles: skill.roles,
            targetRoleMatches,
            highPriorityMatches,
            userPrioritizedMatches,
            reason,
            learningTopics: guide.topics,
            practiceExercises: guide.exercises,
            miniProject: guide.miniProject,
            prerequisites,
            progress: {
                status: savedProgress.status,
                notes: savedProgress.notes,
                completedAt: savedProgress.completedAt,
                updatedAt: savedProgress.updatedAt,
                needsProfileConfirmation:
                    savedProgress.status === "Completed" &&
                    !confirmedSet.has(skillKey)
            }
        };
    });

    // Always rank explicitly required before preferred, then inferred, then transparent priorityScore
    items.sort(
        (a, b) =>
            b.tierRank - a.tierRank ||
            b.priorityScore - a.priorityScore ||
            b.overallCount - a.overallCount ||
            a.skillName.localeCompare(b.skillName)
    );

    const completedCount = items.filter(
        i => i.progress.status === "Completed"
    ).length;
    const learningCount = items.filter(
        i => i.progress.status === "Learning"
    ).length;
    const notStartedCount = items.filter(
        i => i.progress.status === "Not Started"
    ).length;
    const pendingConfirmationCount = items.filter(
        i => i.progress.needsProfileConfirmation
    ).length;

    return {
        items,
        summary: {
            totalRecommended: items.length,
            highPriorityCount: items.filter(
                i => i.learningPriority === "High"
            ).length,
            mediumPriorityCount: items.filter(
                i => i.learningPriority === "Medium"
            ).length,
            lowPriorityCount: items.filter(i => i.learningPriority === "Low")
                .length,
            notStartedCount,
            learningCount,
            completedCount,
            pendingConfirmationCount,
            overallProgressPercent:
                items.length === 0
                    ? null
                    : Math.round((completedCount / items.length) * 100),
            targetRole: normalizedTargetRole
        },
        rankingExplanation:
            "Missing skills are prioritized in strict tiers: Explicitly Required first, Preferred second, and Informational Inferred last. Within each tier, ranking weighs required frequency, preferred frequency, total relevant internship postings, target role match, and High/selected application priority."
    };
}

module.exports = {
    CURATED_SKILL_GUIDES,
    getCuratedGuide,
    buildLearningRoadmap
};
