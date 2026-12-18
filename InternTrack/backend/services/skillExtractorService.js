// Shared skill dictionary mapping canonical skill names to boundary-safe alias patterns

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function boundaryRegex(term, extraNegativeLookahead = "") {
    const escaped = escapeRegex(term).replace(/\s+/g, "\\s+");
    return new RegExp(
        `(?<![a-zA-Z0-9_+#.-])${escaped}${extraNegativeLookahead}(?![a-zA-Z0-9_+#-])(?!\\.[a-zA-Z0-9])`,
        "i"
    );
}

const SKILL_DICTIONARY = [
    // Programming languages
    {
        canonical: "JavaScript",
        category: "Language",
        patterns: [
            boundaryRegex("javascript"),
            boundaryRegex("js"),
            boundaryRegex("ecmascript"),
            boundaryRegex("es6")
        ]
    },
    {
        canonical: "TypeScript",
        category: "Language",
        patterns: [boundaryRegex("typescript"), boundaryRegex("ts")]
    },
    {
        canonical: "Python",
        category: "Language",
        patterns: [boundaryRegex("python"), boundaryRegex("py")]
    },
    {
        canonical: "Java",
        category: "Language",
        patterns: [boundaryRegex("java", "(?!\\s*script)")]
    },
    {
        canonical: "C",
        category: "Language",
        patterns: [
            /(?<![a-zA-Z0-9_+#.-])C(?!(?:\+\+|#|[a-zA-Z0-9_+#.-]|\)|&))(?!\.[a-zA-Z0-9])/,
            /(?<![a-zA-Z0-9_+#.-])c\s+(?:programming|language)(?![a-zA-Z0-9_+#.-])/i,
            /(?<![a-zA-Z0-9_+#.-])c(?=\/c\+\+)/i
        ]
    },
    {
        canonical: "C++",
        category: "Language",
        patterns: [
            /(?<![a-zA-Z0-9_+#.-])(?:c\+\+|cpp)(?![a-zA-Z0-9_+#-])(?!\.[a-zA-Z0-9])/i
        ]
    },
    {
        canonical: "C#",
        category: "Language",
        patterns: [
            /(?<![a-zA-Z0-9_+#.-])(?:c#|csharp|c-sharp)(?![a-zA-Z0-9_+#-])(?!\.[a-zA-Z0-9])/i
        ]
    },
    {
        canonical: "Go",
        category: "Language",
        patterns: [
            boundaryRegex("golang"),
            boundaryRegex("go lang"),
            boundaryRegex("go language"),
            boundaryRegex("go programming"),
            /(?<![a-zA-Z0-9_+#.-])Go(?![a-zA-Z0-9_+#-])(?!\.[a-zA-Z0-9])(?!\s+(?:to|for|with|above|beyond|through|on|in|out|up|down|back|ahead|live|getter|between|against|over|under|after|into|from)\b)/
        ]
    },
    {
        canonical: "R",
        category: "Language",
        patterns: [
            /(?<![a-zA-Z0-9_+#.-])R(?!(?:[a-zA-Z0-9_+#.-]|\)|&))(?!\.[a-zA-Z0-9])/,
            boundaryRegex("r programming"),
            boundaryRegex("r language"),
            boundaryRegex("rstudio"),
            boundaryRegex("r studio")
        ]
    },
    {
        canonical: "Rust",
        category: "Language",
        patterns: [boundaryRegex("rust")]
    },
    {
        canonical: "Ruby",
        category: "Language",
        patterns: [boundaryRegex("ruby")]
    },
    {
        canonical: "PHP",
        category: "Language",
        patterns: [boundaryRegex("php")]
    },
    {
        canonical: "Swift",
        category: "Language",
        patterns: [boundaryRegex("swift")]
    },
    {
        canonical: "Kotlin",
        category: "Language",
        patterns: [boundaryRegex("kotlin")]
    },
    {
        canonical: "Dart",
        category: "Language",
        patterns: [boundaryRegex("dart")]
    },
    {
        canonical: "Scala",
        category: "Language",
        patterns: [boundaryRegex("scala")]
    },
    {
        canonical: "SQL",
        category: "Language",
        patterns: [boundaryRegex("sql")]
    },
    {
        canonical: "Bash",
        category: "Language",
        patterns: [boundaryRegex("bash"), boundaryRegex("shell scripting")]
    },

    // Frontend & Mobile
    {
        canonical: "React",
        category: "Frontend",
        patterns: [
            boundaryRegex("react", "(?!\\s+native)"),
            boundaryRegex("reactjs"),
            boundaryRegex("react.js")
        ]
    },
    {
        canonical: "React Native",
        category: "Frontend",
        patterns: [boundaryRegex("react native")]
    },
    {
        canonical: "Next.js",
        category: "Frontend",
        patterns: [boundaryRegex("next.js"), boundaryRegex("nextjs")]
    },
    {
        canonical: "Vue.js",
        category: "Frontend",
        patterns: [
            boundaryRegex("vue.js"),
            boundaryRegex("vuejs"),
            boundaryRegex("vue")
        ]
    },
    {
        canonical: "Angular",
        category: "Frontend",
        patterns: [boundaryRegex("angular"), boundaryRegex("angularjs")]
    },
    {
        canonical: "HTML",
        category: "Frontend",
        patterns: [boundaryRegex("html"), boundaryRegex("html5")]
    },
    {
        canonical: "CSS",
        category: "Frontend",
        patterns: [boundaryRegex("css"), boundaryRegex("css3")]
    },
    {
        canonical: "Tailwind CSS",
        category: "Frontend",
        patterns: [boundaryRegex("tailwind css"), boundaryRegex("tailwind")]
    },
    {
        canonical: "Bootstrap",
        category: "Frontend",
        patterns: [boundaryRegex("bootstrap")]
    },
    {
        canonical: "Redux",
        category: "Frontend",
        patterns: [boundaryRegex("redux")]
    },
    {
        canonical: "Vite",
        category: "Frontend",
        patterns: [boundaryRegex("vite")]
    },
    {
        canonical: "Sass",
        category: "Frontend",
        patterns: [boundaryRegex("sass"), boundaryRegex("scss")]
    },
    {
        canonical: "Flutter",
        category: "Frontend",
        patterns: [boundaryRegex("flutter")]
    },

    // Backend & APIs
    {
        canonical: "Node.js",
        category: "Backend",
        patterns: [
            boundaryRegex("node.js"),
            boundaryRegex("nodejs"),
            boundaryRegex("node")
        ]
    },
    {
        canonical: "Express.js",
        category: "Backend",
        patterns: [
            boundaryRegex("express.js"),
            boundaryRegex("expressjs"),
            boundaryRegex("express")
        ]
    },
    {
        canonical: "Django",
        category: "Backend",
        patterns: [boundaryRegex("django")]
    },
    {
        canonical: "Flask",
        category: "Backend",
        patterns: [boundaryRegex("flask")]
    },
    {
        canonical: "FastAPI",
        category: "Backend",
        patterns: [boundaryRegex("fastapi")]
    },
    {
        canonical: "Spring Boot",
        category: "Backend",
        patterns: [boundaryRegex("spring boot"), boundaryRegex("spring")]
    },
    {
        canonical: ".NET",
        category: "Backend",
        patterns: [
            /(?<![a-zA-Z0-9_-])\.net(?:\s+(?:core|framework))?(?![a-zA-Z0-9_+#-])(?!\.[a-zA-Z0-9])/i,
            boundaryRegex("dotnet"),
            boundaryRegex("asp.net"),
            boundaryRegex("asp.net core")
        ]
    },
    {
        canonical: "GraphQL",
        category: "Backend",
        patterns: [boundaryRegex("graphql")]
    },
    {
        canonical: "REST APIs",
        category: "Backend",
        patterns: [
            boundaryRegex("rest apis"),
            boundaryRegex("rest api"),
            boundaryRegex("restful apis"),
            boundaryRegex("restful api"),
            boundaryRegex("restful"),
            boundaryRegex("rest")
        ]
    },
    {
        canonical: "Microservices",
        category: "Backend",
        patterns: [boundaryRegex("microservices"), boundaryRegex("microservice")]
    },
    {
        canonical: "WebSockets",
        category: "Backend",
        patterns: [boundaryRegex("websockets"), boundaryRegex("websocket")]
    },

    // Databases
    {
        canonical: "MongoDB",
        category: "Database",
        patterns: [boundaryRegex("mongodb"), boundaryRegex("mongo")]
    },
    {
        canonical: "Mongoose",
        category: "Database",
        patterns: [boundaryRegex("mongoose")]
    },
    {
        canonical: "PostgreSQL",
        category: "Database",
        patterns: [boundaryRegex("postgresql"), boundaryRegex("postgres")]
    },
    {
        canonical: "MySQL",
        category: "Database",
        patterns: [boundaryRegex("mysql")]
    },
    {
        canonical: "SQLite",
        category: "Database",
        patterns: [boundaryRegex("sqlite")]
    },
    {
        canonical: "Redis",
        category: "Database",
        patterns: [boundaryRegex("redis")]
    },
    {
        canonical: "Firebase",
        category: "Database",
        patterns: [boundaryRegex("firebase")]
    },
    {
        canonical: "Supabase",
        category: "Database",
        patterns: [boundaryRegex("supabase")]
    },
    {
        canonical: "Prisma",
        category: "Database",
        patterns: [boundaryRegex("prisma")]
    },

    // Cloud, DevOps & Testing
    {
        canonical: "Git",
        category: "Cloud & DevOps",
        patterns: [boundaryRegex("git")]
    },
    {
        canonical: "GitHub",
        category: "Cloud & DevOps",
        patterns: [boundaryRegex("github")]
    },
    {
        canonical: "Docker",
        category: "Cloud & DevOps",
        patterns: [boundaryRegex("docker")]
    },
    {
        canonical: "Kubernetes",
        category: "Cloud & DevOps",
        patterns: [boundaryRegex("kubernetes"), boundaryRegex("k8s")]
    },
    {
        canonical: "AWS",
        category: "Cloud & DevOps",
        patterns: [boundaryRegex("aws"), boundaryRegex("amazon web services")]
    },
    {
        canonical: "Azure",
        category: "Cloud & DevOps",
        patterns: [boundaryRegex("azure"), boundaryRegex("microsoft azure")]
    },
    {
        canonical: "Google Cloud",
        category: "Cloud & DevOps",
        patterns: [boundaryRegex("google cloud"), boundaryRegex("gcp")]
    },
    {
        canonical: "CI/CD",
        category: "Cloud & DevOps",
        patterns: [
            boundaryRegex("ci/cd"),
            boundaryRegex("ci cd"),
            boundaryRegex("cicd")
        ]
    },
    {
        canonical: "Linux",
        category: "Cloud & DevOps",
        patterns: [boundaryRegex("linux")]
    },
    {
        canonical: "Postman",
        category: "Cloud & DevOps",
        patterns: [boundaryRegex("postman")]
    },
    {
        canonical: "Jest",
        category: "Cloud & DevOps",
        patterns: [boundaryRegex("jest")]
    },
    {
        canonical: "Vitest",
        category: "Cloud & DevOps",
        patterns: [boundaryRegex("vitest")]
    },
    {
        canonical: "Playwright",
        category: "Cloud & DevOps",
        patterns: [boundaryRegex("playwright")]
    },
    {
        canonical: "Cypress",
        category: "Cloud & DevOps",
        patterns: [boundaryRegex("cypress")]
    },

    // Data, ML & Analytics
    {
        canonical: "Pandas",
        category: "Data & ML",
        patterns: [boundaryRegex("pandas")]
    },
    {
        canonical: "NumPy",
        category: "Data & ML",
        patterns: [boundaryRegex("numpy")]
    },
    {
        canonical: "Scikit-learn",
        category: "Data & ML",
        patterns: [boundaryRegex("scikit-learn"), boundaryRegex("sklearn")]
    },
    {
        canonical: "TensorFlow",
        category: "Data & ML",
        patterns: [boundaryRegex("tensorflow")]
    },
    {
        canonical: "PyTorch",
        category: "Data & ML",
        patterns: [boundaryRegex("pytorch")]
    },
    {
        canonical: "Machine Learning",
        category: "Data & ML",
        patterns: [boundaryRegex("machine learning"), boundaryRegex("ml")]
    },
    {
        canonical: "Deep Learning",
        category: "Data & ML",
        patterns: [boundaryRegex("deep learning")]
    },
    {
        canonical: "NLP",
        category: "Data & ML",
        patterns: [
            boundaryRegex("nlp"),
            boundaryRegex("natural language processing")
        ]
    },
    {
        canonical: "Data Analysis",
        category: "Data & ML",
        patterns: [
            boundaryRegex("data analysis"),
            boundaryRegex("data analytics")
        ]
    },
    {
        canonical: "Statistics",
        category: "Data & ML",
        patterns: [
            boundaryRegex("statistics"),
            boundaryRegex("statistical analysis"),
            boundaryRegex("statistical modeling")
        ]
    },
    {
        canonical: "Power BI",
        category: "Data & ML",
        patterns: [boundaryRegex("power bi")]
    },
    {
        canonical: "Tableau",
        category: "Data & ML",
        patterns: [boundaryRegex("tableau")]
    },
    {
        canonical: "Excel",
        category: "Data & ML",
        patterns: [boundaryRegex("microsoft excel"), boundaryRegex("excel")]
    },

    // CS Fundamentals & Engineering
    {
        canonical: "Data Structures & Algorithms",
        category: "CS & Engineering",
        patterns: [
            boundaryRegex("data structures and algorithms"),
            boundaryRegex("data structures & algorithms"),
            boundaryRegex("data structures"),
            boundaryRegex("algorithms"),
            boundaryRegex("dsa")
        ]
    },
    {
        canonical: "Object-Oriented Programming",
        category: "CS & Engineering",
        patterns: [
            boundaryRegex("object-oriented programming"),
            boundaryRegex("object oriented programming"),
            boundaryRegex("oop")
        ]
    },
    {
        canonical: "DBMS",
        category: "CS & Engineering",
        patterns: [
            boundaryRegex("dbms"),
            boundaryRegex("database management")
        ]
    },
    {
        canonical: "Operating Systems",
        category: "CS & Engineering",
        patterns: [boundaryRegex("operating systems")]
    },
    {
        canonical: "System Design",
        category: "CS & Engineering",
        patterns: [boundaryRegex("system design")]
    },
    {
        canonical: "Unit Testing",
        category: "CS & Engineering",
        patterns: [
            boundaryRegex("unit testing"),
            boundaryRegex("unit tests"),
            boundaryRegex("automated testing")
        ]
    },

    // Professional Skills
    {
        canonical: "Agile",
        category: "Professional",
        patterns: [boundaryRegex("agile"), boundaryRegex("scrum")]
    },
    {
        canonical: "Communication",
        category: "Professional",
        patterns: [
            boundaryRegex("communication"),
            boundaryRegex("written communication"),
            boundaryRegex("verbal communication")
        ]
    },
    {
        canonical: "Team Collaboration",
        category: "Professional",
        patterns: [
            boundaryRegex("team collaboration"),
            boundaryRegex("collaboration"),
            boundaryRegex("teamwork")
        ]
    },
    {
        canonical: "Problem Solving",
        category: "Professional",
        patterns: [
            boundaryRegex("problem solving"),
            boundaryRegex("problem-solving"),
            boundaryRegex("analytical thinking")
        ]
    },
    {
        canonical: "Project Management",
        category: "Professional",
        patterns: [boundaryRegex("project management")]
    },
    {
        canonical: "Technical Documentation",
        category: "Professional",
        patterns: [
            boundaryRegex("technical documentation"),
            boundaryRegex("documentation")
        ]
    },
    {
        canonical: "Code Review",
        category: "Professional",
        patterns: [boundaryRegex("code review"), boundaryRegex("code reviews")]
    },
    {
        canonical: "Leadership",
        category: "Professional",
        patterns: [boundaryRegex("leadership")]
    },
    {
        canonical: "Time Management",
        category: "Professional",
        patterns: [boundaryRegex("time management")]
    },
    {
        canonical: "UI/UX Design",
        category: "Professional",
        patterns: [
            boundaryRegex("ui/ux"),
            boundaryRegex("ux design"),
            boundaryRegex("ui design"),
            boundaryRegex("figma")
        ]
    },
    {
        canonical: "Presentation Skills",
        category: "Professional",
        patterns: [
            boundaryRegex("presentation skills"),
            boundaryRegex("presentations")
        ]
    },
    {
        canonical: "Attention to Detail",
        category: "Professional",
        patterns: [boundaryRegex("attention to detail")]
    },
    {
        canonical: "Adaptability",
        category: "Professional",
        patterns: [boundaryRegex("adaptability"), boundaryRegex("quick learner"), boundaryRegex("fast learner")]
    },
    {
        canonical: "Ownership",
        category: "Professional",
        patterns: [boundaryRegex("ownership"), boundaryRegex("self-starter"), boundaryRegex("self starter")]
    }
];

const REQUIRED_HEADING_PATTERN =
    /^(?:required(?:\s+(?:technical\s+)?(?:skills?|qualifications?))?|requirements?|minimum\s+qualifications?|must[- ]have(?:\s+skills?)?|mandatory(?:\s+skills?)?|basic\s+qualifications?|core\s+competencies|eligibility(?:\s+criteria)?|what\s+we(?:'re|\s+are)\s+looking\s+for|who\s+you\s+are)\b/i;

const PREFERRED_HEADING_PATTERN =
    /^(?:preferred(?:\s+(?:technical\s+)?(?:skills?|qualifications?))?|nice[- ]to[- ]have(?:\s+skills?)?|good[- ]to[- ]have(?:\s+skills?)?|bonus(?:\s+skills?|\s+points)?|desired(?:\s+(?:skills?|qualifications?))?|optional(?:\s+skills?)?|plus(?:\s+points?)?|advantageous)\b/i;

const INFERRED_HEADING_PATTERN =
    /^(?:responsibilities|key\s+responsibilities|what\s+you(?:'ll|\s+will)\s+do|role\s*(?:&|and)\s*responsibilities|your\s+responsibilities|day[- ]to[- ]day|key\s+duties|about(?:\s+the\s+(?:role|company|internship|us|team))?|role\s*(?:overview|description|summary)|job\s*(?:overview|description|summary)|overview|summary)\b/i;

const GENERAL_HEADING_PATTERN =
    /^(?:stipend|compensation|salary|benefits|perks|location|duration|selection\s+process|hiring\s+process|interview\s+process|how\s+to\s+apply)\b/i;

const PREFERRED_INLINE_PATTERN =
    /\b(?:preferred|preferable|nice[- ]to[- ]have|good[- ]to[- ]have|bonus|plus|desired|optional|advantageous|added\s+advantage|familiarity\s+with|exposure\s+to)\b/i;

const REQUIRED_INLINE_PATTERN =
    /\b(?:required|must\s+have|mandatory|essential|strong\s+(?:knowledge|proficiency|command|experience|foundation)|proficient\s+in|hands[- ]on\s+experience|solid\s+understanding)\b/i;

/**
 * Extract normalized, deduplicated canonical skills from freeform text
 * using the shared skill dictionary.
 */
function extractSkills(text) {
    if (!text || typeof text !== "string") {
        return [];
    }

    const found = new Set();

    for (const entry of SKILL_DICTIONARY) {
        if (entry.patterns.some(pattern => pattern.test(text))) {
            found.add(entry.canonical);
        }
    }

    return [...found];
}

/**
 * Extract skills separated into technical and soft/professional buckets.
 */
function extractCategorizedSkills(text) {
    if (!text || typeof text !== "string") {
        return {
            allSkills: [],
            technicalSkills: [],
            softSkills: []
        };
    }

    const technicalSet = new Set();
    const softSet = new Set();
    const allSet = new Set();

    for (const entry of SKILL_DICTIONARY) {
        if (entry.patterns.some(pattern => pattern.test(text))) {
            allSet.add(entry.canonical);
            if (entry.category === "Professional") {
                softSet.add(entry.canonical);
            } else {
                technicalSet.add(entry.canonical);
            }
        }
    }

    return {
        allSkills: [...allSet],
        technicalSkills: [...technicalSet],
        softSkills: [...softSet]
    };
}

function cleanHeadingCandidate(line) {
    return line
        .replace(/^[\s#*\-•\d.)]+/, "")
        .replace(/[:\-–—\s]+$/, "")
        .trim();
}

/**
 * Classify job description skills into explicitly required technical skills,
 * preferred technical skills, inferred skills (from responsibilities/role prose),
 * and soft skills using section headings and sentence-level cues.
 */
function classifyJobSkills(text) {
    if (!text || typeof text !== "string") {
        return {
            requiredTechnicalSkills: [],
            preferredTechnicalSkills: [],
            inferredSkills: [],
            softSkills: [],
            allSkills: [],
            hasExplicitClassification: false
        };
    }

    const requiredSet = new Set();
    const preferredSet = new Set();
    const inferredSet = new Set();
    const softSet = new Set();

    let currentSection = "general";
    let sawExplicitSectionOrCue = false;

    const lines = text.replace(/\r\n/g, "\n").split("\n");

    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;

        const headingCandidate = cleanHeadingCandidate(line);
        const looksLikeHeading =
            headingCandidate.length > 0 &&
            headingCandidate.length <= 65 &&
            (line.endsWith(":") || !/[.,;!?]/.test(headingCandidate));

        if (looksLikeHeading) {
            if (PREFERRED_HEADING_PATTERN.test(headingCandidate)) {
                currentSection = "preferred";
                sawExplicitSectionOrCue = true;
            } else if (REQUIRED_HEADING_PATTERN.test(headingCandidate)) {
                currentSection = "required";
                sawExplicitSectionOrCue = true;
            } else if (INFERRED_HEADING_PATTERN.test(headingCandidate)) {
                currentSection = "inferred";
            } else if (GENERAL_HEADING_PATTERN.test(headingCandidate)) {
                currentSection = "general";
            }
        }

        // Split lines into sentences so inline phrases classify accurately
        const segments = line.split(/(?<=[.;!?])\s+/);

        for (const segment of segments) {
            const { technicalSkills, softSkills } =
                extractCategorizedSkills(segment);

            for (const soft of softSkills) {
                softSet.add(soft);
            }

            if (technicalSkills.length === 0) continue;

            let targetBucket = currentSection;
            if (PREFERRED_INLINE_PATTERN.test(segment)) {
                targetBucket = "preferred";
                sawExplicitSectionOrCue = true;
            } else if (REQUIRED_INLINE_PATTERN.test(segment)) {
                targetBucket = "required";
                sawExplicitSectionOrCue = true;
            }

            for (const tech of technicalSkills) {
                if (targetBucket === "preferred") {
                    preferredSet.add(tech);
                } else if (targetBucket === "required") {
                    requiredSet.add(tech);
                } else {
                    inferredSet.add(tech);
                }
            }
        }
    }

    // Explicitly required supersedes preferred; both supersede inferred
    for (const tech of requiredSet) {
        preferredSet.delete(tech);
        inferredSet.delete(tech);
    }

    for (const tech of preferredSet) {
        inferredSet.delete(tech);
    }

    const requiredTechnicalSkills = [...requiredSet];
    const preferredTechnicalSkills = [...preferredSet];
    const inferredSkills = [...inferredSet];
    const softSkills = [...softSet];
    const allSkills = [
        ...new Set([
            ...requiredTechnicalSkills,
            ...preferredTechnicalSkills,
            ...inferredSkills,
            ...softSkills
        ])
    ];

    return {
        requiredTechnicalSkills,
        preferredTechnicalSkills,
        inferredSkills,
        softSkills,
        allSkills,
        hasExplicitClassification:
            sawExplicitSectionOrCue &&
            (requiredTechnicalSkills.length > 0 ||
                preferredTechnicalSkills.length > 0)
    };
}

function buildCoverageSummary(skills, resumeSet) {
    const unique = [...new Set(skills)];
    const matched = unique.filter(skill => resumeSet.has(skill));
    const missing = unique.filter(skill => !resumeSet.has(skill));
    const total = unique.length;

    return {
        score: total === 0 ? null : Math.round((matched.length / total) * 100),
        matched,
        missing,
        total
    };
}

/**
 * Compare resume skills against job description skills.
 * Keeps inferred skills separate from required skill coverage calculations.
 */
function compareSkillSets(
    resumeText,
    jobDescriptionText,
    {
        requiredSkillsOverride,
        preferredSkillsOverride,
        inferredSkillsOverride
    } = {}
) {
    const resumeSkills = extractSkills(resumeText);
    const classified = classifyJobSkills(jobDescriptionText);

    const hasOverrideRequired = Array.isArray(requiredSkillsOverride);
    const hasOverridePreferred = Array.isArray(preferredSkillsOverride);
    const hasOverrideInferred = Array.isArray(inferredSkillsOverride);

    const requiredTechnical = hasOverrideRequired
        ? [...new Set(requiredSkillsOverride.filter(Boolean))]
        : classified.requiredTechnicalSkills;

    const reqSet = new Set(requiredTechnical);

    const preferredTechnical = (
        hasOverridePreferred
            ? [...new Set(preferredSkillsOverride.filter(Boolean))]
            : classified.preferredTechnicalSkills
    ).filter(skill => !reqSet.has(skill));

    const prefSet = new Set(preferredTechnical);

    const inferredTechnical = (
        hasOverrideInferred
            ? [...new Set(inferredSkillsOverride.filter(Boolean))]
            : classified.inferredSkills
    ).filter(skill => !reqSet.has(skill) && !prefSet.has(skill));

    const skillClassificationAvailable = Boolean(
        classified.hasExplicitClassification ||
            preferredTechnical.length > 0 ||
            hasOverrideRequired ||
            hasOverridePreferred
    );

    // Exclude unpromoted inferred skills from mandatory/overall calculation when explicit classification is available
    const jobSkills = skillClassificationAvailable
        ? [
            ...new Set([
                ...requiredTechnical,
                ...preferredTechnical,
                ...classified.softSkills
            ])
        ]
        : [
            ...new Set([
                ...inferredTechnical,
                ...classified.softSkills
            ])
        ];

    const resumeSet = new Set(resumeSkills);
    const jobSet = new Set(jobSkills);

    const matchedSkills = jobSkills.filter(skill => resumeSet.has(skill));
    const missingSkills = jobSkills.filter(skill => !resumeSet.has(skill));
    const extraResumeSkills = resumeSkills.filter(skill => !jobSet.has(skill));

    const skillMatchScore = jobSkills.length === 0
        ? null
        : Math.round((matchedSkills.length / jobSkills.length) * 100);

    const requiredSkillCoverage = buildCoverageSummary(
        requiredTechnical,
        resumeSet
    );
    const preferredSkillCoverage = buildCoverageSummary(
        preferredTechnical,
        resumeSet
    );
    const inferredSkillCoverage = buildCoverageSummary(
        inferredTechnical,
        resumeSet
    );

    return {
        resumeSkills,
        jobSkills,
        matchedSkills,
        missingSkills,
        extraResumeSkills,
        skillMatchScore,
        requiredSkillCoverage,
        preferredSkillCoverage,
        inferredSkillCoverage,
        skillClassificationAvailable
    };
}

const SKILL_CATEGORIES = [
    "Programming Languages",
    "Frontend Development",
    "Backend Development",
    "Databases",
    "Data Analytics",
    "Data Science",
    "Machine Learning",
    "Artificial Intelligence",
    "Cloud Computing",
    "DevOps",
    "Software Testing",
    "Data Visualization",
    "Computer Science Fundamentals",
    "Soft Skills",
    "Other Skills"
];

const SKILL_CATEGORY_MAP = {
    // Programming Languages
    JavaScript: "Programming Languages",
    TypeScript: "Programming Languages",
    Python: "Programming Languages",
    Java: "Programming Languages",
    C: "Programming Languages",
    "C++": "Programming Languages",
    "C#": "Programming Languages",
    Go: "Programming Languages",
    R: "Programming Languages",
    Rust: "Programming Languages",
    Ruby: "Programming Languages",
    PHP: "Programming Languages",
    Swift: "Programming Languages",
    Kotlin: "Programming Languages",
    Dart: "Programming Languages",
    Scala: "Programming Languages",
    SQL: "Programming Languages",
    Bash: "Programming Languages",

    // Frontend Development
    React: "Frontend Development",
    "React Native": "Frontend Development",
    "Next.js": "Frontend Development",
    "Vue.js": "Frontend Development",
    Angular: "Frontend Development",
    HTML: "Frontend Development",
    CSS: "Frontend Development",
    "Tailwind CSS": "Frontend Development",
    Bootstrap: "Frontend Development",
    Redux: "Frontend Development",
    Vite: "Frontend Development",
    Sass: "Frontend Development",
    Flutter: "Frontend Development",
    "UI/UX Design": "Frontend Development",

    // Backend Development
    "Node.js": "Backend Development",
    "Express.js": "Backend Development",
    Django: "Backend Development",
    Flask: "Backend Development",
    FastAPI: "Backend Development",
    "Spring Boot": "Backend Development",
    ".NET": "Backend Development",
    GraphQL: "Backend Development",
    "REST APIs": "Backend Development",
    Microservices: "Backend Development",
    WebSockets: "Backend Development",

    // Databases
    MongoDB: "Databases",
    Mongoose: "Databases",
    PostgreSQL: "Databases",
    MySQL: "Databases",
    SQLite: "Databases",
    Redis: "Databases",
    Firebase: "Databases",
    Supabase: "Databases",
    Prisma: "Databases",

    // Data Analytics
    "Data Analysis": "Data Analytics",
    Statistics: "Data Analytics",
    Excel: "Data Analytics",

    // Data Science
    Pandas: "Data Science",
    NumPy: "Data Science",

    // Machine Learning
    "Machine Learning": "Machine Learning",
    "Deep Learning": "Machine Learning",
    "Scikit-learn": "Machine Learning",
    TensorFlow: "Machine Learning",
    PyTorch: "Machine Learning",

    // Artificial Intelligence
    NLP: "Artificial Intelligence",

    // Cloud Computing
    AWS: "Cloud Computing",
    Azure: "Cloud Computing",
    "Google Cloud": "Cloud Computing",

    // DevOps
    Git: "DevOps",
    GitHub: "DevOps",
    Docker: "DevOps",
    Kubernetes: "DevOps",
    "CI/CD": "DevOps",
    Linux: "DevOps",

    // Software Testing
    Postman: "Software Testing",
    Jest: "Software Testing",
    Vitest: "Software Testing",
    Playwright: "Software Testing",
    Cypress: "Software Testing",
    "Unit Testing": "Software Testing",

    // Data Visualization
    "Power BI": "Data Visualization",
    Tableau: "Data Visualization",

    // Computer Science Fundamentals
    "Data Structures & Algorithms": "Computer Science Fundamentals",
    "Object-Oriented Programming": "Computer Science Fundamentals",
    DBMS: "Computer Science Fundamentals",
    "Operating Systems": "Computer Science Fundamentals",
    "System Design": "Computer Science Fundamentals",

    // Soft Skills
    Agile: "Soft Skills",
    Communication: "Soft Skills",
    "Team Collaboration": "Soft Skills",
    "Problem Solving": "Soft Skills",
    "Project Management": "Soft Skills",
    "Technical Documentation": "Soft Skills",
    "Code Review": "Soft Skills",
    Leadership: "Soft Skills",
    "Time Management": "Soft Skills",
    "Presentation Skills": "Soft Skills",
    "Attention to Detail": "Soft Skills",
    Adaptability: "Soft Skills",
    Ownership: "Soft Skills"
};

const EXACT_SINGLE_SKILL_ALIASES = {
    c: "C",
    r: "R",
    go: "Go",
    golang: "Go",
    powerbi: "Power BI",
    "ms excel": "Excel",
    "microsoft excel": "Excel",
    "scikit learn": "Scikit-learn",
    sklearn: "Scikit-learn",
    "express js": "Express.js",
    "node js": "Node.js",
    "react js": "React",
    "next js": "Next.js",
    "vue js": "Vue.js",
    tailwind: "Tailwind CSS",
    "restful api": "REST APIs",
    "restful apis": "REST APIs",
    "rest api": "REST APIs",
    "data structures": "Data Structures & Algorithms",
    "data structures & algorithms": "Data Structures & Algorithms",
    "data structures and algorithms": "Data Structures & Algorithms"
};

/**
 * Normalize a single skill name or alias while preserving custom skill names
 * that do not match an entry in the canonical skill dictionary.
 */
function normalizeSkillName(rawName) {
    const cleaned = String(rawName || "")
        .replace(/[\r\n\t]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 80);

    if (!cleaned) return "";

    const lower = cleaned.toLowerCase();
    if (EXACT_SINGLE_SKILL_ALIASES[lower]) {
        return EXACT_SINGLE_SKILL_ALIASES[lower];
    }

    for (const entry of SKILL_DICTIONARY) {
        for (const pattern of entry.patterns) {
            const flags = pattern.flags.replace("g", "");
            const match = new RegExp(pattern.source, flags).exec(cleaned);
            if (match && match[0].trim().length === cleaned.length) {
                return entry.canonical;
            }
        }
    }

    return cleaned;
}

function deduplicateSkills(skills) {
    if (!Array.isArray(skills)) return [];

    const seen = new Map();
    for (const item of skills) {
        const normalized = normalizeSkillName(item);
        if (!normalized) continue;
        const key = normalized.toLowerCase();
        if (!seen.has(key)) {
            seen.set(key, normalized);
        }
    }

    return [...seen.values()];
}

function inferSkillCategory(skillName, preferredCategory = "") {
    const normalizedName = normalizeSkillName(skillName);
    const trimmedPref = String(preferredCategory || "").trim();

    if (
        trimmedPref &&
        trimmedPref !== "Auto" &&
        SKILL_CATEGORIES.includes(trimmedPref)
    ) {
        if (
            trimmedPref !== "Other Skills" ||
            !SKILL_CATEGORY_MAP[normalizedName]
        ) {
            return trimmedPref;
        }
    }

    if (SKILL_CATEGORY_MAP[normalizedName]) {
        return SKILL_CATEGORY_MAP[normalizedName];
    }

    const lower = normalizedName.toLowerCase();
    if (
        /\b(llm|genai|generative ai|rag|agent|langchain|openai|computer vision|ai|artificial intelligence)\b/.test(
            lower
        )
    ) {
        return "Artificial Intelligence";
    }
    if (
        /\b(keras|xgboost|lightgbm|neural|regression|classification|feature engineering)\b/.test(
            lower
        )
    ) {
        return "Machine Learning";
    }
    if (/\b(jupyter|scipy|matplotlib|seaborn|plotly|kaggle|stats)\b/.test(lower)) {
        return "Data Science";
    }
    if (/\b(spark|airflow|dbt|etl|snowflake|bigquery|warehouse|looker|analytics)\b/.test(lower)) {
        return "Data Analytics";
    }
    if (/\b(dashboard|chart|d3|recharts|grafana|looker studio)\b/.test(lower)) {
        return "Data Visualization";
    }
    if (/\b(terraform|ansible|jenkins|helm|nginx|prometheus|devops)\b/.test(lower)) {
        return "DevOps";
    }
    if (/\b(ec2|s3|lambda|cloudflare|vercel|heroku|cloud|serverless)\b/.test(lower)) {
        return "Cloud Computing";
    }
    if (/\b(selenium|junit|pytest|mocha|chai|testing|qa|k6)\b/.test(lower)) {
        return "Software Testing";
    }
    if (/\b(svelte|webpack|three\.js|jquery|frontend|css|html)\b/.test(lower)) {
        return "Frontend Development";
    }
    if (/\b(nestjs|fastify|rails|laravel|grpc|backend|api)\b/.test(lower)) {
        return "Backend Development";
    }
    if (/\b(oracle|dynamodb|cassandra|mariadb|neo4j|elasticsearch|database|sql)\b/.test(lower)) {
        return "Databases";
    }
    if (
        /\b(communication|teamwork|leadership|mentoring|negotiation|empathy|collaboration|soft)\b/.test(
            lower
        )
    ) {
        return "Soft Skills";
    }

    return "Other Skills";
}

module.exports = {
    SKILL_DICTIONARY,
    SKILL_CATEGORIES,
    SKILL_CATEGORY_MAP,
    extractSkills,
    extractCategorizedSkills,
    classifyJobSkills,
    compareSkillSets,
    normalizeSkillName,
    deduplicateSkills,
    inferSkillCategory
};
